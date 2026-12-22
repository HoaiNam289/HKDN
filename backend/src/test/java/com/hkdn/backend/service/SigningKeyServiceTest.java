package com.hkdn.backend.service;

import com.hkdn.backend.dto.SigningKeyResponse;
import com.hkdn.backend.entity.DigitalSignature;
import com.hkdn.backend.entity.User;
import com.hkdn.backend.repository.DigitalSignatureRepository;
import com.hkdn.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.MGF1ParameterSpec;
import java.security.spec.PSSParameterSpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Kiem thu cong khai khoa ky so. */
class SigningKeyServiceTest {

    private static KeyPair keys;
    private static String publicBase64;
    private static String privateBase64;

    @BeforeAll
    static void generateKeys() throws Exception {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        keys = generator.generateKeyPair();
        publicBase64 = Base64.getEncoder().encodeToString(keys.getPublic().getEncoded());
        privateBase64 = Base64.getEncoder().encodeToString(keys.getPrivate().getEncoded());
    }

    @Test
    void describesConfiguredKey() {
        SigningKeyResponse key = new SigningKeyService(publicBase64, "uth-2026").current();

        assertTrue(key.configured());
        assertEquals("uth-2026", key.keyId());
        assertEquals("RSASSA-PSS-SHA256", key.algorithm());
        assertEquals(2048, key.keySize());
        assertTrue(key.fingerprint().matches("([0-9A-F]{2}:){31}[0-9A-F]{2}"));
        assertTrue(key.publicKeyPem().startsWith("-----BEGIN PUBLIC KEY-----\n"));
        assertTrue(key.publicKeyPem().endsWith("-----END PUBLIC KEY-----\n"));
    }

    @Test
    void pemLinesAreAtMost64Characters() {
        String pem = new SigningKeyService(publicBase64, "k").current().publicKeyPem();

        pem.lines().forEach(line -> assertTrue(line.length() <= 64, line));
    }

    @Test
    void notConfiguredWhenKeyMissingOrBroken() {
        SigningKeyResponse missing = new SigningKeyService("", "k").current();
        SigningKeyResponse broken = new SigningKeyService("khong-phai-base64!", "k").current();

        assertFalse(missing.configured());
        assertNull(missing.publicKeyPem());
        assertFalse(broken.configured());
        assertNull(broken.fingerprint());
    }

    @Test
    void thirdPartyCanVerifySystemSignatureWithPublishedPem() throws Exception {
        DigitalSignatureRepository signatures = mock(DigitalSignatureRepository.class);
        UserRepository users = mock(UserRepository.class);
        when(signatures.save(any(DigitalSignature.class))).thenAnswer(call -> call.getArgument(0));
        UUID signerId = UUID.randomUUID();
        when(users.findById(signerId)).thenReturn(Optional.of(User.create("canbo@example.com", "x", "Can bo")));
        DigitalSignatureService system = new DigitalSignatureService(signatures, users, privateBase64, publicBase64, "k");
        String hash = "a3f1c9";
        DigitalSignature signed = system.sign(hash, signerId).orElseThrow();

        String pem = new SigningKeyService(publicBase64, "k").current().publicKeyPem();
        PublicKey published = parsePem(pem);
        Signature verifier = Signature.getInstance("RSASSA-PSS");
        verifier.setParameter(new PSSParameterSpec("SHA-256", "MGF1", MGF1ParameterSpec.SHA256, 32, 1));
        verifier.initVerify(published);
        verifier.update(hash.getBytes(StandardCharsets.UTF_8));

        assertTrue(verifier.verify(Base64.getDecoder().decode(signed.getSignatureValue())));
    }

    @Test
    void fingerprintIsStableForSameKey() {
        String first = new SigningKeyService(publicBase64, "a").current().fingerprint();
        String second = new SigningKeyService(publicBase64, "b").current().fingerprint();

        assertEquals(first, second);
    }

    private static PublicKey parsePem(String pem) throws Exception {
        String body = pem.replace("-----BEGIN PUBLIC KEY-----", "")
                .replace("-----END PUBLIC KEY-----", "")
                .replaceAll("\\s", "");
        return KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(Base64.getDecoder().decode(body)));
    }
}
