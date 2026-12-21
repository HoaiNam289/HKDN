package com.hkdn.backend.dto;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Kiem thu chuan hoa tham so loc lich su xac thuc. */
class VerificationLogFilterTest {

    @Test
    void normalizesValidValues() {
        VerificationLogFilter filter = VerificationLogFilter.of(" pdf ", "not_found", "  CERT-1 ", null, null);

        assertEquals("PDF", filter.method());
        assertEquals("NOT_FOUND", filter.result());
        assertEquals("CERT-1", filter.keyword());
    }

    @Test
    void ignoresUnknownMethodAndUnsafeResult() {
        VerificationLogFilter filter = VerificationLogFilter.of("SQL", "VALID%' OR 1=1", " ", null, null);

        assertNull(filter.method());
        assertNull(filter.result());
        assertNull(filter.keyword());
        assertTrue(filter.isEmpty());
    }

    @Test
    void datesCoverWholeDaysInVietnamTime() {
        LocalDate day = LocalDate.of(2026, 12, 10);

        VerificationLogFilter filter = VerificationLogFilter.of(null, null, null, day, day);

        assertEquals(Instant.parse("2026-12-09T17:00:00Z"), filter.from());
        assertEquals(Instant.parse("2026-12-10T17:00:00Z"), filter.to());
    }

    @Test
    void longKeywordIsCut() {
        assertEquals(100, VerificationLogFilter.of(null, null, "x".repeat(300), null, null).keyword().length());
    }
}
