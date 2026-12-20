package com.hkdn.backend.dto;

import java.time.Instant;
import java.util.List;

/**
 * Thong ke xac thuc cua mot chung chi (cho can bo xem trong chi tiet chung chi).
 *
 * @param code           ma chung chi
 * @param total          so lan chung chi duoc tra cuu
 * @param valid          so lan co ket qua VALID
 * @param lastVerifiedAt lan tra cuu gan nhat (null neu chua ai tra cuu)
 * @param recent         toi da 5 luot gan nhat, moi nhat truoc
 */
public record CertificateVerificationStats(String code, long total, long valid, Instant lastVerifiedAt,
                                           List<VerificationLogResponse> recent) {
}
