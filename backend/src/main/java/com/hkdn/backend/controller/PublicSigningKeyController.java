package com.hkdn.backend.controller;

import com.hkdn.backend.dto.SigningKeyResponse;
import com.hkdn.backend.service.SigningKeyService;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;

/** API cong khai: khoa ky so cua he thong (khong can dang nhap). */
@RestController
@RequestMapping("/api/public/signing-key")
public class PublicSigningKeyController {

    private final SigningKeyService signingKeys;

    public PublicSigningKeyController(SigningKeyService signingKeys) {
        this.signingKeys = signingKeys;
    }

    /** Ma khoa, thuat toan, do dai, van tay va khoa cong khai dang PEM. */
    @GetMapping
    public SigningKeyResponse current() {
        return signingKeys.current();
    }

    /** Tai khoa cong khai dang file .pem (dung voi openssl). 404 khi chua cau hinh khoa. */
    @GetMapping("/pem")
    public ResponseEntity<byte[]> pem() {
        SigningKeyResponse key = signingKeys.current();
        if (!key.configured()) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok()
                .contentType(new MediaType("application", "x-pem-file", StandardCharsets.US_ASCII))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(key.keyId() + ".pem").build().toString())
                .body(key.publicKeyPem().getBytes(StandardCharsets.US_ASCII));
    }
}
