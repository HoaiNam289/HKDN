package com.hkdn.backend.repository;

import com.hkdn.backend.entity.Certificate;
import com.hkdn.backend.entity.CertificateStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface CertificateRepository extends JpaRepository<Certificate, UUID> {
    Optional<Certificate> findByCodeIgnoreCase(String code);

    Optional<Certificate> findByContentHashIgnoreCase(String contentHash);

    Page<Certificate> findByTitleContainingIgnoreCaseOrCodeContainingIgnoreCase(String title, String code, Pageable pageable);

    Page<Certificate> findByStatus(CertificateStatus status, Pageable pageable);

    Page<Certificate> findByIssuedByIdAndStatus(UUID issuedById, CertificateStatus status, Pageable pageable);

    Page<Certificate> findByIssuedByIdAndTitleContainingIgnoreCaseOrIssuedByIdAndCodeContainingIgnoreCase(
            UUID firstIssuerId, String title, UUID secondIssuerId, String code, Pageable pageable);

    Page<Certificate> findByRecipientEmailIgnoreCase(String recipientEmail, Pageable pageable);

    Page<Certificate> findByIssuedById(UUID issuedById, Pageable pageable);

    long countByStatus(CertificateStatus status);

    @Query("""
            SELECT c FROM Certificate c
            WHERE (:status IS NULL OR c.status = :status)
              AND (:q = '' OR LOWER(c.title) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(c.code) LIKE LOWER(CONCAT('%', :q, '%')))
            """)
    Page<Certificate> searchByStatusAndQuery(@Param("status") CertificateStatus status,
                                             @Param("q") String query,
                                             Pageable pageable);

    @Query("""
            SELECT c FROM Certificate c
            WHERE c.issuedBy.id = :issuerId
              AND (:status IS NULL OR c.status = :status)
              AND (:q = '' OR LOWER(c.title) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(c.code) LIKE LOWER(CONCAT('%', :q, '%')))
            """)
    Page<Certificate> searchByIssuerAndStatusAndQuery(@Param("issuerId") UUID issuerId,
                                                      @Param("status") CertificateStatus status,
                                                      @Param("q") String query,
                                                      Pageable pageable);
}
