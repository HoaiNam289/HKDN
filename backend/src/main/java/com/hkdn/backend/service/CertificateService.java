package com.hkdn.backend.service;

import com.hkdn.backend.dto.CertificateCreateRequest;
import com.hkdn.backend.dto.CertificateUpdateRequest;
import com.hkdn.backend.dto.RevokeCertificateRequest;
import com.hkdn.backend.dto.CertificateResponse;
import com.hkdn.backend.entity.BlockchainStatus;
import com.hkdn.backend.entity.BlockchainTransaction;
import com.hkdn.backend.entity.Certificate;
import com.hkdn.backend.entity.CertificateStatus;
import com.hkdn.backend.entity.DigitalSignature;
import com.hkdn.backend.exception.BusinessException;
import com.hkdn.backend.exception.ConflictException;
import com.hkdn.backend.exception.ResourceNotFoundException;
import com.hkdn.backend.repository.CertificateRepository;
import com.hkdn.backend.repository.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import java.util.Set;
import org.springframework.security.access.AccessDeniedException;

@Service
public class CertificateService {
    private final CertificateRepository certificates;
    private final UserRepository users;
    private final HashService hashes;
    private final CertificateDocumentService documents;
    private final DigitalSignatureService signatures;
    private final BlockchainService blockchain;
    private final AuditService audit;
    private NotificationService notifications;

    public CertificateService(CertificateRepository certificates, UserRepository users, HashService hashes,
                              CertificateDocumentService documents, DigitalSignatureService signatures,
                              BlockchainService blockchain, AuditService audit) {
        this.certificates = certificates;
        this.users = users;
        this.hashes = hashes;
        this.documents = documents;
        this.signatures = signatures;
        this.blockchain = blockchain;
        this.audit = audit;
    }

    @Autowired(required = false)
    public void setNotifications(NotificationService notifications) {
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public Page<CertificateResponse> listResponses(String query, CertificateStatus status, Pageable pageable,
                                                   UUID actor, Set<String> roles) {
        return list(query, status, pageable, actor, roles).map(this::toResponse);
    }

    @Transactional
    public Certificate create(CertificateCreateRequest request, UUID actor) {
        String code = request.code().trim();
        if (certificates.findByCodeIgnoreCase(code).isPresent()) {
            throw new ConflictException("Certificate code already exists");
        }
        Certificate certificate = new Certificate();
        certificate.setCode(code);
        certificate.setTitle(request.title().trim());
        certificate.setDescription(request.description());
        certificate.setRecipientName(request.recipientName().trim());
        certificate.setRecipientEmail(request.recipientEmail());
        certificate.setIssuerName(request.issuerName().trim());
        validateExpiryNotPast(request.expiresAt());
        certificate.setExpiresAt(request.expiresAt());
        certificate.setIssuedBy(users.findWithRolesById(actor)
                .orElseThrow(() -> new ResourceNotFoundException("Issuer not found")));
        Certificate saved = certificates.save(certificate);
        audit.record(actor, "CERTIFICATE_CREATED", "CERTIFICATE", saved.getId().toString(),
                "code=" + saved.getCode() + ", status=" + saved.getStatus());
        return saved;
    }

    @Transactional(readOnly = true)
    public Page<Certificate> list(String query, CertificateStatus status, Pageable pageable,
                                  UUID actor, Set<String> roles) {
        String normalized = query == null ? "" : query.trim();
        if (roles.contains("ADMIN")) {
            if (!normalized.isEmpty() || status != null) {
                return certificates.searchByStatusAndQuery(status, normalized, pageable);
            }
            return certificates.findAll(pageable);
        }
        if (!normalized.isEmpty() || status != null) {
            return certificates.searchByIssuerAndStatusAndQuery(actor, status, normalized, pageable);
        }
        return certificates.findByIssuedById(actor, pageable);
    }

    @Transactional(readOnly = true)
    public Certificate get(UUID id) { return find(id); }

    @Transactional(readOnly = true)
    public Certificate getForUser(UUID id, UUID actor, String email, Set<String> roles) {
        Certificate certificate = find(id);
        if (roles.contains("ADMIN")
                || (roles.contains("ISSUER") && certificate.getIssuedBy() != null
                && actor.equals(certificate.getIssuedBy().getId()))
                || (email != null && email.equalsIgnoreCase(certificate.getRecipientEmail()))) {
            return certificate;
        }
        throw new AccessDeniedException("You cannot access this certificate");
    }

    @Transactional
    public Certificate update(UUID id, CertificateUpdateRequest request, UUID actor, Set<String> roles) {
        Certificate certificate = find(id);
        assertIssuerCanManage(certificate, actor, roles);
        if (certificate.getStatus() != CertificateStatus.DRAFT) {
            throw new BusinessException("Only draft certificates can be edited");
        }
        validateExpiryNotPast(request.expiresAt());
        certificate.setTitle(request.title().trim());
        certificate.setDescription(request.description());
        certificate.setRecipientName(request.recipientName().trim());
        certificate.setRecipientEmail(request.recipientEmail());
        certificate.setIssuerName(request.issuerName().trim());
        certificate.setExpiresAt(request.expiresAt());
        audit.record(actor, "CERTIFICATE_UPDATED", "CERTIFICATE", certificate.getId().toString(),
                "code=" + certificate.getCode());
        return certificate;
    }

    @Transactional
    public Certificate issue(UUID id, UUID actor, Set<String> roles) {
        Certificate certificate = find(id);
        assertIssuerCanManage(certificate, actor, roles);
        if (certificate.getStatus() != CertificateStatus.DRAFT) {
            throw new BusinessException("Only draft certificates can be issued");
        }
        validateIssuable(certificate);
        String hash = hashes.sha256(documents.pdf(certificate));
        Optional<DigitalSignature> signature = signatures.sign(hash, actor);
        if (signature.isEmpty()) throw new BusinessException("Digital signing keys are not configured");
        certificate.setContentHash(hash);
        certificate.setSignatureId(signature.get().getId());
        certificate.setIssuedAt(Instant.now());
        certificate.setStatus(CertificateStatus.PENDING_BLOCKCHAIN);
        Certificate saved = certificates.save(certificate);
        return processBlockchain(saved, actor, "CERTIFICATE_ISSUED");
    }

    @Transactional
    public Certificate retry(UUID id, UUID actor, Set<String> roles) {
        Certificate certificate = find(id);
        assertIssuerCanManage(certificate, actor, roles);
        if (certificate.getStatus() != CertificateStatus.PENDING_BLOCKCHAIN) {
            throw new BusinessException("Only certificates pending Blockchain can be retried");
        }
        if (certificate.getContentHash() == null || certificate.getSignatureId() == null) {
            throw new BusinessException("Certificate evidence is incomplete; it cannot be retried");
        }
        return processBlockchain(certificate, actor, "CERTIFICATE_BLOCKCHAIN_RETRY");
    }

    @Transactional
    public Certificate revoke(UUID id, RevokeCertificateRequest request, UUID actor, Set<String> roles) {
        Certificate certificate = find(id);
        assertIssuerCanManage(certificate, actor, roles);
        if (certificate.getStatus() != CertificateStatus.ISSUED) {
            throw new BusinessException("Only issued certificates can be revoked");
        }
        String reason = request.reason().trim();
        String revokeTransaction = blockchain.revoke(certificate)
                .orElseThrow(() -> new BusinessException("Blockchain revocation was not confirmed; certificate remains issued"));
        certificate.setStatus(CertificateStatus.REVOKED);
        certificate.setRevokedAt(Instant.now());
        certificate.setRevocationReason(reason);
        audit.record(actor, "CERTIFICATE_REVOKED", "CERTIFICATE", id.toString(), reason + "; tx=" + revokeTransaction);
        if (notifications != null) {
            notifications.createForEmail(certificate.getRecipientEmail(), "CERTIFICATE_REVOKED",
                    "Chứng chỉ đã bị thu hồi", "Chứng chỉ " + certificate.getCode() + " đã bị thu hồi.", "/verify");
        }
        return certificate;
    }

    public Certificate find(UUID id) {
        return certificates.findById(id).orElseThrow(() -> new ResourceNotFoundException("Certificate not found"));
    }

    @Transactional(readOnly = true)
    public Page<Certificate> myCertificates(String recipientEmail, Pageable pageable) {
        if (recipientEmail == null || recipientEmail.isBlank()) {
            return Page.empty(pageable);
        }
        return certificates.findByRecipientEmailIgnoreCase(recipientEmail.trim(), pageable);
    }

    @Transactional(readOnly = true)
    public Certificate getByCode(String code) {
        return certificates.findByCodeIgnoreCase(code.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Certificate not found"));
    }

    @Transactional(readOnly = true)
    public CertificateResponse toResponse(Certificate certificate) {
        return CertificateResponse.from(certificate, blockchain.latestTransaction(certificate).orElse(null));
    }

    private Certificate processBlockchain(Certificate certificate, UUID actor, String auditAction) {
        BlockchainTransaction transaction = blockchain.record(certificate);
        if (transaction.getStatus() == BlockchainStatus.CONFIRMED) {
            certificate.setBlockchainTxHash(transaction.getTransactionHash());
            certificate.setStatus(CertificateStatus.ISSUED);
        } else {
            certificate.setStatus(CertificateStatus.PENDING_BLOCKCHAIN);
        }
        Certificate saved = certificates.save(certificate);
        audit.record(actor, auditAction, "CERTIFICATE", saved.getId().toString(),
                transaction.getStatus().name() + (transaction.getErrorMessage() == null ? "" : ": " + transaction.getErrorMessage()));
        if (notifications != null) {
            if (transaction.getStatus() == BlockchainStatus.CONFIRMED) {
                notifications.createForEmail(saved.getRecipientEmail(), "CERTIFICATE_ISSUED",
                        "Chứng chỉ đã được phát hành", "Chứng chỉ " + saved.getCode() + " đã được ký và ghi nhận trên Blockchain.", "/verify");
            } else {
                notifications.create(actor, "BLOCKCHAIN_RETRY_REQUIRED", "Blockchain cần xử lý lại",
                        "Chứng chỉ " + saved.getCode() + " chưa được ghi nhận trên Blockchain: " + transaction.getStatus(),
                        "/dashboard/certificates");
            }
        }
        return saved;
    }

    private void validateIssuable(Certificate certificate) {
        if (isBlank(certificate.getCode()) || isBlank(certificate.getTitle())
                || isBlank(certificate.getRecipientName()) || isBlank(certificate.getIssuerName())) {
            throw new BusinessException("Certificate is missing required information");
        }
        validateExpiryNotPast(certificate.getExpiresAt());
    }

    private void validateExpiryNotPast(Instant expiresAt) {
        if (expiresAt != null && !expiresAt.isAfter(Instant.now())) {
            throw new BusinessException("Certificate expiry must be in the future");
        }
    }

    private void assertIssuerCanManage(Certificate certificate, UUID actor, Set<String> roles) {
        if (roles.contains("ADMIN")) return;
        if (!roles.contains("ISSUER") || certificate.getIssuedBy() == null
                || !actor.equals(certificate.getIssuedBy().getId())) {
            throw new AccessDeniedException("You cannot manage this certificate");
        }
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
