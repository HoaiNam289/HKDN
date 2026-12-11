package com.hkdn.backend.service;

import com.hkdn.backend.entity.DigitalSignature;
import com.hkdn.backend.entity.MaterialVersion;
import com.hkdn.backend.repository.MaterialVersionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import java.util.UUID;

/**
 * Ky so hoc lieu: khi hoc lieu duoc duyet, ma bam SHA-256 cua phien ban moi nhat
 * duoc ky bang khoa RSA cua he thong, nguoi ky la nguoi duyet.
 * Nho chu ky nay, ai cung co the xac thuc file hoc lieu tren cong cong khai.
 */
@Service
public class MaterialSignatureService {

    private final MaterialVersionRepository versions;
    private final DigitalSignatureService signatures;

    public MaterialSignatureService(MaterialVersionRepository versions, DigitalSignatureService signatures) {
        this.versions = versions;
        this.signatures = signatures;
    }

    /**
     * Ky phien ban moi nhat cua hoc lieu neu phien ban do chua duoc ky.
     *
     * @return id chu ky so; rong khi hoc lieu chua co file hoac he thong chua cau hinh khoa ky
     */
    @Transactional
    public Optional<UUID> signLatestVersion(UUID materialId, UUID signerId) {
        Optional<MaterialVersion> latest = versions.findByMaterialIdOrderByVersionNumberDesc(materialId)
                .stream()
                .findFirst();
        if (latest.isEmpty()) {
            return Optional.empty();
        }
        MaterialVersion version = latest.get();
        if (version.getSignatureId() != null) {
            return Optional.of(version.getSignatureId());
        }
        Optional<DigitalSignature> signed = signatures.sign(version.getContentHash(), signerId);
        signed.ifPresent(signature -> {
            version.setSignatureId(signature.getId());
            versions.save(version);
        });
        return signed.map(DigitalSignature::getId);
    }
}
