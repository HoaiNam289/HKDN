package com.hkdn.backend.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Gioi han so lan xac thuc cong khai cua moi dia chi IP trong mot phut (cua so co dinh),
 * de chan viec do ma chung chi hang loat. Luu trong bo nho, du cho mot may chu.
 */
@Component
public class PublicVerificationRateLimiter {

    static final Duration WINDOW = Duration.ofMinutes(1);
    private static final int CLEANUP_THRESHOLD = 10_000;

    private final int limitPerMinute;
    private final Map<String, Window> windows = new ConcurrentHashMap<>();
    private Clock clock = Clock.systemUTC();

    public PublicVerificationRateLimiter(@Value("${verification.rate-limit.per-minute:30}") int limitPerMinute) {
        this.limitPerMinute = limitPerMinute;
    }

    /** Dung trong kiem thu. */
    void setClock(Clock clock) {
        this.clock = clock;
    }

    /** Ket qua: duoc phep hay khong, va bao nhieu giay nua thi thu lai. */
    public record Decision(boolean allowed, long retryAfterSeconds) {
    }

    public Decision tryAcquire(String clientKey) {
        if (limitPerMinute <= 0) {
            return new Decision(true, 0);
        }
        long now = clock.millis();
        String key = clientKey == null ? "unknown" : clientKey;
        if (windows.size() > CLEANUP_THRESHOLD) {
            windows.entrySet().removeIf(entry -> now - entry.getValue().start() >= WINDOW.toMillis());
        }
        Window window = windows.compute(key, (k, current) ->
                current == null || now - current.start() >= WINDOW.toMillis()
                        ? new Window(now, 1)
                        : new Window(current.start(), current.count() + 1));
        if (window.count() <= limitPerMinute) {
            return new Decision(true, 0);
        }
        long remainingMillis = WINDOW.toMillis() - (now - window.start());
        return new Decision(false, Math.max(1, (remainingMillis + 999) / 1000));
    }

    private record Window(long start, int count) {
    }
}
