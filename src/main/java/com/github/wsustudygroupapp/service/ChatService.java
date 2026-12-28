package com.github.wsustudygroupapp.service;

import com.github.wsustudygroupapp.dto.MessageDTO;
import com.github.wsustudygroupapp.model.Message;
import com.github.wsustudygroupapp.model.Profile;
import com.github.wsustudygroupapp.model.StudyGroup;
import com.github.wsustudygroupapp.repository.MessageRepository;
import com.github.wsustudygroupapp.repository.ProfileRepository;
import com.github.wsustudygroupapp.repository.StudyGroupRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

// TODO: Brian — handles saving messages and loading chat history
// getHistory() → load all past messages for a group when a student opens the chat
// saveMessage() → persist an incoming WebSocket message to the database

@Slf4j
@Service
public class ChatService {

    private final MessageRepository messageRepository;
    private final StudyGroupRepository studyGroupRepository;
    private final ProfileRepository profileRepository;
    private final GamificationService gamificationService;
    private final NotificationService notificationService;
    private final ActiveDmTracker activeDmTracker;

    public ChatService(MessageRepository messageRepository,
                       StudyGroupRepository studyGroupRepository,
                       ProfileRepository profileRepository,
                       GamificationService gamificationService,
                       NotificationService notificationService,
                       ActiveDmTracker activeDmTracker) {
        this.messageRepository = messageRepository;
        this.studyGroupRepository = studyGroupRepository;
        this.profileRepository = profileRepository;
        this.gamificationService = gamificationService;
        this.notificationService = notificationService;
        this.activeDmTracker = activeDmTracker;
    }

    // TODO: return messageRepository.findByStudyGroupIdOrderBySentAtAsc(groupId)
    public List<Message> getHistory(Long groupId)
    {
        log.info("getHistory called for groupId={}", groupId);
        return messageRepository.findByStudyGroupIdOrderBySentAtAsc(groupId);
    }

    // TODO: find the StudyGroup by dto.getStudyGroupId()
    // TODO: find the Profile by looking up sender by name or ID
    // TODO: build a new Message with content, sender, studyGroup, sentAt = now
    // TODO: save the message to the database
    // TODO: return the saved message
    public Message saveSystemMessage(Long groupId, String senderName, String content, LocalDateTime sentAt) {
        Message msg = new Message();
        msg.setStudyGroup(studyGroupRepository.getReferenceById(groupId));
        msg.setSenderName(senderName);
        msg.setContent(content);
        msg.setSentAt(sentAt);
        return messageRepository.save(msg);
    }

    public Message saveMessage(MessageDTO dto) {
        log.info("saveMessage called from senderName={}", dto.getSenderName());
        Profile sender = profileRepository.findByName(dto.getSenderName())
                .orElseThrow(() -> new RuntimeException("Could not find profile"));

        Message savedMessage = new Message();
        savedMessage.setSender(sender);
        savedMessage.setContent(dto.getContent());
        savedMessage.setSentAt(dto.getSentAt());

        if (dto.getDmRoomId() != null) {
            savedMessage.setDmRoomId(dto.getDmRoomId());
            notifyDmRecipient(dto.getDmRoomId(), sender);
        } else {
            savedMessage.setStudyGroup(studyGroupRepository.getReferenceById(dto.getStudyGroupId()));
        }

        messageRepository.save(savedMessage);

        try {
            gamificationService.awardPoints(sender.getId(), 1);
        } catch (Exception e) {
            log.error("Failed to award points for message from profile {}: {}", sender.getId(), e.getMessage());
        }

        return savedMessage;
    }

    /**
     * Saves a message from the authenticated WebSocket user. The sender comes from the
     * token's email, never from the client, and the DTO's senderName is overwritten
     * so the broadcast shows the real name.
     */
    public Message saveMessageFrom(String email, MessageDTO dto) {
        Profile sender = profileRepository.findByUserEmail(email)
                .orElseThrow(() -> new RuntimeException("Could not find profile"));
        dto.setSenderName(sender.getName());

        Message saved = new Message();
        saved.setSender(sender);
        saved.setContent(dto.getContent());
        saved.setSentAt(dto.getSentAt());
        if (dto.getDmRoomId() != null) {
            saved.setDmRoomId(dto.getDmRoomId());
            notifyDmRecipient(dto.getDmRoomId(), sender);
        } else {
            saved.setStudyGroup(studyGroupRepository.getReferenceById(dto.getStudyGroupId()));
        }
        messageRepository.save(saved);
        if (dto.getDmRoomId() == null) notifyMentions(dto.getStudyGroupId(), sender, dto.getContent());

        try {
            gamificationService.awardPoints(sender.getId(), 1);
        } catch (Exception e) {
            log.error("Failed to award points for message from profile {}: {}", sender.getId(), e.getMessage());
        }
        return saved;
    }

    public List<Message> getDmHistory(String dmRoomId) {
        log.info("getDmHistory called for dmRoomId={}", dmRoomId);
        return messageRepository.findByDmRoomIdOrderBySentAtAsc(dmRoomId);
    }

    // Notifies members @mentioned in a group message; never blocks the message itself
    private void notifyMentions(Long groupId, Profile sender, String content) {
        if (groupId == null || content == null || content.indexOf('@') < 0) return;
        try {
            studyGroupRepository.findById(groupId)
                    .ifPresent(group -> notificationService.notifyMentions(group, sender, content));
        } catch (Exception e) {
            log.error("Failed to send mention notifications for group {}: {}", groupId, e.getMessage());
        }
    }

    // Parses the two profile IDs from "dm-{id1}-{id2}" and notifies whichever isn't the sender.
    private void notifyDmRecipient(String dmRoomId, Profile sender) {
        try {
            String[] parts = dmRoomId.split("-");
            long idA = Long.parseLong(parts[1]);
            long idB = Long.parseLong(parts[2]);
            long recipientId = sender.getId().equals(idA) ? idB : idA;
            if (activeDmTracker.isActive(recipientId, dmRoomId)) return;
            Optional<Profile> recipient = profileRepository.findById(recipientId);
            recipient.ifPresent(r -> notificationService.notifyDirectMessage(r, sender));
        } catch (Exception e) {
            log.error("Failed to send DM notification for room {}: {}", dmRoomId, e.getMessage());
        }
    }
}
