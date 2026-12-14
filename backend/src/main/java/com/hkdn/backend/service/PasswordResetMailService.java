package com.hkdn.backend.service;

import com.hkdn.backend.entity.User;
import com.hkdn.backend.exception.EmailDeliveryUnavailableException;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class PasswordResetMailService {

    private final ObjectProvider<JavaMailSender> mailSenders;
    private final String smtpHost;
    private final String from;
    private final String frontendUrl;

    public PasswordResetMailService(
            ObjectProvider<JavaMailSender> mailSenders,
            @Value("${spring.mail.host:}") String smtpHost,
            @Value("${app.mail.from:}") String from,
            @Value("${app.frontend-url:http://localhost:5173}") String frontendUrl) {
        this.mailSenders = mailSenders;
        this.smtpHost = smtpHost;
        this.from = from;
        this.frontendUrl = frontendUrl;
    }

    public void requireConfigured() {
        if (!isConfigured() || mailSenders.getIfAvailable() == null) {
            throw new EmailDeliveryUnavailableException("Password reset email delivery is not configured");
        }
    }

    public void send(User user, String rawToken) {
        requireConfigured();
        String baseUrl = frontendUrl.endsWith("/")
                ? frontendUrl.substring(0, frontendUrl.length() - 1)
                : frontendUrl;
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(user.getEmail());
        message.setSubject("EduCertify - Đặt lại mật khẩu");
        message.setText("Xin chào " + user.getFullName() + ",\n\n"
                + "Bạn đã yêu cầu đặt lại mật khẩu EduCertify. Mở liên kết sau trong thời hạn cấu hình của hệ thống:\n"
                + baseUrl + "/reset-password?token=" + rawToken + "\n\n"
                + "Liên kết chỉ sử dụng được một lần. Nếu bạn không yêu cầu, hãy bỏ qua email này.\n\n"
                + "EduCertify");
        try {
            mailSenders.getObject().send(message);
        } catch (MailException exception) {
            throw new EmailDeliveryUnavailableException("Password reset email could not be delivered", exception);
        }
    }

    private boolean isConfigured() {
        return smtpHost != null && !smtpHost.isBlank() && from != null && !from.isBlank();
    }
}
