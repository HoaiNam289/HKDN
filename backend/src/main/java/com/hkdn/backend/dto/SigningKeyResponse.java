package com.hkdn.backend.dto;

/**
 * Thong tin khoa ky so cong khai cua he thong, de ben thu ba tu kiem tra chu ky.
 *
 * @param configured   he thong da cau hinh khoa ky hay chua
 * @param keyId        ma khoa (luu kem moi chu ky)
 * @param algorithm    thuat toan ky
 * @param keySize      do dai khoa RSA (bit)
 * @param fingerprint  van tay SHA-256 cua khoa cong khai, dang AB:CD:...
 * @param publicKeyPem khoa cong khai dang PEM (X.509 SubjectPublicKeyInfo)
 */
public record SigningKeyResponse(boolean configured, String keyId, String algorithm, Integer keySize,
                                 String fingerprint, String publicKeyPem) {
}
