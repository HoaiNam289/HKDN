package com.hkdn.backend.service;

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
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;
import java.util.TreeMap;

/** Ghi va doc lich su xac thuc chung chi (luu trong bang audit_logs). */
@Service
public class VerificationLogService {

    public static final String ACTION = "CERTIFICATE_VERIFIED";
    public static final String ENTITY_TYPE = "CERTIFICATE";
    public static final String METHOD_CODE = "CODE";
    public static final String METHOD_PDF = "PDF";
    public static final String METHOD_MATERIAL = "MATERIAL";
    public static final String ENTITY_TYPE_MATERIAL = "MATERIAL";

    private static final int MAX_PAGE_SIZE = 100;

    private final AuditLogRepository auditLogs;
    private final VerificationLogRepository history;
    private final VerificationLogSearch search;
    private Clock clock = Clock.systemUTC();

    public VerificationLogService(AuditLogRepository auditLogs, VerificationLogRepository history,
                                  VerificationLogSearch search) {
        this.auditLogs = auditLogs;
        this.history = history;
        this.search = search;
    }

    /**
     * Ghi lai mot lan xac thuc. Nguoi xac thuc la khach (khong dang nhap) nen actor de trong.
     *
     * @param method        METHOD_CODE hoac METHOD_PDF (hoc lieu dung recordMaterial)
     * @param submittedCode ma nguoi dung nhap (dung khi khong tim thay chung chi)
     */
    @Transactional
    public void record(String method, String submittedCode, VerificationResponse result, String ipAddress) {
        AuditLog entry = new AuditLog();
        entry.setAction(ACTION);
        entry.setEntityType(ENTITY_TYPE);
        entry.setEntityId(truncate(result.code() != null ? result.code() : submittedCode, 100));
        entry.setDetails("method=" + method + ";status=" + result.status());
        entry.setIpAddress(truncate(ipAddress, 64));
        auditLogs.save(entry);
    }

    /** Ghi lai mot lan xac thuc file hoc lieu; doi tuong ghi la ten hoc lieu (rong neu khong khop). */
    @Transactional
    public void recordMaterial(MaterialVerificationResponse result, String ipAddress) {
        AuditLog entry = new AuditLog();
        entry.setAction(ACTION);
        entry.setEntityType(ENTITY_TYPE_MATERIAL);
        entry.setEntityId(truncate(result.title(), 100));
        entry.setDetails("method=" + METHOD_MATERIAL + ";status=" + result.status());
        entry.setIpAddress(truncate(ipAddress, 64));
        auditLogs.save(entry);
    }

    /** Lay lich su xac thuc, moi nhat truoc. */
    @Transactional(readOnly = true)
    public VerificationLogPage list(int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        Page<VerificationLogRow> rows = history.findByAction(ACTION, PageRequest.of(safePage, safeSize));
        return new VerificationLogPage(
                rows.map(this::toResponse).getContent(),
                rows.getTotalElements(),
                safePage,
                safeSize);
    }

    /** Dung trong kiem thu de co dinh "hom nay". */
    void setClock(Clock clock) {
        this.clock = clock;
    }

    /** Thong ke so luot xac thuc: tong, hom nay, 7 ngay, theo ket qua va theo cach xac thuc. */
    @Transactional(readOnly = true)
    public VerificationSummary summary() {
        Map<String, Long> byResult = new TreeMap<>();
        Map<String, Long> byMethod = new TreeMap<>();
        long total = 0;
        for (Object[] row : history.countByDetails(ACTION)) {
            String details = (String) row[0];
            long count = ((Number) row[1]).longValue();
            total += count;
            byResult.merge(valueOrUnknown(detail(details, "status")), count, Long::sum);
            byMethod.merge(valueOrUnknown(detail(details, "method")), count, Long::sum);
        }
        LocalDate today = LocalDate.now(clock.withZone(VerificationLogFilter.ZONE));
        Instant startOfToday = today.atStartOfDay(VerificationLogFilter.ZONE).toInstant();
        Instant startOfWeek = today.minusDays(6).atStartOfDay(VerificationLogFilter.ZONE).toInstant();
        return new VerificationSummary(
                total,
                history.countSince(ACTION, startOfToday),
                history.countSince(ACTION, startOfWeek),
                byResult.getOrDefault("VALID", 0L),
                byResult,
                byMethod);
    }

    private static String valueOrUnknown(String value) {
        return value == null || value.isBlank() ? "UNKNOWN" : value;
    }

    /** Lay lich su xac thuc theo bo loc, moi nhat truoc. Khong loc thi giong list(). */
    @Transactional(readOnly = true)
    public VerificationLogPage search(VerificationLogFilter filter, int page, int size) {
        if (filter == null || filter.isEmpty()) {
            return list(page, size);
        }
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        Page<VerificationLogRow> rows = search.search(ACTION, filter, PageRequest.of(safePage, safeSize));
        return new VerificationLogPage(
                rows.map(this::toResponse).getContent(),
                rows.getTotalElements(),
                safePage,
                safeSize);
    }

    private VerificationLogResponse toResponse(VerificationLogRow row) {
        return new VerificationLogResponse(
                row.id(),
                row.entityId(),
                detail(row.details(), "method"),
                detail(row.details(), "status"),
                row.ipAddress(),
                row.createdAt());
    }

    /** Doc gia tri trong chuoi dang "method=CODE;status=VALID". */
    private static String detail(String details, String key) {
        if (details == null) {
            return null;
        }
        for (String part : details.split(";")) {
            String[] pair = part.split("=", 2);
            if (pair.length == 2 && pair[0].trim().equals(key)) {
                return pair[1].trim();
            }
        }
        return null;
    }

    private static String truncate(String value, int max) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.length() <= max ? trimmed : trimmed.substring(0, max);
    }
}
