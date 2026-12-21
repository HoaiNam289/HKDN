package com.hkdn.backend.service;

import com.hkdn.backend.dto.RevokeCertificateRequest;
import com.hkdn.backend.entity.BlockchainStatus;
import com.hkdn.backend.entity.BlockchainTransaction;
import com.hkdn.backend.entity.Certificate;
import com.hkdn.backend.entity.CertificateStatus;
import com.hkdn.backend.entity.DigitalSignature;
import com.hkdn.backend.entity.User;
import com.hkdn.backend.exception.BusinessException;
import com.hkdn.backend.repository.CertificateRepository;
import com.hkdn.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;

import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class CertificateServiceTest {

    private CertificateRepository certificates;
    private DigitalSignatureService signatures;
    private BlockchainService blockchain;
    private Certificate certificate;
    private User issuer;
    private UUID issuerId;

    @BeforeEach
    void setUp() {
        certificates = mock(CertificateRepository.class);
        issuerId = UUID.randomUUID();
        issuer = User.create("issuer@example.com", "hash", "Issuer");
        issuer.setId(issuerId);
        certificate = new Certificate();
        setId(certificate, UUID.randomUUID());
        certificate.setCode("CERT-TEST");
        certificate.setTitle("Test certificate");
        certificate.setRecipientName("Student");
        certificate.setRecipientEmail("student@example.com");
        certificate.setIssuerName("HKDN");
        certificate.setIssuedBy(issuer);
        certificate.setStatus(CertificateStatus.DRAFT);
        when(certificates.findById(certificate.getId())).thenReturn(Optional.of(certificate));
        when(certificates.save(any(Certificate.class))).thenAnswer(invocation -> invocation.getArgument(0));
        signatures = mock(DigitalSignatureService.class);
        blockchain = mock(BlockchainService.class);
    }

    @Test
    void issuesDraftAndBecomesIssuedOnlyAfterBlockchainConfirmation() throws Exception {
        DigitalSignature signature = new DigitalSignature();
        setId(signature, UUID.randomUUID());
        when(signatures.sign(anyString(), eq(issuerId))).thenReturn(Optional.of(signature));
        when(blockchain.record(any(Certificate.class))).thenReturn(transaction(BlockchainStatus.CONFIRMED, "tx-1"));
        CertificateService service = service();

        Certificate result = service.issue(certificate.getId(), issuerId, Set.of("ISSUER"));

        assertEquals(CertificateStatus.ISSUED, result.getStatus());
        assertEquals("tx-1", result.getBlockchainTxHash());
    }

    @Test
    void missingSigningKeysLeaveCertificateAsDraft() {
        when(signatures.sign(anyString(), eq(issuerId))).thenReturn(Optional.empty());
        CertificateService service = service();

        assertThrows(BusinessException.class, () -> service.issue(certificate.getId(), issuerId, Set.of("ISSUER")));

        assertEquals(CertificateStatus.DRAFT, certificate.getStatus());
        verify(blockchain, never()).record(any());
    }

    @Test
    void issuerCannotIssueAnotherIssuersCertificate() {
        CertificateService service = service();

        assertThrows(AccessDeniedException.class,
                () -> service.issue(certificate.getId(), UUID.randomUUID(), Set.of("ISSUER")));
    }

    @Test
    void retryRequiresPendingBlockchainStatus() {
        CertificateService service = service();

        assertThrows(BusinessException.class,
                () -> service.retry(certificate.getId(), issuerId, Set.of("ISSUER")));
    }

    @Test
    void retryChangesPendingCertificateToIssuedAfterConfirmation() {
        certificate.setStatus(CertificateStatus.PENDING_BLOCKCHAIN);
        certificate.setContentHash("hash");
        certificate.setSignatureId(UUID.randomUUID());
        when(blockchain.record(certificate)).thenReturn(transaction(BlockchainStatus.CONFIRMED, "retry-tx"));
        CertificateService service = service();

        Certificate result = service.retry(certificate.getId(), issuerId, Set.of("ISSUER"));

        assertEquals(CertificateStatus.ISSUED, result.getStatus());
        assertEquals("retry-tx", result.getBlockchainTxHash());
    }

    @Test
    void failedBlockchainRevokeDoesNotChangeCertificateStatus() {
        certificate.setStatus(CertificateStatus.ISSUED);
        when(blockchain.revoke(certificate)).thenReturn(Optional.empty());
        CertificateService service = service();

        assertThrows(BusinessException.class,
                () -> service.revoke(certificate.getId(), new RevokeCertificateRequest("reason"), issuerId, Set.of("ISSUER")));

        assertEquals(CertificateStatus.ISSUED, certificate.getStatus());
    }

    @Test
    void confirmedBlockchainRevokeChangesCertificateStatus() {
        certificate.setStatus(CertificateStatus.ISSUED);
        when(blockchain.revoke(certificate)).thenReturn(Optional.of("revoke-tx"));
        CertificateService service = service();

        Certificate result = service.revoke(certificate.getId(), new RevokeCertificateRequest("reason"),
                issuerId, Set.of("ISSUER"));

        assertEquals(CertificateStatus.REVOKED, result.getStatus());
        assertEquals("reason", result.getRevocationReason());
        verify(blockchain).revoke(certificate);
    }

    private CertificateService service() {
        return new CertificateService(
                certificates,
                mock(UserRepository.class),
                new HashService(),
                documents(),
                signatures,
                blockchain,
                mock(AuditService.class));
    }

    private CertificateDocumentService documents() {
        CertificateDocumentService documents = mock(CertificateDocumentService.class);
        when(documents.pdf(any(Certificate.class))).thenReturn("pdf".getBytes(StandardCharsets.UTF_8));
        return documents;
    }

    private BlockchainTransaction transaction(BlockchainStatus status, String hash) {
        BlockchainTransaction transaction = new BlockchainTransaction();
        transaction.setStatus(status);
        transaction.setTransactionHash(hash);
        return transaction;
    }

    private static void setId(Object entity, UUID id) {
        try {
            Field field = entity.getClass().getDeclaredField("id");
            field.setAccessible(true);
            field.set(entity, id);
        } catch (ReflectiveOperationException exception) {
            throw new AssertionError(exception);
        }
    }
}
