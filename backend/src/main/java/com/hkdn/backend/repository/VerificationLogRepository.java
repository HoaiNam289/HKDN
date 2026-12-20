package com.hkdn.backend.repository;

import com.hkdn.backend.dto.VerificationLogRow;
import com.hkdn.backend.entity.AuditLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Doc lich su xac thuc chung chi tu bang audit_logs (chi doc, ghi dung AuditLogRepository). */
public interface VerificationLogRepository extends Repository<AuditLog, UUID> {

    @Query("select count(a) from AuditLog a where a.action = :action")
    long countByAction(@Param("action") String action);

    @Query(value = """
            select new com.hkdn.backend.dto.VerificationLogRow(a.id, a.entityId, a.details, a.ipAddress, a.createdAt)
            from AuditLog a
            where a.action = :action
            order by a.createdAt desc
            """,
            countQuery = "select count(a) from AuditLog a where a.action = :action")
    Page<VerificationLogRow> findByAction(@Param("action") String action, Pageable pageable);

    /** So luot theo tung chuoi details (vd "method=CODE;status=VALID"); moi dong la [details, count]. */
    @Query("select a.details, count(a) from AuditLog a where a.action = :action group by a.details")
    List<Object[]> countByDetails(@Param("action") String action);

    @Query("select count(a) from AuditLog a where a.action = :action and a.createdAt >= :since")
    long countSince(@Param("action") String action, @Param("since") Instant since);

    /** Cac luot xac thuc cua mot doi tuong (vd mot ma chung chi), khong phan biet hoa thuong. */
    @Query(value = """
            select new com.hkdn.backend.dto.VerificationLogRow(a.id, a.entityId, a.details, a.ipAddress, a.createdAt)
            from AuditLog a
            where a.action = :action and a.entityType = :entityType and lower(a.entityId) = lower(:entityId)
            order by a.createdAt desc
            """,
            countQuery = """
            select count(a) from AuditLog a
            where a.action = :action and a.entityType = :entityType and lower(a.entityId) = lower(:entityId)
            """)
    Page<VerificationLogRow> findByEntity(@Param("action") String action, @Param("entityType") String entityType,
                                          @Param("entityId") String entityId, Pageable pageable);

    @Query("""
            select count(a) from AuditLog a
            where a.action = :action and a.entityType = :entityType and lower(a.entityId) = lower(:entityId)
            and a.details like :detailsPattern
            """)
    long countByEntityAndDetails(@Param("action") String action, @Param("entityType") String entityType,
                                 @Param("entityId") String entityId, @Param("detailsPattern") String detailsPattern);
}
