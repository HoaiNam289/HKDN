package com.hkdn.backend.dto;

import com.hkdn.backend.entity.Material;
import com.hkdn.backend.entity.MaterialReviewStatus;
import com.hkdn.backend.entity.MaterialStatus;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record MaterialDetailResponse(
        UUID id,
        String title,
        String author,
        String description,
        String subject,
        UUID subjectId,
        String subjectName,
        UUID materialTypeId,
        String materialTypeName,
        UUID ownerId,
        String ownerName,
        MaterialStatus status,
        MaterialReviewStatus reviewStatus,
        String reviewedByName,
        Instant reviewedAt,
        String rejectReason,
        int currentVersion,
        MaterialVersionResponse latestVersion,
        List<MaterialVersionResponse> versions,
        Instant createdAt,
        Instant updatedAt,
        Instant archivedAt
) {
    public static MaterialDetailResponse from(Material m, List<MaterialVersionResponse> versions) {
        MaterialVersionResponse latest = versions.isEmpty() ? null : versions.get(0);
        return new MaterialDetailResponse(
                m.getId(),
                m.getTitle(),
                m.getAuthor(),
                m.getDescription(),
                m.getSubject(),
                m.getSubjectEntity() != null ? m.getSubjectEntity().getId() : null,
                m.getSubjectEntity() != null ? m.getSubjectEntity().getName() : null,
                m.getMaterialType() != null ? m.getMaterialType().getId() : null,
                m.getMaterialType() != null ? m.getMaterialType().getName() : null,
                m.getOwner() != null ? m.getOwner().getId() : null,
                m.getOwner() != null ? m.getOwner().getFullName() : null,
                m.getStatus(),
                m.getReviewStatus(),
                m.getReviewedBy() != null ? m.getReviewedBy().getFullName() : null,
                m.getReviewedAt(),
                m.getRejectReason(),
                m.getCurrentVersion(),
                latest,
                versions,
                m.getCreatedAt(),
                m.getUpdatedAt(),
                m.getArchivedAt()
        );
    }
}
