package com.hkdn.backend.service;

import com.hkdn.backend.dto.MaterialVerificationResponse;
import com.hkdn.backend.entity.DigitalSignature;
import com.hkdn.backend.entity.BlockchainTransaction;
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
    private BlockchainService blockchain;

    public MaterialVerificationService(MaterialVerificationRepository versions,
                                       DigitalSignatureRepository signatures,
                                       DigitalSignatureService signatureService,
                                       HashService hashes) {
        this.versions = versions;
        this.signatures = signatures;
        this.signatureService = signatureService;
        this.hashes = hashes;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setBlockchain(BlockchainService blockchain) {
        this.blockchain = blockchain;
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
        Optional<BlockchainLookup> onChain = blockchain == null
                ? Optional.empty() : blockchain.lookup(version.getContentHash());
        String chainStatus = blockchain == null || !blockchain.available()
                ? "UNAVAILABLE"
                : onChain.map(lookup -> lookup.revoked() ? "REVOKED"
                        : lookup.registered() ? "CONFIRMED" : "MISMATCH")
                .orElse("MISMATCH");
        if ("REVOKED".equals(chainStatus)) {
            // Chu ky so van dung; chi Blockchain khong xac nhan.
            return response(version, signature, "UNVERIFIED", true,
                    "Material version is revoked", chainStatus);
        }
        if ("MISMATCH".equals(chainStatus)) {
            return response(version, signature, "UNVERIFIED", true,
                    "Material hash is not registered on Blockchain", chainStatus);
        }
        return response(version, signature, "VALID", true, "Material is authentic", chainStatus);
    }

    private MaterialVerificationResponse response(MaterialVersion version, DigitalSignature signature,
                                                  String status, boolean signatureValid, String message) {
        return response(version, signature, status, signatureValid, message, null);
    }

    private MaterialVerificationResponse response(MaterialVersion version, DigitalSignature signature,
                                                  String status, boolean signatureValid, String message,
                                                  String blockchainStatus) {
        Material material = version.getMaterial();
        BlockchainTransaction transaction = blockchain == null ? null
                : blockchain.latestTransaction(version).orElse(null);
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
                message,
                blockchainStatus,
                transaction == null ? null : transaction.getTransactionHash(),
                transaction == null ? null : transaction.getBlockNumber(),
                transaction == null ? null : transaction.getConfirmedAt(),
                transaction == null ? null : transaction.getNetwork());
    }
}
