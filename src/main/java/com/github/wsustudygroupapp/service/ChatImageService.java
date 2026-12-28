package com.github.wsustudygroupapp.service;

import com.github.wsustudygroupapp.dto.MessageDTO;
import com.github.wsustudygroupapp.exception.ResourceNotFoundException;
import com.github.wsustudygroupapp.model.Message;
import com.github.wsustudygroupapp.model.Profile;
import com.github.wsustudygroupapp.model.StudyGroup;
import com.github.wsustudygroupapp.repository.MessageRepository;
import com.github.wsustudygroupapp.repository.ProfileRepository;
import com.github.wsustudygroupapp.repository.StudyGroupRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.Map;

/**
 * Photo sharing in group chats: whiteboards, slides, problem sets.
 * Members only; JPEG, PNG, GIF or WebP up to 5 MB.
 */
@Slf4j
@Service
public class ChatImageService {

    static final long MAX_BYTES = 5L * 1024 * 1024;
    static final int MAX_CAPTION = 2000;

    /** Allowed content types and the extension each is stored under. */
    static final Map<String, String> ALLOWED = Map.of(
            "image/jpeg", ".jpg",
            "image/png", ".png",
            "image/gif", ".gif",
            "image/webp", ".webp"
    );

    private final StudyGroupRepository studyGroupRepository;
    private final ProfileRepository profileRepository;
    private final MessageRepository messageRepository;
    private final S3Service s3Service;
    private final GamificationService gamificationService;
    private final SimpMessagingTemplate messagingTemplate;
    private final NotificationService notificationService;

    public ChatImageService(StudyGroupRepository studyGroupRepository,
                            ProfileRepository profileRepository,
                            MessageRepository messageRepository,
                            S3Service s3Service,
                            GamificationService gamificationService,
                            SimpMessagingTemplate messagingTemplate,
                            NotificationService notificationService) {
        this.studyGroupRepository = studyGroupRepository;
        this.profileRepository = profileRepository;
        this.messageRepository = messageRepository;
        this.s3Service = s3Service;
        this.gamificationService = gamificationService;
        this.messagingTemplate = messagingTemplate;
        this.notificationService = notificationService;
    }

    public MessageDTO sendImage(Long groupId, String email, MultipartFile file, String caption) throws IOException {
        log.info("sendImage called for groupId={} by email={}", groupId, email);
        Profile sender = profileRepository.findByUserEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Profile not found for: " + email));
        StudyGroup group = studyGroupRepository.findById(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Study group not found: " + groupId));

        boolean member = group.getMembers() != null
                && group.getMembers().stream().anyMatch(p -> p.getId().equals(sender.getId()));
        if (!member) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not a member of this group");
        }
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a photo to send");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Photos can be up to 5 MB");
        }
        String type = file.getContentType() == null ? "" : file.getContentType().toLowerCase();
        String extension = ALLOWED.get(type);
        if (extension == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Send a JPEG, PNG, GIF or WebP image");
        }
        String text = caption == null ? "" : caption.strip();
        if (text.length() > MAX_CAPTION) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Captions can be up to " + MAX_CAPTION + " characters");
        }

        String url = s3Service.uploadChatImage(file, groupId, type, extension);

        Message message = new Message();
        message.setSender(sender);
        message.setStudyGroup(group);
        message.setContent(text);
        message.setImageUrl(url);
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
            log.error("Failed to award points for image from profile {}: {}", sender.getId(), e.getMessage());
        }

        MessageDTO dto = new MessageDTO();
        dto.setStudyGroupId(groupId);
        dto.setSenderName(sender.getName());
        dto.setContent(text);
        dto.setImageUrl(url);
        dto.setSentAt(message.getSentAt());
        messagingTemplate.convertAndSend("/topic/chat/" + groupId, dto);
        return dto;
    }
}
