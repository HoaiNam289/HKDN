package com.hkdn.backend.service;

import java.util.Optional;

/** Safe fallback used when no Blockchain RPC/contract is configured. */
public class UnavailableBlockchainGateway implements BlockchainGateway {
    @Override
    public Optional<BlockchainSubmission> recordHashDetailed(String contentHash, int kind, int version) {
        return Optional.empty();
    }

    @Override
    public Optional<BlockchainSubmission> revokeDetailed(String contentHash) {
        return Optional.empty();
    }

    @Override
    public Optional<BlockchainLookup> lookup(String contentHash) {
        return Optional.empty();
    }

    @Override
    public boolean available() {
        return false;
    }

    @Override
    public String network() {
        return "unconfigured";
    }

    @Override
    public String contractAddress() {
        return null;
    }
}
