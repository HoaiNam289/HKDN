package com.hkdn.backend.service;

import com.hkdn.backend.entity.Material;
import com.hkdn.backend.entity.MaterialReviewStatus;
import com.hkdn.backend.entity.MaterialStatus;
import com.hkdn.backend.entity.MaterialVersion;
import com.hkdn.backend.entity.User;
import com.hkdn.backend.exception.BusinessException;
import com.hkdn.backend.repository.MaterialRepository;
import com.hkdn.backend.repository.MaterialTypeRepository;
import com.hkdn.backend.repository.MaterialVersionRepository;
import com.hkdn.backend.repository.SubjectRepository;
import com.hkdn.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;

import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.Optional;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class MaterialServiceTest {

    @TempDir
    Path storage;

    private MaterialRepository materials;
    private MaterialVersionRepository versions;
    private UserRepository users;
    private MaterialService service;
    private UUID ownerId;
    private User owner;

    @BeforeEach
    void setUp() {
        materials = mock(MaterialRepository.class);
        versions = mock(MaterialVersionRepository.class);
        users = mock(UserRepository.class);
        ownerId = UUID.randomUUID();
        owner = User.create("issuer@example.com", "hash", "Issuer");
        owner.setId(ownerId);
        when(users.findWithRolesById(ownerId)).thenReturn(Optional.of(owner));
        when(versions.findByMaterialIdOrderByVersionNumberDesc(any())).thenReturn(java.util.List.of());
        service = new MaterialService(
                materials,
                versions,
                users,
                mock(SubjectRepository.class),
                mock(MaterialTypeRepository.class),
                new HashService(),
                storage.toString(),
                10 * 1024 * 1024,
                mock(AuditService.class));
    }

    @Test
    void rejectsNonPdfBeforeCreatingMaterial() {
        MockMultipartFile file = new MockMultipartFile("file", "notes.pdf", "text/plain", pdfBytes());

        assertThrows(BusinessException.class, () -> service.uploadNewMaterial(
                "Notes", null, null, null, null, null, file, ownerId));

        verify(materials, never()).save(any());
    }

    @Test
    void rejectsPdfWithInvalidHeader() {
        MockMultipartFile file = new MockMultipartFile("file", "notes.pdf", "application/pdf", "not a pdf".getBytes(StandardCharsets.US_ASCII));

        assertThrows(BusinessException.class, () -> service.uploadNewMaterial(
                "Notes", null, null, null, null, null, file, ownerId));

        verify(materials, never()).save(any());
    }

    @Test
    void approvesPendingMaterialAndStoresReviewer() throws Exception {
        UUID materialId = UUID.randomUUID();
        UUID reviewerId = UUID.randomUUID();
        User reviewer = User.create("admin@example.com", "hash", "Admin");
        reviewer.setId(reviewerId);
        Material material = material(materialId);
        when(materials.findById(materialId)).thenReturn(Optional.of(material));
        when(users.findWithRolesById(reviewerId)).thenReturn(Optional.of(reviewer));
        when(materials.save(any(Material.class))).thenAnswer(invocation -> invocation.getArgument(0));

        service.approve(materialId, reviewerId);

        assertEquals(MaterialReviewStatus.APPROVED, material.getReviewStatus());
        assertEquals(reviewer, material.getReviewedBy());
        verify(materials).save(material);
    }

    @Test
    void rejectsPendingMaterialWithReason() {
        UUID materialId = UUID.randomUUID();
        UUID reviewerId = UUID.randomUUID();
        User reviewer = User.create("admin@example.com", "hash", "Admin");
        reviewer.setId(reviewerId);
        Material material = material(materialId);
        when(materials.findById(materialId)).thenReturn(Optional.of(material));
        when(users.findWithRolesById(reviewerId)).thenReturn(Optional.of(reviewer));
        when(materials.save(any(Material.class))).thenAnswer(invocation -> invocation.getArgument(0));

        service.reject(materialId, "Thiếu nguồn tham khảo", reviewerId);

        assertEquals(MaterialReviewStatus.REJECTED, material.getReviewStatus());
        assertEquals("Thiếu nguồn tham khảo", material.getRejectReason());
    }

    @Test
    void studentCannotReadPendingMaterial() {
        UUID materialId = UUID.randomUUID();
        Material material = material(materialId);
        when(materials.findById(materialId)).thenReturn(Optional.of(material));

        assertThrows(AccessDeniedException.class,
                () -> service.get(materialId, UUID.randomUUID(), Set.of("STUDENT")));
    }

    @Test
    void ownerWhoIsAlsoStudentCanReadOwnPendingMaterialWithFullHistory() {
        UUID id = UUID.randomUUID();
        Material pending = material(id);
        MaterialVersion first = new MaterialVersion();
        first.setMaterial(pending);
        first.setVersionNumber(1);
        MaterialVersion latest = new MaterialVersion();
        latest.setMaterial(pending);
        latest.setVersionNumber(2);
        when(materials.findById(id)).thenReturn(Optional.of(pending));
        when(versions.findFirstByMaterialIdOrderByVersionNumberDesc(id)).thenReturn(Optional.of(latest));
        when(versions.findByMaterialIdOrderByVersionNumberDesc(id)).thenReturn(List.of(latest, first));

        var detail = service.get(id, ownerId, Set.of("STUDENT", "ISSUER"));

        assertEquals(List.of(2, 1), detail.versions().stream().map(v -> v.versionNumber()).toList());
    }

    @Test
    void studentIssuerStillCannotReadAnotherIssuersPendingMaterial() {
        UUID id = UUID.randomUUID();
        when(materials.findById(id)).thenReturn(Optional.of(material(id)));

        assertThrows(AccessDeniedException.class,
                () -> service.get(id, UUID.randomUUID(), Set.of("STUDENT", "ISSUER")));
    }

    @Test
    void materialDetailShowsStudentsOnlyTheLatestVersionAndOwnersTheHistory() {
        UUID id = UUID.randomUUID();
        Material approved = material(id);
        approved.setReviewStatus(MaterialReviewStatus.APPROVED);
        MaterialVersion first = new MaterialVersion();
        first.setMaterial(approved);
        first.setVersionNumber(1);
        MaterialVersion latest = new MaterialVersion();
        latest.setMaterial(approved);
        latest.setVersionNumber(2);
        when(materials.findById(id)).thenReturn(Optional.of(approved));
        when(versions.findFirstByMaterialIdOrderByVersionNumberDesc(id)).thenReturn(Optional.of(latest));
        when(versions.findByMaterialIdOrderByVersionNumberDesc(id)).thenReturn(List.of(latest, first));

        var student = service.get(id, UUID.randomUUID(), Set.of("STUDENT"));
        assertEquals(2, student.latestVersion().versionNumber());
        assertEquals(List.of(student.latestVersion()), student.versions());
        var issuer = service.get(id, ownerId, Set.of("ISSUER"));
        assertEquals(List.of(2, 1), issuer.versions().stream().map(v -> v.versionNumber()).toList());
    }

    @Test
    void studentListUsesApprovedActiveMaterialsAcrossOwners() {
        Material approved = material(UUID.randomUUID());
        approved.setReviewStatus(MaterialReviewStatus.APPROVED);
        when(materials.search(anyString(), isNull(), isNull(), isNull(), eq(MaterialReviewStatus.APPROVED), eq(MaterialStatus.ACTIVE), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(approved)));

        var page = service.list(null, null, null, null, null, UUID.randomUUID(), Set.of("STUDENT"), Pageable.unpaged());

        assertEquals(1, page.getTotalElements());
        verify(materials).search("", null, null, null, MaterialReviewStatus.APPROVED, MaterialStatus.ACTIVE, Pageable.unpaged());
    }

    private Material material(UUID id) throws RuntimeException {
        Material material = new Material();
        setId(material, id);
        material.setOwner(owner);
        material.setStatus(MaterialStatus.ACTIVE);
        material.setReviewStatus(MaterialReviewStatus.PENDING);
        return material;
    }

    private static byte[] pdfBytes() {
        return "%PDF-1.7\nvalid test bytes".getBytes(StandardCharsets.US_ASCII);
    }

    private static void setId(Material material, UUID id) {
        try {
            Field field = Material.class.getDeclaredField("id");
            field.setAccessible(true);
            field.set(material, id);
        } catch (ReflectiveOperationException exception) {
            throw new AssertionError(exception);
        }
    }
}
