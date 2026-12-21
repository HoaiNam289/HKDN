package com.hkdn.backend.service;

import com.hkdn.backend.entity.DigitalSignature;
import com.hkdn.backend.entity.User;
import com.hkdn.backend.repository.DigitalSignatureRepository;
import com.hkdn.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.util.Base64;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Kiem thu ky so RSASSA-PSS (SHA-256) va xac thuc chu ky. */
class DigitalSignatureServiceTest {

    private static final String HASH = "8ac6511751761226ab8aced81f64e37f59dea909712e5cb0caa9527d2f3a54e8";
    private static final UUID SIGNER_ID = UUID.randomUUID();

    private DigitalSignatureRepository signatures;
    private UserRepository users;
    private KeyPair keys;

    @BeforeEach
    void setUp() throws Exception {
        signatures = mock(DigitalSignatureRepository.class);
        users = mock(UserRepository.class);
        when(users.findById(SIGNER_ID)).thenReturn(Optional.of(mock(User.class)));
        when(signatures.save(any(DigitalSignature.class))).thenAnswer(invocation -> invocation.getArgument(0));
        keys = newRsaKeyPair();
    }

    @Test
    void signThenVerifySameHashIsValid() {
        DigitalSignatureService service = serviceWith(keys);

        DigitalSignature signature = service.sign(HASH, SIGNER_ID).orElseThrow();

        assertEquals("RSASSA-PSS-SHA256", signature.getAlgorithm());
        assertEquals("test-key", signature.getKeyId());
        assertEquals(HASH, signature.getContentHash());
        assertTrue(service.verify(signature, HASH));
    }

    @Test
    void verifyFailsWhenDocumentHashChanged() {
        DigitalSignatureService service = serviceWith(keys);
        DigitalSignature signature = service.sign(HASH, SIGNER_ID).orElseThrow();

        String tamperedHash = "0" + HASH.substring(1);

        assertFalse(service.verify(signature, tamperedHash));
    }

    @Test
    void verifyFailsWhenSignatureValueTampered() {
        DigitalSignatureService service = serviceWith(keys);
        DigitalSignature signature = service.sign(HASH, SIGNER_ID).orElseThrow();

        byte[] raw = Base64.getDecoder().decode(signature.getSignatureValue());
        raw[0] ^= 0x01;
        signature.setSignatureValue(Base64.getEncoder().encodeToString(raw));

        assertFalse(service.verify(signature, HASH));
    }

    @Test
    void verifyFailsWithAnotherPublicKey() throws Exception {
        DigitalSignatureService service = serviceWith(keys);
        DigitalSignature signature = service.sign(HASH, SIGNER_ID).orElseThrow();

        KeyPair otherKeys = newRsaKeyPair();
        signature.setPublicKey(Base64.getEncoder().encodeToString(otherKeys.getPublic().getEncoded()));

        assertFalse(service.verify(signature, HASH));
    }

    @Test
    void verifyFailsWhenSignatureWasInvalidated() {
        DigitalSignatureService service = serviceWith(keys);
        DigitalSignature signature = service.sign(HASH, SIGNER_ID).orElseThrow();

        signature.setValid(false);

        assertFalse(service.verify(signature, HASH));
    }

    @Test
    void verifyFailsForMissingOrMalformedSignature() {
        DigitalSignatureService service = serviceWith(keys);
        DigitalSignature signature = service.sign(HASH, SIGNER_ID).orElseThrow();
        signature.setSignatureValue("khong-phai-base64!!");

        assertFalse(service.verify(null, HASH));
        assertFalse(service.verify(signature, HASH));
    }

    @Test
    void signReturnsEmptyWhenKeysAreNotConfigured() {
        DigitalSignatureService service = new DigitalSignatureService(signatures, users, "", "", "test-key");

        assertTrue(service.sign(HASH, SIGNER_ID).isEmpty());
        verify(signatures, never()).save(any());
    }

    private DigitalSignatureService serviceWith(KeyPair pair) {
        Base64.Encoder encoder = Base64.getEncoder();
        return new DigitalSignatureService(
                signatures,
                users,
                encoder.encodeToString(pair.getPrivate().getEncoded()),
                encoder.encodeToString(pair.getPublic().getEncoded()),
                "test-key");
    }

    private static KeyPair newRsaKeyPair() throws Exception {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        return generator.generateKeyPair();
    }
}
