package com.hkdn.backend.service;

import com.hkdn.backend.dto.CertificateVerificationStats;
import com.hkdn.backend.dto.MaterialVerificationResponse;
import com.hkdn.backend.dto.VerificationLogFilter;
import com.hkdn.backend.dto.VerificationLogPage;
import com.hkdn.backend.dto.VerificationLogResponse;
import com.hkdn.backend.dto.VerificationLogRow;
import com.hkdn.backend.dto.VerificationResponse;
import com.hkdn.backend.dto.VerificationSummary;
import com.hkdn.backend.entity.AuditLog;
import com.hkdn.backend.repository.AuditLogRepository;
import com.hkdn.backend.repository.VerificationLogRepository;
import com.hkdn.backend.repository.VerificationLogSearch;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Kiem thu ghi va doc lich su xac thuc chung chi. */
class VerificationLogServiceTest {

    private AuditLogRepository auditLogs;
    private VerificationLogRepository history;
    private VerificationLogSearch search;
    private VerificationLogService service;

    @BeforeEach
    void setUp() {
        auditLogs = mock(AuditLogRepository.class);
        history = mock(VerificationLogRepository.class);
        search = mock(VerificationLogSearch.class);
        service = new VerificationLogService(auditLogs, history, search);
    }

    @Test
    void recordStoresCertificateCodeMethodAndResult() {
        VerificationResponse valid = new VerificationResponse("VALID", true, true, "CERT-TEST-002",
                "Chung chi", "Nhuan", "UTH", Instant.now(), null, "ok", "hash", null, "UNAVAILABLE", null, null, null, null, null);

        service.record(VerificationLogService.METHOD_CODE, "cert-test-002", valid, "127.0.0.1");

        AuditLog saved = captureSaved();
        assertEquals("CERTIFICATE_VERIFIED", field(saved, "action"));
        assertEquals("CERTIFICATE", field(saved, "entityType"));
        assertEquals("CERT-TEST-002", field(saved, "entityId"));
        assertEquals("method=CODE;status=VALID", field(saved, "details"));
        assertEquals("127.0.0.1", field(saved, "ipAddress"));
        assertNull(field(saved, "actor"));
    }

    @Test
    void recordMaterialStoresTitleMethodAndResult() {
        MaterialVerificationResponse valid = new MaterialVerificationResponse("VALID", true, true,
                "Giao trinh Co so du lieu", "Khoa CNTT", "CSDL", 1, 1, "csdl.pdf", "Can bo", Instant.now(), "hash", "ok");

        service.recordMaterial(valid, "127.0.0.1");

        AuditLog saved = captureSaved();
        assertEquals("CERTIFICATE_VERIFIED", field(saved, "action"));
        assertEquals("MATERIAL", field(saved, "entityType"));
        assertEquals("Giao trinh Co so du lieu", field(saved, "entityId"));
        assertEquals("method=MATERIAL;status=VALID", field(saved, "details"));
    }

    @Test
    void recordMaterialWithoutMatchLeavesEntityEmpty() {
        service.recordMaterial(MaterialVerificationResponse.withoutMaterial("NOT_FOUND", "none"), "127.0.0.1");

        AuditLog saved = captureSaved();
        assertNull(field(saved, "entityId"));
        assertEquals("method=MATERIAL;status=NOT_FOUND", field(saved, "details"));
    }

    @Test
    void recordUsesSubmittedCodeWhenCertificateNotFound() {
        VerificationResponse notFound = VerificationResponse.withoutCertificate("NOT_FOUND", "Certificate was not found");

        service.record(VerificationLogService.METHOD_CODE, "  MA-KHONG-CO  ", notFound, "127.0.0.1");

        AuditLog saved = captureSaved();
        assertEquals("MA-KHONG-CO", field(saved, "entityId"));
        assertEquals("method=CODE;status=NOT_FOUND", field(saved, "details"));
    }

    @Test
    void recordTruncatesLongValues() {
        VerificationResponse notFound = VerificationResponse.withoutCertificate("NOT_FOUND", "x");
        String longCode = "A".repeat(300);
        String longIp = "1".repeat(200);

        service.record(VerificationLogService.METHOD_PDF, longCode, notFound, longIp);

        AuditLog saved = captureSaved();
        assertEquals(100, ((String) field(saved, "entityId")).length());
        assertEquals(64, ((String) field(saved, "ipAddress")).length());
    }

    @Test
    void listParsesDetailsIntoMethodAndResult() {
        UUID id = UUID.randomUUID();
        Instant at = Instant.parse("2026-11-29T09:15:12Z");
        VerificationLogRow row = new VerificationLogRow(id, "CERT-TEST-002", "method=PDF;status=UNVERIFIED", "::1", at);
        when(history.findByAction(eq(VerificationLogService.ACTION), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(row), PageRequest.of(0, 20), 1));

        VerificationLogPage page = service.list(0, 20);

        assertEquals(1, page.total());
        VerificationLogResponse item = page.items().get(0);
        assertEquals(id, item.id());
        assertEquals("CERT-TEST-002", item.certificateCode());
        assertEquals("PDF", item.method());
        assertEquals("UNVERIFIED", item.result());
        assertEquals("::1", item.ipAddress());
        assertEquals(at, item.verifiedAt());
    }

    @Test
    void listClampsPageAndSize() {
        when(history.findByAction(eq(VerificationLogService.ACTION), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 100), 0));

        VerificationLogPage page = service.list(-5, 1000);

        assertEquals(0, page.page());
        assertEquals(100, page.size());
        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        verify(history).findByAction(eq(VerificationLogService.ACTION), pageable.capture());
        assertEquals(0, pageable.getValue().getPageNumber());
        assertEquals(100, pageable.getValue().getPageSize());
    }

    @Test
    void searchWithoutFilterUsesPlainList() {
        when(history.findByAction(eq(VerificationLogService.ACTION), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 20), 0));

        service.search(VerificationLogFilter.empty(), 0, 20);

        verify(history).findByAction(eq(VerificationLogService.ACTION), any(Pageable.class));
        verifyNoInteractions(search);
    }

    @Test
    void searchWithFilterUsesSearchRepository() {
        VerificationLogFilter filter = VerificationLogFilter.of("PDF", null, null, null, null);
        VerificationLogRow row = new VerificationLogRow(UUID.randomUUID(), "CERT-1", "method=PDF;status=VALID",
                "::1", Instant.now());
        when(search.search(eq(VerificationLogService.ACTION), eq(filter), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(row), PageRequest.of(0, 20), 1));

        VerificationLogPage page = service.search(filter, 0, 20);

        assertEquals(1, page.total());
        assertEquals("PDF", page.items().get(0).method());
    }

    @Test
    void summaryCountsByResultMethodAndTime() {
        when(history.countByDetails(VerificationLogService.ACTION)).thenReturn(List.of(
                new Object[]{"method=CODE;status=VALID", 5L},
                new Object[]{"method=PDF;status=VALID", 2L},
                new Object[]{"method=PDF;status=UNVERIFIED", 1L},
                new Object[]{"method=MATERIAL;status=NOT_FOUND", 3L}));
        // 2026-12-10 08:00 gio Viet Nam
        service.setClock(Clock.fixed(Instant.parse("2026-12-10T01:00:00Z"), ZoneOffset.UTC));
        Instant startOfToday = Instant.parse("2026-12-09T17:00:00Z");
        Instant startOfWeek = Instant.parse("2026-12-03T17:00:00Z");
        when(history.countSince(VerificationLogService.ACTION, startOfToday)).thenReturn(4L);
        when(history.countSince(VerificationLogService.ACTION, startOfWeek)).thenReturn(9L);

        VerificationSummary summary = service.summary();

        assertEquals(11, summary.total());
        assertEquals(7, summary.valid());
        assertEquals(4, summary.today());
        assertEquals(9, summary.last7Days());
        assertEquals(7L, summary.byResult().get("VALID"));
        assertEquals(3L, summary.byResult().get("NOT_FOUND"));
        assertEquals(5L, summary.byMethod().get("CODE"));
        assertEquals(3L, summary.byMethod().get("PDF"));
        assertEquals(3L, summary.byMethod().get("MATERIAL"));
    }

    @Test
    void summaryOfEmptyHistoryIsZero() {
        when(history.countByDetails(VerificationLogService.ACTION)).thenReturn(List.of());

        VerificationSummary summary = service.summary();

        assertEquals(0, summary.total());
        assertEquals(0, summary.valid());
        assertEquals(0, summary.byResult().size());
    }

    @Test
    void exportCsvWritesHeaderAndVietnameseLabels() {
        VerificationLogRow row = new VerificationLogRow(UUID.randomUUID(), "CERT-TEST-002",
                "method=CODE;status=VALID", "127.0.0.1", Instant.parse("2026-12-10T01:02:03Z"));
        when(search.rows(eq(VerificationLogService.ACTION), any(VerificationLogFilter.class), eq(0), anyInt()))
                .thenReturn(List.of(row));

        String csv = service.exportCsv(VerificationLogFilter.empty());

        String[] lines = csv.split("\r\n");
        assertEquals("Thời gian,Chứng chỉ / Học liệu,Cách xác thực,Kết quả,Địa chỉ IP", lines[0]);
        assertEquals("10/12/2026 08:02:03,CERT-TEST-002,Mã / QR,Hợp lệ,127.0.0.1", lines[1]);
    }

    @Test
    void exportCsvLimitsRows() {
        when(search.rows(any(), any(), anyInt(), anyInt())).thenReturn(List.of());

        service.exportCsv(null);

        verify(search).rows(eq(VerificationLogService.ACTION), eq(VerificationLogFilter.empty()), eq(0),
                eq(VerificationLogService.MAX_EXPORT_ROWS));
    }

    @Test
    void csvCellQuotesSpecialCharacters() {
        assertEquals("\"Giao trinh, tap 1\"", VerificationLogService.csvCell("Giao trinh, tap 1"));
        assertEquals("\"noi \"\"dung\"\"\"", VerificationLogService.csvCell("noi \"dung\""));
        assertEquals("", VerificationLogService.csvCell(null));
    }

    @Test
    void csvCellBlocksSpreadsheetFormulas() {
        assertEquals("'=HYPERLINK(1)", VerificationLogService.csvCell("=HYPERLINK(1)"));
        assertEquals("'+1", VerificationLogService.csvCell("+1"));
        assertEquals("'@SUM(A1)", VerificationLogService.csvCell("@SUM(A1)"));
        assertEquals("CERT-1", VerificationLogService.csvCell("CERT-1"));
    }

    @Test
    void exportCsvKeepsUnknownValuesAndEmptyCells() {
        VerificationLogRow row = new VerificationLogRow(UUID.randomUUID(), null, "status=SOMETHING_NEW", null,
                Instant.parse("2026-12-10T01:02:03Z"));
        when(search.rows(any(), any(), anyInt(), anyInt())).thenReturn(List.of(row));

        String[] lines = service.exportCsv(VerificationLogFilter.empty()).split("\r\n");

        assertEquals("10/12/2026 08:02:03,,,SOMETHING_NEW,", lines[1]);
    }

    @Test
    void certificateStatsCountsTotalValidAndLatest() {
        Instant latest = Instant.parse("2026-12-20T03:00:00Z");
        VerificationLogRow newest = new VerificationLogRow(UUID.randomUUID(), "CERT-TEST-002",
                "method=CODE;status=VALID", "127.0.0.1", latest);
        VerificationLogRow older = new VerificationLogRow(UUID.randomUUID(), "CERT-TEST-002",
                "method=PDF;status=UNVERIFIED", "127.0.0.1", latest.minusSeconds(3600));
        when(history.findByEntity(eq(VerificationLogService.ACTION), eq("CERTIFICATE"), eq("CERT-TEST-002"),
                any(Pageable.class))).thenReturn(new PageImpl<>(List.of(newest, older), PageRequest.of(0, 5), 12));
        when(history.countByEntityAndDetails(VerificationLogService.ACTION, "CERTIFICATE", "CERT-TEST-002",
                "%;status=VALID")).thenReturn(9L);

        CertificateVerificationStats stats = service.certificateStats("  CERT-TEST-002 ");

        assertEquals("CERT-TEST-002", stats.code());
        assertEquals(12, stats.total());
        assertEquals(9, stats.valid());
        assertEquals(latest, stats.lastVerifiedAt());
        assertEquals(2, stats.recent().size());
        assertEquals("CODE", stats.recent().get(0).method());
    }

    @Test
    void certificateStatsOfUnverifiedCertificateIsEmpty() {
        when(history.findByEntity(any(), any(), any(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 5), 0));

        CertificateVerificationStats stats = service.certificateStats("CERT-MOI");

        assertEquals(0, stats.total());
        assertNull(stats.lastVerifiedAt());
    }

    @Test
    void certificateStatsWithBlankCodeSkipsQueries() {
        CertificateVerificationStats stats = service.certificateStats(" ");

        assertEquals(0, stats.total());
        verifyNoInteractions(history);
    }

    private AuditLog captureSaved() {
        ArgumentCaptor<AuditLog> captor = ArgumentCaptor.forClass(AuditLog.class);
        verify(auditLogs).save(captor.capture());
        return captor.getValue();
    }

    private static Object field(Object target, String name) {
        return ReflectionTestUtils.getField(target, name);
    }
}
