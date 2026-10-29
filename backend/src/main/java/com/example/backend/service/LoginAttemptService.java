package com.example.backend.service;

import com.example.backend.exception.TooManyRequestsException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;

// Chống dò mật khẩu: quá N lần đăng nhập sai trong một khoảng thời gian thì chặn (429) cho tới khi hết khoảng đó.
// Đếm theo email (kể cả email không tồn tại) nên không giúp kẻ tấn công phân biệt tài khoản có thật; lưu trong bộ nhớ nên reset khi khởi động lại.
@Service
public class LoginAttemptService {

    private static final int MAX_TRACKED_KEYS = 10_000;

    private final int maxFailures;
    private final Duration window;
    private final Clock clock;
    private final ConcurrentHashMap<String, Deque<Instant>> failures = new ConcurrentHashMap<>();

    @Autowired
    public LoginAttemptService(@Value("${security.login.max-failures:10}") int maxFailures,
            @Value("${security.login.window-minutes:15}") long windowMinutes) {
        this(maxFailures, Duration.ofMinutes(windowMinutes), Clock.systemUTC());
    }

    LoginAttemptService(int maxFailures, Duration window, Clock clock) {
        this.maxFailures = maxFailures;
        this.window = window;
        this.clock = clock;
    }

    // Gọi trước khi kiểm tra mật khẩu
    public void checkAllowed(String email) {
        Deque<Instant> q = failures.get(key(email));
        if (q == null) {
            return;
        }
        synchronized (q) {
            prune(q);
            if (q.size() >= maxFailures) {
                throw new TooManyRequestsException("Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau ít phút.");
            }
        }
    }

    public void recordFailure(String email) {
        if (failures.size() > MAX_TRACKED_KEYS) {
            failures.values().removeIf(q -> {
                synchronized (q) {
                    prune(q);
                    return q.isEmpty();
                }
            });
        }
        Deque<Instant> q = failures.computeIfAbsent(key(email), k -> new ArrayDeque<>());
        synchronized (q) {
            prune(q);
            q.addLast(clock.instant());
        }
    }

    public void recordSuccess(String email) {
        failures.remove(key(email));
    }

    private void prune(Deque<Instant> q) {
        Instant cutoff = clock.instant().minus(window);
        while (!q.isEmpty() && q.peekFirst().isBefore(cutoff)) {
            q.pollFirst();
        }
    }

    private static String key(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }
}
