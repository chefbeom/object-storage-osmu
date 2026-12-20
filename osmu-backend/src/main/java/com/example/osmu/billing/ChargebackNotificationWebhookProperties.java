package com.example.osmu.billing;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Configuration properties for chargeback notification delivery channels (webhook, Slack, SMTP email).
 */
@Component
@ConfigurationProperties(prefix = "osmu.billing.notification-delivery")
public class ChargebackNotificationWebhookProperties {

    private String webhookUrl = "";
    private final Slack slack = new Slack();
    private String secretHeaderName = "";
    private String secretHeaderValue = "";
    private String signatureSecret = "";
    private String signatureHeaderName = ExternalAdapterSignaturePolicy.DEFAULT_SIGNATURE_HEADER_NAME;
    private String signatureTimestampHeaderName = ExternalAdapterSignaturePolicy.DEFAULT_TIMESTAMP_HEADER_NAME;
    private int timeoutMs = 3000;
    private int maxPayloadBytes = 65536;
    private boolean allowPrivateNetwork = false;
    private final Email email = new Email();

    public String getWebhookUrl() {
        return webhookUrl;
    }

    public void setWebhookUrl(String webhookUrl) {
        this.webhookUrl = webhookUrl;
    }

    public Slack getSlack() {
        return slack;
    }

    public String getSecretHeaderName() {
        return secretHeaderName;
    }

    public void setSecretHeaderName(String secretHeaderName) {
        this.secretHeaderName = secretHeaderName;
    }

    public String getSecretHeaderValue() {
        return secretHeaderValue;
    }

    public void setSecretHeaderValue(String secretHeaderValue) {
        this.secretHeaderValue = secretHeaderValue;
    }

    public String getSignatureSecret() {
        return signatureSecret;
    }

    public void setSignatureSecret(String signatureSecret) {
        this.signatureSecret = signatureSecret;
    }

    public String getSignatureHeaderName() {
        return signatureHeaderName;
    }

    public void setSignatureHeaderName(String signatureHeaderName) {
        this.signatureHeaderName = signatureHeaderName;
    }

    public String getSignatureTimestampHeaderName() {
        return signatureTimestampHeaderName;
    }

    public void setSignatureTimestampHeaderName(String signatureTimestampHeaderName) {
        this.signatureTimestampHeaderName = signatureTimestampHeaderName;
    }

    public int getTimeoutMs() {
        return timeoutMs;
    }

    public void setTimeoutMs(int timeoutMs) {
        this.timeoutMs = timeoutMs;
    }

    public int getMaxPayloadBytes() {
        return maxPayloadBytes;
    }

    public void setMaxPayloadBytes(int maxPayloadBytes) {
        this.maxPayloadBytes = maxPayloadBytes;
    }

    public boolean isAllowPrivateNetwork() {
        return allowPrivateNetwork;
    }

    public void setAllowPrivateNetwork(boolean allowPrivateNetwork) {
        this.allowPrivateNetwork = allowPrivateNetwork;
    }

    public Email getEmail() {
        return email;
    }

    public static class Slack {
        private String webhookUrl = "";

        public String getWebhookUrl() {
            return webhookUrl;
        }

        public void setWebhookUrl(String webhookUrl) {
            this.webhookUrl = webhookUrl;
        }
    }

    public static class Email {
        private String smtpHost = "";
        private int smtpPort = 25;
        private String from = "";
        private String heloDomain = "osmu.local";
        private String subjectPrefix = "[OSMU]";
        private String username = "";
        private String password = "";
        private boolean starttlsEnabled = false;
        private boolean allowPrivateNetwork = false;

        public String getSmtpHost() {
            return smtpHost;
        }

        public void setSmtpHost(String smtpHost) {
            this.smtpHost = smtpHost;
        }

        public int getSmtpPort() {
            return smtpPort;
        }

        public void setSmtpPort(int smtpPort) {
            this.smtpPort = smtpPort;
        }

        public String getFrom() {
            return from;
        }

        public void setFrom(String from) {
            this.from = from;
        }

        public String getHeloDomain() {
            return heloDomain;
        }

        public void setHeloDomain(String heloDomain) {
            this.heloDomain = heloDomain;
        }

        public String getSubjectPrefix() {
            return subjectPrefix;
        }

        public void setSubjectPrefix(String subjectPrefix) {
            this.subjectPrefix = subjectPrefix;
        }

        public String getUsername() {
            return username;
        }

        public void setUsername(String username) {
            this.username = username;
        }

        public String getPassword() {
            return password;
        }

        public void setPassword(String password) {
            this.password = password;
        }

        public boolean isStarttlsEnabled() {
            return starttlsEnabled;
        }

        public void setStarttlsEnabled(boolean starttlsEnabled) {
            this.starttlsEnabled = starttlsEnabled;
        }

        public boolean isAllowPrivateNetwork() {
            return allowPrivateNetwork;
        }

        public void setAllowPrivateNetwork(boolean allowPrivateNetwork) {
            this.allowPrivateNetwork = allowPrivateNetwork;
        }
    }
}
