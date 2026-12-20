package com.example.osmu.billing;

import com.example.osmu.auth.AuthenticatedUser;
import com.example.osmu.billing.repository.ChargebackNotificationDeliveryRepository;
import com.example.osmu.common.error.ApiErrorCode;
import com.example.osmu.common.error.ApiException;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Handles chargeback threshold alerts, notification previews, outbox queuing, and adapter delivery tracking.
 */
@Component
public class ChargebackAlertNotificationService {

    private final ChargebackNotificationDeliveryRepository notificationDeliveryRepository;
    private final ChargebackNotificationDeliveryAdapter notificationDeliveryAdapter;

    public ChargebackAlertNotificationService(
            ChargebackNotificationDeliveryRepository notificationDeliveryRepository,
            ChargebackNotificationDeliveryAdapter notificationDeliveryAdapter
    ) {
        this.notificationDeliveryRepository = notificationDeliveryRepository;
        this.notificationDeliveryAdapter = notificationDeliveryAdapter;
    }

    public ChargebackAlertResponse alerts(ChargebackPreviewResponse preview, BillingPricingPolicy pricingPolicy) {
        BigDecimal warningAmount = ChargebackSupport.money(pricingPolicy.warningAmount());
        BigDecimal criticalAmount = ChargebackSupport.money(pricingPolicy.criticalAmount());
        List<ChargebackAlertOrganizationResponse> alerts = preview.organizations().stream()
                .map(organization -> alertFor(organization, warningAmount, criticalAmount))
                .filter(alert -> alert != null)
                .toList();
        return new ChargebackAlertResponse(
                preview.currency(),
                warningAmount,
                criticalAmount,
                alerts.size(),
                alerts.stream().filter(alert -> "WARNING".equals(alert.severity())).count(),
                alerts.stream().filter(alert -> "CRITICAL".equals(alert.severity())).count(),
                alerts,
                OffsetDateTime.now()
        );
    }

    public ChargebackAlertNotificationPreviewResponse alertNotificationPreview(
            ChargebackAlertResponse alerts,
            String notificationChannel,
            String notificationTarget
    ) {
        String channel = normalizeNotificationChannel(notificationChannel);
        String target = ChargebackSupport.normalizeSingleLine(
                notificationTarget,
                "notificationTarget",
                "UNCONFIGURED",
                512
        );
        List<ChargebackAlertNotificationOrganizationResponse> notifications = alerts.organizations().stream()
                .map(alert -> notificationFor(alert, alerts.currency(), channel, target))
                .toList();
        return new ChargebackAlertNotificationPreviewResponse(
                "PREVIEW",
                channel,
                target,
                notificationDeliveryAdapter.isConfigured(channel),
                alerts.currency(),
                notifications.size(),
                notifications,
                OffsetDateTime.now(),
                "Preview only - no external notification was sent."
        );
    }

    public ChargebackAlertNotificationDispatchResponse queueAlertNotifications(
            AuthenticatedUser actor,
            ChargebackAlertResponse alerts,
            String notificationChannel,
            String notificationTarget,
            String reason
    ) {
        ChargebackAlertNotificationPreviewResponse preview =
                alertNotificationPreview(alerts, notificationChannel, notificationTarget);
        OffsetDateTime now = OffsetDateTime.now();
        String normalizedReason = ChargebackSupport.normalizeSingleLine(
                reason,
                "reason",
                "Chargeback alert notification queued from admin billing panel.",
                512
        );
        List<ChargebackAlertNotificationDeliveryRecord> records = preview.notifications().stream()
                .map(notification -> new ChargebackAlertNotificationDeliveryRecord(
                        null,
                        notification.organizationId(),
                        notification.organizationName(),
                        notification.severity(),
                        ChargebackSupport.money(notification.estimatedTotalCost()),
                        ChargebackSupport.money(notification.warningAmount()),
                        ChargebackSupport.money(notification.criticalAmount()),
                        preview.channel(),
                        preview.target(),
                        "PENDING_DELIVERY_ADAPTER",
                        0,
                        now,
                        notification.subject(),
                        notification.message(),
                        ChargebackSupport.payloadJson(notification.payload()),
                        actor.loginId(),
                        normalizedReason,
                        now,
                        now,
                        null
                ))
                .toList();
        List<ChargebackAlertNotificationDeliveryRecord> saved = notificationDeliveryRepository.saveAll(records);
        boolean externalDeliveryEnabled = notificationDeliveryAdapter.isConfigured(preview.channel());
        return new ChargebackAlertNotificationDispatchResponse(
                "OUTBOX",
                "PENDING_DELIVERY_ADAPTER",
                externalDeliveryEnabled,
                saved.size(),
                saved.stream().map(ChargebackSupport::deliveryResponse).toList(),
                OffsetDateTime.now(),
                externalDeliveryEnabled
                        ? "Recorded in delivery outbox; configured delivery adapter can be sent by ADMIN or retry worker."
                        : "Recorded in delivery outbox; no external notification was sent because delivery adapters are not configured."
        );
    }

    public ChargebackAlertNotificationOutboxResponse notificationOutbox(AuthenticatedUser actor, int limit) {
        if (actor == null) {
            throw new ApiException(ApiErrorCode.AUTHENTICATION_REQUIRED, "Authentication required.");
        }
        List<ChargebackAlertNotificationDeliveryRecord> records;
        if (actor.isAdmin()) {
            records = notificationDeliveryRepository.findAll(limit);
        } else if (actor.isOrgAdmin() && actor.organizationId() != null) {
            records = notificationDeliveryRepository.findByOrganizationId(actor.organizationId(), limit);
        } else {
            throw new ApiException(ApiErrorCode.AUTHORIZATION_FAILED, "Chargeback notification outbox access denied.");
        }
        return new ChargebackAlertNotificationOutboxResponse(
                records.size(),
                records.stream().map(ChargebackSupport::deliveryResponse).toList(),
                OffsetDateTime.now()
        );
    }

    public ChargebackAlertNotificationDeliveryAttemptResponse recordNotificationDeliveryAdapterResult(
            AuthenticatedUser actor,
            long deliveryId,
            String result,
            Integer retryDelayMinutes,
            String lastError
    ) {
        ChargebackSupport.requireAdmin(actor, "Chargeback notification delivery adapter result access denied.");
        ChargebackAlertNotificationDeliveryRecord record = notificationDeliveryRepository.findById(deliveryId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Chargeback notification delivery not found."));
        ChargebackSupport.rejectCompletedAdapterStatus(
                record.status(),
                "Chargeback notification delivery adapter result already recorded."
        );
        String normalizedResult = ChargebackSupport.normalizeAdapterResult(result);
        return updateNotificationDeliveryAttempt(
                record,
                normalizedResult,
                retryDelayMinutes,
                lastError,
                false,
                OffsetDateTime.now(),
                ChargebackSupport.adapterResultNote(normalizedResult, "notification")
        );
    }

    public ChargebackAlertNotificationDeliveryAttemptResponse sendNotificationDeliveryAdapter(
            AuthenticatedUser actor,
            long deliveryId,
            Integer retryDelayMinutes
    ) {
        ChargebackSupport.requireAdmin(actor, "Chargeback notification delivery adapter send access denied.");
        ChargebackAlertNotificationDeliveryRecord record = notificationDeliveryRepository.findById(deliveryId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Chargeback notification delivery not found."));
        ChargebackSupport.rejectCompletedAdapterStatus(
                record.status(),
                "Chargeback notification delivery adapter already succeeded."
        );
        OffsetDateTime now = OffsetDateTime.now();
        boolean externalDeliveryEnabled = notificationDeliveryAdapter.isConfigured(record.channel());
        ChargebackNotificationDeliveryAdapterResult adapterResult = externalDeliveryEnabled
                ? notificationDeliveryAdapter.deliver(record)
                : ChargebackNotificationDeliveryAdapterResult.blocked(
                        "Notification delivery adapter is not configured for channel " + record.channel() + "."
                );
        String normalizedResult = ChargebackSupport.normalizeAdapterResult(adapterResult.result());
        return updateNotificationDeliveryAttempt(
                record,
                normalizedResult,
                retryDelayMinutes,
                adapterResult.lastError(),
                externalDeliveryEnabled,
                now,
                notificationAdapterSendNote(normalizedResult, externalDeliveryEnabled)
        );
    }

    private ChargebackAlertNotificationDeliveryAttemptResponse updateNotificationDeliveryAttempt(
            ChargebackAlertNotificationDeliveryRecord record,
            String normalizedResult,
            Integer retryDelayMinutes,
            String lastError,
            boolean externalDeliveryEnabled,
            OffsetDateTime now,
            String note
    ) {
        String status = notificationDeliveryAdapterStatus(normalizedResult);
        OffsetDateTime nextAttemptAt = ChargebackSupport.nextAdapterAttemptAt(normalizedResult, retryDelayMinutes, now);
        String error = ChargebackSupport.adapterLastError(
                normalizedResult,
                lastError,
                "Notification adapter waiting for credential/configuration reference.",
                "Notification adapter retry scheduled."
        );
        ChargebackAlertNotificationDeliveryRecord updated = new ChargebackAlertNotificationDeliveryRecord(
                record.id(),
                record.organizationId(),
                record.organizationName(),
                record.severity(),
                record.estimatedTotalCost(),
                record.warningAmount(),
                record.criticalAmount(),
                record.channel(),
                record.target(),
                status,
                record.attemptCount() + 1,
                nextAttemptAt,
                record.subject(),
                record.message(),
                record.payloadJson(),
                record.requestedBy(),
                record.reason(),
                record.createdAt(),
                now,
                error
        );
        ChargebackAlertNotificationDeliveryRecord saved = notificationDeliveryRepository.update(updated);
        return new ChargebackAlertNotificationDeliveryAttemptResponse(
                "ADAPTER_RESULT",
                saved.status(),
                externalDeliveryEnabled,
                ChargebackSupport.deliveryResponse(saved),
                now,
                note
        );
    }

    private static ChargebackAlertOrganizationResponse alertFor(
            ChargebackOrganizationPreviewResponse organization,
            BigDecimal warningAmount,
            BigDecimal criticalAmount
    ) {
        BigDecimal estimatedCost = ChargebackSupport.money(organization.estimatedTotalCost());
        boolean critical = criticalAmount.compareTo(BigDecimal.ZERO) > 0 && estimatedCost.compareTo(criticalAmount) >= 0;
        boolean warning = warningAmount.compareTo(BigDecimal.ZERO) > 0 && estimatedCost.compareTo(warningAmount) >= 0;
        if (!critical && !warning) {
            return null;
        }
        return new ChargebackAlertOrganizationResponse(
                organization.organizationId(),
                organization.organizationName(),
                critical ? "CRITICAL" : "WARNING",
                estimatedCost,
                warningAmount,
                criticalAmount
        );
    }

    private static ChargebackAlertNotificationOrganizationResponse notificationFor(
            ChargebackAlertOrganizationResponse alert,
            String currency,
            String channel,
            String target
    ) {
        String subject = "[OSMU] " + alert.severity() + " chargeback alert for " + alert.organizationName();
        String message = alert.organizationName()
                + " projected chargeback cost is "
                + currency
                + " "
                + ChargebackSupport.money(alert.estimatedTotalCost())
                + " (warning "
                + ChargebackSupport.money(alert.warningAmount())
                + ", critical "
                + ChargebackSupport.money(alert.criticalAmount())
                + ").";
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("eventType", "chargeback.threshold");
        payload.put("channel", channel);
        payload.put("target", target);
        payload.put("organizationId", alert.organizationId());
        payload.put("organizationName", alert.organizationName());
        payload.put("severity", alert.severity());
        payload.put("currency", currency);
        payload.put("estimatedTotalCost", ChargebackSupport.money(alert.estimatedTotalCost()));
        payload.put("warningAmount", ChargebackSupport.money(alert.warningAmount()));
        payload.put("criticalAmount", ChargebackSupport.money(alert.criticalAmount()));
        return new ChargebackAlertNotificationOrganizationResponse(
                alert.organizationId(),
                alert.organizationName(),
                alert.severity(),
                ChargebackSupport.money(alert.estimatedTotalCost()),
                ChargebackSupport.money(alert.warningAmount()),
                ChargebackSupport.money(alert.criticalAmount()),
                subject,
                message,
                payload
        );
    }

    private static String normalizeNotificationChannel(String value) {
        String channel = value == null || value.isBlank()
                ? "WEBHOOK"
                : value.trim().toUpperCase(Locale.ROOT).replace(' ', '_');
        if (!channel.matches("[A-Z0-9_-]{1,32}")) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "notificationChannel must be 1-32 alphanumeric, dash, or underscore characters.");
        }
        return channel;
    }

    private static String notificationDeliveryAdapterStatus(String result) {
        return switch (result) {
            case "SUCCESS" -> "DELIVERY_ADAPTER_SUCCEEDED";
            case "RETRY" -> "DELIVERY_ADAPTER_RETRY_SCHEDULED";
            default -> "DELIVERY_ADAPTER_BLOCKED_CREDENTIAL";
        };
    }

    private static String notificationAdapterSendNote(String result, boolean externalDeliveryEnabled) {
        if (!externalDeliveryEnabled) {
            return "Notification delivery adapter is not configured; delivery row was blocked without an external call.";
        }
        return switch (result) {
            case "SUCCESS" -> "Notification delivery adapter delivered this outbox row.";
            case "RETRY" -> "Notification delivery adapter returned a retryable result and scheduled the next attempt.";
            default -> "Notification delivery adapter blocked this outbox row without storing credentials or raw provider responses.";
        };
    }
}
