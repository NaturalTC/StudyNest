package com.github.wsustudygroupapp.service;

import com.github.wsustudygroupapp.model.MeetingSession;
import com.github.wsustudygroupapp.model.Notification;
import com.github.wsustudygroupapp.model.Profile;
import com.github.wsustudygroupapp.model.StudyGroup;
import com.github.wsustudygroupapp.model.User;
import com.github.wsustudygroupapp.repository.MeetingSessionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class MeetingReminderServiceTest {

    @Mock private MeetingSessionRepository meetingSessionRepository;
    @Mock private NotificationService notificationService;
    @Mock private JavaMailSender mailSender;

    @InjectMocks private MeetingReminderService reminderService;

    private MeetingSession session;
    private StudyGroup group;

    @BeforeEach
    void setup() {
        User u1 = new User(); u1.setEmail("a@westfield.ma.edu");
        User u2 = new User(); u2.setEmail("b@westfield.ma.edu");
        Profile p1 = new Profile(); p1.setId(1L); p1.setName("Ann"); p1.setUser(u1);
        Profile p2 = new Profile(); p2.setId(2L); p2.setName("Ben"); p2.setUser(u2);

        group = new StudyGroup();
        group.setId(4L);
        group.setName("Calc crew");
        group.setMembers(List.of(p1, p2));

        session = new MeetingSession();
        session.setId(9L);
        session.setStudyGroup(group);
        session.setScheduledAt(LocalDateTime.now().plusMinutes(40).withHour(16).withMinute(0));
        session.setLocation("Ely Library 204");
    }

    @Test
    void sendsInAppReminderOnceAndMarksSent() {
        when(meetingSessionRepository.findDueForReminder(any(), any())).thenReturn(List.of(session));

        reminderService.sendDueReminders();

        ArgumentCaptor<String> msg = ArgumentCaptor.forClass(String.class);
        verify(notificationService).notifyGroupMembers(eq(group), msg.capture(),
                eq(Notification.NotificationType.SESSION_REMINDER), eq(9L), isNull());
        assertEquals("Calc crew meets at 4:00 PM at Ely Library 204", msg.getValue());
        assertTrue(session.getReminderSent());
        verify(meetingSessionRepository).saveAll(List.of(session));
    }

    @Test
    void looksAheadOneHour() {
        ArgumentCaptor<LocalDateTime> from = ArgumentCaptor.forClass(LocalDateTime.class);
        ArgumentCaptor<LocalDateTime> to = ArgumentCaptor.forClass(LocalDateTime.class);
        when(meetingSessionRepository.findDueForReminder(from.capture(), to.capture())).thenReturn(List.of());

        reminderService.sendDueReminders();

        assertEquals(Duration.ofMinutes(MeetingReminderService.LEAD_MINUTES), Duration.between(from.getValue(), to.getValue()));
        verify(meetingSessionRepository, never()).saveAll(any());
    }

    @Test
    void doesNotEmailWhenDisabled() {
        when(meetingSessionRepository.findDueForReminder(any(), any())).thenReturn(List.of(session));

        reminderService.sendDueReminders();

        verifyNoInteractions(mailSender);
    }

    @Test
    void emailsEveryMemberWhenEnabled() {
        ReflectionTestUtils.setField(reminderService, "emailEnabled", true);
        ReflectionTestUtils.setField(reminderService, "mailFrom", "noreply@test");
        ReflectionTestUtils.setField(reminderService, "frontendUrl", "http://app");
        when(meetingSessionRepository.findDueForReminder(any(), any())).thenReturn(List.of(session));

        reminderService.sendDueReminders();

        ArgumentCaptor<SimpleMailMessage> mail = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mailSender, times(2)).send(mail.capture());
        assertEquals("a@westfield.ma.edu", mail.getAllValues().get(0).getTo()[0]);
        assertEquals("b@westfield.ma.edu", mail.getAllValues().get(1).getTo()[0]);
    }

    @Test
    void oneFailedEmailDoesNotStopTheRest() {
        ReflectionTestUtils.setField(reminderService, "emailEnabled", true);
        when(meetingSessionRepository.findDueForReminder(any(), any())).thenReturn(List.of(session));
        doThrow(new RuntimeException("smtp down")).doNothing().when(mailSender).send(any(SimpleMailMessage.class));

        reminderService.sendDueReminders();

        verify(mailSender, times(2)).send(any(SimpleMailMessage.class));
        assertTrue(session.getReminderSent());
    }
}
