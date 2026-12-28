package com.github.wsustudygroupapp.controller;

import com.github.wsustudygroupapp.dto.ForgotPasswordRequest;
import com.github.wsustudygroupapp.dto.RegisterRequest;
import com.github.wsustudygroupapp.service.AuthService;
import com.github.wsustudygroupapp.service.EmailRateLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthControllerTest {

    @Mock private AuthService authService;
    private AuthController controller;
    private MockHttpServletRequest http;

    private static final String FORGOT_OK = "If an account exists for that email, a password reset link has been sent.";
    private static final String RESEND_OK = "If that account exists and isn't verified yet, a new verification email is on its way.";

    @BeforeEach
    void setUp() {
        controller = new AuthController(authService, new EmailRateLimiter(false, true));
        http = new MockHttpServletRequest();
        http.setRemoteAddr("10.0.0.1");
    }

    private ForgotPasswordRequest forgot(String email) {
        ForgotPasswordRequest req = new ForgotPasswordRequest();
        req.setEmail(email);
        return req;
    }

    @Test
    void forgotPassword_genericResponse() {
        ResponseEntity<String> res = controller.forgotPassword(forgot("a@westfield.ma.edu"), http);
        assertEquals(HttpStatus.OK, res.getStatusCode());
        assertEquals(FORGOT_OK, res.getBody());
    }

    @Test
    void resendVerification_genericResponse() {
        ResponseEntity<String> res = controller.resendVerification(Map.of("email", "a@westfield.ma.edu"), http);
        assertEquals(HttpStatus.OK, res.getStatusCode());
        assertEquals(RESEND_OK, res.getBody());
    }

    @Test
    void ipLimitIsSharedAcrossRegisterResendAndForgot_then429() {
        for (int i = 0; i < 7; i++) controller.forgotPassword(forgot("a@westfield.ma.edu"), http);
        for (int i = 0; i < 7; i++) controller.resendVerification(Map.of("email", "a@westfield.ma.edu"), http);
        for (int i = 0; i < 6; i++) controller.register(new RegisterRequest(), http);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> controller.forgotPassword(forgot("b@westfield.ma.edu"), http));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, ex.getStatusCode());
        assertEquals("Too many requests. Try again in a few minutes.", ex.getReason());
        assertThrows(ResponseStatusException.class, () -> controller.register(new RegisterRequest(), http));
        assertThrows(ResponseStatusException.class,
                () -> controller.resendVerification(Map.of("email", "b@westfield.ma.edu"), http));

        // the throttled requests never reach the service
        verify(authService, times(7)).forgotPassword(any());
        verify(authService, times(7)).resendVerification(any());
        verify(authService, times(6)).register(any());
    }
}
