package com.hkdn.backend.repository;

import com.hkdn.backend.dto.VerificationLogFilter;
import com.hkdn.backend.dto.VerificationLogRow;
import com.hkdn.backend.entity.AuditLog;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** Chay truy van loc lich su xac thuc tren co so du lieu H2 (moi bai tu rollback). */
@SpringBootTest
@ActiveProfiles("test")
@Transactional
class VerificationLogSearchTest {

    private static final String ACTION = "CERTIFICATE_VERIFIED";

    @Autowired
    private AuditLogRepository auditLogs;
    @Autowired
    private VerificationLogSearch search;
    @Autowired
    private VerificationLogRepository history;
    @Autowired
    private EntityManager entityManager;

    @BeforeEach
    void seed() {
        log("CERT-TEST-001", "method=CODE;status=VALID", "10.0.0.1", "2026-12-01T03:00:00Z");
        log("CERT-TEST-002", "method=PDF;status=UNVERIFIED", "10.0.0.2", "2026-12-05T03:00:00Z");
        log("Giao trinh 100%_dung", "method=MATERIAL;status=VALID", "10.0.0.3", "2026-12-10T03:00:00Z");
        log("MA-KHONG-CO", "method=CODE;status=NOT_FOUND", "10.0.0.4", "2026-12-10T05:00:00Z");
        AuditLog other = new AuditLog();
        other.setAction("USER_LOGIN");
        other.setEntityType("USER");
        other.setDetails("method=CODE;status=VALID");
        auditLogs.saveAndFlush(other);
    }

    @Test
    void onlyVerificationEntriesNewestFirst() {
        List<VerificationLogRow> rows = search.rows(ACTION, VerificationLogFilter.empty(), 0, 10);

        assertEquals(4, rows.size());
        assertEquals("MA-KHONG-CO", rows.get(0).entityId());
        assertEquals("CERT-TEST-001", rows.get(3).entityId());
    }

    @Test
    void filtersByMethod() {
        assertEquals(2, count(VerificationLogFilter.of("CODE", null, null, null, null)));
        assertEquals(1, count(VerificationLogFilter.of("MATERIAL", null, null, null, null)));
    }

    @Test
    void filtersByResult() {
        assertEquals(2, count(VerificationLogFilter.of(null, "VALID", null, null, null)));
        assertEquals(1, count(VerificationLogFilter.of("CODE", "VALID", null, null, null)));
    }

    @Test
    void keywordMatchesCodeOrIpIgnoringCase() {
        assertEquals(2, count(VerificationLogFilter.of(null, null, "cert-test", null, null)));
        assertEquals(1, count(VerificationLogFilter.of(null, null, "10.0.0.4", null, null)));
    }

    @Test
    void keywordTreatsPercentAndUnderscoreLiterally() {
        assertEquals(1, count(VerificationLogFilter.of(null, null, "100%_", null, null)));
        assertEquals(1, count(VerificationLogFilter.of(null, null, "%", null, null)));
    }

    @Test
    void filtersByDateRange() {
        LocalDate dec10 = LocalDate.of(2026, 12, 10);
        assertEquals(2, count(VerificationLogFilter.of(null, null, null, dec10, dec10)));
        assertEquals(2, count(VerificationLogFilter.of(null, null, null, LocalDate.of(2026, 12, 1),
                LocalDate.of(2026, 12, 5))));
    }

    @Test
    void pagesResults() {
        Page<VerificationLogRow> page = search.search(ACTION, VerificationLogFilter.empty(), PageRequest.of(1, 3));

        assertEquals(4, page.getTotalElements());
        assertEquals(1, page.getContent().size());
    }

    @Test
    void summaryQueriesGroupAndCountByTime() {
        List<Object[]> groups = history.countByDetails(ACTION);
        long total = groups.stream().mapToLong(row -> ((Number) row[1]).longValue()).sum();

        assertEquals(4, groups.size());
        assertEquals(4, total);
        assertEquals(2, history.countSince(ACTION, Instant.parse("2026-12-10T00:00:00Z")));
    }

    @Test
    void certificateQueriesMatchCodeIgnoringCaseNewestFirst() {
        log("CERT-TEST-001", "method=PDF;status=UNVERIFIED", "10.0.0.5", "2026-12-12T03:00:00Z");
        log("cert-test-001", "method=CODE;status=VALID", "10.0.0.6", "2026-12-15T03:00:00Z");

        Page<VerificationLogRow> page = history.findByEntity(ACTION, "CERTIFICATE", "Cert-Test-001", PageRequest.of(0, 5));

        assertEquals(3, page.getTotalElements());
        assertEquals("10.0.0.6", page.getContent().get(0).ipAddress());
        assertEquals(2, history.countByEntityAndDetails(ACTION, "CERTIFICATE", "CERT-TEST-001", "%;status=VALID"));
        assertEquals(0, history.findByEntity(ACTION, "CERTIFICATE", "CERT-TEST-00", PageRequest.of(0, 5)).getTotalElements());
    }

    private long count(VerificationLogFilter filter) {
        return search.count(ACTION, filter);
    }

    private void log(String entityId, String details, String ip, String at) {
        AuditLog entry = new AuditLog();
        entry.setAction(ACTION);
        entry.setEntityType("CERTIFICATE");
        entry.setEntityId(entityId);
        entry.setDetails(details);
        entry.setIpAddress(ip);
        AuditLog saved = auditLogs.saveAndFlush(entry);
        entityManager.createNativeQuery("update audit_logs set created_at = :at where id = :id")
                .setParameter("at", Instant.parse(at))
                .setParameter("id", ReflectionTestUtils.getField(saved, "id"))
                .executeUpdate();
        entityManager.clear();
    }
}
