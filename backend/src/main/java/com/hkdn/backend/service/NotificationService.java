package com.hkdn.backend.service;

import com.hkdn.backend.dto.NotificationResponse;
import com.hkdn.backend.entity.Notification;
import com.hkdn.backend.entity.Role;
import com.hkdn.backend.entity.User;
import com.hkdn.backend.exception.ResourceNotFoundException;
import com.hkdn.backend.repository.NotificationRepository;
import com.hkdn.backend.repository.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
public class NotificationService {
    private final NotificationRepository notifications;
    private final UserRepository users;

    public NotificationService(NotificationRepository notifications, UserRepository users) {
        this.notifications = notifications;
        this.users = users;
    }

    @Transactional
    public void create(UUID recipientId, String type, String title, String message, String link) {
        if (recipientId == null) return;
        users.findWithRolesById(recipientId).ifPresent(user -> create(user, type, title, message, link));
    }

    @Transactional
    public void createForEmail(String email, String type, String title, String message, String link) {
        if (email == null || email.isBlank()) return;
        users.findWithRolesByEmailIgnoreCase(email.trim())
                .ifPresent(user -> create(user, type, title, message, link));
    }

    @Transactional
    public void createForRole(String roleCode, String type, String title, String message, String link) {
        users.findAll().stream()
                .filter(user -> user.getRoles().stream().map(Role::getCode).anyMatch(roleCode::equals))
                .forEach(user -> create(user, type, title, message, link));
    }

    @Transactional(readOnly = true)
    public Page<NotificationResponse> list(UUID recipientId, Pageable pageable) {
        return notifications.findByRecipientIdOrderByCreatedAtDesc(recipientId, pageable).map(NotificationResponse::from);
    }

    @Transactional(readOnly = true)
    public long unreadCount(UUID recipientId) {
        return notifications.countByRecipientIdAndReadAtIsNull(recipientId);
    }

    @Transactional
    public void markRead(UUID recipientId, UUID id) {
        Notification notification = notifications.findByIdAndRecipientId(id, recipientId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));
        if (notification.getReadAt() == null) notification.setReadAt(Instant.now());
    }

    @Transactional
    public void markAllRead(UUID recipientId) {
        notifications.findByRecipientIdOrderByCreatedAtDesc(recipientId, Pageable.unpaged())
                .forEach(notification -> {
                    if (notification.getReadAt() == null) notification.setReadAt(Instant.now());
                });
    }

    private void create(User recipient, String type, String title, String message, String link) {
        Notification notification = new Notification();
        notification.setRecipient(recipient);
        notification.setType(type);
        notification.setTitle(title);
        notification.setMessage(message);
        notification.setLink(link);
        notifications.save(notification);
    }
}
