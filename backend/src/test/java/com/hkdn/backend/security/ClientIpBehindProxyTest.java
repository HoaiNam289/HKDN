package com.hkdn.backend.security;

import com.hkdn.backend.entity.AuditLog;
import com.hkdn.backend.repository.AuditLogRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Chay server that de kiem tra truong hop dung sau nginx (Docker): moi nguoi dung
 * phai duoc tinh theo IP that trong X-Forwarded-For, khong phai IP chung cua nginx.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "verification.rate-limit.per-minute=2")
@ActiveProfiles("test")
class ClientIpBehindProxyTest {

    private final HttpClient http = HttpClient.newBuilder().proxy(HttpClient.Builder.NO_PROXY).build();

    @Value("${local.server.port}")
    private int port;

    @Autowired
    private AuditLogRepository auditLogs;

    @BeforeEach
    void clearHistory() {
        auditLogs.deleteAll();
    }

    @Test
    void gioiHanXacThucTinhRiengTungNguoiDungSauNginx() throws Exception {
        assertThat(verifyFrom("203.0.113.10")).isNotEqualTo(429);
        assertThat(verifyFrom("203.0.113.10")).isNotEqualTo(429);
        assertThat(verifyFrom("203.0.113.10")).isEqualTo(429);

        // Nguoi dung khac di qua cung nginx van xac thuc duoc
        assertThat(verifyFrom("198.51.100.20")).isNotEqualTo(429);
    }

    @Test
    void lichSuXacThucGhiIpThatCuaNguoiDung() throws Exception {
        verifyFrom("192.0.2.33");

        assertThat(auditLogs.findAll())
                .extracting(AuditLog::getIpAddress)
                .contains("192.0.2.33");
    }

    private int verifyFrom(String clientIp) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(
                        URI.create("http://127.0.0.1:" + port + "/api/public/verify/certificates/KHONG-TON-TAI"))
                .header("X-Forwarded-For", clientIp)
                .GET()
                .build();
        return http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
    }
}
