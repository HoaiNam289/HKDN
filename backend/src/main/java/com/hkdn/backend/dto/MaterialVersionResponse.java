package com.hkdn.backend.dto;

import com.hkdn.backend.entity.MaterialVersion;
import java.time.Instant;
import java.util.UUID;

public record MaterialVersionResponse(UUID id, int versionNumber, String originalFilename,
                                      String contentType, long fileSize, String contentHash,
                                      UUID signatureId, Instant createdAt) {
    public static MaterialVersionResponse from(MaterialVersion version) {
        return new MaterialVersionResponse(version.getId(), version.getVersionNumber(),
                version.getOriginalFilename(), version.getContentType(), version.getFileSize(),
                version.getContentHash(), version.getSignatureId(), version.getCreatedAt());
    }
}
