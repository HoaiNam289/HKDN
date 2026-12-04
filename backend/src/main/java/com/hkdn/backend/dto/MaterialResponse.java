package com.hkdn.backend.dto;

import com.hkdn.backend.entity.Material;
import java.time.Instant;
import java.util.UUID;

public record MaterialResponse(UUID id, String title, String description, String subject,
                               String status, int currentVersion, Instant createdAt,
                               OwnerResponse owner) {
    public static MaterialResponse from(Material material) {
        return new MaterialResponse(material.getId(), material.getTitle(), material.getDescription(),
                material.getSubject(), material.getStatus().name(), material.getCurrentVersion(),
                material.getCreatedAt(), new OwnerResponse(material.getOwner().getId(),
                material.getOwner().getFullName(), material.getOwner().getEmail()));
    }

    public record OwnerResponse(UUID id, String fullName, String email) {}
}
