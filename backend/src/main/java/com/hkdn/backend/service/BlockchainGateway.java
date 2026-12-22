package com.hkdn.backend.service;

import java.util.Optional;

/** Boundary between application workflows and an Ethereum-compatible registry. */
public interface BlockchainGateway {
    /** Backwards-compatible certificate operation used by existing callers/tests. */
    default Optional<String> recordHash(String contentHash) {
        return recordHashDetailed(contentHash, 1, 0).map(BlockchainSubmission::transactionHash);
    }

    default Optional<BlockchainSubmission> recordHashDetailed(String contentHash, int kind, int version) {
        return Optional.empty();
    }

    default Optional<Boolean> hasHash(String contentHash) {
        return lookup(contentHash).map(BlockchainLookup::registered);
    }

    default Optional<BlockchainSubmission> revokeDetailed(String contentHash) {
        return Optional.empty();
    }

    default Optional<String> revoke(String contentHash) {
        return revokeDetailed(contentHash).map(BlockchainSubmission::transactionHash);
    }

    default Optional<BlockchainLookup> lookup(String contentHash) {
        return Optional.empty();
    }

    /**
     * Recovers a previously mined registration when the application lost the
     * response before it could persist the transaction row.
     */
    default Optional<BlockchainSubmission> findExistingRegistration(String contentHash, int kind, int version) {
        return Optional.empty();
    }

    boolean available();

    String network();

    String contractAddress();
}
