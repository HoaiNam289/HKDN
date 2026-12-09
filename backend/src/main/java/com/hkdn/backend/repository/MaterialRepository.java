package com.hkdn.backend.repository;

import com.hkdn.backend.entity.Material;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.UUID;

public interface MaterialRepository extends JpaRepository<Material, UUID>, JpaSpecificationExecutor<Material> {
    Page<Material> findByTitleContainingIgnoreCaseOrSubjectContainingIgnoreCase(
            String title,
            String subject,
            Pageable pageable
    );
}
