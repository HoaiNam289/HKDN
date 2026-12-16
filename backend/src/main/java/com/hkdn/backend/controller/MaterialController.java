package com.hkdn.backend.controller;

import com.hkdn.backend.dto.*;
import com.hkdn.backend.entity.MaterialReviewStatus;
import com.hkdn.backend.entity.MaterialStatus;
import com.hkdn.backend.service.MaterialService;
import jakarta.validation.Valid;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/materials")
public class MaterialController {

    private final MaterialService service;

    public MaterialController(MaterialService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
    public MaterialResponse create(
            @Valid @RequestBody MaterialCreateRequest request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return service.create(request, actorId(jwt));
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
    public MaterialResponse uploadMaterial(
            @RequestParam String title,
            @RequestParam(required = false) String author,
            @RequestParam(required = false) String description,
            @RequestParam(required = false) String subject,
            @RequestParam(required = false) UUID subjectId,
            @RequestParam(required = false) UUID materialTypeId,
            @RequestPart("file") MultipartFile file,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return service.uploadNewMaterial(
                title,
                author,
                description,
                subject,
                subjectId,
                materialTypeId,
                file,
                actorId(jwt)
        );
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public Page<MaterialResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) UUID subjectId,
            @RequestParam(required = false) UUID materialTypeId,
            @RequestParam(required = false) MaterialReviewStatus reviewStatus,
            @RequestParam(required = false) MaterialStatus status,
            @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return service.list(q, subjectId, materialTypeId, reviewStatus, status, null, pageable);
    }

    @GetMapping("/library")
    public Page<MaterialResponse> library(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) UUID subjectId,
            @RequestParam(required = false) UUID materialTypeId,
            @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return service.list(
                q,
                subjectId,
                materialTypeId,
                MaterialReviewStatus.APPROVED,
                MaterialStatus.ACTIVE,
                null,
                pageable
        );
    }

    @GetMapping("/my")
    @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
    public Page<MaterialResponse> myMaterials(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) UUID subjectId,
            @RequestParam(required = false) UUID materialTypeId,
            @RequestParam(required = false) MaterialReviewStatus reviewStatus,
            @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return service.list(
                q,
                subjectId,
                materialTypeId,
                reviewStatus,
                MaterialStatus.ACTIVE,
                actorId(jwt),
                pageable
        );
    }

    @GetMapping("/{id}")
    public MaterialDetailResponse get(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return service.get(id, actorId(jwt), isAdmin(jwt));
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
    public MaterialResponse update(
            @PathVariable UUID id,
            @Valid @RequestBody MaterialUpdateRequest request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return service.update(id, request, actorId(jwt), isAdmin(jwt));
    }

    @PostMapping(value = "/{id}/versions", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
    public MaterialVersionResponse uploadVersion(
            @PathVariable UUID id,
            @RequestPart("file") MultipartFile file,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return service.upload(id, file, actorId(jwt), isAdmin(jwt));
    }

    @GetMapping("/{id}/versions")
    public List<MaterialVersionResponse> versions(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return service.versions(id, actorId(jwt), isAdmin(jwt));
    }

    @GetMapping("/{id}/download")
    public ResponseEntity<ByteArrayResource> downloadLatest(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return toDownloadResponse(service.downloadLatest(id, actorId(jwt), isAdmin(jwt)));
    }

    @GetMapping("/versions/{versionId}/download")
    public ResponseEntity<ByteArrayResource> download(@PathVariable UUID versionId, @AuthenticationPrincipal Jwt jwt) {
        return toDownloadResponse(service.download(versionId, actorId(jwt), isAdmin(jwt)));
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("hasRole('ADMIN')")
    public MaterialResponse approve(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return service.approve(id, actorId(jwt));
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasRole('ADMIN')")
    public MaterialResponse reject(
            @PathVariable UUID id,
            @Valid @RequestBody MaterialRejectRequest request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return service.reject(id, request.reason(), actorId(jwt));
    }

    @PostMapping("/{id}/archive")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
    public void archivePost(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        service.archive(id, actorId(jwt), isAdmin(jwt));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
    public void archive(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        service.archive(id, actorId(jwt), isAdmin(jwt));
    }

    private UUID actorId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }

    private boolean isAdmin(Jwt jwt) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        return roles != null && roles.contains("ADMIN");
    }

    private ResponseEntity<ByteArrayResource> toDownloadResponse(MaterialService.ResourceFile f) {
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"" + f.version().getOriginalFilename().replace("\"", "_") + "\""
                )
                .contentLength(f.bytes().length)
                .body(new ByteArrayResource(f.bytes()));
    }
}
