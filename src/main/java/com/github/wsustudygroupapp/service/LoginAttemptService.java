package com.github.wsustudygroupapp.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/*
    In-memory brute-force guard for POST /auth/login.
    After MAX_FAILURES failed attempts for the same email inside WINDOW, that email is locked
    for LOCKOUT. A successful login clears the counter. Per-instance only (no shared store),
    which is fine for a single backend node.
 */
@Service
public class LoginAttemptService {

    static final int MAX_FAILURES = 5;
    static final Duration WINDOW = Duration.ofMinutes(15);
    static final Duration LOCKOUT = Duration.ofMinutes(15);

    // Once the map gets this big we sweep out stale entries so random-email spraying can't grow it forever
    private static final int PURGE_THRESHOLD = 10_000;

    private final Clock clock;
    private final Map<String, Attempts> attempts = new ConcurrentHashMap<>();

    @Autowired
    public LoginAttemptService() {
        this(Clock.systemUTC());
    }

    // Tests pass a fixed/mutable clock
    LoginAttemptService(Clock clock) {
        this.clock = clock;
    }

    public boolean isBlocked(String email) {
        String key = normalize(email);
        if (key == null) return false;
        Attempts a = attempts.get(key);
        if (a == null) return false;
        synchronized (a) {
            Instant now = clock.instant();
            if (a.lockedUntil != null) {
                if (now.isBefore(a.lockedUntil)) return true;
                // lock expired — start fresh (reset in place so a concurrent recordFailure isn't lost)
                a.lockedUntil = null;
                a.failures.clear();
            }
            return false;
        }
    }

    public void recordFailure(String email) {
        String key = normalize(email);
        if (key == null) return;
        if (attempts.size() > PURGE_THRESHOLD) purgeStale();

        Instant now = clock.instant();
        Attempts a = attempts.computeIfAbsent(key, k -> new Attempts());
        synchronized (a) {
            Instant cutoff = now.minus(WINDOW);
            while (!a.failures.isEmpty() && !a.failures.peekFirst().isAfter(cutoff)) {
                a.failures.pollFirst();
            }
            a.failures.addLast(now);
            if (a.failures.size() >= MAX_FAILURES) {
                a.lockedUntil = now.plus(LOCKOUT);
                a.failures.clear();
            }
        }
    }

    public void recordSuccess(String email) {
        String key = normalize(email);
        if (key != null) attempts.remove(key);
    }

    static String normalize(String email) {
        if (email == null) return null;
        String k = email.trim().toLowerCase(Locale.ROOT);
        return k.isEmpty() ? null : k;
    }

    int trackedEmails() {
        return attempts.size();
    }

    private void purgeStale() {
        Instant now = clock.instant();
        Instant cutoff = now.minus(WINDOW);
        attempts.entrySet().removeIf(e -> {
            Attempts a = e.getValue();
            synchronized (a) {
                boolean locked = a.lockedUntil != null && now.isBefore(a.lockedUntil);
                Instant last = a.failures.peekLast();
                boolean recent = last != null && last.isAfter(cutoff);
                return !locked && !recent;
            }
        });
    }

    private static final class Attempts {
        final Deque<Instant> failures = new ArrayDeque<>();
        Instant lockedUntil;
    }
}
