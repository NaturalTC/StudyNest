package com.github.wsustudygroupapp.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.*;

class LoginAttemptServiceTest {

    private static final String EMAIL = "test@westfield.ma.edu";

    private MutableClock clock;
    private LoginAttemptService service;

    @BeforeEach
    void setUp() {
        clock = new MutableClock(Instant.parse("2026-01-01T12:00:00Z"));
        service = new LoginAttemptService(clock);
    }

    private void failTimes(int times) {
        for (int i = 0; i < times; i++) service.recordFailure(EMAIL);
    }

    @Test
    void newEmail_notBlocked() {
        assertFalse(service.isBlocked(EMAIL));
    }

    @Test
    void fourFailures_notBlocked() {
        failTimes(4);
        assertFalse(service.isBlocked(EMAIL));
    }

    @Test
    void fiveFailures_blocked() {
        failTimes(5);
        assertTrue(service.isBlocked(EMAIL));
    }

    @Test
    void lockLastsFifteenMinutes() {
        failTimes(5);
        clock.advance(Duration.ofMinutes(14).plusSeconds(59));
        assertTrue(service.isBlocked(EMAIL));
        clock.advance(Duration.ofSeconds(1));
        assertFalse(service.isBlocked(EMAIL));
    }

    @Test
    void afterLockExpires_counterStartsFresh() {
        failTimes(5);
        clock.advance(Duration.ofMinutes(15));
        assertFalse(service.isBlocked(EMAIL));
        failTimes(4);
        assertFalse(service.isBlocked(EMAIL));
        failTimes(1);
        assertTrue(service.isBlocked(EMAIL));
    }

    @Test
    void failuresOutsideWindow_dontCount() {
        failTimes(4);
        clock.advance(Duration.ofMinutes(15).plusSeconds(1));
        failTimes(1);
        assertFalse(service.isBlocked(EMAIL));
    }

    @Test
    void failuresSpreadInsideWindow_count() {
        for (int i = 0; i < 5; i++) {
            service.recordFailure(EMAIL);
            clock.advance(Duration.ofMinutes(3));
        }
        assertTrue(service.isBlocked(EMAIL));
    }

    @Test
    void success_clearsCounter() {
        failTimes(4);
        service.recordSuccess(EMAIL);
        failTimes(4);
        assertFalse(service.isBlocked(EMAIL));
    }

    @Test
    void emailIsNormalized_trimAndCase() {
        service.recordFailure("Test@Westfield.MA.edu");
        service.recordFailure("  test@westfield.ma.edu ");
        service.recordFailure("TEST@WESTFIELD.MA.EDU");
        service.recordFailure(EMAIL);
        service.recordFailure("test@westfield.ma.edu\t");
        assertTrue(service.isBlocked(" TeSt@westfield.ma.edu"));
    }

    @Test
    void differentEmails_trackedSeparately() {
        failTimes(5);
        assertFalse(service.isBlocked("other@westfield.ma.edu"));
    }

    @Test
    void nullOrBlankEmail_ignored() {
        for (int i = 0; i < 10; i++) {
            service.recordFailure(null);
            service.recordFailure("   ");
        }
        assertFalse(service.isBlocked(null));
        assertFalse(service.isBlocked("  "));
        assertEquals(0, service.trackedEmails());
    }

    @Test
    void defaultConstructor_usesSystemClock() {
        LoginAttemptService real = new LoginAttemptService();
        for (int i = 0; i < 5; i++) real.recordFailure(EMAIL);
        assertTrue(real.isBlocked(EMAIL));
    }
}
