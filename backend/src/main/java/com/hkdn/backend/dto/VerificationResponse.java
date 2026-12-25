package com.hkdn.backend.dto;
import java.time.Instant;
/**
 * Ket qua xac thuc. blockchainStatus: CONFIRMED | MISMATCH | UNAVAILABLE, null khi chua den buoc doi chieu.
 * revokedAt / revocationReason: chi co khi chung chi da bi thu hoi.
 * blockchainBlockNumber / Network / ConfirmedAt: giao dich ghi chung chi len Blockchain (neu da xac nhan).
 */
public record VerificationResponse(String status,boolean signatureValid,boolean hashValid,String code,String title,String recipientName,String issuerName,Instant issuedAt,Instant expiresAt,String message,String contentHash,String blockchainTxHash,String blockchainStatus,Instant revokedAt,String revocationReason,Long blockchainBlockNumber,String blockchainNetwork,Instant blockchainConfirmedAt) {
    /** Ket qua khong gan voi chung chi nao (khong tim thay, file khong hop le...). */
    public static VerificationResponse withoutCertificate(String status, String message) {
        return new VerificationResponse(status, false, false, null, null, null, null, null, null, message, null, null, null, null, null, null, null, null);
    }
}
