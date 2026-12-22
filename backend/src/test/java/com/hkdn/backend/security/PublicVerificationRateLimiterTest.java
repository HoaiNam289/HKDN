package com.hkdn.backend.security;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Kiem thu gioi han so lan xac thuc cong khai theo IP. */
class PublicVerificationRateLimiterTest {

    private static final Instant START = Instant.parse("2026-12-16T08:00:00Z");

    private PublicVerificationRateLimiter limiter(int limit, Instant now) {
        PublicVerificationRateLimiter limiter = new PublicVerificationRateLimiter(limit);
        limiter.setClock(Clock.fixed(now, ZoneOffset.UTC));
        return limiter;
    }

    @Test
    void allowsUpToLimitThenBlocks() {
        PublicVerificationRateLimiter limiter = limiter(3, START);

        assertTrue(limiter.tryAcquire("1.1.1.1").allowed());
        assertTrue(limiter.tryAcquire("1.1.1.1").allowed());
        assertTrue(limiter.tryAcquire("1.1.1.1").allowed());
        PublicVerificationRateLimiter.Decision blocked = limiter.tryAcquire("1.1.1.1");

        assertFalse(blocked.allowed());
        assertEquals(60, blocked.retryAfterSeconds());
    }

    @Test
    void eachIpHasItsOwnQuota() {
        PublicVerificationRateLimiter limiter = limiter(1, START);

        assertTrue(limiter.tryAcquire("1.1.1.1").allowed());
        assertFalse(limiter.tryAcquire("1.1.1.1").allowed());
        assertTrue(limiter.tryAcquire("2.2.2.2").allowed());
    }

    @Test
    void quotaResetsAfterOneMinute() {
        PublicVerificationRateLimiter limiter = limiter(1, START);
        assertTrue(limiter.tryAcquire("1.1.1.1").allowed());
        assertFalse(limiter.tryAcquire("1.1.1.1").allowed());

        limiter.setClock(Clock.fixed(START.plus(Duration.ofSeconds(45)), ZoneOffset.UTC));
        assertEquals(15, limiter.tryAcquire("1.1.1.1").retryAfterSeconds());

        limiter.setClock(Clock.fixed(START.plus(Duration.ofSeconds(60)), ZoneOffset.UTC));
        assertTrue(limiter.tryAcquire("1.1.1.1").allowed());
    }

    @Test
    void zeroMeansNoLimit() {
        PublicVerificationRateLimiter limiter = limiter(0, START);

        for (int i = 0; i < 100; i++) {
            assertTrue(limiter.tryAcquire("1.1.1.1").allowed());
        }
    }
}
