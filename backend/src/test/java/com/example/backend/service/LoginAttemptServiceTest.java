package com.example.backend.service;

import com.example.backend.exception.TooManyRequestsException;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class LoginAttemptServiceTest {

    // Đồng hồ giả để kiểm tra việc hết hạn khóa mà không phải chờ thật
    private static class MutableClock extends Clock {
        Instant now = Instant.parse("2026-01-01T00:00:00Z");

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    private final MutableClock clock = new MutableClock();
    private final LoginAttemptService service = new LoginAttemptService(3, Duration.ofMinutes(10), clock);

    @Test
    void blocksAfterMaxFailuresAndIsCaseInsensitive() {
        service.recordFailure("A@x.com");
        service.recordFailure("a@x.com");
        assertDoesNotThrow(() -> service.checkAllowed("a@x.com"));
        service.recordFailure(" a@X.com ");
        assertThrows(TooManyRequestsException.class, () -> service.checkAllowed("a@x.com"));
    }

    @Test
    void otherEmailsAreNotAffected() {
        for (int i = 0; i < 3; i++) service.recordFailure("a@x.com");
        assertDoesNotThrow(() -> service.checkAllowed("b@x.com"));
    }

    @Test
    void unlocksAfterWindowExpires() {
        for (int i = 0; i < 3; i++) service.recordFailure("a@x.com");
        assertThrows(TooManyRequestsException.class, () -> service.checkAllowed("a@x.com"));
        clock.now = clock.now.plus(Duration.ofMinutes(11));
        assertDoesNotThrow(() -> service.checkAllowed("a@x.com"));
    }

    @Test
    void successfulLoginResetsCounter() {
        service.recordFailure("a@x.com");
        service.recordFailure("a@x.com");
        service.recordSuccess("a@x.com");
        service.recordFailure("a@x.com");
        service.recordFailure("a@x.com");
        assertDoesNotThrow(() -> service.checkAllowed("a@x.com"));
    }
}
