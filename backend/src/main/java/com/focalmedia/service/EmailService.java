package com.focalmedia.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailException;
import org.springframework.mail.MailParseException;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailService {
    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final ObjectProvider<JavaMailSender> sender;

    @Value("${app.mail-from:Focal Media <noreply@localhost>}")
    String from;

    @Value("${MAIL_HOST:}")
    String host;

    public EmailService(ObjectProvider<JavaMailSender> sender) {
        this.sender = sender;
    }

    public boolean sendVerification(String to, String url) {
        return send(to, "Verify your Focal Media email",
                "Welcome to Focal Media. Verify your email using this link:\n\n" + url
                        + "\n\nThis link expires in 24 hours.",
                "verification");
    }

    public boolean sendPasswordReset(String to, String url) {
        return send(to, "Reset your Focal Media password",
                "Use this link to reset your Focal Media password:\n\n" + url
                        + "\n\nThis link expires in 30 minutes. If you did not request a reset, ignore this email.",
                "password-reset");
    }

    private boolean send(String to, String subject, String body, String purpose) {
        JavaMailSender mail = sender.getIfAvailable();
        if (mail == null || host.isBlank()) {
            log.warn("Email delivery unavailable: purpose={} failureCategory=CONFIGURATION_MISSING", purpose);
            return false;
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(to);
        message.setSubject(subject);
        message.setText(body);
        try {
            mail.send(message);
            return true;
        } catch (MailException ex) {
            log.warn("Email delivery failed: purpose={} failureCategory={}", purpose, failureCategory(ex));
            return false;
        }
    }

    private static String failureCategory(MailException exception) {
        if (exception instanceof MailAuthenticationException) return "AUTHENTICATION_REJECTED";
        if (exception instanceof MailSendException) return "SEND_REJECTED_OR_UNAVAILABLE";
        if (exception instanceof MailParseException) return "MESSAGE_INVALID";
        return "PROVIDER_FAILURE";
    }
}
