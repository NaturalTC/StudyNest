package com.github.wsustudygroupapp.service;

import com.github.wsustudygroupapp.dto.AuthResponse;
import com.github.wsustudygroupapp.dto.ForgotPasswordRequest;
import com.github.wsustudygroupapp.dto.LoginRequest;
import com.github.wsustudygroupapp.dto.RegisterRequest;
import com.github.wsustudygroupapp.model.User;
import com.github.wsustudygroupapp.repository.ProfileRepository;
import com.github.wsustudygroupapp.repository.UserRepository;
import com.github.wsustudygroupapp.util.JwtUtil;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.exceptions.base.MockitoException;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private ProfileRepository profileRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private JavaMailSender mailSender;
    @Mock private JwtUtil jwtUtil;

    private MutableClock clock;
    private LoginAttemptService loginAttemptService;
    private EmailRateLimiter emailRateLimiter;
    private AuthService authService;

    private static final String EMAIL = "test@westfield.ma.edu";
    private static final String UNKNOWN_EMAIL = "ghost@westfield.ma.edu";
    private static final String PASSWORD = "correct-horse";
    private static final String HASH = "$2a$10$realhash";
    private static final String DUMMY_HASH = "$2a$10$dummyhash";

    private User user;

    @BeforeEach
    void setUp() {
        // the constructor builds the dummy hash once via encode()
        when(passwordEncoder.encode(anyString())).thenReturn(DUMMY_HASH);
        // unknown-email logins compare against the dummy hash — never matches
        lenient().when(passwordEncoder.matches(anyString(), eq(DUMMY_HASH))).thenReturn(false);
        clock = new MutableClock(Instant.parse("2026-01-01T12:00:00Z"));
        loginAttemptService = new LoginAttemptService(clock);
        emailRateLimiter = new EmailRateLimiter(clock, false);
        authService = new AuthService(userRepository, profileRepository, passwordEncoder,
                mailSender, jwtUtil, loginAttemptService, emailRateLimiter);
        ReflectionTestUtils.setField(authService, "frontendUrl", "http://localhost:5173");
        ReflectionTestUtils.setField(authService, "mailFrom", "noreply@test");

        user = new User();
        user.setId(1L);
        user.setEmail(EMAIL);
        user.setPassword(HASH);
        user.setVerified(true);
    }

    private LoginRequest login(String email, String password) {
        LoginRequest r = new LoginRequest();
        r.setEmail(email);
        r.setPassword(password);
        return r;
    }

    private RuntimeException loginFails(String email, String password) {
        RuntimeException ex = assertThrows(RuntimeException.class, () -> authService.login(login(email, password)));
        // don't let a Mockito misuse error masquerade as a login failure
        assertFalse(ex instanceof MockitoException, () -> "unexpected Mockito error: " + ex);
        return ex;
    }

    // ── login: no enumeration ─────────────────────────────────────────────────

    @Test
    void login_unknownEmail_genericMessage() {
        when(userRepository.findByEmail(UNKNOWN_EMAIL)).thenReturn(Optional.empty());
        RuntimeException ex = loginFails(UNKNOWN_EMAIL, PASSWORD);
        assertEquals("Invalid email or password", ex.getMessage());
        assertFalse(ex instanceof ResponseStatusException);
    }

    @Test
    void login_wrongPassword_genericMessage() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrong", HASH)).thenReturn(false);
        RuntimeException ex = loginFails(EMAIL, "wrong");
        assertEquals("Invalid email or password", ex.getMessage());
        assertFalse(ex instanceof ResponseStatusException);
    }

    @Test
    void login_unknownEmailAndWrongPassword_identicalExceptions() {
        when(userRepository.findByEmail(UNKNOWN_EMAIL)).thenReturn(Optional.empty());
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrong", HASH)).thenReturn(false);
        RuntimeException unknown = loginFails(UNKNOWN_EMAIL, "wrong");
        RuntimeException wrong = loginFails(EMAIL, "wrong");
        assertEquals(unknown.getClass(), wrong.getClass());
        assertEquals(unknown.getMessage(), wrong.getMessage());
    }

    @Test
    void login_unknownEmail_stillRunsBcryptAgainstDummyHash() {
        when(userRepository.findByEmail(UNKNOWN_EMAIL)).thenReturn(Optional.empty());
        loginFails(UNKNOWN_EMAIL, PASSWORD);
        verify(passwordEncoder, times(1)).matches(PASSWORD, DUMMY_HASH);
    }

    @Test
    void login_dummyHashCreatedOnceAtStartup_notPerRequest() {
        when(userRepository.findByEmail(UNKNOWN_EMAIL)).thenReturn(Optional.empty());
        loginFails(UNKNOWN_EMAIL, PASSWORD);
        loginFails(UNKNOWN_EMAIL, PASSWORD);
        verify(passwordEncoder, times(1)).encode(anyString());
    }

    @Test
    void login_nullPassword_genericMessage() {
        when(userRepository.findByEmail(UNKNOWN_EMAIL)).thenReturn(Optional.empty());
        assertEquals("Invalid email or password", loginFails(UNKNOWN_EMAIL, null).getMessage());
    }

    @Test
    void login_unverified_wrongPassword_doesNotRevealVerificationState() {
        user.setVerified(false);
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrong", HASH)).thenReturn(false);
        RuntimeException ex = loginFails(EMAIL, "wrong");
        assertEquals("Invalid email or password", ex.getMessage());
        assertFalse(ex.getMessage().toLowerCase().contains("verify"));
    }

    @Test
    void login_unverified_correctPassword_asksToVerify() {
        user.setVerified(false);
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches(PASSWORD, HASH)).thenReturn(true);
        RuntimeException ex = loginFails(EMAIL, PASSWORD);
        // LoginForm.jsx keys its "resend verification" link off the word "verify"
        assertTrue(ex.getMessage().toLowerCase().contains("verify"));
        verify(jwtUtil, never()).generateToken(any());
    }

    @Test
    void login_success_returnsToken() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches(PASSWORD, HASH)).thenReturn(true);
        when(jwtUtil.generateToken(EMAIL)).thenReturn("jwt");
        AuthResponse res = authService.login(login(EMAIL, PASSWORD));
        assertEquals("jwt", res.getToken());
    }

    // ── login: brute-force lockout ────────────────────────────────────────────

    @Test
    void login_fiveFailures_sixthAttemptIs429_evenWithCorrectPassword() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrong", HASH)).thenReturn(false);
        for (int i = 0; i < 5; i++) {
            assertEquals("Invalid email or password", loginFails(EMAIL, "wrong").getMessage());
        }
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> authService.login(login(EMAIL, PASSWORD)));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, ex.getStatusCode());
        assertEquals("Too many attempts. Try again in a few minutes.", ex.getReason());
        verify(jwtUtil, never()).generateToken(any());
    }

    @Test
    void login_lockedOut_doesNotHitDbOrBcrypt() {
        for (int i = 0; i < 5; i++) loginAttemptService.recordFailure(EMAIL);
        assertThrows(ResponseStatusException.class, () -> authService.login(login(EMAIL, PASSWORD)));
        verify(userRepository, never()).findByEmail(any());
        verify(passwordEncoder, never()).matches(any(), any());
    }

    @Test
    void login_unknownEmail_alsoLocksOut() {
        // otherwise a lockout would itself reveal that an email is real
        when(userRepository.findByEmail(UNKNOWN_EMAIL)).thenReturn(Optional.empty());
        for (int i = 0; i < 5; i++) loginFails(UNKNOWN_EMAIL, "wrong");
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> authService.login(login(UNKNOWN_EMAIL, "wrong")));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, ex.getStatusCode());
    }

    @Test
    void login_lockoutKeyIsCaseAndWhitespaceInsensitive() {
        when(userRepository.findByEmail(any())).thenReturn(Optional.empty());
        loginFails("Test@Westfield.ma.edu", "x");
        loginFails(" test@westfield.ma.edu", "x");
        loginFails("TEST@WESTFIELD.MA.EDU", "x");
        loginFails("test@westfield.ma.edu ", "x");
        loginFails(EMAIL, "x");
        assertThrows(ResponseStatusException.class, () -> authService.login(login(EMAIL, PASSWORD)));
    }

    @Test
    void login_lockoutExpiresAfterFifteenMinutes() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrong", HASH)).thenReturn(false);
        when(passwordEncoder.matches(PASSWORD, HASH)).thenReturn(true);
        when(jwtUtil.generateToken(EMAIL)).thenReturn("jwt");
        for (int i = 0; i < 5; i++) loginFails(EMAIL, "wrong");
        clock.advance(Duration.ofMinutes(15));
        assertEquals("jwt", authService.login(login(EMAIL, PASSWORD)).getToken());
    }

    @Test
    void login_successClearsFailureCounter() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrong", HASH)).thenReturn(false);
        when(passwordEncoder.matches(PASSWORD, HASH)).thenReturn(true);
        when(jwtUtil.generateToken(EMAIL)).thenReturn("jwt");
        for (int i = 0; i < 4; i++) loginFails(EMAIL, "wrong");
        authService.login(login(EMAIL, PASSWORD));
        for (int i = 0; i < 4; i++) loginFails(EMAIL, "wrong");
        // still not locked — the success reset the count
        assertEquals("Invalid email or password", loginFails(EMAIL, "wrong").getMessage());
    }

    // ── forgotPassword ────────────────────────────────────────────────────────

    @Test
    void forgotPassword_unknownEmail_succeedsSilently_noEmail() {
        when(userRepository.findByEmail(UNKNOWN_EMAIL)).thenReturn(Optional.empty());
        ForgotPasswordRequest req = new ForgotPasswordRequest();
        req.setEmail(UNKNOWN_EMAIL);
        assertDoesNotThrow(() -> authService.forgotPassword(req));
        verify(mailSender, never()).send(any(SimpleMailMessage.class));
        verify(userRepository, never()).save(any());
    }

    @Test
    void forgotPassword_nullEmail_succeedsSilently() {
        assertDoesNotThrow(() -> authService.forgotPassword(new ForgotPasswordRequest()));
        verify(mailSender, never()).send(any(SimpleMailMessage.class));
    }

    @Test
    void forgotPassword_knownEmail_savesTokenAndSendsEmail() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        ForgotPasswordRequest req = new ForgotPasswordRequest();
        req.setEmail(EMAIL);
        authService.forgotPassword(req);
        assertNotNull(user.getResetToken());
        verify(userRepository).save(user);
        verify(mailSender).send(any(SimpleMailMessage.class));
    }

    // ── resendVerification ────────────────────────────────────────────────────

    @Test
    void resendVerification_unknownEmail_succeedsSilently_noEmail() {
        when(userRepository.findByEmail(UNKNOWN_EMAIL)).thenReturn(Optional.empty());
        assertDoesNotThrow(() -> authService.resendVerification(UNKNOWN_EMAIL));
        verify(mailSender, never()).send(any(SimpleMailMessage.class));
    }

    @Test
    void resendVerification_alreadyVerified_succeedsSilently_noEmail() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        assertDoesNotThrow(() -> authService.resendVerification(EMAIL));
        verify(mailSender, never()).send(any(SimpleMailMessage.class));
        verify(userRepository, never()).save(any());
    }

    @Test
    void resendVerification_nullEmail_succeedsSilently() {
        assertDoesNotThrow(() -> authService.resendVerification(null));
        verify(mailSender, never()).send(any(SimpleMailMessage.class));
    }

    @Test
    void resendVerification_unverified_newTokenAndEmail() {
        user.setVerified(false);
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        authService.resendVerification(EMAIL);
        assertNotNull(user.getVerificationToken());
        verify(userRepository).save(user);
        verify(mailSender).send(any(SimpleMailMessage.class));
    }

    // ── email rate limiting ───────────────────────────────────────────────────

    private ForgotPasswordRequest forgot(String email) {
        ForgotPasswordRequest req = new ForgotPasswordRequest();
        req.setEmail(email);
        return req;
    }

    private RegisterRequest register(String email) {
        RegisterRequest req = new RegisterRequest();
        req.setEmail(email);
        req.setPassword("password123");
        req.setName("Test");
        return req;
    }

    @Test
    void forgotPassword_overLimit_returnsNormallyButSendsNothing() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        for (int i = 0; i < 3; i++) {
            authService.forgotPassword(forgot(EMAIL));
            clock.advance(Duration.ofMinutes(2));
        }
        verify(mailSender, times(3)).send(any(SimpleMailMessage.class));
        String tokenBefore = user.getResetToken();

        // 4th within the hour: same (void, no exception) result, no email, earlier link stays valid
        assertDoesNotThrow(() -> authService.forgotPassword(forgot(EMAIL)));
        verify(mailSender, times(3)).send(any(SimpleMailMessage.class));
        verify(userRepository, times(3)).save(user);
        assertEquals(tokenBefore, user.getResetToken());
    }

    @Test
    void forgotPassword_withinCooldown_secondRequestSendsNothing() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        authService.forgotPassword(forgot(EMAIL));
        clock.advance(Duration.ofSeconds(30));
        assertDoesNotThrow(() -> authService.forgotPassword(forgot(EMAIL)));
        verify(mailSender, times(1)).send(any(SimpleMailMessage.class));

        clock.advance(Duration.ofSeconds(31));
        authService.forgotPassword(forgot(EMAIL));
        verify(mailSender, times(2)).send(any(SimpleMailMessage.class));
    }

    @Test
    void forgotPassword_limitKeyIgnoresCaseAndWhitespace() {
        when(userRepository.findByEmail(anyString())).thenReturn(Optional.of(user));
        authService.forgotPassword(forgot(EMAIL));
        clock.advance(Duration.ofSeconds(10));
        authService.forgotPassword(forgot("  Test@Westfield.MA.edu "));
        verify(mailSender, times(1)).send(any(SimpleMailMessage.class));
    }

    @Test
    void resendVerification_overLimit_returnsNormallyButSendsNothing() {
        user.setVerified(false);
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        for (int i = 0; i < 3; i++) {
            authService.resendVerification(EMAIL);
            clock.advance(Duration.ofMinutes(2));
        }
        String tokenBefore = user.getVerificationToken();
        assertDoesNotThrow(() -> authService.resendVerification(EMAIL));
        verify(mailSender, times(3)).send(any(SimpleMailMessage.class));
        assertEquals(tokenBefore, user.getVerificationToken());
    }

    @Test
    void resetAndVerificationLimitsAreSeparate() {
        user.setVerified(false);
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        authService.resendVerification(EMAIL);
        // different kind — not blocked by the verification email's cooldown
        authService.forgotPassword(forgot(EMAIL));
        verify(mailSender, times(2)).send(any(SimpleMailMessage.class));
    }

    @Test
    void register_sendsVerificationThroughSameLimit() {
        ReflectionTestUtils.setField(authService, "schoolEmailDomain", "@westfield.ma.edu");
        when(userRepository.existsByEmail(EMAIL)).thenReturn(false);
        authService.register(register(EMAIL));
        verify(mailSender, times(1)).send(any(SimpleMailMessage.class));

        // a resend right after register is inside the 60s cooldown → nothing sent
        user.setVerified(false);
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        authService.resendVerification(EMAIL);
        verify(mailSender, times(1)).send(any(SimpleMailMessage.class));
    }

    @Test
    void register_limited_stillCreatesAccountWithoutEmail() {
        ReflectionTestUtils.setField(authService, "schoolEmailDomain", "@westfield.ma.edu");
        for (int i = 0; i < 3; i++) {
            emailRateLimiter.tryAcquireEmail(EmailRateLimiter.Kind.VERIFICATION, EMAIL);
            clock.advance(Duration.ofMinutes(2));
        }
        when(userRepository.existsByEmail(EMAIL)).thenReturn(false);
        assertDoesNotThrow(() -> authService.register(register(EMAIL)));
        verify(mailSender, never()).send(any(SimpleMailMessage.class));
        verify(userRepository).save(argThat(u -> EMAIL.equals(u.getEmail()) && u.getVerificationToken() != null));
    }

    @Test
    void register_existingAccount_rejectedWithoutSendingEmail() {
        ReflectionTestUtils.setField(authService, "schoolEmailDomain", "@westfield.ma.edu");
        when(userRepository.existsByEmail(EMAIL)).thenReturn(true);
        assertThrows(RuntimeException.class, () -> authService.register(register(EMAIL)));
        verify(mailSender, never()).send(any(SimpleMailMessage.class));
        verify(userRepository, never()).save(any());
    }
}
