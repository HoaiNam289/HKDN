package com.hkdn.backend.service;

import com.hkdn.backend.dto.VerificationResponse;
import com.hkdn.backend.entity.Certificate;
import com.hkdn.backend.entity.CertificateStatus;
import com.hkdn.backend.repository.BlockchainTransactionRepository;
import com.hkdn.backend.repository.CertificateRepository;
import com.hkdn.backend.repository.DigitalSignatureRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Kiem thu doi chieu Blockchain trong ket qua xac thuc chung chi. */
class VerificationServiceTest {

    private static final String CODE = "CERT-TEST-BC";
    private static final byte[] PDF = "noi dung pdf chung chi".getBytes(StandardCharsets.UTF_8);

    private final HashService hashes = new HashService();
    private CertificateRepository certificates;
    private BlockchainGateway gateway;
    private VerificationService service;
    private Certificate certificate;

    @BeforeEach
    void setUp() {
        certificates = mock(CertificateRepository.class);
        DigitalSignatureRepository signatures = mock(DigitalSignatureRepository.class);
        CertificateDocumentService documents = mock(CertificateDocumentService.class);
        DigitalSignatureService signatureService = mock(DigitalSignatureService.class);
        gateway = mock(BlockchainGateway.class);
        BlockchainService blockchain = new BlockchainService(gateway, mock(BlockchainTransactionRepository.class));
        service = new VerificationService(certificates, signatures, hashes, documents, signatureService, blockchain);

        certificate = new Certificate();
        certificate.setCode(CODE);
        certificate.setTitle("Chung chi thu nghiem");
        certificate.setRecipientName("Nhuan");
        certificate.setIssuerName("UTH");
        certificate.setStatus(CertificateStatus.ISSUED);
        certificate.setIssuedAt(Instant.now());
        certificate.setContentHash(hashes.sha256(PDF));

        when(certificates.findByCodeIgnoreCase(CODE)).thenReturn(Optional.of(certificate));
        when(documents.pdf(any())).thenReturn(PDF);
        when(signatureService.verify(any(), anyString())).thenReturn(true);
    }

    @Test
    void validWhenBlockchainNotConfigured() {
        when(gateway.available()).thenReturn(false);

        VerificationResponse result = service.certificate(CODE);

        assertEquals("VALID", result.status());
        assertEquals(VerificationService.BLOCKCHAIN_UNAVAILABLE, result.blockchainStatus());
    }

    @Test
    void validAndConfirmedWhenHashIsOnChain() {
        when(gateway.available()).thenReturn(true);
        when(gateway.hasHash(certificate.getContentHash())).thenReturn(Optional.of(true));

        VerificationResponse result = service.certificate(CODE);

        assertEquals("VALID", result.status());
        assertEquals(VerificationService.BLOCKCHAIN_CONFIRMED, result.blockchainStatus());
    }

    @Test
    void unverifiedWhenHashIsMissingOnChain() {
        when(gateway.available()).thenReturn(true);
        when(gateway.hasHash(anyString())).thenReturn(Optional.of(false));

        VerificationResponse result = service.certificate(CODE);

        assertEquals("UNVERIFIED", result.status());
        assertEquals(VerificationService.BLOCKCHAIN_MISMATCH, result.blockchainStatus());
        assertTrue(result.signatureValid());
        assertTrue(result.hashValid());
    }

    @Test
    void blockchainErrorDoesNotBreakVerification() {
        when(gateway.available()).thenReturn(true);
        when(gateway.hasHash(anyString())).thenThrow(new IllegalStateException("RPC loi"));

        VerificationResponse result = service.certificate(CODE);

        assertEquals("VALID", result.status());
        assertEquals(VerificationService.BLOCKCHAIN_UNAVAILABLE, result.blockchainStatus());
    }

    @Test
    void unverifiedWhenDocumentHashChanged() {
        when(gateway.available()).thenReturn(false);
        certificate.setContentHash(hashes.sha256("ban khac".getBytes(StandardCharsets.UTF_8)));

        VerificationResponse result = service.certificate(CODE);

        assertEquals("UNVERIFIED", result.status());
        assertEquals(false, result.hashValid());
    }

    @Test
    void revokedCertificateShowsRevocationDateAndReason() {
        Instant revokedAt = Instant.parse("2026-12-20T03:00:00Z");
        certificate.setStatus(CertificateStatus.REVOKED);
        certificate.setRevokedAt(revokedAt);
        certificate.setRevocationReason("Cap nham nguoi nhan");

        VerificationResponse result = service.certificate(CODE);

        assertEquals("REVOKED", result.status());
        assertEquals(revokedAt, result.revokedAt());
        assertEquals("Cap nham nguoi nhan", result.revocationReason());
    }

    @Test
    void validCertificateHasNoRevocationInfo() {
        when(gateway.available()).thenReturn(false);

        VerificationResponse result = service.certificate(CODE);

        assertEquals("VALID", result.status());
        assertNull(result.revokedAt());
        assertNull(result.revocationReason());
    }

    @Test
    void notFoundHasNoRevocationInfo() {
        VerificationResponse result = service.certificate("MA-KHONG-CO");

        assertEquals("NOT_FOUND", result.status());
        assertNull(result.revokedAt());
    }

    @Test
    void revokedCertificateSkipsBlockchainCheck() {
        certificate.setStatus(CertificateStatus.REVOKED);

        VerificationResponse result = service.certificate(CODE);

        assertEquals("REVOKED", result.status());
        assertNull(result.blockchainStatus());
    }

    @Test
    void expiredIssuedCertificateIsNotValid() {
        when(gateway.available()).thenReturn(false);
        certificate.setExpiresAt(Instant.now().minusSeconds(1));

        VerificationResponse result = service.certificate(CODE);

        assertEquals("EXPIRED", result.status());
        assertEquals(false, result.signatureValid());
        assertEquals(false, result.hashValid());
    }
}
