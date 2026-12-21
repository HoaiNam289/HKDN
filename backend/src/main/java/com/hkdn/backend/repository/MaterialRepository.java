package com.hkdn.backend.repository;
import com.hkdn.backend.entity.Material;
import com.hkdn.backend.entity.MaterialReviewStatus;
import com.hkdn.backend.entity.MaterialStatus;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MaterialRepository extends JpaRepository<Material, UUID> {
    long countByStatusAndReviewStatus(MaterialStatus status, MaterialReviewStatus reviewStatus);

    @Query("""
            select m from Material m
            left join m.subjectEntity subject
            where (:q = '' or lower(m.title) like lower(concat('%', :q, '%'))
                or lower(coalesce(m.subject, '')) like lower(concat('%', :q, '%'))
                or lower(coalesce(subject.name, '')) like lower(concat('%', :q, '%'))
                or lower(coalesce(m.author, '')) like lower(concat('%', :q, '%'))
                or lower(coalesce(m.description, '')) like lower(concat('%', :q, '%')))
              and (:subjectId is null or subject.id = :subjectId)
              and (:materialTypeId is null or m.materialType.id = :materialTypeId)
              and (:ownerId is null or m.owner.id = :ownerId)
              and (:reviewStatus is null or m.reviewStatus = :reviewStatus)
              and (:status is null or m.status = :status)
            """)
    Page<Material> search(
            @Param("q") String query,
            @Param("subjectId") UUID subjectId,
            @Param("materialTypeId") UUID materialTypeId,
            @Param("ownerId") UUID ownerId,
            @Param("reviewStatus") MaterialReviewStatus reviewStatus,
            @Param("status") MaterialStatus status,
            Pageable pageable
    );
}
