package com.hkdn.backend.service;

import com.hkdn.backend.dto.VerificationResponse;
import com.hkdn.backend.entity.BlockchainStatus;
import com.hkdn.backend.entity.BlockchainTransaction;
import com.hkdn.backend.entity.Certificate;
import com.hkdn.backend.entity.CertificateStatus;
import com.hkdn.backend.repository.BlockchainTransactionRepository;
import com.hkdn.backend.repository.CertificateRepository;
import com.hkdn.backend.repository.DigitalSignatureRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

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
    private BlockchainTransactionRepository transactions;
    private VerificationService service;
    private Certificate certificate;

    @BeforeEach
    void setUp() {
        certificates = mock(CertificateRepository.class);
        DigitalSignatureRepository signatures = mock(DigitalSignatureRepository.class);
        CertificateDocumentService documents = mock(CertificateDocumentService.class);
        DigitalSignatureService signatureService = mock(DigitalSignatureService.class);
        gateway = mock(BlockchainGateway.class);
        transactions = mock(BlockchainTransactionRepository.class);
        BlockchainService blockchain = new BlockchainService(gateway, transactions);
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

    @Test
    void confirmedWhenContractRecordIsRegistered() {
        when(gateway.available()).thenReturn(true);
        when(gateway.lookup(certificate.getContentHash())).thenReturn(Optional.of(record(true, false)));

        VerificationResponse result = service.certificate(CODE);

        assertEquals("VALID", result.status());
        assertEquals(VerificationService.BLOCKCHAIN_CONFIRMED, result.blockchainStatus());
    }

    @Test
    void unverifiedWhenRevokedOnChainButIssuedInDatabase() {
        when(gateway.available()).thenReturn(true);
        when(gateway.lookup(certificate.getContentHash())).thenReturn(Optional.of(record(true, true)));

        VerificationResponse result = service.certificate(CODE);

        assertEquals("UNVERIFIED", result.status());
        assertEquals(VerificationService.BLOCKCHAIN_REVOKED, result.blockchainStatus());
        assertEquals("Certificate is revoked on blockchain", result.message());
    }

    @Test
    void mismatchWhenContractHasNoRecord() {
        when(gateway.available()).thenReturn(true);
        when(gateway.lookup(certificate.getContentHash())).thenReturn(Optional.of(record(false, false)));

        VerificationResponse result = service.certificate(CODE);

        assertEquals("UNVERIFIED", result.status());
        assertEquals(VerificationService.BLOCKCHAIN_MISMATCH, result.blockchainStatus());
    }

    @Test
    void returnsBlockNetworkAndTimeOfConfirmedTransaction() {
        UUID id = UUID.randomUUID();
        ReflectionTestUtils.setField(certificate, "id", id);
        Instant confirmedAt = Instant.parse("2026-12-22T15:00:00Z");
        when(gateway.available()).thenReturn(true);
        when(gateway.lookup(certificate.getContentHash())).thenReturn(Optional.of(record(true, false)));
        when(transactions.findFirstByCertificateIdOrderByCreatedAtDesc(id))
                .thenReturn(Optional.of(transaction(BlockchainStatus.CONFIRMED, 4L, "hardhat-31337", confirmedAt)));

        VerificationResponse result = service.certificate(CODE);

        assertEquals(4L, result.blockchainBlockNumber());
        assertEquals("hardhat-31337", result.blockchainNetwork());
        assertEquals(confirmedAt, result.blockchainConfirmedAt());
    }

    @Test
    void failedTransactionDetailsAreNotShown() {
        UUID id = UUID.randomUUID();
        ReflectionTestUtils.setField(certificate, "id", id);
        when(gateway.available()).thenReturn(false);
        when(transactions.findFirstByCertificateIdOrderByCreatedAtDesc(id))
                .thenReturn(Optional.of(transaction(BlockchainStatus.FAILED, null, "hardhat-31337", null)));

        VerificationResponse result = service.certificate(CODE);

        assertEquals("VALID", result.status());
        assertNull(result.blockchainBlockNumber());
        assertNull(result.blockchainNetwork());
    }

    private static BlockchainLookup record(boolean registered, boolean revoked) {
        return new BlockchainLookup(registered, 1, 0, revoked, "0x0000000000000000000000000000000000000001",
                BigInteger.valueOf(1_766_400_000L));
    }

    private static BlockchainTransaction transaction(BlockchainStatus status, Long block, String network,
                                                     Instant confirmedAt) {
        BlockchainTransaction transaction = new BlockchainTransaction();
        transaction.setStatus(status);
        transaction.setBlockNumber(block);
        transaction.setNetwork(network);
        transaction.setConfirmedAt(confirmedAt);
        return transaction;
    }
}
