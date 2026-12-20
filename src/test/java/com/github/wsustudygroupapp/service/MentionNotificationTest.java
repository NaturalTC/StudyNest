package com.github.wsustudygroupapp.service;

import com.github.wsustudygroupapp.dto.NotificationResponse;
import com.github.wsustudygroupapp.model.Notification;
import com.github.wsustudygroupapp.model.Notification.NotificationType;
import com.github.wsustudygroupapp.model.Profile;
import com.github.wsustudygroupapp.model.StudyGroup;
import com.github.wsustudygroupapp.repository.NotificationRepository;
import com.github.wsustudygroupapp.repository.ProfileRepository;
import com.github.wsustudygroupapp.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MentionNotificationTest {

    @Mock private NotificationRepository notificationRepository;
    @Mock private ProfileRepository profileRepository;
    @Mock private UserRepository userRepository;
    @Mock private SimpMessagingTemplate messagingTemplate;
    @InjectMocks private NotificationService notificationService;

    private Profile jamie;
    private Profile sam;
    private Profile samantha;
    private Profile alex;
    private StudyGroup group;

    private static Profile profile(long id, String name) {
        Profile p = new Profile();
        p.setId(id);
        p.setName(name);
        return p;
    }

    @BeforeEach
    void setUp() {
        jamie = profile(1L, "Jamie Chen");
        sam = profile(2L, "Sam");
        samantha = profile(3L, "Samantha Lee");
        alex = profile(4L, "Alex Rivera");
        group = new StudyGroup();
        group.setId(10L);
        group.setName("Calc II Study Group");
        group.setMembers(List.of(jamie, sam, samantha, alex));
    }

    /** Recipients of every MENTION notification saved, in order. */
    private List<Profile> savedRecipients() {
        ArgumentCaptor<Notification> captor = ArgumentCaptor.forClass(Notification.class);
        verify(notificationRepository, atLeast(0)).save(captor.capture());
        return captor.getAllValues().stream().map(Notification::getRecipient).toList();
    }

    @Test
    void singleMention_notifiesThatMemberWithGroupLink() {
        notificationService.notifyMentions(group, jamie, "@Alex Rivera can you share the notes?");

        ArgumentCaptor<Notification> captor = ArgumentCaptor.forClass(Notification.class);
        verify(notificationRepository).save(captor.capture());
        Notification n = captor.getValue();
        assertSame(alex, n.getRecipient());
        assertEquals(NotificationType.MENTION, n.getType());
        assertEquals("Jamie Chen mentioned you in Calc II Study Group", n.getMessage());
        assertEquals(10L, n.getRelatedEntityId());
        assertFalse(n.isRead());
        verify(messagingTemplate).convertAndSend(eq("/topic/notifications/4"), any(NotificationResponse.class));
    }

    @Test
    void multipleMentions_notifyEachMember() {
        notificationService.notifyMentions(group, jamie, "@Sam and @Alex Rivera, meet at 3?");

        assertEquals(List.of(sam, alex), savedRecipients());
    }

    @Test
    void everyone_notifiesAllMembersExceptSender() {
        notificationService.notifyMentions(group, jamie, "@everyone exam moved to Friday");

        assertEquals(List.of(sam, samantha, alex), savedRecipients());
        verify(messagingTemplate, never()).convertAndSend(eq("/topic/notifications/1"), any(NotificationResponse.class));
    }

    @Test
    void senderMentioningThemselves_isNotNotified() {
        notificationService.notifyMentions(group, jamie, "note to self @Jamie Chen");

        verifyNoInteractions(notificationRepository, messagingTemplate);
    }

    @Test
    void nameThatPrefixesAnother_picksTheLongerName() {
        notificationService.notifyMentions(group, jamie, "thanks @Samantha Lee!");

        assertEquals(List.of(samantha), savedRecipients());
    }

    @Test
    void mentionsMatchIgnoringCase() {
        notificationService.notifyMentions(group, jamie, "@alex rivera and @SAM");

        assertEquals(List.of(alex, sam), savedRecipients());
    }

    @Test
    void nonMemberNames_areIgnored() {
        notificationService.notifyMentions(group, jamie, "@Taylor Brooks isn't in this group");

        verifyNoInteractions(notificationRepository, messagingTemplate);
    }

    @Test
    void onlyOneNotificationPerRecipientPerMessage() {
        notificationService.notifyMentions(group, jamie, "@Sam @sam @everyone @Sam");

        assertEquals(List.of(sam, samantha, alex), savedRecipients());
        verify(notificationRepository, times(1)).save(argThat(n -> n.getRecipient() == sam));
    }

    @Test
    void noMentions_doesNothing() {
        notificationService.notifyMentions(group, jamie, "plain old message");

        verifyNoInteractions(notificationRepository, messagingTemplate);
    }
}
