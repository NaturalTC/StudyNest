package com.github.wsustudygroupapp.service;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/*
    In-memory throttle for the endpoints that send email (register, resend-verification,
    forgot-password), so they can't be used to flood a student's inbox.

    Two independent limits:
    - Per email address and kind: at most MAX_EMAILS_PER_KIND per EMAIL_WINDOW, and at least
      EMAIL_COOLDOWN between two of the same kind. Callers silently skip the send when this says
      no — answering 429 would reveal that the account exists.
    - Per client IP across all three endpoints: at most MAX_IP_REQUESTS per IP_WINDOW → 429.
      Not tied to an account, so it's safe to tell the caller.

    Per-instance only (no shared store), same as LoginAttemptService.
 */
@Service
public class EmailRateLimiter {

    public enum Kind { PASSWORD_RESET, VERIFICATION }

    static final int MAX_EMAILS_PER_KIND = 3;
    static final Duration EMAIL_WINDOW = Duration.ofHours(1);
    static final Duration EMAIL_COOLDOWN = Duration.ofSeconds(60);

    static final int MAX_IP_REQUESTS = 20;
    static final Duration IP_WINDOW = Duration.ofMinutes(10);

    static final String TOO_MANY_REQUESTS = "Too many requests. Try again in a few minutes.";

    // Once a map gets this big we sweep out stale entries so random-email/IP spraying can't grow it forever
    static final int PURGE_THRESHOLD = 10_000;

    private final Clock clock;
    private final boolean trustForwardedFor;
    private final boolean ipLimitEnabled;
    private final Map<String, Deque<Instant>> emailSends = new ConcurrentHashMap<>();
    private final Map<String, Deque<Instant>> ipRequests = new ConcurrentHashMap<>();

    /*
        The per-IP limit is off unless app.ip-rate-limit.enabled=true. In production the API sits
        behind CloudFront, so getRemoteAddr() is a CloudFront edge address shared by many students;
        limiting on it would throttle everyone together. Only turn it on once the real client
        address is known (see app.trust-forwarded-for).
     */
    @Autowired
    public EmailRateLimiter(@Value("${app.trust-forwarded-for:false}") boolean trustForwardedFor,
                            @Value("${app.ip-rate-limit.enabled:false}") boolean ipLimitEnabled) {
        this(Clock.systemUTC(), trustForwardedFor, ipLimitEnabled);
    }

    // Tests pass a fixed/mutable clock
    EmailRateLimiter(Clock clock, boolean trustForwardedFor) {
        this(clock, trustForwardedFor, true);
    }

    EmailRateLimiter(Clock clock, boolean trustForwardedFor, boolean ipLimitEnabled) {
        this.clock = clock;
        this.trustForwardedFor = trustForwardedFor;
        this.ipLimitEnabled = ipLimitEnabled;
    }

    /*
        Returns true (and counts the send) if an email of this kind may go to this address now.
        False means the caller should skip sending but answer exactly as if it had sent.
     */
    public boolean tryAcquireEmail(Kind kind, String email) {
        String address = LoginAttemptService.normalize(email);
        if (address == null) return false;
        if (emailSends.size() > PURGE_THRESHOLD) purgeStale(emailSends, EMAIL_WINDOW);
        return tryRecord(emailSends, kind.name() + ":" + address, MAX_EMAILS_PER_KIND, EMAIL_WINDOW, EMAIL_COOLDOWN);
    }

    /*
        Counts one request from this client against the IP limit; throws 429 once it's exceeded.
        Rejected requests aren't counted, so the client gets back in as old requests age out.
     */
    public void checkIp(HttpServletRequest request) {
        if (!ipLimitEnabled) return;
        String ip = clientIp(request);
        if (ip == null) return;
        if (ipRequests.size() > PURGE_THRESHOLD) purgeStale(ipRequests, IP_WINDOW);
        if (!tryRecord(ipRequests, ip, MAX_IP_REQUESTS, IP_WINDOW, Duration.ZERO)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, TOO_MANY_REQUESTS);
        }
    }

    /*
        The caller's address. X-Forwarded-For is client-controlled, so it's only honored when
        app.trust-forwarded-for=true (i.e. we're behind a proxy that sets it); then the first
        entry is the original client.
     */
    String clientIp(HttpServletRequest request) {
        if (trustForwardedFor) {
            String forwarded = request.getHeader("X-Forwarded-For");
            if (forwarded != null) {
                String first = forwarded.split(",", 2)[0].trim();
                if (!first.isEmpty()) return first;
            }
        }
        String remote = request.getRemoteAddr();
        return remote == null || remote.isBlank() ? null : remote;
    }

    int trackedEntries() {
        return emailSends.size() + ipRequests.size();
    }

    // compute() runs atomically per key, so a concurrent purge can't drop a send we just counted
    private boolean tryRecord(Map<String, Deque<Instant>> map, String key, int max, Duration window, Duration cooldown) {
        Instant now = clock.instant();
        Instant cutoff = now.minus(window);
        boolean[] allowed = {false};
        map.compute(key, (k, times) -> {
            if (times == null) times = new ArrayDeque<>();
            while (!times.isEmpty() && !times.peekFirst().isAfter(cutoff)) {
                times.pollFirst();
            }
            Instant last = times.peekLast();
            boolean coolingDown = last != null && now.isBefore(last.plus(cooldown));
            if (times.size() < max && !coolingDown) {
                times.addLast(now);
                allowed[0] = true;
            }
            return times.isEmpty() ? null : times;
        });
        return allowed[0];
    }

    private void purgeStale(Map<String, Deque<Instant>> map, Duration window) {
        Instant cutoff = clock.instant().minus(window);
        for (String key : map.keySet()) {
            map.computeIfPresent(key, (k, times) -> {
                Instant last = times.peekLast();
                return last == null || !last.isAfter(cutoff) ? null : times;
            });
        }
    }
}
