package com.hkdn.backend.service;

import com.hkdn.backend.entity.BlockchainStatus;
import com.hkdn.backend.entity.BlockchainTransaction;
import com.hkdn.backend.entity.Certificate;
import com.hkdn.backend.repository.BlockchainTransactionRepository;
import org.junit.jupiter.api.Test;

import java.util.Optional;
import java.util.UUID;
import java.time.Instant;
import java.math.BigInteger;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class BlockchainServiceTest {

    @Test
    void retryReusesConfirmedTransaction() {
        BlockchainGateway gateway = mock(BlockchainGateway.class);
        BlockchainTransactionRepository repository = mock(BlockchainTransactionRepository.class);
        BlockchainService service = new BlockchainService(gateway, repository);
        Certificate certificate = certificate();
        BlockchainTransaction confirmed = transaction(certificate, BlockchainStatus.CONFIRMED);
        confirmed.setTransactionHash("tx-1");

        when(repository.findFirstByCertificateIdOrderByCreatedAtDesc(certificate.getId())).thenReturn(Optional.of(confirmed));

        BlockchainTransaction result = service.record(certificate);

        assertEquals("tx-1", result.getTransactionHash());
        verify(gateway, never()).recordHash(any());
        verify(repository, never()).save(any());
    }

    @Test
    void unavailableBlockchainDoesNotPretendSuccess() {
        BlockchainGateway gateway = mock(BlockchainGateway.class);
        BlockchainTransactionRepository repository = mock(BlockchainTransactionRepository.class);
        BlockchainService service = new BlockchainService(gateway, repository);
        Certificate certificate = certificate();
        when(gateway.available()).thenReturn(false);
        when(repository.findFirstByCertificateIdOrderByCreatedAtDesc(certificate.getId())).thenReturn(Optional.empty());
        when(repository.save(any(BlockchainTransaction.class))).thenAnswer(invocation -> invocation.getArgument(0));

        BlockchainTransaction result = service.record(certificate);

        assertEquals(BlockchainStatus.UNAVAILABLE, result.getStatus());
        verify(gateway, never()).recordHash(any());
    }

    @Test
    void recoversMinedRegistrationBeforeSendingDuplicateTransaction() {
        BlockchainGateway gateway = mock(BlockchainGateway.class);
        BlockchainTransactionRepository repository = mock(BlockchainTransactionRepository.class);
        BlockchainService service = new BlockchainService(gateway, repository);
        Certificate certificate = certificate();
        BlockchainSubmission recovered = new BlockchainSubmission(
                "0xrecovered", 12L, BigInteger.valueOf(21000), "hardhat-local", "0xcontract", Instant.now());

        when(gateway.available()).thenReturn(true);
        when(gateway.findExistingRegistration(certificate.getContentHash(), 1, 0))
                .thenReturn(Optional.of(recovered));
        when(repository.findFirstByCertificateIdOrderByCreatedAtDesc(certificate.getId()))
                .thenReturn(Optional.empty());
        when(repository.save(any(BlockchainTransaction.class))).thenAnswer(invocation -> invocation.getArgument(0));

        BlockchainTransaction result = service.record(certificate);

        assertEquals(BlockchainStatus.CONFIRMED, result.getStatus());
        assertEquals("0xrecovered", result.getTransactionHash());
        assertEquals(12L, result.getBlockNumber());
        verify(gateway, never()).recordHashDetailed(anyString(), anyInt(), anyInt());
    }

    private static Certificate certificate() {
        Certificate certificate = new Certificate();
        certificate.setCode("CERT-BC-TEST");
        certificate.setTitle("Blockchain test");
        certificate.setRecipientName("Student");
        certificate.setIssuerName("Issuer");
        certificate.setContentHash("hash");
        try {
            var id = Certificate.class.getDeclaredField("id");
            id.setAccessible(true);
            id.set(certificate, UUID.randomUUID());
        } catch (ReflectiveOperationException exception) {
            throw new AssertionError(exception);
        }
        return certificate;
    }

    private static BlockchainTransaction transaction(Certificate certificate, BlockchainStatus status) {
        BlockchainTransaction transaction = new BlockchainTransaction();
        transaction.setCertificate(certificate);
        transaction.setStatus(status);
        transaction.setContentHash(certificate.getContentHash());
        return transaction;
    }
}
