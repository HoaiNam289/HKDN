package com.hkdn.backend.dto;

import com.hkdn.backend.entity.BlockchainStatus;
import com.hkdn.backend.entity.BlockchainTransaction;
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
        Instant createdAt,
        String blockchainTxHash,
        BlockchainStatus blockchainStatus,
        Instant blockchainConfirmedAt,
        Long blockchainBlockNumber,
        String blockchainNetwork,
        String blockchainContractAddress,
        String blockchainError
) {
    public static MaterialVersionResponse from(MaterialVersion v) {
        return from(v, null);
    }

    public static MaterialVersionResponse from(MaterialVersion v, BlockchainTransaction transaction) {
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
                v.getCreatedAt(),
                transaction == null ? null : transaction.getTransactionHash(),
                transaction == null ? null : transaction.getStatus(),
                transaction == null ? null : transaction.getConfirmedAt(),
                transaction == null ? null : transaction.getBlockNumber(),
                transaction == null ? null : transaction.getNetwork(),
                transaction == null ? null : transaction.getContractAddress(),
                transaction == null ? null : transaction.getErrorMessage()
        );
    }
}
