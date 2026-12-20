package com.github.wsustudygroupapp.exception;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.HttpRequestMethodNotSupportedException;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    private static String message(ResponseEntity<Map<String, Object>> r) {
        return String.valueOf(r.getBody().get("message"));
    }

    @Test
    void databaseErrorsNeverLeakSql() {
        var ex = new DataIntegrityViolationException(
                "could not execute statement [Duplicate entry '4' for key 'profile_table.UK3cjengfu1esrsno7l4jnwxu16'] [insert into profile_table (bio,name) values (?,?)]");
        var r = handler.handleDataIntegrity(ex);
        assertEquals(409, r.getStatusCode().value());
        assertFalse(message(r).contains("profile_table"));
        assertFalse(message(r).toLowerCase().contains("insert"));
        assertNotNull(r.getBody().get("reference"));
    }

    @Test
    void appOwnRuntimeMessagesStillReachTheUser() {
        var r = handler.handleOther(new RuntimeException("Email already registered"));
        assertEquals(400, r.getStatusCode().value());
        assertEquals("Email already registered", message(r));
    }

    @Test
    void libraryAndInternalErrorsAreGeneric() {
        var r = handler.handleOther(new IllegalStateException("Connection to jdbc:mysql://db:3306/wsu refused"));
        assertEquals(500, r.getStatusCode().value());
        assertFalse(message(r).contains("jdbc"));

        var npe = handler.handleOther(new NullPointerException("Cannot invoke \"Profile.getId()\" because \"me\" is null"));
        assertEquals(500, npe.getStatusCode().value());
        assertFalse(message(npe).contains("Profile"));

        var checked = handler.handleOther(new java.io.IOException("/var/app/tmp/upload_123.tmp (No such file)"));
        assertFalse(message(checked).contains("/var/app"));
    }

    @Test
    void springClientErrorsKeepTheirStatus() {
        var r = handler.handleOther(new HttpRequestMethodNotSupportedException(HttpMethod.GET.name()));
        assertEquals(405, r.getStatusCode().value());
    }

    @Test
    void tooManyRequests_keeps429AndMessage() {
        var r = handler.handleResponseStatus(
                new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many attempts. Try again in a few minutes."));
        assertEquals(429, r.getStatusCode().value());
        assertEquals("Too many attempts. Try again in a few minutes.", message(r));
    }
}
