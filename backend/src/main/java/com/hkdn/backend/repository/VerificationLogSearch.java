package com.hkdn.backend.repository;

import com.hkdn.backend.dto.VerificationLogFilter;
import com.hkdn.backend.dto.VerificationLogRow;
import com.hkdn.backend.entity.AuditLog;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Tim lich su xac thuc theo bo loc (Criteria API: chi them dieu kien khi co gia tri,
 * tranh loi tham so null cua PostgreSQL).
 */
@Repository
public class VerificationLogSearch {

    private static final char ESCAPE = '\\';

    @PersistenceContext
    private EntityManager entityManager;

    public Page<VerificationLogRow> search(String action, VerificationLogFilter filter, Pageable pageable) {
        List<VerificationLogRow> rows = rows(action, filter, (int) pageable.getOffset(), pageable.getPageSize());
        return new PageImpl<>(rows, pageable, count(action, filter));
    }

    /** Lay toi da {@code limit} dong moi nhat (dung khi xuat file). */
    public List<VerificationLogRow> rows(String action, VerificationLogFilter filter, int offset, int limit) {
        CriteriaBuilder cb = entityManager.getCriteriaBuilder();
        CriteriaQuery<VerificationLogRow> query = cb.createQuery(VerificationLogRow.class);
        Root<AuditLog> log = query.from(AuditLog.class);
        query.select(cb.construct(VerificationLogRow.class,
                        log.get("id"), log.get("entityId"), log.get("details"),
                        log.get("ipAddress"), log.get("createdAt")))
                .where(predicates(cb, log, action, filter))
                .orderBy(cb.desc(log.get("createdAt")));
        return entityManager.createQuery(query)
                .setFirstResult(offset)
                .setMaxResults(limit)
                .getResultList();
    }

    public long count(String action, VerificationLogFilter filter) {
        CriteriaBuilder cb = entityManager.getCriteriaBuilder();
        CriteriaQuery<Long> query = cb.createQuery(Long.class);
        Root<AuditLog> log = query.from(AuditLog.class);
        query.select(cb.count(log)).where(predicates(cb, log, action, filter));
        return entityManager.createQuery(query).getSingleResult();
    }

    private static Predicate[] predicates(CriteriaBuilder cb, Root<AuditLog> log, String action,
                                          VerificationLogFilter filter) {
        List<Predicate> where = new ArrayList<>();
        where.add(cb.equal(log.get("action"), action));
        Expression<String> details = log.<String>get("details");
        if (filter.method() != null) {
            where.add(cb.like(details, "method=" + filter.method() + ";%"));
        }
        if (filter.result() != null) {
            where.add(cb.like(details, "%;status=" + filter.result()));
        }
        if (filter.keyword() != null) {
            String pattern = "%" + escapeLike(filter.keyword().toLowerCase(Locale.ROOT)) + "%";
            where.add(cb.or(
                    cb.like(cb.lower(log.<String>get("entityId")), pattern, ESCAPE),
                    cb.like(cb.lower(log.<String>get("ipAddress")), pattern, ESCAPE)));
        }
        if (filter.from() != null) {
            where.add(cb.greaterThanOrEqualTo(log.<Instant>get("createdAt"), filter.from()));
        }
        if (filter.to() != null) {
            where.add(cb.lessThan(log.<Instant>get("createdAt"), filter.to()));
        }
        return where.toArray(Predicate[]::new);
    }

    /** Ky tu % va _ trong tu khoa duoc hieu theo nghia den. */
    static String escapeLike(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
