package com.hkdn.backend.dto;

import java.util.Map;

/**
 * Thong ke luot xac thuc (chung chi va hoc lieu).
 *
 * @param total     tong so luot
 * @param today     so luot tu 0h hom nay (gio Viet Nam)
 * @param last7Days so luot trong 7 ngay gan nhat, tinh ca hom nay
 * @param valid     so luot co ket qua VALID
 * @param byResult  so luot theo ket qua, vi du VALID -> 12
 * @param byMethod  so luot theo cach xac thuc: CODE, PDF, MATERIAL
 */
public record VerificationSummary(long total, long today, long last7Days, long valid,
                                  Map<String, Long> byResult, Map<String, Long> byMethod) {
}
