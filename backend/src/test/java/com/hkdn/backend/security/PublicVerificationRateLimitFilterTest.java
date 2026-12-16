package com.hkdn.backend.security;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Kiem thu bo loc tra 429 khi vuot gioi han xac thuc cong khai. */
class PublicVerificationRateLimitFilterTest {

    private final PublicVerificationRateLimitFilter filter =
            new PublicVerificationRateLimitFilter(new PublicVerificationRateLimiter(1));

    private MockHttpServletResponse call(String method, String uri, String ip) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest(method, uri);
        request.setRemoteAddr(ip);
        MockHttpServletResponse response = new MockHttpServletResponse();
        filter.doFilter(request, response, new MockFilterChain());
        return response;
    }

    @Test
    void secondVerificationFromSameIpGets429() throws Exception {
        MockHttpServletResponse first = call("GET", "/api/public/verify/certificates/CERT-1", "1.1.1.1");
        MockHttpServletResponse second = call("GET", "/api/public/verify/certificates/CERT-2", "1.1.1.1");

        assertEquals(200, first.getStatus());
        assertEquals(429, second.getStatus());
        assertNotNull(second.getHeader("Retry-After"));
        assertTrue(second.getContentAsString().contains("\"status\":429"));
    }

    @Test
    void otherPublicApisAreNotLimited() throws Exception {
        call("GET", "/api/public/verify/certificates/CERT-1", "1.1.1.1");

        MockHttpServletResponse stats = call("GET", "/api/public/stats", "1.1.1.1");
        MockHttpServletResponse key = call("GET", "/api/public/signing-key", "1.1.1.1");

        assertEquals(200, stats.getStatus());
        assertEquals(200, key.getStatus());
        assertNull(key.getHeader("Retry-After"));
    }

    @Test
    void corsPreflightIsNotCounted() throws Exception {
        call("OPTIONS", "/api/public/verify/material", "1.1.1.1");

        assertEquals(200, call("POST", "/api/public/verify/material", "1.1.1.1").getStatus());
    }
}
