package com.hkdn.backend.dto;

public record PublicStatsResponse(
    long certificates,
    long verifications,
    long materials,
    long users
) {
}
