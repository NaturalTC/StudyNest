package com.github.wsustudygroupapp.service;

import com.github.wsustudygroupapp.dto.MessageDTO;
import com.github.wsustudygroupapp.model.Message;
import com.github.wsustudygroupapp.model.Profile;
import com.github.wsustudygroupapp.model.StudyGroup;
import com.github.wsustudygroupapp.repository.MessageRepository;
import com.github.wsustudygroupapp.repository.ProfileRepository;
import com.github.wsustudygroupapp.repository.StudyGroupRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class ChatImageServiceTest {

    @Mock private StudyGroupRepository studyGroupRepository;
    @Mock private ProfileRepository profileRepository;
    @Mock private MessageRepository messageRepository;
    @Mock private S3Service s3Service;
    @Mock private GamificationService gamificationService;
    @Mock private SimpMessagingTemplate messagingTemplate;
    @Mock private NotificationService notificationService;

    @InjectMocks private ChatImageService chatImageService;

    private static final String EMAIL = "student@westfield.ma.edu";
    private Profile me;
    private StudyGroup group;

    @BeforeEach
    void setup() {
        me = new Profile();
        me.setId(1L);
        me.setName("Jamie");
        group = new StudyGroup();
        group.setId(4L);
        group.setMembers(List.of(me));
        when(profileRepository.findByUserEmail(EMAIL)).thenReturn(Optional.of(me));
        when(studyGroupRepository.findById(4L)).thenReturn(Optional.of(group));
    }

    private MockMultipartFile image(String type, int bytes) {
        return new MockMultipartFile("file", "whiteboard.anything", type, new byte[bytes]);
    }

    @Test
    void uploadsSavesAndBroadcasts() throws Exception {
        when(s3Service.uploadChatImage(any(), eq(4L), eq("image/png"), eq(".png"))).thenReturn("https://s3/img.png");

        MessageDTO dto = chatImageService.sendImage(4L, EMAIL, image("image/png", 100), "  board from today  ");

        assertEquals("https://s3/img.png", dto.getImageUrl());
        assertEquals("board from today", dto.getContent());
        assertEquals("Jamie", dto.getSenderName());

        ArgumentCaptor<Message> saved = ArgumentCaptor.forClass(Message.class);
        verify(messageRepository).save(saved.capture());
        assertEquals("https://s3/img.png", saved.getValue().getImageUrl());
        assertSame(me, saved.getValue().getSender());
        verify(messagingTemplate).convertAndSend("/topic/chat/4", dto);
        verify(gamificationService).awardPoints(1L, 1);
    }

    @Test
    void storesUnderAllowlistedTypeNotFilename() throws Exception {
        when(s3Service.uploadChatImage(any(), anyLong(), anyString(), anyString())).thenReturn("u");
        chatImageService.sendImage(4L, EMAIL, image("IMAGE/JPEG", 10), null);
        verify(s3Service).uploadChatImage(any(), eq(4L), eq("image/jpeg"), eq(".jpg"));
    }

    @Test
    void rejectsNonImages() {
        assertThrows(ResponseStatusException.class,
                () -> chatImageService.sendImage(4L, EMAIL, image("text/html", 10), null));
        verifyNoInteractions(s3Service);
    }

    @Test
    void rejectsLargeFiles() {
        assertThrows(ResponseStatusException.class,
                () -> chatImageService.sendImage(4L, EMAIL, image("image/png", (int) ChatImageService.MAX_BYTES + 1), null));
        verifyNoInteractions(s3Service);
    }

    @Test
    void rejectsNonMembers() {
        Profile other = new Profile();
        other.setId(99L);
        group.setMembers(List.of(other));
        assertThrows(ResponseStatusException.class,
                () -> chatImageService.sendImage(4L, EMAIL, image("image/png", 10), null));
        verifyNoInteractions(s3Service);
        verify(messageRepository, never()).save(any());
    }

    @Test
    void captionMentionsAreNotified() throws Exception {
        when(s3Service.uploadChatImage(any(), anyLong(), anyString(), anyString())).thenReturn("u");

        chatImageService.sendImage(4L, EMAIL, image("image/png", 10), "@everyone look at this");

        verify(notificationService).notifyMentions(group, me, "@everyone look at this");
    }
}
