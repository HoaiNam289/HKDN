package com.hkdn.backend.service;

import com.hkdn.backend.dto.SigningKeyResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;
import java.util.HexFormat;

/**
 * Cong khai khoa ky so cua he thong (chi khoa cong khai, khong bao gio lo khoa bi mat).
 * Ai co khoa nay deu tu kiem tra duoc chu ky RSASSA-PSS cua chung chi va hoc lieu.
 */
@Service
public class SigningKeyService {

    public static final String ALGORITHM = "RSASSA-PSS-SHA256";

    private final String publicKeyBase64;
    private final String keyId;

    public SigningKeyService(@Value("${signature.public-key-base64:}") String publicKeyBase64,
                             @Value("${signature.key-id:educertify-default}") String keyId) {
        this.publicKeyBase64 = publicKeyBase64;
        this.keyId = keyId;
    }

    public SigningKeyResponse current() {
        if (publicKeyBase64 == null || publicKeyBase64.isBlank()) {
            return notConfigured();
        }
        try {
            byte[] der = Base64.getDecoder().decode(publicKeyBase64.trim());
            PublicKey key = KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(der));
            Integer keySize = key instanceof RSAPublicKey rsa ? rsa.getModulus().bitLength() : null;
            return new SigningKeyResponse(true, keyId, ALGORITHM, keySize, fingerprint(der), pem(der));
        } catch (GeneralSecurityException | IllegalArgumentException exception) {
            return notConfigured();
        }
    }

    private SigningKeyResponse notConfigured() {
        return new SigningKeyResponse(false, keyId, ALGORITHM, null, null, null);
    }

    /** Van tay SHA-256 cua khoa (DER), viet hoa, cach nhau bang dau hai cham. */
    static String fingerprint(byte[] der) throws GeneralSecurityException {
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(der);
        return HexFormat.ofDelimiter(":").withUpperCase().formatHex(digest);
    }

    /** Khoa cong khai dang PEM, moi dong 64 ky tu. */
    static String pem(byte[] der) {
        String body = Base64.getMimeEncoder(64, "\n".getBytes(StandardCharsets.US_ASCII)).encodeToString(der);
        return "-----BEGIN PUBLIC KEY-----\n" + body + "\n-----END PUBLIC KEY-----\n";
    }
}
