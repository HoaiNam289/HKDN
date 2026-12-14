package com.hkdn.backend.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Dieu kien loc lich su xac thuc. Gia tri khong hop le duoc bo qua (coi nhu khong loc).
 *
 * @param method  CODE | PDF | MATERIAL
 * @param result  ket qua, vi du VALID, NOT_FOUND
 * @param keyword tim trong ma chung chi / ten hoc lieu / dia chi IP
 * @param from    tu thoi diem (bao gom)
 * @param to      den thoi diem (khong bao gom)
 */
public record VerificationLogFilter(String method, String result, String keyword, Instant from, Instant to) {

    /** Mui gio dung de doi ngay nguoi dung chon thanh thoi diem. */
    public static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private static final Set<String> METHODS = Set.of("CODE", "PDF", "MATERIAL");
    private static final Pattern RESULT = Pattern.compile("[A-Z_]{1,20}");
    private static final int MAX_KEYWORD = 100;

    public static VerificationLogFilter empty() {
        return new VerificationLogFilter(null, null, null, null, null);
    }

    /** Tao bo loc tu tham so tren URL; ngay "den" duoc tinh het ngay do. */
    public static VerificationLogFilter of(String method, String result, String keyword,
                                          LocalDate fromDate, LocalDate toDate) {
        String safeMethod = upper(method);
        String safeResult = upper(result);
        String safeKeyword = keyword == null || keyword.isBlank() ? null : keyword.trim();
        if (safeKeyword != null && safeKeyword.length() > MAX_KEYWORD) {
            safeKeyword = safeKeyword.substring(0, MAX_KEYWORD);
        }
        return new VerificationLogFilter(
                safeMethod != null && METHODS.contains(safeMethod) ? safeMethod : null,
                safeResult != null && RESULT.matcher(safeResult).matches() ? safeResult : null,
                safeKeyword,
                fromDate == null ? null : fromDate.atStartOfDay(ZONE).toInstant(),
                toDate == null ? null : toDate.plusDays(1).atStartOfDay(ZONE).toInstant());
    }

    public boolean isEmpty() {
        return method == null && result == null && keyword == null && from == null && to == null;
    }

    private static String upper(String value) {
        return value == null || value.isBlank() ? null : value.trim().toUpperCase(Locale.ROOT);
    }
}
