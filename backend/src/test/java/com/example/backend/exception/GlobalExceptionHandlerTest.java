package com.example.backend.exception;

import com.example.backend.dto.ApiResponse;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpInputMessage;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void unexpectedErrorDoesNotLeakInternalDetails() {
        ResponseEntity<ApiResponse<Object>> r = handler.handleGeneralException(
                new RuntimeException("could not execute statement [ERROR: relation \"users\" does not exist] at com.example.Secret"));
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, r.getStatusCode());
        String msg = r.getBody().getMessage();
        assertFalse(msg.contains("statement") || msg.contains("users") || msg.contains("com.example"), msg);
    }

    @Test
    void malformedJsonIsBadRequestWithoutParserDetails() {
        ResponseEntity<ApiResponse<Object>> r = handler.handleUnreadable(
                new HttpMessageNotReadableException("Cannot deserialize value of type com.example.enums.OrderStatus", (HttpInputMessage) null));
        assertEquals(HttpStatus.BAD_REQUEST, r.getStatusCode());
        assertFalse(r.getBody().getMessage().contains("com.example"));
    }

    @Test
    void dataIntegrityViolationIsClientError() {
        ResponseEntity<ApiResponse<Object>> r = handler.handleDataIntegrity(new DataIntegrityViolationException("value too long for varchar(255)"));
        assertEquals(HttpStatus.BAD_REQUEST, r.getStatusCode());
        assertFalse(r.getBody().getMessage().contains("varchar"));
    }

    @Test
    void routingErrorsUseProperStatusCodes() {
        assertEquals(HttpStatus.NOT_FOUND, handler.handleNoResource(new NoResourceFoundException(HttpMethod.GET, "x", "x")).getStatusCode());
        assertEquals(HttpStatus.METHOD_NOT_ALLOWED, handler.handleMethodNotSupported(new HttpRequestMethodNotSupportedException("DELETE")).getStatusCode());
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, handler.handleTooManyRequests(new TooManyRequestsException("x")).getStatusCode());
    }
}
