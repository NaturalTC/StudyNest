package com.github.wsustudygroupapp.service;

import com.github.wsustudygroupapp.dto.*;
import com.github.wsustudygroupapp.model.Profile;
import com.github.wsustudygroupapp.model.User;
import com.github.wsustudygroupapp.repository.ProfileRepository;
import com.github.wsustudygroupapp.repository.UserRepository;
import com.github.wsustudygroupapp.util.JwtUtil;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

// Jose — handles all authentication logic
// register() → validate email domain, hash password, save user + profile, send verification email (rate-limited per address)
// verify() → find user by token, mark as verified
// login() → rate-limit check, check credentials (generic error), check verified, return JWT

@Slf4j
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final ProfileRepository profileRepository;
    private final PasswordEncoder passwordEncoder;
    private final JavaMailSender mailSender;
    private final JwtUtil jwtUtil;
    private final LoginAttemptService loginAttemptService;
    private final EmailRateLimiter emailRateLimiter;

    // Same message for unknown email and wrong password so login can't be used to probe which emails exist
    static final String INVALID_CREDENTIALS = "Invalid email or password";
    static final String TOO_MANY_ATTEMPTS = "Too many attempts. Try again in a few minutes.";

    // BCrypt hash of a random throwaway password, created once at startup with the real encoder
    // (so the cost factor matches). Unknown-email logins are checked against it so they take
    // as long as a real wrong-password check and timing doesn't reveal whether the account exists.
    private final String dummyPasswordHash;

    // Pull school email domain and base URL from application-local.properties
    @Value("${app.school-email-domain}")
    private String schoolEmailDomain; // @westfield.ma.edu

    @Value("${app.base-url}")
    private String baseUrl; // http://localhost:8080

    @Value("${app.frontend-url}")
    private String frontendUrl; // http://localhost:5173

    @Value("${spring.mail.from:study.group.westfield@gmail.com}")
    private String mailFrom;

    // Spring injects all dependencies through this constructor at startup
    public AuthService(UserRepository userRepository,
                       ProfileRepository profileRepository,
                       PasswordEncoder passwordEncoder,
                       JavaMailSender mailSender,
                       JwtUtil jwtUtil,
                       LoginAttemptService loginAttemptService,
                       EmailRateLimiter emailRateLimiter) {
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.passwordEncoder = passwordEncoder;
        this.mailSender = mailSender;
        this.jwtUtil = jwtUtil;
        this.loginAttemptService = loginAttemptService;
        this.emailRateLimiter = emailRateLimiter;
        this.dummyPasswordHash = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    /*
        Register a new student account.
        We validate the school email, hash their password, save the user,
        create a blank profile, and fire off a verification email.
        They can't log in until they click the link we send them.
     */
    public void register(RegisterRequest request)
    {
        log.info("register called for email={}", request.getEmail());

        // Only @westfield.ma.edu emails allowed — enforce the school domain
        if (!request.getEmail().endsWith(schoolEmailDomain))
        {
            log.warn("register rejected — invalid email domain for email={}", request.getEmail());
            throw new RuntimeException("Only @westfield.ma.edu emails are allowed");
        }

        // Prevent duplicate accounts — check if this email is already in the DB
        if (userRepository.existsByEmail(request.getEmail()))
        {
            log.warn("register rejected — duplicate email={}", request.getEmail());
            throw new RuntimeException("Email already registered");
        }

        // BCrypt hash the password — we never store plain text passwords
        String hashedPassword = passwordEncoder.encode(request.getPassword());

        // Generate a random UUID token to be used as the email verification link
        // Single use — gets cleared from DB once they verify
        String verificationToken = UUID.randomUUID().toString();

        // Build the User object and save it
        // isVerified = false until they click the email link
        User user = new User();
        user.setEmail(request.getEmail());
        user.setPassword(hashedPassword);
        user.setRole("USER");
        user.setVerified(false);
        user.setVerificationToken(verificationToken);
        userRepository.save(user);

        // Create a Profile linked to this User — save the display name they provided at registration
        Profile profile = new Profile();
        profile.setUser(user);
        profile.setName(request.getName());
        profileRepository.save(profile);

        // Send the verification email — when they click it, GET /auth/verify?token=... fires
        // Shares the per-address verification limit with resend-verification. If it's hit the account
        // is still created; they can ask for a new link once the limit resets.
        sendVerificationEmail(request.getEmail(), verificationToken);
    }

    /*
        Called when the student clicks the verification link in their email.
        We look up the user by that UUID token, mark them verified, and clear the token.
     */
    public void verify(String token)
    {
        log.info("verify called");

        // Look up the user by their verification token — throw if the token doesn't exist
        User user = userRepository.findByVerificationToken(token)
                .orElseThrow(() -> new RuntimeException("Invalid verification token"));

        // Mark verified and wipe the token — it's single use, can't be clicked again
        user.setVerified(true);
        user.setVerificationToken(null);
        userRepository.save(user);
    }

    /*
        Login — validate credentials and return a JWT token.
        The client stores this token and sends it in every future request header.
        This is the moment our app goes stateless — no sessions, just the token.
     */
    public AuthResponse login(LoginRequest request)
    {
        log.info("login called for email={}", request.getEmail());

        // Brute-force guard — refuse outright while this email is locked out
        if (loginAttemptService.isBlocked(request.getEmail()))
        {
            log.warn("login rejected — too many failed attempts for email={}", request.getEmail());
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, TOO_MANY_ATTEMPTS);
        }

        User user = userRepository.findByEmail(request.getEmail()).orElse(null);

        // Always run one BCrypt comparison — against the dummy hash when there's no such user —
        // so unknown emails and wrong passwords look identical (same message, same timing)
        String rawPassword = request.getPassword() == null ? "" : request.getPassword();
        String hashToCheck = user != null ? user.getPassword() : dummyPasswordHash;
        boolean passwordMatches = passwordEncoder.matches(rawPassword, hashToCheck);

        if (user == null || !passwordMatches)
        {
            log.warn("login rejected — invalid credentials for email={} (userExists={})", request.getEmail(), user != null);
            loginAttemptService.recordFailure(request.getEmail());
            throw new RuntimeException(INVALID_CREDENTIALS);
        }

        // Password was correct, so it's safe to say the account exists and just isn't verified yet
        // (frontend shows a "resend verification" link when this message contains "verify")
        loginAttemptService.recordSuccess(request.getEmail());
        if (!user.isVerified())
        {
            log.warn("login rejected — unverified account for email={}", request.getEmail());
            throw new RuntimeException("Please verify your email before logging in");
        }

        // All checks passed — generate the JWT and hand it back to the client
        // From this point on the client sends: Authorization: Bearer <token> on every request
        String token = jwtUtil.generateToken(user.getEmail());
        return new AuthResponse(token, "Login successful");
    }

    /*
        Resend the verification email. Always "succeeds" from the caller's point of view —
        unknown or already-verified accounts silently get no email, so this endpoint can't be
        used to check whether an email is registered.
     */
    public void resendVerification(String email) {
        log.info("resendVerification called for email={}", email);
        User user = email == null ? null : userRepository.findByEmail(email).orElse(null);

        if (user == null) {
            log.info("resendVerification — no account for email={}, not sending", email);
            return;
        }

        if (user.isVerified()) {
            log.info("resendVerification — account already verified for email={}, not sending", email);
            return;
        }

        // Inbox-flood guard — over the limit we quietly skip it (and keep the old token valid)
        if (!emailRateLimiter.tryAcquireEmail(EmailRateLimiter.Kind.VERIFICATION, email)) {
            log.warn("resendVerification — email rate limit hit for email={}, not sending", email);
            return;
        }

        String verificationToken = UUID.randomUUID().toString();
        user.setVerificationToken(verificationToken);
        userRepository.save(user);
        mailVerificationLink(email, verificationToken);
    }

    private void sendVerificationEmail(String email, String verificationToken) {
        if (!emailRateLimiter.tryAcquireEmail(EmailRateLimiter.Kind.VERIFICATION, email)) {
            log.warn("register — email rate limit hit for email={}, verification email not sent", email);
            return;
        }
        mailVerificationLink(email, verificationToken);
    }

    private void mailVerificationLink(String email, String verificationToken) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(mailFrom);
        message.setTo(email);
        message.setSubject("Verify your WSU Study Group account");
        message.setText("Click to verify your account: " + frontendUrl + "/verify?token=" + verificationToken);
        mailSender.send(message);
    }

    public void forgotPassword(ForgotPasswordRequest request)
    {
        log.info("forgotPassword called for email={}", request.getEmail());
        // Same response whether or not the account exists — just don't send anything if it doesn't
        User user = request.getEmail() == null ? null : userRepository.findByEmail(request.getEmail()).orElse(null);
        if (user == null)
        {
            log.info("forgotPassword — no account for email={}, not sending", request.getEmail());
            return;
        }

        // Inbox-flood guard — over the limit we quietly skip it; the caller gets the same generic
        // success (a 429 here would confirm the account exists) and any earlier link still works
        if (!emailRateLimiter.tryAcquireEmail(EmailRateLimiter.Kind.PASSWORD_RESET, request.getEmail()))
        {
            log.warn("forgotPassword — email rate limit hit for email={}, not sending", request.getEmail());
            return;
        }

        // Generate a single-use reset token and save it to the user
        String resetToken = UUID.randomUUID().toString();
        user.setResetToken(resetToken);
        userRepository.save(user);

        // Email the reset link — frontend /reset-password?token=... page handles it
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(mailFrom);
        message.setTo(request.getEmail());
        message.setSubject("Reset your WSU Study Group password");
        message.setText("Click to reset your password: " + frontendUrl + "/reset-password?token=" + resetToken);
        mailSender.send(message);
    }

    /*
        Update password for a logged-in user who knows their current password.
        Gets the user from the JWT (SecurityContextHolder) — no token needed in the request body.
        Verifies current password before allowing the change.
     */
    public void updatePassword(UpdatePasswordRequest request)
    {
        // Pull the authenticated user's email from the JWT — Spring Security sets this after JwtAuthFilter runs
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        log.info("updatePassword called for email={}", email);

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        // Make sure they actually know their current password before letting them change it
        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPassword()))
        {
            log.warn("updatePassword rejected — incorrect current password for email={}", email);
            throw new RuntimeException("Current password is incorrect");
        }

        if (request.getNewPassword().length() < 8)
        {
            log.warn("updatePassword rejected — new password too short for email={}", email);
            throw new RuntimeException("New password must be at least 8 characters");
        }

        // Hash and save — never store plain text
        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
    }

    public void changePassword(ChangePasswordRequest request)
    {
        log.info("changePassword called via reset token");
        User user = userRepository.findByResetToken(request.getToken())
                .orElseThrow(() -> new RuntimeException("Invalid or expired reset token"));

        if (request.getNewPassword().length() < 8)
        {
            throw new RuntimeException("Password must be at least 8 characters");
        }

        // Hash the new password — never store plain text
        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        // Clear the token so the reset link can't be reused
        user.setResetToken(null);
        userRepository.save(user);
    }
}
