package com.hkdn.backend.service;

import com.hkdn.backend.entity.PasswordResetToken;
import com.hkdn.backend.entity.User;
import com.hkdn.backend.exception.BusinessException;
import com.hkdn.backend.exception.EmailDeliveryUnavailableException;
import com.hkdn.backend.repository.PasswordResetTokenRepository;
import com.hkdn.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PasswordResetServiceTest {

    @Mock
    private UserRepository users;

    @Mock
    private PasswordResetTokenRepository tokens;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private PasswordResetMailService mailService;

    private PasswordResetService service;
    private User user;

    @BeforeEach
    void setUp() {
        service = new PasswordResetService(users, tokens, passwordEncoder, mailService, Duration.ofMinutes(30));
        user = User.create("user@example.com", "old-hash", "Test User");
        user.setId(UUID.randomUUID());
    }

    @Test
    void requestStoresOnlyHashedTokenAndSendsRawTokenByEmail() {
        when(users.findByEmailIgnoreCase("user@example.com")).thenReturn(Optional.of(user));
        when(tokens.save(any(PasswordResetToken.class))).thenAnswer(invocation -> invocation.getArgument(0));

        service.request(" USER@example.com ");

        ArgumentCaptor<PasswordResetToken> tokenCaptor = ArgumentCaptor.forClass(PasswordResetToken.class);
        ArgumentCaptor<String> rawTokenCaptor = ArgumentCaptor.forClass(String.class);
        verify(tokens).save(tokenCaptor.capture());
        verify(mailService).send(eq(user), rawTokenCaptor.capture());
        PasswordResetToken token = tokenCaptor.getValue();
        String rawToken = rawTokenCaptor.getValue();

        assertEquals(64, token.getTokenHash().length());
        assertNotEquals(rawToken, token.getTokenHash());
        assertEquals(sha256(rawToken), token.getTokenHash());
        assertNotNull(token.getExpiresAt());
        assertFalse(token.getExpiresAt().isBefore(Instant.now()));
    }

    @Test
    void confirmChangesPasswordAndMarksTokenUsed() {
        String rawToken = "reset-token-value";
        PasswordResetToken token = PasswordResetToken.create(user, sha256(rawToken), Instant.now().plusSeconds(600));
        when(tokens.findByTokenHashForUpdate(sha256(rawToken))).thenReturn(Optional.of(token));
        when(passwordEncoder.encode("new-password-123")).thenReturn("new-hash");

        service.confirm(rawToken, "new-password-123");

        assertEquals("new-hash", user.getPasswordHash());
        assertNotNull(token.getUsedAt());
    }

    @Test
    void requestDoesNotPretendToSendWhenSmtpIsUnavailable() {
        doThrow(new EmailDeliveryUnavailableException("SMTP unavailable"))
                .when(mailService).requireConfigured();

        assertThrows(EmailDeliveryUnavailableException.class, () -> service.request("user@example.com"));
        verify(users, never()).findByEmailIgnoreCase(any());
        verify(tokens, never()).save(any());
    }

    @Test
    void confirmRejectsExpiredToken() {
        Instant now = Instant.parse("2026-12-14T00:00:00Z");
        service.setClock(Clock.fixed(now, ZoneOffset.UTC));
        String rawToken = "expired-token";
        PasswordResetToken token = PasswordResetToken.create(user, sha256(rawToken), now.minusSeconds(1));
        when(tokens.findByTokenHashForUpdate(sha256(rawToken))).thenReturn(Optional.of(token));

        assertThrows(BusinessException.class, () -> service.confirm(rawToken, "new-password-123"));
        verify(passwordEncoder, never()).encode(any());
    }

    private static String sha256(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception exception) {
            throw new AssertionError(exception);
        }
    }
}
