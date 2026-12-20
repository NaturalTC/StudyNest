package com.github.wsustudygroupapp.service;

import com.github.wsustudygroupapp.model.MeetingSession;
import com.github.wsustudygroupapp.model.Notification;
import com.github.wsustudygroupapp.model.Profile;
import com.github.wsustudygroupapp.repository.MeetingSessionRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

/**
 * Reminds group members about a study session roughly an hour before it starts.
 *
 * Runs every 5 minutes and picks up sessions starting in the next 60 minutes that
 * haven't been reminded yet, so each session is reminded once (again if rescheduled).
 * Every member gets an in-app notification; email is sent only when
 * app.meeting-reminders.email-enabled=true.
 */
@Slf4j
@Service
public class MeetingReminderService {

    static final int LEAD_MINUTES = 60;
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("h:mm a");

    private final MeetingSessionRepository meetingSessionRepository;
    private final NotificationService notificationService;
    private final JavaMailSender mailSender;

    @Value("${app.meeting-reminders.email-enabled:false}")
    private boolean emailEnabled;

    @Value("${spring.mail.from:study.group.westfield@gmail.com}")
    private String mailFrom;

    @Value("${app.frontend-url:http://localhost:5173}")
    private String frontendUrl;

    public MeetingReminderService(MeetingSessionRepository meetingSessionRepository,
                                  NotificationService notificationService,
                                  JavaMailSender mailSender) {
        this.meetingSessionRepository = meetingSessionRepository;
        this.notificationService = notificationService;
        this.mailSender = mailSender;
    }

    @Scheduled(fixedDelayString = "PT5M", initialDelayString = "PT1M")
    @Transactional
    public void sendDueReminders() {
        LocalDateTime now = LocalDateTime.now();
        List<MeetingSession> due = meetingSessionRepository.findDueForReminder(now, now.plusMinutes(LEAD_MINUTES));
        for (MeetingSession session : due) {
            remind(session);
            session.setReminderSent(true);
        }
        if (!due.isEmpty()) {
            meetingSessionRepository.saveAll(due);
            log.info("Sent reminders for {} session(s)", due.size());
        }
    }

    private void remind(MeetingSession session) {
        String group = session.getStudyGroup().getName();
        String where = session.getLocation() == null || session.getLocation().isBlank()
                ? "" : " at " + session.getLocation();
        String message = group + " meets at " + session.getScheduledAt().format(TIME) + where;

        notificationService.notifyGroupMembers(session.getStudyGroup(), message,
                Notification.NotificationType.SESSION_REMINDER, session.getId(), null);

        if (!emailEnabled) return;
        for (Profile member : session.getStudyGroup().getMembers()) {
            if (member.getUser() == null || member.getUser().getEmail() == null) continue;
            try {
                SimpleMailMessage mail = new SimpleMailMessage();
                mail.setFrom(mailFrom);
                mail.setTo(member.getUser().getEmail());
                mail.setSubject("Reminder: " + group + " meets at " + session.getScheduledAt().format(TIME));
                mail.setText("Hi " + member.getName() + ",\n\n"
                        + message + ".\n\n"
                        + "See your meetings: " + frontendUrl + "/meetings\n\n"
                        + "StudyNest");
                mailSender.send(mail);
            } catch (Exception e) {
                // One bad address shouldn't stop the rest
                log.warn("Reminder email failed for profileId={}: {}", member.getId(), e.getMessage());
            }
        }
    }
}
