package com.hkdn.backend.service;

import com.hkdn.backend.dto.MaterialVerificationResponse;
import com.hkdn.backend.entity.DigitalSignature;
import com.hkdn.backend.entity.Material;
import com.hkdn.backend.entity.MaterialReviewStatus;
import com.hkdn.backend.entity.MaterialStatus;
import com.hkdn.backend.entity.MaterialVersion;
import com.hkdn.backend.entity.User;
import com.hkdn.backend.repository.BlockchainTransactionRepository;
import com.hkdn.backend.repository.DigitalSignatureRepository;
import com.hkdn.backend.repository.MaterialVerificationRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Kiem thu xac thuc file hoc lieu so bang ma bam va chu ky so. */
class MaterialVerificationServiceTest {

    private static final byte[] FILE = "%PDF-1.7 noi dung hoc lieu".getBytes(StandardCharsets.UTF_8);

    private final HashService hashes = new HashService();
    private final String hash = hashes.sha256(FILE);
    private MaterialVerificationRepository versions;
    private DigitalSignatureRepository signatures;
    private DigitalSignatureService signatureService;
    private MaterialVerificationService service;
    private Material material;
    private MaterialVersion version;

    @BeforeEach
    void setUp() {
        versions = mock(MaterialVerificationRepository.class);
        signatures = mock(DigitalSignatureRepository.class);
        signatureService = mock(DigitalSignatureService.class);
        service = new MaterialVerificationService(versions, signatures, signatureService, hashes);

        material = new Material();
        material.setTitle("Giao trinh Co so du lieu");
        material.setAuthor("Khoa CNTT");
        material.setSubject("Co so du lieu");
        material.setStatus(MaterialStatus.ACTIVE);
        material.setReviewStatus(MaterialReviewStatus.APPROVED);
        material.setCurrentVersion(1);

        version = new MaterialVersion();
        version.setMaterial(material);
        version.setVersionNumber(1);
        version.setOriginalFilename("csdl.pdf");
        version.setContentHash(hash);

        when(versions.findByContentHash(hash)).thenReturn(List.of(version));
    }

    @Test
    void validWhenSignatureMatches() {
        DigitalSignature signature = signedBy("Can bo duyet");
        when(signatureService.verify(signature, hash)).thenReturn(true);

        MaterialVerificationResponse result = service.verify(upload(FILE));

        assertEquals("VALID", result.status());
        assertTrue(result.signatureValid());
        assertTrue(result.latestVersion());
        assertEquals("Giao trinh Co so du lieu", result.title());
        assertEquals("Can bo duyet", result.signedBy());
    }

    @Test
    void validButNotLatestWhenNewerVersionExists() {
        material.setCurrentVersion(2);
        DigitalSignature signature = signedBy("Can bo duyet");
        when(signatureService.verify(signature, hash)).thenReturn(true);

        MaterialVerificationResponse result = service.verifyHash(hash);

        assertEquals("VALID", result.status());
        assertFalse(result.latestVersion());
        assertEquals(1, result.versionNumber());
        assertEquals(2, result.currentVersion());
    }

    @Test
    void unverifiedWhenSignatureDoesNotMatch() {
        DigitalSignature signature = signedBy("Can bo duyet");
        when(signatureService.verify(signature, hash)).thenReturn(false);

        assertEquals("UNVERIFIED", service.verifyHash(hash).status());
    }

    @Test
    void notFoundWhenFileWasChanged() {
        when(versions.findByContentHash(anyString())).thenReturn(List.of());

        MaterialVerificationResponse result = service.verify(upload("file da bi sua".getBytes(StandardCharsets.UTF_8)));

        assertEquals("NOT_FOUND", result.status());
        assertNull(result.title());
    }

    @Test
    void pendingWhenNotApprovedYet() {
        material.setReviewStatus(MaterialReviewStatus.PENDING);

        assertEquals("PENDING", service.verifyHash(hash).status());
    }

    @Test
    void unsignedWhenApprovedBeforeSigningExisted() {
        assertEquals("UNSIGNED", service.verifyHash(hash).status());
    }

    @Test
    void archivedMaterialIsReported() {
        material.setStatus(MaterialStatus.ARCHIVED);

        assertEquals("ARCHIVED", service.verifyHash(hash).status());
    }

    @Test
    void invalidWhenNoFileSent() {
        assertEquals("INVALID", service.verify(upload(new byte[0])).status());
    }

    private DigitalSignature signedBy(String name) {
        UUID id = UUID.randomUUID();
        version.setSignatureId(id);
        DigitalSignature signature = new DigitalSignature();
        signature.setSigner(User.create("reviewer@example.com", "hash", name));
        signature.setContentHash(hash);
        when(signatures.findById(id)).thenReturn(Optional.of(signature));
        return signature;
    }

    private static MockMultipartFile upload(byte[] bytes) {
        return new MockMultipartFile("file", "hoc-lieu.pdf", "application/pdf", bytes);
    }

    @Test
    void validAndConfirmedWhenRegisteredOnChain() {
        BlockchainGateway gateway = connectBlockchain();
        DigitalSignature signature = signedBy("Can bo duyet");
        when(signatureService.verify(signature, hash)).thenReturn(true);
        when(gateway.lookup(hash)).thenReturn(Optional.of(onChain(true, false)));

        MaterialVerificationResponse result = service.verifyHash(hash);

        assertEquals("VALID", result.status());
        assertEquals("CONFIRMED", result.blockchainStatus());
    }

    @Test
    void revokedOnChainKeepsSignatureValidButIsUnverified() {
        BlockchainGateway gateway = connectBlockchain();
        DigitalSignature signature = signedBy("Can bo duyet");
        when(signatureService.verify(signature, hash)).thenReturn(true);
        when(gateway.lookup(hash)).thenReturn(Optional.of(onChain(true, true)));

        MaterialVerificationResponse result = service.verifyHash(hash);

        assertEquals("UNVERIFIED", result.status());
        assertEquals("REVOKED", result.blockchainStatus());
        assertTrue(result.signatureValid());
    }

    @Test
    void notRegisteredOnChainKeepsSignatureValidButIsUnverified() {
        BlockchainGateway gateway = connectBlockchain();
        DigitalSignature signature = signedBy("Can bo duyet");
        when(signatureService.verify(signature, hash)).thenReturn(true);
        when(gateway.lookup(hash)).thenReturn(Optional.of(onChain(false, false)));

        MaterialVerificationResponse result = service.verifyHash(hash);

        assertEquals("UNVERIFIED", result.status());
        assertEquals("MISMATCH", result.blockchainStatus());
        assertTrue(result.signatureValid());
    }

    @Test
    void badSignatureIsUnverifiedWithoutBlockchainReason() {
        connectBlockchain();
        DigitalSignature signature = signedBy("Can bo duyet");
        when(signatureService.verify(signature, hash)).thenReturn(false);

        MaterialVerificationResponse result = service.verifyHash(hash);

        assertEquals("UNVERIFIED", result.status());
        assertFalse(result.signatureValid());
        assertNull(result.blockchainStatus());
    }

    private BlockchainGateway connectBlockchain() {
        BlockchainGateway gateway = mock(BlockchainGateway.class);
        when(gateway.available()).thenReturn(true);
        service.setBlockchain(new BlockchainService(gateway, mock(BlockchainTransactionRepository.class)));
        return gateway;
    }

    private static BlockchainLookup onChain(boolean registered, boolean revoked) {
        return new BlockchainLookup(registered, 2, 1, revoked, "0x0000000000000000000000000000000000000001",
                BigInteger.valueOf(1_766_400_000L));
    }
}
