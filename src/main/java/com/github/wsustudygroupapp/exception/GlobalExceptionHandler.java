package com.github.wsustudygroupapp.exception;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Returns a JSON error body for any exception thrown by a controller. The body always contains
 * <ul>
 *   <li>{@code message} — human-readable error text (kept stable for existing clients)</li>
 *   <li>{@code code} — short machine-readable category, e.g. {@code VALIDATION}, {@code NOT_FOUND}</li>
 *   <li>{@code reference} — short ID that is also written to the server log so support can
 *       correlate a user-reported error with a stack trace</li>
 *   <li>{@code status} — HTTP status as an int</li>
 *   <li>{@code timestamp} — ISO-8601 instant the error was produced</li>
 * </ul>
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    /** ResourceNotFoundException → 404 with structured body. */
    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleNotFound(ResourceNotFoundException ex) {
        return build(HttpStatus.NOT_FOUND, "NOT_FOUND", ex.getMessage(), ex);
    }

    /** IllegalArgumentException → 400 (typical "validation"/business-rule failure). */
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, Object>> handleIllegalArgument(IllegalArgumentException ex) {
        return build(HttpStatus.BAD_REQUEST, "VALIDATION", ex.getMessage(), ex);
    }

    /** Bean-validation failures (@Valid on a controller param) → 400 with all field errors. */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        List<String> details = ex.getBindingResult().getFieldErrors().stream()
                .map(fe -> fe.getField() + ": " + fe.getDefaultMessage())
                .collect(Collectors.toList());
        String message = details.isEmpty() ? "Validation failed" : String.join("; ", details);
        return build(HttpStatus.BAD_REQUEST, "VALIDATION", message, ex);
    }

    /**
     * Honors the status carried by a {@link ResponseStatusException} (e.g. 403 stays 403).
     * Without this handler, the catch-all handler below would turn every status into a 500.
     */
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> handleResponseStatus(ResponseStatusException ex) {
        HttpStatusCode status = ex.getStatusCode();
        HttpStatus resolved = HttpStatus.resolve(status.value());
        if (resolved == null) resolved = HttpStatus.INTERNAL_SERVER_ERROR;
        String code = resolved.name();
        String message = ex.getReason() != null ? ex.getReason() : resolved.getReasonPhrase();
        return build(resolved, code, message, ex);
    }

    /**
     * Database constraint failures (duplicate keys, missing foreign keys). The exception text
     * contains SQL, table and constraint names, so it is logged but never sent to the client.
     */
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, Object>> handleDataIntegrity(DataIntegrityViolationException ex) {
        return build(HttpStatus.CONFLICT, "CONFLICT", "That conflicts with something that already exists.", ex);
    }

    /** Uploads over spring.servlet.multipart.max-file-size. */
    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, Object>> handleUploadTooLarge(MaxUploadSizeExceededException ex) {
        return build(HttpStatus.PAYLOAD_TOO_LARGE, "PAYLOAD_TOO_LARGE", "That file is too large.", ex);
    }

    /** Malformed or unreadable JSON body. The parser's message describes internals, so it stays in the log. */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> handleUnreadable(HttpMessageNotReadableException ex) {
        return build(HttpStatus.BAD_REQUEST, "VALIDATION", "The request body couldn't be read.", ex);
    }

    /**
     * Everything else. Only the app's own plain {@code new RuntimeException("...")} messages
     * (e.g. "Email already registered") are written for users, so only those are passed through.
     * Any other exception (database, AWS, null pointers, libraries) may carry internal details:
     * the client gets a generic message plus the reference, and the full error goes to the log.
     */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleOther(Exception ex) {
        if (ex.getClass() == RuntimeException.class) {
            return build(HttpStatus.BAD_REQUEST, "ERROR", ex.getMessage(), ex);
        }
        // Spring MVC errors (405, 404 for unknown routes, 415...) keep their status, with a generic message
        if (ex instanceof ErrorResponse errorResponse) {
            HttpStatus status = HttpStatus.resolve(errorResponse.getStatusCode().value());
            if (status != null && status.is4xxClientError()) {
                return build(status, status.name(), status.getReasonPhrase(), ex);
            }
        }
        return build(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL",
                "Something went wrong on our end. Please try again.", ex);
    }

    private ResponseEntity<Map<String, Object>> build(HttpStatus status, String code, String message, Throwable ex) {
        String reference = "REF-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        log.warn("[{}] {} ({}): {}", reference, code, status.value(), message, ex);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("message",   message);
        body.put("code",      code);
        body.put("reference", reference);
        body.put("status",    status.value());
        body.put("timestamp", Instant.now().toString());
        return ResponseEntity.status(status).body(body);
    }
}
