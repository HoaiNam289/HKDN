package com.hkdn.backend.service;

import com.hkdn.backend.entity.PasswordResetToken;
import com.hkdn.backend.entity.User;
import com.hkdn.backend.exception.BusinessException;
import com.hkdn.backend.repository.PasswordResetTokenRepository;
import com.hkdn.backend.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Locale;

@Service
public class PasswordResetService {

    private final UserRepository users;
    private final PasswordResetTokenRepository tokens;
    private final PasswordEncoder passwordEncoder;
    private final PasswordResetMailService mailService;
    private final Duration tokenTtl;
    private final SecureRandom secureRandom = new SecureRandom();
    private Clock clock = Clock.systemUTC();

    public PasswordResetService(UserRepository users,
                                PasswordResetTokenRepository tokens,
                                PasswordEncoder passwordEncoder,
                                PasswordResetMailService mailService,
                                @Value("${app.security.password-reset-token-ttl:PT30M}") Duration tokenTtl) {
        this.users = users;
        this.tokens = tokens;
        this.passwordEncoder = passwordEncoder;
        this.mailService = mailService;
        this.tokenTtl = tokenTtl;
    }

    @Transactional
    public void request(String email) {
        mailService.requireConfigured();
        User user = users.findByEmailIgnoreCase(normalize(email)).orElse(null);
        if (user == null || !user.isEnabled() || user.isLocked()) {
            return;
        }

        tokens.deleteByUserIdAndUsedAtIsNull(user.getId());
        String rawToken = generateToken();
        tokens.save(PasswordResetToken.create(user, hash(rawToken), clock.instant().plus(tokenTtl)));
        mailService.send(user, rawToken);
    }

    @Transactional
    public void confirm(String rawToken, String newPassword) {
        if (rawToken == null || rawToken.isBlank()) {
            throw invalidToken();
        }
        PasswordResetToken token = tokens.findByTokenHashForUpdate(hash(rawToken.trim()))
                .orElseThrow(this::invalidToken);
        Instant now = clock.instant();
        if (token.getUsedAt() != null || !token.getExpiresAt().isAfter(now)) {
            throw invalidToken();
        }
        token.setUsedAt(now);
        token.getUser().setPasswordHash(passwordEncoder.encode(newPassword));
    }

    void setClock(Clock clock) {
        this.clock = clock;
    }

    private String generateToken() {
        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String hash(String rawToken) {
        try {
            return java.util.HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(rawToken.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is not available", exception);
        }
    }

    private String normalize(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private BusinessException invalidToken() {
        return new BusinessException("The password reset token is invalid or expired");
    }
}
