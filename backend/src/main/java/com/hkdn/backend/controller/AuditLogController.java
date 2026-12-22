package com.hkdn.backend.controller;

import com.hkdn.backend.dto.AuditLogResponse;
import com.hkdn.backend.repository.AuditLogRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/audit-logs")
@PreAuthorize("hasRole('ADMIN')")
public class AuditLogController {
    private final AuditLogRepository logs;

    public AuditLogController(AuditLogRepository logs) {
        this.logs = logs;
    }

    @GetMapping
    public Page<AuditLogResponse> list(Pageable pageable) {
        return logs.findAllByOrderByCreatedAtDesc(pageable).map(AuditLogResponse::from);
    }
}
