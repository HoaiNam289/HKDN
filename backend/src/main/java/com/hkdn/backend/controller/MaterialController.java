package com.hkdn.backend.controller;

import com.hkdn.backend.dto.MaterialCreateRequest;
import com.hkdn.backend.dto.MaterialDetailResponse;
import com.hkdn.backend.dto.MaterialResponse;
import com.hkdn.backend.dto.MaterialUpdateRequest;
import com.hkdn.backend.dto.MaterialVersionResponse;
import com.hkdn.backend.dto.MaterialRejectRequest;
import com.hkdn.backend.entity.MaterialReviewStatus;
import com.hkdn.backend.entity.MaterialStatus;
import com.hkdn.backend.service.MaterialService;
import jakarta.validation.Valid;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;
import java.util.HashSet;
import java.util.Set;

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
        return service.create(request, UUID.fromString(jwt.getSubject()));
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
                UUID.fromString(jwt.getSubject())
        );
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public Page<MaterialResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) UUID subjectId,
            @RequestParam(required = false) UUID materialTypeId,
            @RequestParam(required = false) MaterialReviewStatus reviewStatus,
            @RequestParam(required = false) MaterialStatus status,
            Pageable pageable,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return service.list(q, subjectId, materialTypeId, reviewStatus, status, actorId(jwt), roles(jwt), pageable);
    }

    @GetMapping("/library")
    @PreAuthorize("isAuthenticated()")
    public Page<MaterialResponse> library(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) UUID subjectId,
            @RequestParam(required = false) UUID materialTypeId,
            @PageableDefault(sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return service.list(q, subjectId, materialTypeId, MaterialReviewStatus.APPROVED,
                MaterialStatus.ACTIVE, actorId(jwt), roles(jwt), pageable);
    }

    @GetMapping("/my")
    @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
    public Page<MaterialResponse> myMaterials(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) UUID subjectId,
            @RequestParam(required = false) UUID materialTypeId,
            @RequestParam(required = false) MaterialReviewStatus reviewStatus,
            @PageableDefault(sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return service.listOwned(q, subjectId, materialTypeId, reviewStatus, actorId(jwt), pageable);
    }

    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public MaterialDetailResponse get(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return service.get(id, actorId(jwt), roles(jwt));
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
    public MaterialResponse update(
            @PathVariable UUID id,
            @Valid @RequestBody MaterialUpdateRequest request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return service.update(id, request, actorId(jwt), roles(jwt));
    }

    @PostMapping(value = "/{id}/versions", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
    public MaterialVersionResponse uploadVersion(
            @PathVariable UUID id,
            @RequestPart("file") MultipartFile file,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return service.upload(id, file, actorId(jwt), roles(jwt));
    }

    @GetMapping("/{id}/versions")
    @PreAuthorize("isAuthenticated()")
    public List<MaterialVersionResponse> versions(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return service.versions(id, actorId(jwt), roles(jwt));
    }

    @PostMapping("/versions/{versionId}/retry-blockchain")
    @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
    public MaterialVersionResponse retryBlockchain(@PathVariable UUID versionId, @AuthenticationPrincipal Jwt jwt) {
        return service.retryBlockchain(versionId, actorId(jwt), roles(jwt));
    }

    @GetMapping("/versions/{versionId}/download")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ByteArrayResource> download(@PathVariable UUID versionId, @AuthenticationPrincipal Jwt jwt) {
        return attachment(service.download(versionId, actorId(jwt), roles(jwt)));
    }

    @GetMapping("/{id}/download")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ByteArrayResource> downloadLatest(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return attachment(service.downloadLatest(id, actorId(jwt), roles(jwt)));
    }

    private ResponseEntity<ByteArrayResource> attachment(MaterialService.ResourceFile f) {
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"" + f.version().getOriginalFilename().replace("\"", "_") + "\""
                )
                .contentLength(f.bytes().length)
                .body(new ByteArrayResource(f.bytes()));
    }

    @PostMapping("/{id}/archive")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
    public void archivePost(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        service.archive(id, actorId(jwt), roles(jwt));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
    public void archive(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        service.archive(id, actorId(jwt), roles(jwt));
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

    @PostMapping("/{id}/resubmit")
    @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
    public MaterialResponse resubmit(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return service.resubmit(id, actorId(jwt), roles(jwt));
    }

    private UUID actorId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }

    private Set<String> roles(Jwt jwt) {
        return new HashSet<>(jwt.getClaimAsStringList("roles"));
    }
}
