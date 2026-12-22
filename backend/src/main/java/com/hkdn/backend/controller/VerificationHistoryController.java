package com.hkdn.backend.controller;

import com.hkdn.backend.dto.CertificateVerificationStats;
import com.hkdn.backend.dto.VerificationLogFilter;
import com.hkdn.backend.dto.VerificationLogPage;
import com.hkdn.backend.dto.VerificationSummary;
import com.hkdn.backend.service.VerificationLogService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;

/**
 * Lich su xac thuc chung chi. Nam duoi /api/issuer/** nen SecurityConfig chi cho ADMIN va ISSUER
 * (Can bo dao tao) truy cap.
 */
@RestController
@RequestMapping("/api/issuer/verifications")
public class VerificationHistoryController {

    private final VerificationLogService verificationLogs;

    public VerificationHistoryController(VerificationLogService verificationLogs) {
        this.verificationLogs = verificationLogs;
    }

    /**
     * Danh sach luot xac thuc, co the loc: method (CODE/PDF/MATERIAL), result (VALID...),
     * q (tu khoa), from / to (ngay, dang yyyy-MM-dd).
     */
    @GetMapping
    public VerificationLogPage list(@RequestParam(defaultValue = "0") int page,
                                    @RequestParam(defaultValue = "20") int size,
                                    @RequestParam(required = false) String method,
                                    @RequestParam(required = false) String result,
                                    @RequestParam(required = false) String q,
                                    @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                    @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return verificationLogs.search(VerificationLogFilter.of(method, result, q, from, to), page, size);
    }

    /** Thong ke xac thuc cua mot chung chi (hien trong chi tiet chung chi). */
    @GetMapping("/certificates/{code}")
    public CertificateVerificationStats certificate(@PathVariable String code) {
        return verificationLogs.certificateStats(code);
    }

    /** Thong ke so luot xac thuc cho cac the tren dau trang lich su. */
    @GetMapping("/summary")
    public VerificationSummary summary() {
        return verificationLogs.summary();
    }

    /** Xuat lich su (cung bo loc voi danh sach) ra file CSV mo duoc bang Excel. */
    @GetMapping("/export")
    public ResponseEntity<byte[]> export(@RequestParam(required = false) String method,
                                         @RequestParam(required = false) String result,
                                         @RequestParam(required = false) String q,
                                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        String csv = verificationLogs.exportCsv(VerificationLogFilter.of(method, result, q, from, to));
        byte[] body = ("\uFEFF" + csv).getBytes(StandardCharsets.UTF_8);
        String fileName = "lich-su-xac-thuc-" + LocalDate.now(VerificationLogFilter.ZONE) + ".csv";
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(fileName).build().toString())
                .body(body);
    }
}
