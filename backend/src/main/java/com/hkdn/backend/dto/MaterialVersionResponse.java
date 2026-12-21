package com.hkdn.backend.dto;

import com.hkdn.backend.entity.MaterialVersion;

import java.time.Instant;
import java.util.UUID;

public record MaterialVersionResponse(
        UUID id,
        UUID materialId,
        int versionNumber,
        String originalFilename,
        String contentType,
        long fileSize,
        String contentHash,
        UUID signatureId,
        UUID uploadedById,
        String uploadedByName,
        Instant createdAt
) {
    public static MaterialVersionResponse from(MaterialVersion v) {
        return new MaterialVersionResponse(
                v.getId(),
                v.getMaterial().getId(),
                v.getVersionNumber(),
                v.getOriginalFilename(),
                v.getContentType(),
                v.getFileSize(),
                v.getContentHash(),
                v.getSignatureId(),
                v.getUploadedBy() != null ? v.getUploadedBy().getId() : null,
                v.getUploadedBy() != null ? v.getUploadedBy().getFullName() : null,
                v.getCreatedAt()
        );
    }
}
