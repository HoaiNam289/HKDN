package com.hkdn.backend.service;

import com.hkdn.backend.dto.VerificationResponse;
import com.hkdn.backend.entity.BlockchainStatus;
import com.hkdn.backend.entity.BlockchainTransaction;
import com.hkdn.backend.entity.Certificate;
import com.hkdn.backend.entity.CertificateStatus;
import com.hkdn.backend.entity.DigitalSignature;
import com.hkdn.backend.repository.CertificateRepository;
import com.hkdn.backend.repository.DigitalSignatureRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.Optional;
import java.time.Instant;

@Service
public class VerificationService {
    private final CertificateRepository certificates;
    private final DigitalSignatureRepository signatures;
    private final HashService hashes;
    private final CertificateDocumentService documents;
    private final DigitalSignatureService signatureService;
    private final BlockchainService blockchain;

    public VerificationService(CertificateRepository certificates, DigitalSignatureRepository signatures,
                                HashService hashes, CertificateDocumentService documents,
                                DigitalSignatureService signatureService, BlockchainService blockchain) {
        this.certificates = certificates;
        this.signatures = signatures;
        this.hashes = hashes;
        this.documents = documents;
        this.signatureService = signatureService;
        this.blockchain = blockchain;
    }

    public static final String BLOCKCHAIN_CONFIRMED = "CONFIRMED";
    public static final String BLOCKCHAIN_MISMATCH = "MISMATCH";
    public static final String BLOCKCHAIN_UNAVAILABLE = "UNAVAILABLE";
    /** Ma bam co tren chuoi nhung da bi thu hoi tren hop dong. */
    public static final String BLOCKCHAIN_REVOKED = "REVOKED";

    @Transactional(readOnly = true)
    public VerificationResponse certificate(String code) {
        Optional<Certificate> found = certificates.findByCodeIgnoreCase(code);
        if (found.isEmpty()) {
            return VerificationResponse.withoutCertificate("NOT_FOUND", "Certificate was not found");
        }
        Certificate certificate = found.get();
        if (certificate.getStatus() == CertificateStatus.REVOKED) {
            return response(certificate, "REVOKED", false, false, "Certificate has been revoked", null);
        }
        if (certificate.getStatus() != CertificateStatus.ISSUED) {
            return response(certificate, "PENDING", false, false, "Certificate is not issued yet", null);
        }
        if (certificate.getExpiresAt() != null && !certificate.getExpiresAt().isAfter(Instant.now())) {
            return response(certificate, "EXPIRED", false, false, "Certificate has expired", null);
        }
        String hash = hashes.sha256(documents.pdf(certificate));
        boolean hashValid = hash.equalsIgnoreCase(certificate.getContentHash());
        DigitalSignature signature = certificate.getSignatureId() == null ? null
                : signatures.findById(certificate.getSignatureId()).orElse(null);
        boolean signatureValid = signatureService.verify(signature, hash);
        String blockchainStatus = blockchainStatus(hash);
        if (!hashValid || !signatureValid) {
            return response(certificate, "UNVERIFIED", signatureValid, hashValid,
                    "Certificate evidence could not be fully verified", blockchainStatus);
        }
        if (BLOCKCHAIN_MISMATCH.equals(blockchainStatus)) {
            return response(certificate, "UNVERIFIED", signatureValid, hashValid,
                    "Certificate hash is not recorded on blockchain", blockchainStatus);
        }
        if (BLOCKCHAIN_REVOKED.equals(blockchainStatus)) {
            return response(certificate, "UNVERIFIED", signatureValid, hashValid,
                    "Certificate is revoked on blockchain", blockchainStatus);
        }
        return response(certificate, "VALID", signatureValid, hashValid, "Certificate is valid", blockchainStatus);
    }

    /**
     * Doi chieu ma bam voi Blockchain (doc ban ghi tren hop dong EduCertifyRegistry).
     * CONFIRMED: ma bam co tren chuoi; REVOKED: co tren chuoi nhung da bi thu hoi;
     * MISMATCH: Blockchain hoat dong nhung khong co ma bam nay;
     * UNAVAILABLE: chua cau hinh Blockchain hoac khong ket noi duoc (khong lam hong ket qua xac thuc).
     */
    private String blockchainStatus(String hash) {
        try {
            if (!blockchain.available()) {
                return BLOCKCHAIN_UNAVAILABLE;
            }
            Optional<BlockchainLookup> record = blockchain.lookup(hash);
            if (record.isPresent()) {
                BlockchainLookup found = record.get();
                if (!found.registered()) {
                    return BLOCKCHAIN_MISMATCH;
                }
                return found.revoked() ? BLOCKCHAIN_REVOKED : BLOCKCHAIN_CONFIRMED;
            }
            return blockchain.verify(hash)
                    .map(onChain -> onChain ? BLOCKCHAIN_CONFIRMED : BLOCKCHAIN_MISMATCH)
                    .orElse(BLOCKCHAIN_UNAVAILABLE);
        } catch (RuntimeException exception) {
            return BLOCKCHAIN_UNAVAILABLE;
        }
    }

    @Transactional(readOnly = true)
    public VerificationResponse pdf(MultipartFile file) {
        try {
            if (file == null || file.isEmpty()) {
                return VerificationResponse.withoutCertificate("INVALID", "A PDF file is required");
            }
            String hash = hashes.sha256(file.getBytes());
            return certificates.findByContentHashIgnoreCase(hash)
                    .map(certificate -> certificate(certificate.getCode()))
                    .orElse(VerificationResponse.withoutCertificate("NOT_FOUND", "No certificate matches this document hash"));
        } catch (Exception exception) {
            return VerificationResponse.withoutCertificate("INVALID", "Unable to verify document");
        }
    }

    private VerificationResponse response(Certificate certificate, String status, boolean signatureValid,
                                          boolean hashValid, String message, String blockchainStatus) {
        BlockchainTransaction confirmed = blockchainStatus == null ? null : confirmedTransaction(certificate);
        return new VerificationResponse(status, signatureValid, hashValid, certificate.getCode(),
                certificate.getTitle(), certificate.getRecipientName(), certificate.getIssuerName(),
                certificate.getIssuedAt(), certificate.getExpiresAt(), message,
                certificate.getContentHash(), certificate.getBlockchainTxHash(), blockchainStatus,
                certificate.getRevokedAt(), certificate.getRevocationReason(),
                confirmed == null ? null : confirmed.getBlockNumber(),
                confirmed == null ? null : confirmed.getNetwork(),
                confirmed == null ? null : confirmed.getConfirmedAt());
    }

    /** Giao dich ghi chung chi len Blockchain da duoc xac nhan (null neu chua co hoac loi). */
    private BlockchainTransaction confirmedTransaction(Certificate certificate) {
        try {
            return blockchain.latestTransaction(certificate)
                    .filter(transaction -> transaction.getStatus() == BlockchainStatus.CONFIRMED)
                    .orElse(null);
        } catch (RuntimeException exception) {
            return null;
        }
    }
}
