package com.hkdn.backend.service;

import com.hkdn.backend.dto.LoginResponse;
import com.hkdn.backend.dto.RoleResponse;
import com.hkdn.backend.dto.UserResponse;
import com.hkdn.backend.entity.User;
import com.hkdn.backend.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashSet;

@Service
public class AuthService {
    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    private final JwtService jwtService;
    private final UserManagementService userManagementService;
    private AuditService audit;

    @Autowired
    public AuthService(AuthenticationManager authenticationManager, UserRepository userRepository,
                       JwtService jwtService, UserManagementService userManagementService) {
        this.authenticationManager = authenticationManager;
        this.userRepository = userRepository;
        this.jwtService = jwtService;
        this.userManagementService = userManagementService;
    }

    public AuthService(AuthenticationManager authenticationManager, UserRepository userRepository,
                       JwtService jwtService) {
        this(authenticationManager, userRepository, jwtService, null);
    }

    @Autowired(required = false)
    public void setAudit(AuditService audit) {
        this.audit = audit;
    }

    public void changePassword(java.util.UUID id, com.hkdn.backend.dto.ChangePasswordRequest request) {
        userManagementService.changePassword(id, request);
    }

    public UserResponse updateProfile(java.util.UUID id, com.hkdn.backend.dto.UserProfileUpdateRequest request) {
        return userManagementService.updateProfile(id, request);
    }

    @Transactional
    public UserResponse register(com.hkdn.backend.dto.RegisterRequest request) {
        return userManagementService.register(request);
    }

    @Transactional(readOnly = true)
    public LoginResponse login(String email, String password) {
        String normalizedEmail = email == null ? null : email.trim().toLowerCase(java.util.Locale.ROOT);
        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(normalizedEmail, password));
        } catch (AuthenticationException exception) {
            if (audit != null) {
                audit.record(null, "LOGIN_FAILED", "AUTH", normalizedEmail, "invalid credentials");
            }
            throw exception;
        }

        User user = userRepository.findWithRolesByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new IllegalStateException("Authenticated user no longer exists"));
        if (audit != null) {
            audit.record(user.getId(), "LOGIN_SUCCESS", "AUTH", user.getId().toString(), "login succeeded");
        }
        return new LoginResponse(jwtService.issueAccessToken(user), "Bearer",
                jwtService.getAccessTokenTtlSeconds(), toResponse(user));
    }

    @Transactional(readOnly = true)
    public UserResponse getUserById(java.util.UUID id) {
        return userRepository.findWithRolesById(id)
                .map(this::toResponse)
                .orElseThrow(() -> new IllegalStateException("Authenticated user no longer exists"));
    }

    private UserResponse toResponse(User user) {
        return new UserResponse(user.getId(), user.getEmail(), user.getFullName(), user.isEnabled(), user.isLocked(),
                user.getCreatedAt(), user.getUpdatedAt(), user.getRoles().stream()
                        .map(role -> new RoleResponse(role.getId(), role.getCode(), role.getName()))
                        .collect(java.util.stream.Collectors.toCollection(LinkedHashSet::new)));
    }
}
