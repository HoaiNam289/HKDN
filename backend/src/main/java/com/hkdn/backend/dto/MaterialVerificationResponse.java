package com.hkdn.backend.dto;

import java.time.Instant;

/**
 * Ket qua xac thuc mot file hoc lieu so.
 *
 * @param status         VALID | UNVERIFIED | UNSIGNED | PENDING | ARCHIVED | NOT_FOUND | INVALID
 * @param signatureValid chu ky so cua phien ban khop voi ma bam file
 * @param latestVersion  file la phien ban moi nhat cua hoc lieu
 * @param versionNumber  so phien ban cua file nay
 * @param currentVersion so phien ban moi nhat cua hoc lieu
 * @param signedBy       ho ten nguoi duyet va ky so
 */
public record MaterialVerificationResponse(
        String status,
        boolean signatureValid,
        boolean latestVersion,
        String title,
        String author,
        String subject,
        Integer versionNumber,
        Integer currentVersion,
        String fileName,
        String signedBy,
        Instant signedAt,
        String contentHash,
        String message,
        String blockchainStatus,
        String blockchainTxHash,
        Long blockchainBlockNumber,
        Instant blockchainConfirmedAt,
        String blockchainNetwork) {

    /** Backward-compatible constructor for existing audit/test callers. */
    public MaterialVerificationResponse(String status, boolean signatureValid, boolean latestVersion,
                                        String title, String author, String subject, Integer versionNumber,
                                        Integer currentVersion, String fileName, String signedBy,
                                        Instant signedAt, String contentHash, String message) {
        this(status, signatureValid, latestVersion, title, author, subject, versionNumber, currentVersion,
                fileName, signedBy, signedAt, contentHash, message, null, null, null, null, null);
    }

    /** Ket qua khong gan voi hoc lieu nao (khong tim thay, file loi...). */
    public static MaterialVerificationResponse withoutMaterial(String status, String message) {
        return new MaterialVerificationResponse(status, false, false, null, null, null,
                null, null, null, null, null, null, message);
    }
}
