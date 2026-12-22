package com.hkdn.backend.service;

import java.math.BigInteger;
import java.time.Instant;

/** Metadata returned only after an on-chain transaction has a successful receipt. */
public record BlockchainSubmission(
        String transactionHash,
        long blockNumber,
        BigInteger gasUsed,
        String network,
        String contractAddress,
        Instant confirmedAt) {
}
