package com.hkdn.backend.controller;

import com.hkdn.backend.dto.CertificateCreateRequest;
import com.hkdn.backend.dto.CertificateResponse;
import com.hkdn.backend.dto.CertificateUpdateRequest;
import com.hkdn.backend.dto.RevokeCertificateRequest;
import com.hkdn.backend.entity.CertificateStatus;
import com.hkdn.backend.service.CertificateService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;
import java.util.HashSet;
import java.util.Set;

@RestController
@RequestMapping("/api/certificates")
public class CertificateController {

 private final CertificateService service;

 public CertificateController(CertificateService service) {
  this.service = service;
 }

 @GetMapping("/my")
 @PreAuthorize("isAuthenticated()")
 public Page<CertificateResponse> myCertificates(@AuthenticationPrincipal Jwt jwt, Pageable pageable) {
  return service.myCertificates(resolveEmail(jwt), pageable).map(service::toResponse);
 }

 @GetMapping
 @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
 public Page<CertificateResponse> list(
         @RequestParam(required = false) String q,
         @RequestParam(required = false) CertificateStatus status,
         Pageable pageable, @AuthenticationPrincipal Jwt jwt
 ) {
  return service.listResponses(q, status, pageable, UUID.fromString(jwt.getSubject()), roles(jwt));
 }

 @GetMapping("/{id}")
 @PreAuthorize("isAuthenticated()")
 public CertificateResponse get(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
  return service.toResponse(service.getForUser(id, UUID.fromString(jwt.getSubject()), resolveEmail(jwt), roles(jwt)));
 }

 @GetMapping("/code/{code}")
 @PreAuthorize("isAuthenticated()")
 public CertificateResponse getByCode(@PathVariable String code, @AuthenticationPrincipal Jwt jwt) {
  var certificate = service.getByCode(code);
  return service.toResponse(service.getForUser(certificate.getId(), UUID.fromString(jwt.getSubject()), resolveEmail(jwt), roles(jwt)));
 }

 @PostMapping
 @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
 public CertificateResponse create(@Valid @RequestBody CertificateCreateRequest r, @AuthenticationPrincipal Jwt jwt) {
  return service.toResponse(service.create(r, UUID.fromString(jwt.getSubject())));
 }

 @PutMapping("/{id}")
 @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
 public CertificateResponse update(@PathVariable UUID id, @Valid @RequestBody CertificateUpdateRequest r, @AuthenticationPrincipal Jwt jwt) {
  return service.toResponse(service.update(id, r, UUID.fromString(jwt.getSubject()), roles(jwt)));
 }

 @PostMapping("/{id}/issue")
 @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
 public CertificateResponse issue(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
  return service.toResponse(service.issue(id, UUID.fromString(jwt.getSubject()), roles(jwt)));
 }

 @PostMapping("/{id}/retry-blockchain")
 @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
 public CertificateResponse retry(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
  return service.toResponse(service.retry(id, UUID.fromString(jwt.getSubject()), roles(jwt)));
 }

 @PostMapping("/{id}/revoke")
 @PreAuthorize("hasAnyRole('ADMIN','ISSUER')")
 public CertificateResponse revoke(
         @PathVariable UUID id,
         @Valid @RequestBody RevokeCertificateRequest r,
         @AuthenticationPrincipal Jwt jwt
 ) {
  return service.toResponse(service.revoke(id, r, UUID.fromString(jwt.getSubject()), roles(jwt)));
 }

 private String resolveEmail(Jwt jwt) {
  String email = jwt.getClaimAsString("email");
  if (email == null || email.isBlank()) {
   email = jwt.getClaimAsString("preferred_username");
  }
  return email;
 }

 private Set<String> roles(Jwt jwt) {
  var roleClaims = jwt.getClaimAsStringList("roles");
  return roleClaims == null ? Set.of() : new HashSet<>(roleClaims);
 }
}
