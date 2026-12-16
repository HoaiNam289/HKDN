package com.hkdn.backend.service;

import com.hkdn.backend.dto.*;
import com.hkdn.backend.entity.*;
import com.hkdn.backend.exception.*;
import com.hkdn.backend.repository.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import jakarta.persistence.criteria.Predicate;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.time.Instant;
import java.util.*;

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

    public MaterialService(
            MaterialRepository materials,
            MaterialVersionRepository versions,
            UserRepository users,
            SubjectRepository subjects,
            MaterialTypeRepository materialTypes,
            HashService hashes,
            @Value("${storage.root:./storage}") String root,
            @Value("${storage.max-file-size:10485760}") long maxBytes
    ) {
        this.materials = materials;
        this.versions = versions;
        this.users = users;
        this.subjects = subjects;
        this.materialTypes = materialTypes;
        this.hashes = hashes;
        this.storageRoot = Paths.get(root).toAbsolutePath().normalize();
        this.maxBytes = maxBytes;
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
        User actor = users.findWithRolesById(actorId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản người đăng"));

        Material m = new Material();
        applyMetadata(m, title, author, description, subject, subjectId, materialTypeId);
        m.setOwner(actor);
        m.setStatus(MaterialStatus.ACTIVE);
        m.setReviewStatus(MaterialReviewStatus.PENDING);

        Material savedMaterial = materials.save(m);
        MaterialVersion savedVersion = storeVersion(savedMaterial, file, actor);
        return MaterialResponse.from(savedMaterial, MaterialVersionResponse.from(savedVersion));
    }

    @Transactional(readOnly = true)
    public Page<MaterialResponse> list(
            String q,
            UUID subjectId,
            UUID materialTypeId,
            MaterialReviewStatus reviewStatus,
            MaterialStatus status,
            UUID ownerId,
            Pageable pageable
    ) {
        Specification<Material> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (q != null && !q.isBlank()) {
                String pattern = "%" + q.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("author"), "")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("subject"), "")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("description"), "")), pattern)
                ));
            }
            if (subjectId != null) {
                predicates.add(cb.equal(root.get("subjectEntity").get("id"), subjectId));
            }
            if (materialTypeId != null) {
                predicates.add(cb.equal(root.get("materialType").get("id"), materialTypeId));
            }
            if (reviewStatus != null) {
                predicates.add(cb.equal(root.get("reviewStatus"), reviewStatus));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (ownerId != null) {
                predicates.add(cb.equal(root.get("owner").get("id"), ownerId));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        return materials.findAll(spec, pageable).map(this::toResponse);
    }

    @Transactional(readOnly = true)
    public MaterialDetailResponse get(UUID id, UUID actorId, boolean isAdmin) {
        Material m = find(id);
        ensureCanView(m, actorId, isAdmin);
        List<MaterialVersionResponse> versionList = versions.findByMaterialIdOrderByVersionNumberDesc(id)
                .stream()
                .map(MaterialVersionResponse::from)
                .toList();
        return MaterialDetailResponse.from(m, versionList);
    }

    @Transactional(readOnly = true)
    public ResourceFile downloadLatest(UUID materialId, UUID actorId, boolean isAdmin) {
        Material m = find(materialId);
        ensureCanView(m, actorId, isAdmin);
        List<MaterialVersion> list = versions.findByMaterialIdOrderByVersionNumberDesc(materialId);
        if (list.isEmpty()) {
            throw new ResourceNotFoundException("Học liệu chưa có tệp đính kèm");
        }
        return readResourceFile(list.get(0));
    }

    @Transactional
    public MaterialResponse update(UUID id, MaterialUpdateRequest request, UUID actorId, boolean isAdmin) {
        Material m = find(id);
        ensureOwnerOrAdmin(m, actorId, isAdmin);
        if (m.getStatus() == MaterialStatus.ARCHIVED) {
            throw new BusinessException("Không thể chỉnh sửa học liệu đã bị ẩn");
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
        if (!isAdmin && m.getReviewStatus() == MaterialReviewStatus.REJECTED) {
            m.setReviewStatus(MaterialReviewStatus.PENDING);
            m.setReviewedBy(null);
            m.setReviewedAt(null);
            m.setRejectReason(null);
        }
        return toResponse(materials.save(m));
    }

    @Transactional
    public MaterialVersionResponse upload(UUID id, MultipartFile file, UUID actorId, boolean isAdmin) {
        Material m = find(id);
        ensureOwnerOrAdmin(m, actorId, isAdmin);
        if (m.getStatus() == MaterialStatus.ARCHIVED) {
            throw new BusinessException("Không thể đăng phiên bản mới cho học liệu đã bị ẩn");
        }
        User actor = users.findWithRolesById(actorId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản người tải lên"));
        if (!isAdmin && m.getReviewStatus() == MaterialReviewStatus.REJECTED) {
            m.setReviewStatus(MaterialReviewStatus.PENDING);
            m.setReviewedBy(null);
            m.setReviewedAt(null);
            m.setRejectReason(null);
        }
        MaterialVersion saved = storeVersion(m, file, actor);
        return MaterialVersionResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<MaterialVersionResponse> versions(UUID id, UUID actorId, boolean isAdmin) {
        Material m = find(id);
        ensureCanView(m, actorId, isAdmin);
        return versions.findByMaterialIdOrderByVersionNumberDesc(id).stream()
                .map(MaterialVersionResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public ResourceFile download(UUID versionId, UUID actorId, boolean isAdmin) {
        MaterialVersion v = versions.findById(versionId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phiên bản học liệu"));
        ensureCanView(v.getMaterial(), actorId, isAdmin);
        return readResourceFile(v);
    }

    private ResourceFile readResourceFile(MaterialVersion v) {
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
    public MaterialResponse approve(UUID id, UUID adminId) {
        Material m = find(id);
        if (m.getStatus() == MaterialStatus.ARCHIVED) {
            throw new BusinessException("Không thể duyệt học liệu đã bị ẩn");
        }
        User admin = users.findWithRolesById(adminId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản quản trị viên"));
        m.setReviewStatus(MaterialReviewStatus.APPROVED);
        m.setReviewedBy(admin);
        m.setReviewedAt(Instant.now());
        m.setRejectReason(null);
        return toResponse(materials.save(m));
    }

    @Transactional
    public MaterialResponse reject(UUID id, String reason, UUID adminId) {
        Material m = find(id);
        if (m.getStatus() == MaterialStatus.ARCHIVED) {
            throw new BusinessException("Không thể từ chối học liệu đã bị ẩn");
        }
        User admin = users.findWithRolesById(adminId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản quản trị viên"));
        m.setReviewStatus(MaterialReviewStatus.REJECTED);
        m.setReviewedBy(admin);
        m.setReviewedAt(Instant.now());
        m.setRejectReason(reason.trim());
        return toResponse(materials.save(m));
    }

    @Transactional
    public void archive(UUID id, UUID actorId, boolean isAdmin) {
        Material m = find(id);
        ensureOwnerOrAdmin(m, actorId, isAdmin);
        m.setStatus(MaterialStatus.ARCHIVED);
        m.setArchivedAt(Instant.now());
        materials.save(m);
    }

    private void ensureCanView(Material m, UUID actorId, boolean isAdmin) {
        if (isAdmin) return;
        if (m.getStatus() == MaterialStatus.ACTIVE && m.getReviewStatus() == MaterialReviewStatus.APPROVED) {
            return;
        }
        if (m.getStatus() == MaterialStatus.ACTIVE && m.getOwner() != null && m.getOwner().getId().equals(actorId)) {
            return;
        }
        throw new AccessDeniedException("Bạn không có quyền truy cập học liệu này");
    }

    private void ensureOwnerOrAdmin(Material m, UUID actorId, boolean isAdmin) {
        if (isAdmin) return;
        if (m.getOwner() != null && m.getOwner().getId().equals(actorId)) {
            return;
        }
        throw new AccessDeniedException("Bạn không có quyền thao tác trên học liệu của người khác");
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
                && !originalName.toLowerCase(Locale.ROOT).endsWith(".pdf")) {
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

        int number = m.getCurrentVersion();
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

        MaterialVersion saved = versions.save(v);
        m.setCurrentVersion(number + 1);
        materials.save(m);
        return saved;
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
        MaterialVersionResponse latest = list.isEmpty() ? null : MaterialVersionResponse.from(list.get(0));
        return MaterialResponse.from(m, latest);
    }

    private boolean isPdfHeader(byte[] bytes) {
        if (bytes.length < 5) return false;
        String header = new String(bytes, 0, 5, StandardCharsets.US_ASCII);
        return "%PDF-".equals(header);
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
