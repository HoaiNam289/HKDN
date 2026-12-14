package com.hkdn.backend.service;

import com.hkdn.backend.entity.DigitalSignature;
import com.hkdn.backend.entity.MaterialVersion;
import com.hkdn.backend.repository.MaterialVersionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Kiem thu ky so phien ban hoc lieu khi duoc duyet. */
class MaterialSignatureServiceTest {

    private final UUID materialId = UUID.randomUUID();
    private final UUID reviewerId = UUID.randomUUID();
    private MaterialVersionRepository versions;
    private DigitalSignatureService signatures;
    private MaterialSignatureService service;

    @BeforeEach
    void setUp() {
        versions = mock(MaterialVersionRepository.class);
        signatures = mock(DigitalSignatureService.class);
        service = new MaterialSignatureService(versions, signatures);
    }

    @Test
    void signsLatestVersionAndStoresSignatureId() {
        MaterialVersion latest = version(2, "hash-v2");
        MaterialVersion older = version(1, "hash-v1");
        when(versions.findByMaterialIdOrderByVersionNumberDesc(materialId)).thenReturn(List.of(latest, older));
        DigitalSignature signature = signature();
        when(signatures.sign("hash-v2", reviewerId)).thenReturn(Optional.of(signature));

        Optional<UUID> result = service.signLatestVersion(materialId, reviewerId);

        assertEquals(Optional.of(signature.getId()), result);
        assertEquals(signature.getId(), latest.getSignatureId());
        verify(versions).save(latest);
    }

    @Test
    void doesNotSignTwice() {
        MaterialVersion latest = version(1, "hash-v1");
        UUID existing = UUID.randomUUID();
        latest.setSignatureId(existing);
        when(versions.findByMaterialIdOrderByVersionNumberDesc(materialId)).thenReturn(List.of(latest));

        assertEquals(Optional.of(existing), service.signLatestVersion(materialId, reviewerId));
        verify(signatures, never()).sign(anyString(), any());
    }

    @Test
    void emptyWhenMaterialHasNoFile() {
        when(versions.findByMaterialIdOrderByVersionNumberDesc(materialId)).thenReturn(List.of());

        assertTrue(service.signLatestVersion(materialId, reviewerId).isEmpty());
        verify(signatures, never()).sign(anyString(), any());
    }

    @Test
    void emptyWhenSigningKeysAreNotConfigured() {
        MaterialVersion latest = version(1, "hash-v1");
        when(versions.findByMaterialIdOrderByVersionNumberDesc(materialId)).thenReturn(List.of(latest));
        when(signatures.sign("hash-v1", reviewerId)).thenReturn(Optional.empty());

        assertTrue(service.signLatestVersion(materialId, reviewerId).isEmpty());
        assertEquals(null, latest.getSignatureId());
        verify(versions, never()).save(any());
    }

    private static MaterialVersion version(int number, String hash) {
        MaterialVersion version = new MaterialVersion();
        version.setVersionNumber(number);
        version.setContentHash(hash);
        return version;
    }

    private static DigitalSignature signature() {
        DigitalSignature signature = new DigitalSignature();
        ReflectionTestUtils.setField(signature, "id", UUID.randomUUID());
        return signature;
    }
}
