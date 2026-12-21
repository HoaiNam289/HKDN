package com.hkdn.backend.repository;

import com.hkdn.backend.entity.MaterialVersion;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

/** Tim phien ban hoc lieu theo ma bam file (chi doc, dung cho xac thuc cong khai). */
public interface MaterialVerificationRepository extends Repository<MaterialVersion, UUID> {

    @Query("""
            select v from MaterialVersion v
            join fetch v.material m
            where lower(v.contentHash) = lower(:hash)
            order by v.createdAt desc
            """)
    List<MaterialVersion> findByContentHash(@Param("hash") String hash);
}
