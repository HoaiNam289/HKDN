package com.hkdn.backend.service;

import java.math.BigInteger;

/** Read-only record returned by the registry contract. */
public record BlockchainLookup(
        boolean registered,
        int kind,
        int version,
        boolean revoked,
        String issuer,
        BigInteger recordedAt) {
}
