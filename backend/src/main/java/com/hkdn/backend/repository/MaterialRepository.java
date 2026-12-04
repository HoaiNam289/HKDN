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
    @Query("""
            select m from Material m
            where (:q = '' or lower(m.title) like lower(concat('%', :q, '%'))
                or lower(coalesce(m.subject, '')) like lower(concat('%', :q, '%')))
              and (:ownerId is null or m.owner.id = :ownerId)
              and (:reviewStatus is null or m.reviewStatus = :reviewStatus)
              and (:status is null or m.status = :status)
            """)
    Page<Material> search(
            @Param("q") String query,
            @Param("ownerId") UUID ownerId,
            @Param("reviewStatus") MaterialReviewStatus reviewStatus,
            @Param("status") MaterialStatus status,
            Pageable pageable
    );
}
