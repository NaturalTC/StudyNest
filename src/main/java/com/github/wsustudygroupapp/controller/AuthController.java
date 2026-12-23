package com.github.wsustudygroupapp.controller;

import com.github.wsustudygroupapp.dto.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.Map;
import com.github.wsustudygroupapp.service.AuthService;
import com.github.wsustudygroupapp.service.EmailRateLimiter;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

// Jose — exposes auth endpoints
// Public routes are configured in SecurityConfig

@Tag(name = "Auth", description = "Registration, email verification, login, and password management")
@RestController
@RequestMapping("/auth")
public class AuthController {

    private final AuthService authService;
    private final EmailRateLimiter emailRateLimiter;

    public AuthController(AuthService authService, EmailRateLimiter emailRateLimiter)
    {
        this.authService = authService;
        this.emailRateLimiter = emailRateLimiter;
    }

    @Operation(summary = "Register a new student account")
    @PostMapping("/register")
    public ResponseEntity<String> register(@RequestBody RegisterRequest request, HttpServletRequest http)
    {
        // Per-IP throttle shared by the three email-sending endpoints → 429 when exceeded
        emailRateLimiter.checkIp(http);
        authService.register(request);
        return ResponseEntity.ok("Registration successful. Check your email to verify your account.");
    }

    @Operation(summary = "Verify a student's email address via token")
    @PostMapping("/verify")
    public ResponseEntity<String> verify(@RequestParam String token)
    {
        authService.verify(token);
        return ResponseEntity.ok("Email verified successfully");
    }

    @Operation(summary = "Login and receive a JWT token")
    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@RequestBody LoginRequest request)
    {
        return ResponseEntity.ok(authService.login(request));
    }

    @Operation(summary = "Resend the email verification link")
    @PostMapping("/resend-verification")
    public ResponseEntity<String> resendVerification(@RequestBody Map<String, String> body, HttpServletRequest http) {
        emailRateLimiter.checkIp(http);
        authService.resendVerification(body.get("email"));
        return ResponseEntity.ok("If that account exists and isn't verified yet, a new verification email is on its way.");
    }

    @Operation(summary = "Send a password reset email")
    @PostMapping("/forgot-password")
    public ResponseEntity<String> forgotPassword(@RequestBody ForgotPasswordRequest request, HttpServletRequest http)
    {
        emailRateLimiter.checkIp(http);
        authService.forgotPassword(request);
        return ResponseEntity.ok("If an account exists for that email, a password reset link has been sent.");
    }

    @Operation(summary = "Set a new password using a reset token")
    @PostMapping("/change-password")
    public ResponseEntity<String> changePassword(@RequestBody ChangePasswordRequest request)
    {
        authService.changePassword(request);
        return ResponseEntity.ok("Password has been successfully changed");
    }

    @Operation(summary = "Update password for a logged-in user who knows their current password")
    @PostMapping("/update-password")
    public ResponseEntity<String> updatePassword(@RequestBody UpdatePasswordRequest request)
    {
        authService.updatePassword(request);
        return ResponseEntity.ok("Password updated successfully");
    }
}
