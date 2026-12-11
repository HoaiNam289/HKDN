package com.hkdn.backend.service;

import com.hkdn.backend.dto.MaterialVerificationResponse;
import com.hkdn.backend.entity.DigitalSignature;
import com.hkdn.backend.entity.Material;
import com.hkdn.backend.entity.MaterialReviewStatus;
import com.hkdn.backend.entity.MaterialStatus;
import com.hkdn.backend.entity.MaterialVersion;
import com.hkdn.backend.repository.DigitalSignatureRepository;
import com.hkdn.backend.repository.MaterialVerificationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Optional;

/**
 * Xac thuc file hoc lieu so: tinh ma bam SHA-256 cua file nguoi dung tai len,
 * tim phien ban hoc lieu co cung ma bam va kiem tra chu ky so cua phien ban do.
 */
@Service
public class MaterialVerificationService {

    private final MaterialVerificationRepository versions;
    private final DigitalSignatureRepository signatures;
    private final DigitalSignatureService signatureService;
    private final HashService hashes;

    public MaterialVerificationService(MaterialVerificationRepository versions,
                                       DigitalSignatureRepository signatures,
                                       DigitalSignatureService signatureService,
                                       HashService hashes) {
        this.versions = versions;
        this.signatures = signatures;
        this.signatureService = signatureService;
        this.hashes = hashes;
    }

    @Transactional(readOnly = true)
    public MaterialVerificationResponse verify(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            return MaterialVerificationResponse.withoutMaterial("INVALID", "A file is required");
        }
        try {
            return verifyHash(hashes.sha256(file.getBytes()));
        } catch (IOException exception) {
            return MaterialVerificationResponse.withoutMaterial("INVALID", "Unable to read the file");
        }
    }

    @Transactional(readOnly = true)
    public MaterialVerificationResponse verifyHash(String hash) {
        Optional<MaterialVersion> found = versions.findByContentHash(hash).stream().findFirst();
        if (found.isEmpty()) {
            return MaterialVerificationResponse.withoutMaterial("NOT_FOUND", "No material matches this file");
        }
        MaterialVersion version = found.get();
        Material material = version.getMaterial();
        if (material.getStatus() == MaterialStatus.ARCHIVED) {
            return response(version, null, "ARCHIVED", false, "Material has been archived");
        }
        DigitalSignature signature = version.getSignatureId() == null ? null
                : signatures.findById(version.getSignatureId()).orElse(null);
        if (signature == null) {
            return material.getReviewStatus() == MaterialReviewStatus.APPROVED
                    ? response(version, null, "UNSIGNED", false, "Material version has no digital signature")
                    : response(version, null, "PENDING", false, "Material has not been approved yet");
        }
        if (!signatureService.verify(signature, hash)) {
            return response(version, signature, "UNVERIFIED", false, "Digital signature is not valid");
        }
        return response(version, signature, "VALID", true, "Material is authentic");
    }

    private MaterialVerificationResponse response(MaterialVersion version, DigitalSignature signature,
                                                  String status, boolean signatureValid, String message) {
        Material material = version.getMaterial();
        return new MaterialVerificationResponse(
                status,
                signatureValid,
                version.getVersionNumber() == material.getCurrentVersion(),
                material.getTitle(),
                material.getAuthor(),
                material.getSubject(),
                version.getVersionNumber(),
                material.getCurrentVersion(),
                version.getOriginalFilename(),
                signature == null || signature.getSigner() == null ? null : signature.getSigner().getFullName(),
                signature == null ? null : signature.getSignedAt(),
                version.getContentHash(),
                message);
    }
}
