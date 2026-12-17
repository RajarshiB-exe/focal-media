package com.focalmedia.controller;

import com.focalmedia.storage.StorageException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice
public class ApiExceptionHandler {
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<?> invalid(MethodArgumentNotValidException exception) {
        if (!"register".equals(exception.getParameter().getMethod().getName())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Request validation failed"));
        }
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        for (FieldError error : exception.getBindingResult().getFieldErrors()) {
            fieldErrors.putIfAbsent(error.getField(), describe(error));
        }
        String firstError = fieldErrors.values().stream().findFirst()
                .orElse("Check the submitted details and try again.");
        return ResponseEntity.badRequest().body(Map.of(
                "error", firstError,
                "fieldErrors", fieldErrors));
    }

    @ExceptionHandler(StorageException.class)
    public ResponseEntity<?> storageUnavailable(Exception exception) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of("error", "Snap storage is temporarily unavailable"));
    }

    @ExceptionHandler(org.springframework.security.access.AccessDeniedException.class)
    public ResponseEntity<?> denied(Exception exception) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
    }

    private static String describe(FieldError error) {
        String field = error.getField();
        String code = error.getCode();
        if ("invitationCode".equals(field)) return "Enter your invitation code.";
        if ("email".equals(field)) {
            return "Email".equals(code) ? "Enter a valid email address." : "Enter your email address.";
        }
        if ("username".equals(field)) {
            if ("Pattern".equals(code)) return "Username may contain only letters, numbers, and underscores.";
            if ("Size".equals(code)) return "Username must be between 3 and 32 characters.";
            return "Choose a username.";
        }
        if ("displayName".equals(field)) {
            if ("Size".equals(code)) return "Display name must be between 2 and 80 characters.";
            return "Enter a display name.";
        }
        if ("password".equals(field)) {
            if ("Size".equals(code)) return "Password must be between 10 and 100 characters.";
            return "Enter a password.";
        }
        return "Check this field and try again.";
    }
}
