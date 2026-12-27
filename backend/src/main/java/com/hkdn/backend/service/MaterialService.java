package com.hkdn.backend.service;

import com.hkdn.backend.dto.*;
import com.hkdn.backend.entity.*;
import com.hkdn.backend.exception.*;
import com.hkdn.backend.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.time.Instant;
import java.util.*;
import java.util.stream.Stream;
import org.springframework.security.access.AccessDeniedException;

@Service
public class MaterialService {

    private final MaterialRepository materials;
    private final MaterialVersionRepository versions;
    private final UserRepository users;
    private final SubjectRepository subjects;
    private final MaterialTypeRepository materialTypes;
    private final HashService hashes;
    private final Path storageRoot;
    private final long maxBytes;
    private final AuditService audit;
    private BlockchainService blockchain;
    private NotificationService notifications;

    public MaterialService(
            MaterialRepository materials,
            MaterialVersionRepository versions,
            UserRepository users,
            SubjectRepository subjects,
            MaterialTypeRepository materialTypes,
            HashService hashes,
            @Value("${storage.root:./storage}") String root,
            @Value("${storage.max-file-size:10485760}") long maxBytes,
            AuditService audit
    ) {
        this.materials = materials;
        this.versions = versions;
        this.users = users;
        this.subjects = subjects;
        this.materialTypes = materialTypes;
        this.hashes = hashes;
        this.storageRoot = Paths.get(root).toAbsolutePath().normalize();
        this.maxBytes = maxBytes;
        this.audit = audit;
    }

    /** Ky so hoc lieu khi duoc duyet. Gan qua setter de giu nguyen constructor. */
    private MaterialSignatureService materialSignatures;

    @Autowired(required = false)
    public void setMaterialSignatures(MaterialSignatureService materialSignatures) {
        this.materialSignatures = materialSignatures;
    }

    @Autowired(required = false)
    public void setBlockchain(BlockchainService blockchain) {
        this.blockchain = blockchain;
    }

    @Autowired(required = false)
    public void setNotifications(NotificationService notifications) {
        this.notifications = notifications;
    }

    @Transactional
    public MaterialResponse create(MaterialCreateRequest request, UUID ownerId) {
        User owner = users.findWithRolesById(ownerId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản người đăng"));

        Material m = new Material();
        applyMetadata(
                m,
                request.title(),
                request.author(),
                request.description(),
                request.subject(),
                request.subjectId(),
                request.materialTypeId()
        );
        m.setOwner(owner);
        m.setStatus(MaterialStatus.ACTIVE);
        m.setReviewStatus(MaterialReviewStatus.PENDING);

        Material saved = materials.save(m);
        audit.record(ownerId, "MATERIAL_CREATED", "MATERIAL", saved.getId().toString(), "metadata");
        return MaterialResponse.from(saved, null);
    }

    @Transactional
    public MaterialResponse uploadNewMaterial(
            String title,
            String author,
            String description,
            String subject,
            UUID subjectId,
            UUID materialTypeId,
            MultipartFile file,
            UUID actorId
    ) {
        if (title == null || title.isBlank()) {
            throw new BusinessException("Tiêu đề học liệu không được để trống");
        }
        if (title.trim().length() > 255) {
            throw new BusinessException("Tiêu đề học liệu tối đa 255 ký tự");
        }
        if (author != null && author.trim().length() > 255) {
            throw new BusinessException("Tên tác giả tối đa 255 ký tự");
        }
        if (subject != null && subject.trim().length() > 120) {
            throw new BusinessException("Tên môn học tối đa 120 ký tự");
        }
        validateUploadFile(file);
        User actor = users.findWithRolesById(actorId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản người đăng"));

        Material m = new Material();
        applyMetadata(m, title, author, description, subject, subjectId, materialTypeId);
        m.setOwner(actor);
        m.setStatus(MaterialStatus.ACTIVE);
        m.setReviewStatus(MaterialReviewStatus.PENDING);

        Material savedMaterial = materials.save(m);
        MaterialVersion savedVersion = storeVersion(savedMaterial, file, actor);
        audit.record(actorId, "MATERIAL_UPLOADED", "MATERIAL", savedMaterial.getId().toString(), savedVersion.getContentHash());
        if (notifications != null) {
            notifications.createForRole("ADMIN", "MATERIAL_PENDING_REVIEW", "Có học liệu chờ duyệt",
                    "Học liệu \"" + savedMaterial.getTitle() + "\" đang chờ duyệt.", "/dashboard/materials");
        }
        return MaterialResponse.from(savedMaterial, versionResponse(savedVersion));
    }

    @Transactional(readOnly = true)
    public Page<MaterialResponse> list(String q, UUID subjectId, UUID materialTypeId,
                                       MaterialReviewStatus reviewStatus, MaterialStatus status,
                                       UUID actorId, Set<String> roles, Pageable pageable) {
        UUID ownerId = roles.contains("ADMIN") || roles.contains("STUDENT") ? null : actorId;
        MaterialReviewStatus effectiveReview = roles.contains("STUDENT") ? MaterialReviewStatus.APPROVED : reviewStatus;
        MaterialStatus effectiveStatus = roles.contains("STUDENT") ? MaterialStatus.ACTIVE : status;
        return search(q, subjectId, materialTypeId, ownerId, effectiveReview, effectiveStatus, pageable);
    }

    @Transactional(readOnly = true)
    public Page<MaterialResponse> listOwned(String q, UUID subjectId, UUID materialTypeId,
                                             MaterialReviewStatus reviewStatus, UUID ownerId, Pageable pageable) {
        return search(q, subjectId, materialTypeId, ownerId, reviewStatus, MaterialStatus.ACTIVE, pageable);
    }

    private Page<MaterialResponse> search(String q, UUID subjectId, UUID materialTypeId, UUID ownerId,
                                          MaterialReviewStatus reviewStatus, MaterialStatus status, Pageable pageable) {
        return materials.search(q == null ? "" : q.trim(), subjectId, materialTypeId, ownerId, reviewStatus, status, pageable)
                .map(this::toResponse);
    }

    @Transactional(readOnly = true)
    public MaterialDetailResponse get(UUID id, UUID actorId, Set<String> roles) {
        Material material = find(id);
        assertCanView(material, actorId, roles);
        return MaterialDetailResponse.from(material, visibleVersions(material, actorId, roles));
    }

    @Transactional
    public MaterialResponse update(UUID id, MaterialUpdateRequest request, UUID actorId, Set<String> roles) {
        Material m = find(id);
        assertOwnerOrAdmin(m, actorId, roles);
        if (m.getStatus() == MaterialStatus.ARCHIVED) {
            throw new BusinessException("Archived materials cannot be edited");
        }
        applyMetadata(
                m,
                request.title(),
                request.author(),
                request.description(),
                request.subject(),
                request.subjectId(),
                request.materialTypeId()
        );
        if (m.getReviewStatus() == MaterialReviewStatus.REJECTED) {
            m.setReviewStatus(MaterialReviewStatus.PENDING);
            m.setRejectReason(null);
            m.setReviewedBy(null);
            m.setReviewedAt(null);
        }
        Material saved = materials.save(m);
        audit.record(actorId, "MATERIAL_UPDATED", "MATERIAL", id.toString(), saved.getReviewStatus().name());
        return toResponse(saved);
    }

    @Transactional
    public MaterialVersionResponse upload(UUID id, MultipartFile file, UUID actorId, Set<String> roles) {
        Material m = find(id);
        assertOwnerOrAdmin(m, actorId, roles);
        if (m.getStatus() == MaterialStatus.ARCHIVED) {
            throw new BusinessException("Archived materials cannot receive new versions");
        }
        User actor = users.findWithRolesById(actorId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản người tải lên"));
        MaterialVersion saved = storeVersion(m, file, actor);
        m.setReviewStatus(MaterialReviewStatus.PENDING);
        m.setRejectReason(null);
        m.setReviewedBy(null);
        m.setReviewedAt(null);
        materials.save(m);
        audit.record(actorId, "MATERIAL_VERSION_UPLOADED", "MATERIAL", id.toString(), saved.getContentHash());
        return versionResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<MaterialVersionResponse> versions(UUID id, UUID actorId, Set<String> roles) {
        Material material = find(id);
        assertCanView(material, actorId, roles);
        return visibleVersions(material, actorId, roles);
    }

    @Transactional
    public MaterialVersionResponse retryBlockchain(UUID versionId, UUID actorId, Set<String> roles) {
        MaterialVersion version = versions.findById(versionId)
                .orElseThrow(() -> new ResourceNotFoundException("Khong tim thay phien ban hoc lieu"));
        assertOwnerOrAdmin(version.getMaterial(), actorId, roles);
        if (version.getSignatureId() == null) {
            throw new BusinessException("Material version must be signed before Blockchain retry");
        }
        if (blockchain == null) {
            throw new BusinessException("Blockchain integration is not available");
        }
        BlockchainTransaction transaction = blockchain.recordMaterial(version);
        audit.record(actorId, "MATERIAL_BLOCKCHAIN_RETRY", "MATERIAL_VERSION", versionId.toString(),
                transaction.getStatus().name());
        if (notifications != null && transaction.getStatus() != BlockchainStatus.CONFIRMED) {
            notifications.create(actorId, "BLOCKCHAIN_RETRY_REQUIRED", "Blockchain can xu ly lai",
                    "Phien ban hoc lieu " + version.getVersionNumber() + " chua duoc ghi nhan tren Blockchain.",
                    "/materials/" + version.getMaterial().getId());
        }
        return MaterialVersionResponse.from(version, transaction);
    }

    private List<MaterialVersionResponse> visibleVersions(Material material, UUID actorId, Set<String> roles) {
        UUID id = material.getId();
        Stream<MaterialVersion> stream = studentView(material, actorId, roles)
                ? versions.findFirstByMaterialIdOrderByVersionNumberDesc(id).stream()
                : versions.findByMaterialIdOrderByVersionNumberDesc(id).stream();
        return stream
                .map(this::versionResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ResourceFile download(UUID versionId, UUID actorId, Set<String> roles) {
        MaterialVersion v = versions.findById(versionId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phiên bản học liệu"));
        assertCanView(v.getMaterial(), actorId, roles);
        if (studentView(v.getMaterial(), actorId, roles)) {
            MaterialVersion latest = versions.findByMaterialIdOrderByVersionNumberDesc(v.getMaterial().getId())
                    .stream().findFirst()
                    .orElseThrow(() -> new ResourceNotFoundException("Khong tim thay phien ban hoc lieu"));
            if (!latest.getId().equals(v.getId())) {
                throw new AccessDeniedException("Sinh vien chi duoc tai phien ban da duyet moi nhat");
            }
        }
        return readFile(v);
    }

    @Transactional(readOnly = true)
    public ResourceFile downloadLatest(UUID id, UUID actorId, Set<String> roles) {
        assertCanView(find(id), actorId, roles);
        MaterialVersion version = versions.findFirstByMaterialIdOrderByVersionNumberDesc(id)
                .orElseThrow(() -> new ResourceNotFoundException("Học liệu chưa có tệp đính kèm"));
        return readFile(version);
    }

    private ResourceFile readFile(MaterialVersion v) {
        Path file = storageRoot.resolve(v.getStorageKey()).normalize();
        if (!file.startsWith(storageRoot) || !Files.exists(file)) {
            throw new ResourceNotFoundException("Không tìm thấy tệp lưu trữ");
        }
        try {
            return new ResourceFile(v, Files.readAllBytes(file));
        } catch (IOException e) {
            throw new BusinessException("Không thể đọc tệp lưu trữ");
        }
    }

    @Transactional
    public void archive(UUID id, UUID actorId, Set<String> roles) {
        Material m = find(id);
        assertOwnerOrAdmin(m, actorId, roles);
        if (m.getStatus() == MaterialStatus.ARCHIVED) return;
        m.setStatus(MaterialStatus.ARCHIVED);
        m.setArchivedAt(Instant.now());
        materials.save(m);
        audit.record(actorId, "MATERIAL_ARCHIVED", "MATERIAL", id.toString(), "ARCHIVED");
    }

    private MaterialVersion storeVersion(Material m, MultipartFile file, User actor) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException("Vui lòng chọn tệp PDF để tải lên");
        }
        if (file.getSize() > maxBytes) {
            throw new BusinessException("Dung lượng tệp vượt quá giới hạn cho phép (" + (maxBytes / (1024 * 1024)) + " MB)");
        }

        String contentType = Optional.ofNullable(file.getContentType()).orElse("");
        String originalName = Optional.ofNullable(file.getOriginalFilename()).orElse("document.pdf");
        if (!"application/pdf".equalsIgnoreCase(contentType)
                || !originalName.toLowerCase(Locale.ROOT).endsWith(".pdf")) {
            throw new BusinessException("Chỉ chấp nhận tệp định dạng PDF (.pdf)");
        }

        String safeName = StringUtils.cleanPath(originalName);
        if (safeName.contains("..")) {
            throw new BusinessException("Tên tệp không hợp lệ");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new BusinessException("Không thể đọc dữ liệu tệp tải lên");
        }

        if (!isPdfHeader(bytes)) {
            throw new BusinessException("Nội dung tệp không phải định dạng PDF hợp lệ");
        }

        int number = versions.findByMaterialIdOrderByVersionNumberDesc(m.getId()).stream()
                .findFirst().map(version -> version.getVersionNumber() + 1).orElse(1);
        String key = m.getId() + "/v" + number + "-" + UUID.randomUUID() + ".pdf";
        Path destination = storageRoot.resolve(key).normalize();
        if (!destination.startsWith(storageRoot)) {
            throw new BusinessException("Đường dẫn lưu trữ không hợp lệ");
        }

        try {
            Files.createDirectories(destination.getParent());
            Files.write(destination, bytes, StandardOpenOption.CREATE_NEW);
        } catch (IOException e) {
            throw new BusinessException("Không thể lưu tệp vào hệ thống lưu trữ");
        }

        MaterialVersion v = new MaterialVersion();
        v.setMaterial(m);
        v.setVersionNumber(number);
        v.setOriginalFilename(safeName);
        v.setStorageKey(key);
        v.setContentType("application/pdf");
        v.setFileSize(bytes.length);
        v.setContentHash(hashes.sha256(bytes));
        v.setUploadedBy(actor);

        MaterialVersion saved;
        try {
            saved = versions.save(v);
        } catch (RuntimeException exception) {
            try { Files.deleteIfExists(destination); } catch (IOException ignored) { }
            throw exception;
        }
        m.setCurrentVersion(number);
        materials.save(m);
        return saved;
    }

    private void validateUploadFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException("Vui long chon tep PDF de tai len");
        }
        if (file.getSize() > maxBytes) {
            throw new BusinessException("Dung luong tep vuot qua gioi han cho phep");
        }
        String contentType = Optional.ofNullable(file.getContentType()).orElse("");
        String originalName = Optional.ofNullable(file.getOriginalFilename()).orElse("");
        if (!"application/pdf".equalsIgnoreCase(contentType)
                || !originalName.toLowerCase(Locale.ROOT).endsWith(".pdf")) {
            throw new BusinessException("Chi chap nhan tep dinh dang PDF (.pdf)");
        }
        try {
            if (!isPdfHeader(file.getBytes())) {
                throw new BusinessException("Noi dung tep khong phai dinh dang PDF hop le");
            }
        } catch (IOException e) {
            throw new BusinessException("Khong the doc du lieu tep tai len");
        }
    }

    private void applyMetadata(
            Material m,
            String title,
            String author,
            String description,
            String subjectText,
            UUID subjectId,
            UUID materialTypeId
    ) {
        m.setTitle(title.trim());
        m.setAuthor(trimToNull(author));
        m.setDescription(trimToNull(description));

        if (subjectId != null) {
            Subject subjectEntity = subjects.findById(subjectId)
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy môn học"));
            m.setSubjectEntity(subjectEntity);
            m.setSubject(trimToNull(subjectText) != null ? subjectText.trim() : subjectEntity.getName());
        } else {
            m.setSubjectEntity(null);
            m.setSubject(trimToNull(subjectText));
        }

        if (materialTypeId != null) {
            MaterialType type = materialTypes.findById(materialTypeId)
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy loại học liệu"));
            m.setMaterialType(type);
        } else {
            m.setMaterialType(null);
        }
    }

    private MaterialResponse toResponse(Material m) {
        List<MaterialVersion> list = versions.findByMaterialIdOrderByVersionNumberDesc(m.getId());
        MaterialVersionResponse latest = list.isEmpty() ? null : versionResponse(list.get(0));
        return MaterialResponse.from(m, latest);
    }

    private MaterialVersionResponse versionResponse(MaterialVersion version) {
        return MaterialVersionResponse.from(version,
                blockchain == null ? null : blockchain.latestTransaction(version).orElse(null));
    }

    private boolean isPdfHeader(byte[] bytes) {
        if (bytes.length < 5) return false;
        String header = new String(bytes, 0, 5, StandardCharsets.US_ASCII);
        return "%PDF-".equals(header);
    }

    @Transactional
    public MaterialResponse approve(UUID id, UUID reviewerId) {
        Material material = find(id);
        validateReviewable(material);
        User reviewer = users.findWithRolesById(reviewerId)
                .orElseThrow(() -> new ResourceNotFoundException("Khong tim thay nguoi duyet"));
        material.setReviewStatus(MaterialReviewStatus.APPROVED);
        material.setReviewedBy(reviewer);
        material.setReviewedAt(Instant.now());
        material.setRejectReason(null);
        Material saved = materials.save(material);
        if (materialSignatures != null) {
            materialSignatures.signLatestVersion(id, reviewerId);
        }
        MaterialVersion latest = versions.findFirstByMaterialIdOrderByVersionNumberDesc(id).orElse(null);
        if (blockchain != null && latest != null && latest.getSignatureId() != null) {
            blockchain.recordMaterial(latest);
        }
        audit.record(reviewerId, "MATERIAL_APPROVED", "MATERIAL", id.toString(), "APPROVED");
        if (notifications != null) {
            notifications.create(material.getOwner().getId(), "MATERIAL_APPROVED", "Học liệu đã được duyệt",
                    "Học liệu \"" + material.getTitle() + "\" đã được duyệt và ký số.", "/my-materials");
        }
        return toResponse(saved);
    }

    @Transactional
    public MaterialResponse reject(UUID id, String reason, UUID reviewerId) {
        Material material = find(id);
        validateReviewable(material);
        User reviewer = users.findWithRolesById(reviewerId)
                .orElseThrow(() -> new ResourceNotFoundException("Khong tim thay nguoi duyet"));
        String normalizedReason = reason == null ? "" : reason.trim();
        if (normalizedReason.isBlank()) throw new BusinessException("Ly do tu choi khong duoc de trong");
        material.setReviewStatus(MaterialReviewStatus.REJECTED);
        material.setReviewedBy(reviewer);
        material.setReviewedAt(Instant.now());
        material.setRejectReason(normalizedReason);
        Material saved = materials.save(material);
        audit.record(reviewerId, "MATERIAL_REJECTED", "MATERIAL", id.toString(), normalizedReason);
        if (notifications != null) {
            notifications.create(material.getOwner().getId(), "MATERIAL_REJECTED", "Học liệu bị từ chối",
                    "Học liệu \"" + material.getTitle() + "\" bị từ chối: " + normalizedReason, "/my-materials");
        }
        return toResponse(saved);
    }

    @Transactional
    public MaterialResponse resubmit(UUID id, UUID ownerId, Set<String> roles) {
        Material material = find(id);
        assertOwnerOrAdmin(material, ownerId, roles);
        if (material.getReviewStatus() != MaterialReviewStatus.REJECTED) {
            throw new BusinessException("Only rejected materials can be resubmitted");
        }
        material.setReviewStatus(MaterialReviewStatus.PENDING);
        material.setReviewedBy(null);
        material.setReviewedAt(null);
        material.setRejectReason(null);
        Material saved = materials.save(material);
        audit.record(ownerId, "MATERIAL_RESUBMITTED", "MATERIAL", id.toString(), "PENDING");
        return toResponse(saved);
    }

    private void validateReviewable(Material material) {
        if (material.getStatus() == MaterialStatus.ARCHIVED) {
            throw new BusinessException("Archived materials cannot be reviewed");
        }
        if (material.getReviewStatus() != MaterialReviewStatus.PENDING) {
            throw new BusinessException("Only pending materials can be approved or rejected");
        }
    }

    private void assertCanView(Material material, UUID actorId, Set<String> roles) {
        if (roles.contains("ADMIN")) return;
        if (isOwner(material, actorId, roles)) return;
        if (roles.contains("STUDENT")) {
            if (material.getStatus() != MaterialStatus.ACTIVE || material.getReviewStatus() != MaterialReviewStatus.APPROVED) {
                throw new AccessDeniedException("Material is not available to students");
            }
            return;
        }
        assertOwnerOrAdmin(material, actorId, roles);
    }

    /** Can bo (ISSUER) la chu so huu hoc lieu; dung cho ca tai khoan vua la sinh vien vua la can bo. */
    private boolean isOwner(Material material, UUID actorId, Set<String> roles) {
        return roles.contains("ISSUER") && material.getOwner() != null && actorId != null
                && actorId.equals(material.getOwner().getId());
    }

    /** Chi ap gioi han cua sinh vien khi nguoi xem khong phai admin hay chu so huu hoc lieu. */
    private boolean studentView(Material material, UUID actorId, Set<String> roles) {
        return roles.contains("STUDENT") && !roles.contains("ADMIN") && !isOwner(material, actorId, roles);
    }

    private void assertOwnerOrAdmin(Material material, UUID actorId, Set<String> roles) {
        if (roles.contains("ADMIN")) return;
        if (!roles.contains("ISSUER") || material.getOwner() == null || !actorId.equals(material.getOwner().getId())) {
            throw new AccessDeniedException("You cannot manage this material");
        }
    }

    private Material find(UUID id) {
        return materials.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy học liệu"));
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public record ResourceFile(MaterialVersion version, byte[] bytes) {}
}
