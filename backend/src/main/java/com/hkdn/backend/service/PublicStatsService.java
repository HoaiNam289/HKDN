package com.hkdn.backend.service;

import com.hkdn.backend.dto.PublicStatsResponse;
import com.hkdn.backend.entity.CertificateStatus;
import com.hkdn.backend.entity.MaterialReviewStatus;
import com.hkdn.backend.entity.MaterialStatus;
import com.hkdn.backend.repository.CertificateRepository;
import com.hkdn.backend.repository.MaterialRepository;
import com.hkdn.backend.repository.UserRepository;
import com.hkdn.backend.repository.VerificationLogRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PublicStatsService {

    private final CertificateRepository certificates;
    private final MaterialRepository materials;
    private final UserRepository users;
    private final VerificationLogRepository verifications;

    public PublicStatsService(CertificateRepository certificates,
                              MaterialRepository materials,
                              UserRepository users,
                              VerificationLogRepository verifications) {
        this.certificates = certificates;
        this.materials = materials;
        this.users = users;
        this.verifications = verifications;
    }

    @Transactional(readOnly = true)
    public PublicStatsResponse get() {
        return new PublicStatsResponse(
                certificates.countByStatus(CertificateStatus.ISSUED),
                verifications.countByAction(VerificationLogService.ACTION),
                materials.countByStatusAndReviewStatus(MaterialStatus.ACTIVE, MaterialReviewStatus.APPROVED),
                users.countByEnabledTrueAndLockedFalse());
    }
}
