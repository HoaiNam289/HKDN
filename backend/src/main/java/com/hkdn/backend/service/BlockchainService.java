package com.hkdn.backend.service;

import com.hkdn.backend.entity.BlockchainStatus;
import com.hkdn.backend.entity.BlockchainTransaction;
import com.hkdn.backend.entity.Certificate;
import com.hkdn.backend.entity.MaterialVersion;
import com.hkdn.backend.repository.BlockchainTransactionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Optional;

@Service
public class BlockchainService {
    private final BlockchainGateway gateway;
    private final BlockchainTransactionRepository transactions;

    public BlockchainService(BlockchainGateway gateway, BlockchainTransactionRepository transactions) {
        this.gateway = gateway;
        this.transactions = transactions;
    }

    /**
     * Records a certificate hash idempotently. The latest transaction row is reused so
     * retries cannot create a second confirmed transaction for the same certificate.
     */
    @Transactional
    public BlockchainTransaction record(Certificate certificate) {
        BlockchainTransaction transaction = transactions
                .findFirstByCertificateIdOrderByCreatedAtDesc(certificate.getId())
                .orElseGet(BlockchainTransaction::new);
        transaction.setCertificate(certificate);
        transaction.setContentHash(certificate.getContentHash());
        transaction.setRecordKind("CERTIFICATE");
        transaction.setVersionNumber(0);
        transaction.setNetwork(gateway.network());

        if (transaction.getStatus() == BlockchainStatus.CONFIRMED
                && transaction.getTransactionHash() != null) {
            return transaction;
        }

        if (!gateway.available()) {
            transaction.setStatus(BlockchainStatus.UNAVAILABLE);
            transaction.setErrorMessage("Blockchain integration is not configured");
            return transactions.save(transaction);
        }

        try {
            Optional<BlockchainSubmission> recovered = gateway.findExistingRegistration(
                    certificate.getContentHash(), 1, 0);
            if (recovered.isPresent()) {
                transaction.setStatus(BlockchainStatus.CONFIRMED);
                applySubmission(transaction, recovered.get());
                transaction.setErrorMessage(null);
                return transactions.save(transaction);
            }
            Optional<BlockchainSubmission> submission = gateway.recordHashDetailed(certificate.getContentHash(), 1, 0);
            if (submission.isPresent()) {
                transaction.setStatus(BlockchainStatus.CONFIRMED);
                applySubmission(transaction, submission.get());
                transaction.setErrorMessage(null);
            } else {
                transaction.setStatus(BlockchainStatus.FAILED);
                transaction.setErrorMessage("Blockchain transaction was not confirmed");
            }
        } catch (RuntimeException exception) {
            transaction.setStatus(BlockchainStatus.FAILED);
            transaction.setErrorMessage("Blockchain request failed: " + safeMessage(exception));
        }
        return transactions.save(transaction);
    }

    @Transactional
    public BlockchainTransaction recordMaterial(MaterialVersion version) {
        BlockchainTransaction transaction = transactions
                .findFirstByMaterialVersionIdOrderByCreatedAtDesc(version.getId())
                .orElseGet(BlockchainTransaction::new);
        transaction.setMaterialVersion(version);
        transaction.setContentHash(version.getContentHash());
        transaction.setRecordKind("MATERIAL");
        transaction.setVersionNumber(version.getVersionNumber());
        transaction.setNetwork(gateway.network());

        if (transaction.getStatus() == BlockchainStatus.CONFIRMED
                && transaction.getTransactionHash() != null) {
            return transaction;
        }
        if (!gateway.available()) {
            transaction.setStatus(BlockchainStatus.UNAVAILABLE);
            transaction.setErrorMessage("Blockchain integration is not configured");
            return transactions.save(transaction);
        }
        try {
            Optional<BlockchainSubmission> recovered = gateway.findExistingRegistration(
                    version.getContentHash(), 2, version.getVersionNumber());
            if (recovered.isPresent()) {
                transaction.setStatus(BlockchainStatus.CONFIRMED);
                applySubmission(transaction, recovered.get());
                transaction.setErrorMessage(null);
                return transactions.save(transaction);
            }
            Optional<BlockchainSubmission> submission = gateway.recordHashDetailed(
                    version.getContentHash(), 2, version.getVersionNumber());
            if (submission.isPresent()) {
                transaction.setStatus(BlockchainStatus.CONFIRMED);
                applySubmission(transaction, submission.get());
                transaction.setErrorMessage(null);
            } else {
                transaction.setStatus(BlockchainStatus.FAILED);
                transaction.setErrorMessage("Blockchain transaction was not confirmed");
            }
        } catch (RuntimeException exception) {
            transaction.setStatus(BlockchainStatus.FAILED);
            transaction.setErrorMessage("Blockchain request failed: " + safeMessage(exception));
        }
        return transactions.save(transaction);
    }

    @Transactional
    public Optional<String> revoke(Certificate certificate) {
        if (!gateway.available() || certificate.getContentHash() == null) {
            return Optional.empty();
        }
        try {
            return gateway.revoke(certificate.getContentHash());
        } catch (RuntimeException exception) {
            return Optional.empty();
        }
    }

    @Transactional(readOnly = true)
    public Optional<Boolean> verify(String hash) {
        return gateway.hasHash(hash);
    }

    @Transactional(readOnly = true)
    public Optional<BlockchainLookup> lookup(String hash) {
        return gateway.lookup(hash);
    }

    @Transactional(readOnly = true)
    public Optional<BlockchainTransaction> latestTransaction(Certificate certificate) {
        if (certificate.getId() == null) return Optional.empty();
        return transactions.findFirstByCertificateIdOrderByCreatedAtDesc(certificate.getId());
    }

    @Transactional(readOnly = true)
    public Optional<BlockchainTransaction> latestTransaction(MaterialVersion version) {
        if (version.getId() == null) return Optional.empty();
        return transactions.findFirstByMaterialVersionIdOrderByCreatedAtDesc(version.getId());
    }

    public boolean available() {
        return gateway.available();
    }

    private String safeMessage(RuntimeException exception) {
        return exception.getMessage() == null ? exception.getClass().getSimpleName() : exception.getMessage();
    }

    private void applySubmission(BlockchainTransaction transaction, BlockchainSubmission submission) {
        transaction.setTransactionHash(submission.transactionHash());
        transaction.setNetwork(submission.network());
        transaction.setContractAddress(submission.contractAddress());
        transaction.setBlockNumber(submission.blockNumber());
        transaction.setGasUsed(submission.gasUsed());
        transaction.setConfirmedAt(submission.confirmedAt() == null ? Instant.now() : submission.confirmedAt());
    }
}
