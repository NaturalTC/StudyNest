package com.github.wsustudygroupapp.service;

import com.github.wsustudygroupapp.dto.GroupFileDTO;
import com.github.wsustudygroupapp.dto.MessageDTO;
import com.github.wsustudygroupapp.exception.ResourceNotFoundException;
import com.github.wsustudygroupapp.model.Message;
import com.github.wsustudygroupapp.model.Profile;
import com.github.wsustudygroupapp.model.StudyGroup;
import com.github.wsustudygroupapp.repository.MessageRepository;
import com.github.wsustudygroupapp.repository.StudyGroupRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Document sharing in group chats: notes, slides, problem sets, study guides.
 * Members only; PDF, Word, PowerPoint, Excel, CSV, plain text or zip up to 10 MB.
 * Both the extension and the content type the browser reports must be on the list,
 * and they must agree (a .pdf sent as text/html is refused).
 */
@Slf4j
@Service
public class ChatFileService {

    static final long MAX_BYTES = 10L * 1024 * 1024;
    static final int MAX_CAPTION = 2000;
    static final int MAX_NAME = 255;

    /** An allowed extension: the content type it's stored as, and every type browsers report for it. */
    record FileKind(String storedType, Set<String> acceptedTypes) {}

    static final Map<String, FileKind> ALLOWED = Map.of(
            "pdf",  kind("application/pdf"),
            "doc",  kind("application/msword"),
            "docx", kind("application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
            "ppt",  kind("application/vnd.ms-powerpoint"),
            "pptx", kind("application/vnd.openxmlformats-officedocument.presentationml.presentation"),
            "xls",  kind("application/vnd.ms-excel"),
            "xlsx", kind("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
            // Windows browsers report CSV as an Excel file when Excel is installed
            "csv",  kind("text/csv", "application/csv", "text/plain", "application/vnd.ms-excel"),
            "txt",  kind("text/plain"),
            "zip",  kind("application/zip", "application/x-zip-compressed", "application/x-zip", "multipart/x-zip")
    );

    private static FileKind kind(String stored, String... alsoAccepted) {
        Set<String> accepted = new HashSet<>(Set.of(alsoAccepted));
        accepted.add(stored);
        return new FileKind(stored, Set.copyOf(accepted));
    }

    private final ChatAccessService chatAccessService;
    private final StudyGroupRepository studyGroupRepository;
    private final MessageRepository messageRepository;
    private final S3Service s3Service;
    private final GamificationService gamificationService;
    private final SimpMessagingTemplate messagingTemplate;
    private final NotificationService notificationService;

    public ChatFileService(ChatAccessService chatAccessService,
                           StudyGroupRepository studyGroupRepository,
                           MessageRepository messageRepository,
                           S3Service s3Service,
                           GamificationService gamificationService,
                           SimpMessagingTemplate messagingTemplate,
                           NotificationService notificationService) {
        this.chatAccessService = chatAccessService;
        this.studyGroupRepository = studyGroupRepository;
        this.messageRepository = messageRepository;
        this.s3Service = s3Service;
        this.gamificationService = gamificationService;
        this.messagingTemplate = messagingTemplate;
        this.notificationService = notificationService;
    }

    public MessageDTO sendFile(Long groupId, String email, MultipartFile file, String caption) throws IOException {
        log.info("sendFile called for groupId={} by email={}", groupId, email);
        chatAccessService.requireGroupMember(email, groupId);
        Profile sender = chatAccessService.profileFor(email)
                .orElseThrow(() -> new ResourceNotFoundException("Profile not found for: " + email));
        StudyGroup group = studyGroupRepository.findById(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Study group not found: " + groupId));

        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a file to send");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Files can be up to 10 MB");
        }
        String name = cleanName(file.getOriginalFilename());
        String extension = extensionOf(name);
        String type = file.getContentType() == null ? "" : file.getContentType().toLowerCase().split(";")[0].strip();
        FileKind kind = ALLOWED.get(extension);
        if (kind == null || !kind.acceptedTypes().contains(type)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Send a PDF, Word, PowerPoint, Excel, CSV, text or zip file");
        }
        String text = caption == null ? "" : caption.strip();
        if (text.length() > MAX_CAPTION) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Captions can be up to " + MAX_CAPTION + " characters");
        }

        String url = s3Service.uploadChatFile(file, groupId, kind.storedType(), "." + extension, name);

        Message message = new Message();
        message.setSender(sender);
        message.setStudyGroup(group);
        message.setContent(text);
        message.setFileUrl(url);
        message.setFileName(name);
        message.setFileSize(file.getSize());
        message.setFileType(kind.storedType());
        message.setSentAt(LocalDateTime.now());
        messageRepository.save(message);

        try {
            notificationService.notifyMentions(group, sender, text);
        } catch (Exception e) {
            log.error("Failed to send mention notifications for group {}: {}", groupId, e.getMessage());
        }

        try {
            gamificationService.awardPoints(sender.getId(), 1);
        } catch (Exception e) {
            log.error("Failed to award points for file from profile {}: {}", sender.getId(), e.getMessage());
        }

        MessageDTO dto = new MessageDTO();
        dto.setStudyGroupId(groupId);
        dto.setSenderName(sender.getName());
        dto.setContent(text);
        dto.setFileUrl(url);
        dto.setFileName(name);
        dto.setFileSize(file.getSize());
        dto.setFileType(kind.storedType());
        dto.setSentAt(message.getSentAt());
        messagingTemplate.convertAndSend("/topic/chat/" + groupId, dto);
        return dto;
    }

    /** Every photo and file shared in the group, newest first. Members only. */
    public List<GroupFileDTO> listFiles(Long groupId, String email) {
        chatAccessService.requireGroupMember(email, groupId);
        return messageRepository.findSharedFiles(groupId).stream().map(m -> {
            String sender = m.getSender() != null ? m.getSender().getName() : m.getSenderName();
            if (m.getFileUrl() != null) {
                return new GroupFileDTO(m.getId(), "file", m.getFileUrl(), m.getFileName(),
                        m.getFileSize(), m.getFileType(), sender, m.getSentAt());
            }
            return new GroupFileDTO(m.getId(), "photo", m.getImageUrl(), null, null, null, sender, m.getSentAt());
        }).toList();
    }

    /**
     * Keeps only the last path segment, drops control and reserved characters, collapses
     * whitespace and caps the length at 255 while keeping the extension.
     */
    static String cleanName(String original) {
        String name = original == null ? "" : original;
        name = name.substring(Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\')) + 1);
        name = name.replaceAll("[\\p{Cntrl}<>:\"|?*]", "").replaceAll("\\s+", " ").strip();
        while (name.startsWith(".")) name = name.substring(1);
        if (name.isBlank()) name = "file";
        if (name.length() > MAX_NAME) {
            int dot = name.lastIndexOf('.');
            String ext = dot > 0 && name.length() - dot <= 10 ? name.substring(dot) : "";
            name = name.substring(0, MAX_NAME - ext.length()).strip() + ext;
        }
        return name;
    }

    private static String extensionOf(String name) {
        int dot = name.lastIndexOf('.');
        return dot < 0 ? "" : name.substring(dot + 1).toLowerCase();
    }
}
