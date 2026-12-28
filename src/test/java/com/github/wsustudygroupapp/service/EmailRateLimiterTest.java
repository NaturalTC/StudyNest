package com.github.wsustudygroupapp.service;

import com.github.wsustudygroupapp.service.EmailRateLimiter.Kind;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.*;

class EmailRateLimiterTest {

    private static final String EMAIL = "test@westfield.ma.edu";

    private MutableClock clock;
    private EmailRateLimiter limiter;

    @BeforeEach
    void setUp() {
        clock = new MutableClock(Instant.parse("2026-01-01T12:00:00Z"));
        limiter = new EmailRateLimiter(clock, false);
    }

    private MockHttpServletRequest fromIp(String ip) {
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.setRemoteAddr(ip);
        return req;
    }

    // ── per-email limits ──────────────────────────────────────────────────────

    @Test
    void threePerHourPerKind_fourthRefused() {
        for (int i = 0; i < 3; i++) {
            assertTrue(limiter.tryAcquireEmail(Kind.PASSWORD_RESET, EMAIL), "send " + (i + 1));
            clock.advance(Duration.ofMinutes(5));
        }
        assertFalse(limiter.tryAcquireEmail(Kind.PASSWORD_RESET, EMAIL));
    }

    @Test
    void kindsAreCountedSeparately() {
        for (int i = 0; i < 3; i++) {
            assertTrue(limiter.tryAcquireEmail(Kind.PASSWORD_RESET, EMAIL));
            clock.advance(Duration.ofMinutes(5));
        }
        for (int i = 0; i < 3; i++) {
            assertTrue(limiter.tryAcquireEmail(Kind.VERIFICATION, EMAIL));
            clock.advance(Duration.ofMinutes(5));
        }
        assertFalse(limiter.tryAcquireEmail(Kind.PASSWORD_RESET, EMAIL));
        assertFalse(limiter.tryAcquireEmail(Kind.VERIFICATION, EMAIL));
    }

    @Test
    void addressesAreCountedSeparately() {
        for (int i = 0; i < 3; i++) {
            limiter.tryAcquireEmail(Kind.PASSWORD_RESET, EMAIL);
            clock.advance(Duration.ofMinutes(5));
        }
        assertTrue(limiter.tryAcquireEmail(Kind.PASSWORD_RESET, "other@westfield.ma.edu"));
    }

    @Test
    void sixtySecondCooldownBetweenSameKind() {
        assertTrue(limiter.tryAcquireEmail(Kind.VERIFICATION, EMAIL));
        clock.advance(Duration.ofSeconds(59));
        assertFalse(limiter.tryAcquireEmail(Kind.VERIFICATION, EMAIL));
        clock.advance(Duration.ofSeconds(1));
        assertTrue(limiter.tryAcquireEmail(Kind.VERIFICATION, EMAIL));
    }

    @Test
    void refusedAttemptsDontCountTowardTheLimit() {
        assertTrue(limiter.tryAcquireEmail(Kind.VERIFICATION, EMAIL));
        for (int i = 0; i < 10; i++) {
            assertFalse(limiter.tryAcquireEmail(Kind.VERIFICATION, EMAIL)); // cooldown
        }
        clock.advance(Duration.ofSeconds(60));
        assertTrue(limiter.tryAcquireEmail(Kind.VERIFICATION, EMAIL));
    }

    @Test
    void windowSlides_oldestSendAgesOutAfterAnHour() {
        Instant first = clock.instant();
        for (int i = 0; i < 3; i++) {
            assertTrue(limiter.tryAcquireEmail(Kind.PASSWORD_RESET, EMAIL));
            clock.advance(Duration.ofMinutes(10));
        }
        assertFalse(limiter.tryAcquireEmail(Kind.PASSWORD_RESET, EMAIL));

        // just before the first send is an hour old — still full
        clock.advance(Duration.between(clock.instant(), first.plus(Duration.ofHours(1))).minusSeconds(1));
        assertFalse(limiter.tryAcquireEmail(Kind.PASSWORD_RESET, EMAIL));
        clock.advance(Duration.ofSeconds(1));
        assertTrue(limiter.tryAcquireEmail(Kind.PASSWORD_RESET, EMAIL));
        assertFalse(limiter.tryAcquireEmail(Kind.PASSWORD_RESET, EMAIL));
    }

    @Test
    void fullResetAfterAnHour() {
        for (int i = 0; i < 3; i++) {
            limiter.tryAcquireEmail(Kind.PASSWORD_RESET, EMAIL);
            clock.advance(Duration.ofMinutes(1));
        }
        clock.advance(Duration.ofHours(1));
        for (int i = 0; i < 3; i++) {
            assertTrue(limiter.tryAcquireEmail(Kind.PASSWORD_RESET, EMAIL));
            clock.advance(Duration.ofMinutes(1));
        }
    }

    @Test
    void emailIsTrimmedAndLowercased() {
        assertTrue(limiter.tryAcquireEmail(Kind.PASSWORD_RESET, "  Test@Westfield.MA.EDU "));
        clock.advance(Duration.ofMinutes(5));
        assertTrue(limiter.tryAcquireEmail(Kind.PASSWORD_RESET, "TEST@westfield.ma.edu"));
        clock.advance(Duration.ofMinutes(5));
        assertTrue(limiter.tryAcquireEmail(Kind.PASSWORD_RESET, EMAIL));
        clock.advance(Duration.ofMinutes(5));
        assertFalse(limiter.tryAcquireEmail(Kind.PASSWORD_RESET, "test@WESTFIELD.ma.edu\t"));
    }

    @Test
    void nullOrBlankEmail_refused() {
        assertFalse(limiter.tryAcquireEmail(Kind.PASSWORD_RESET, null));
        assertFalse(limiter.tryAcquireEmail(Kind.PASSWORD_RESET, "   "));
        assertEquals(0, limiter.trackedEntries());
    }

    @Test
    void staleEntriesSweptOncePastThreshold() {
        for (int i = 0; i <= EmailRateLimiter.PURGE_THRESHOLD; i++) {
            limiter.tryAcquireEmail(Kind.PASSWORD_RESET, "user" + i + "@westfield.ma.edu");
        }
        assertEquals(EmailRateLimiter.PURGE_THRESHOLD + 1, limiter.trackedEntries());

        clock.advance(Duration.ofHours(1).plusSeconds(1));
        limiter.tryAcquireEmail(Kind.PASSWORD_RESET, "fresh@westfield.ma.edu");
        assertEquals(1, limiter.trackedEntries());
    }

    @Test
    void sweepKeepsEntriesStillInsideTheWindow() {
        assertTrue(limiter.tryAcquireEmail(Kind.PASSWORD_RESET, EMAIL));
        clock.advance(Duration.ofMinutes(30));
        for (int i = 0; i <= EmailRateLimiter.PURGE_THRESHOLD; i++) {
            limiter.tryAcquireEmail(Kind.PASSWORD_RESET, "user" + i + "@westfield.ma.edu");
        }
        clock.advance(Duration.ofMinutes(31)); // EMAIL's send is 61 min old, the rest 31 min
        limiter.tryAcquireEmail(Kind.PASSWORD_RESET, "fresh@westfield.ma.edu");
        assertEquals(EmailRateLimiter.PURGE_THRESHOLD + 2, limiter.trackedEntries());
    }

    // ── per-IP limit ──────────────────────────────────────────────────────────

    @Test
    void ipLimit_twentyPerTenMinutes_thenTooManyRequests() {
        for (int i = 0; i < 20; i++) {
            assertDoesNotThrow(() -> limiter.checkIp(fromIp("10.0.0.1")));
        }
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> limiter.checkIp(fromIp("10.0.0.1")));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, ex.getStatusCode());
        assertEquals("Too many requests. Try again in a few minutes.", ex.getReason());

        // other clients unaffected
        assertDoesNotThrow(() -> limiter.checkIp(fromIp("10.0.0.2")));
    }

    @Test
    void ipLimit_resetsAfterTenMinutes() {
        for (int i = 0; i < 20; i++) limiter.checkIp(fromIp("10.0.0.1"));
        assertThrows(ResponseStatusException.class, () -> limiter.checkIp(fromIp("10.0.0.1")));
        clock.advance(Duration.ofMinutes(10));
        assertDoesNotThrow(() -> limiter.checkIp(fromIp("10.0.0.1")));
    }

    @Test
    void forwardedFor_ignoredByDefault() {
        MockHttpServletRequest req = fromIp("10.0.0.1");
        req.addHeader("X-Forwarded-For", "203.0.113.7");
        assertEquals("10.0.0.1", limiter.clientIp(req));

        // rotating a spoofed header doesn't dodge the limit
        for (int i = 0; i < 20; i++) {
            MockHttpServletRequest r = fromIp("10.0.0.1");
            r.addHeader("X-Forwarded-For", "203.0.113." + i);
            limiter.checkIp(r);
        }
        MockHttpServletRequest last = fromIp("10.0.0.1");
        last.addHeader("X-Forwarded-For", "198.51.100.1");
        assertThrows(ResponseStatusException.class, () -> limiter.checkIp(last));
    }

    @Test
    void forwardedFor_usedWhenTrusted_firstAddressWins() {
        EmailRateLimiter trusting = new EmailRateLimiter(clock, true);
        MockHttpServletRequest req = fromIp("10.0.0.1");
        req.addHeader("X-Forwarded-For", " 203.0.113.7 , 10.0.0.5, 10.0.0.1");
        assertEquals("203.0.113.7", trusting.clientIp(req));

        // clients behind the same proxy are limited separately
        for (int i = 0; i < 20; i++) trusting.checkIp(req);
        assertThrows(ResponseStatusException.class, () -> trusting.checkIp(req));
        MockHttpServletRequest other = fromIp("10.0.0.1");
        other.addHeader("X-Forwarded-For", "198.51.100.1");
        assertDoesNotThrow(() -> trusting.checkIp(other));
    }

    @Test
    void forwardedFor_trustedButMissingOrBlank_fallsBackToRemoteAddr() {
        EmailRateLimiter trusting = new EmailRateLimiter(clock, true);
        assertEquals("10.0.0.1", trusting.clientIp(fromIp("10.0.0.1")));
        MockHttpServletRequest blank = fromIp("10.0.0.1");
        blank.addHeader("X-Forwarded-For", "  ");
        assertEquals("10.0.0.1", trusting.clientIp(blank));
    }

    @Test
    void ipLimitOffMeansNoRequestIsEverRefused() {
        EmailRateLimiter off = new EmailRateLimiter(clock, false, false);
        org.springframework.mock.web.MockHttpServletRequest req = new org.springframework.mock.web.MockHttpServletRequest();
        req.setRemoteAddr("130.176.1.1"); // one CloudFront edge address for everybody
        for (int i = 0; i < 500; i++) off.checkIp(req);
    }
}
