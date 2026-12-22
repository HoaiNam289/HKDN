package com.hkdn.backend.dto;

import com.hkdn.backend.entity.AuditLog;

import java.time.Instant;
import java.util.UUID;

public record AuditLogResponse(
        UUID id,
        UUID actorId,
        String actorEmail,
        String actorName,
        String action,
        String entityType,
        String entityId,
        String details,
        String ipAddress,
        Instant createdAt
) {
    public static AuditLogResponse from(AuditLog log) {
        return new AuditLogResponse(
                log.getId(),
                log.getActor() == null ? null : log.getActor().getId(),
                log.getActor() == null ? null : log.getActor().getEmail(),
                log.getActor() == null ? null : log.getActor().getFullName(),
                log.getAction(), log.getEntityType(), log.getEntityId(), log.getDetails(),
                log.getIpAddress(), log.getCreatedAt());
    }
}
