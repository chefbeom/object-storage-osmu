package com.example.osmu.billing;

import com.example.osmu.auth.AuthenticatedUser;
import com.example.osmu.common.error.ApiErrorCode;
import com.example.osmu.common.error.ApiException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Shared validation, normalization, money rounding, and DTO mapping helpers for chargeback billing collaborators.
 */
final class ChargebackSupport {

    static final int DEFAULT_ADAPTER_RETRY_DELAY_MINUTES = 60;
    static final int MAX_ADAPTER_RETRY_DELAY_MINUTES = 1440;

    private ChargebackSupport() {
    }

    static void requireAdmin(AuthenticatedUser actor, String message) {
        if (actor == null) {
            throw new ApiException(ApiErrorCode.AUTHENTICATION_REQUIRED, "Authentication required.");
        }
        if (!actor.isAdmin()) {
            throw new ApiException(ApiErrorCode.AUTHORIZATION_FAILED, message);
        }
    }

    static void validateWindow(OffsetDateTime from, OffsetDateTime to) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "from must be earlier than or equal to to.");
        }
    }

    static BigDecimal money(BigDecimal value) {
        return value.setScale(6, RoundingMode.HALF_UP);
    }

    static long minorUnits(BigDecimal value) {
        if (value == null) {
            return 0L;
        }
        return money(value).movePointRight(2).setScale(0, RoundingMode.HALF_UP).longValue();
    }

    static String draftInvoiceNumber(
            ChargebackPreviewResponse preview,
            ChargebackOrganizationPreviewResponse organization
    ) {
        String date = preview.generatedAt().toLocalDate().format(DateTimeFormatter.BASIC_ISO_DATE);
        return "OSMU-DRAFT-" + date + "-" + organization.organizationId();
    }

    static String normalizeSingleLine(String value, String fieldName, String defaultValue, int maxLength) {
        if (value == null || value.isBlank()) {
            return defaultValue;
        }
        String trimmed = value.trim();
        if (trimmed.length() > maxLength || trimmed.contains("\r") || trimmed.contains("\n")) {
            throw new ApiException(
                    ApiErrorCode.VALIDATION_ERROR,
                    fieldName + " must be a single-line value up to " + maxLength + " characters."
            );
        }
        return trimmed;
    }

    static String normalizeAdapterResult(String value) {
        String result = value == null || value.isBlank()
                ? "BLOCKED_CREDENTIAL"
                : value.trim().toUpperCase(Locale.ROOT).replace('-', '_').replace(' ', '_');
        if ("BLOCKED_SECRET".equals(result) || "SECRET_REQUIRED".equals(result)) {
            return "BLOCKED_CREDENTIAL";
        }
        if (!List.of("SUCCESS", "RETRY", "BLOCKED_CREDENTIAL").contains(result)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "result must be SUCCESS, RETRY, or BLOCKED_CREDENTIAL.");
        }
        return result;
    }

    static OffsetDateTime nextAdapterAttemptAt(String result, Integer retryDelayMinutes, OffsetDateTime now) {
        if (!"RETRY".equals(result)) {
            return null;
        }
        int minutes = retryDelayMinutes == null ? DEFAULT_ADAPTER_RETRY_DELAY_MINUTES : retryDelayMinutes;
        if (minutes < 1 || minutes > MAX_ADAPTER_RETRY_DELAY_MINUTES) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "retryDelayMinutes must be between 1 and 1440.");
        }
        return now.plusMinutes(minutes);
    }

    static String adapterLastError(
            String result,
            String value,
            String blockedFallback,
            String retryFallback
    ) {
        if ("SUCCESS".equals(result)) {
            return null;
        }
        String fallback = "RETRY".equals(result) ? retryFallback : blockedFallback;
        String error = normalizeSingleLine(value, "lastError", fallback, 512);
        rejectSecretLikeAdapterText(error);
        return error;
    }

    static void rejectSecretLikeAdapterText(String value) {
        String text = value.toLowerCase(Locale.ROOT);
        if (text.contains("password")
                || text.contains("secret")
                || text.contains("token")
                || text.contains("authorization")
                || text.contains("bearer ")
                || text.contains("private key")
                || text.contains("access_key")
                || text.contains("secret_key")) {
            throw new ApiException(
                    ApiErrorCode.VALIDATION_ERROR,
                    "lastError must not contain credential material or raw provider response details."
            );
        }
    }

    static void rejectCompletedAdapterStatus(String status, String message) {
        if (status != null && status.endsWith("_SUCCEEDED")) {
            throw new ApiException(ApiErrorCode.CONFLICT, message);
        }
    }

    static String adapterResultNote(String result, String adapterName) {
        return switch (result) {
            case "SUCCESS" -> "Recorded " + adapterName + " adapter success result; no external call was made by this API.";
            case "RETRY" -> "Recorded retryable " + adapterName + " adapter result and scheduled the next attempt.";
            default -> "Recorded blocked " + adapterName + " adapter result without storing credentials or raw provider responses.";
        };
    }

    static String payloadJson(Map<String, Object> payload) {
        StringBuilder json = new StringBuilder("{");
        int index = 0;
        for (Map.Entry<String, Object> entry : payload.entrySet()) {
            if (index > 0) {
                json.append(',');
            }
            json.append(jsonString(entry.getKey())).append(':').append(jsonValue(entry.getValue()));
            index += 1;
        }
        return json.append('}').toString();
    }

    static ChargebackInvoiceDraftResponse invoiceResponse(ChargebackInvoiceDraftRecord record) {
        return new ChargebackInvoiceDraftResponse(
                record.id() == null ? 0L : record.id(),
                record.invoiceNumber(),
                record.status(),
                false,
                false,
                record.organizationId(),
                record.organizationName(),
                record.currency(),
                record.from(),
                record.to(),
                record.previewGeneratedAt(),
                record.eventScanLimit(),
                money(record.storageGbMonthRate()),
                money(record.ingressGbRate()),
                money(record.egressGbRate()),
                money(record.internalGbRate()),
                money(record.operationThousandRate()),
                record.bucketCount(),
                record.objectCount(),
                record.usedBytes(),
                money(record.storageCost()),
                money(record.trafficCost()),
                money(record.operationCost()),
                money(record.estimatedTotalCost()),
                record.requestedBy(),
                record.approvedBy(),
                record.reason(),
                record.approvalNote(),
                record.createdAt(),
                record.updatedAt(),
                record.approvedAt(),
                record.note()
        );
    }

    static ChargebackFinalInvoiceResponse finalInvoiceResponse(ChargebackFinalInvoiceRecord record) {
        return new ChargebackFinalInvoiceResponse(
                record.id() == null ? 0L : record.id(),
                record.sourceDraftId(),
                record.invoiceNumber(),
                record.status(),
                record.paymentStatus(),
                true,
                !"NOT_REQUESTED".equals(record.paymentStatus()),
                record.organizationId(),
                record.organizationName(),
                record.currency(),
                record.from(),
                record.to(),
                record.previewGeneratedAt(),
                record.eventScanLimit(),
                money(record.storageGbMonthRate()),
                money(record.ingressGbRate()),
                money(record.egressGbRate()),
                money(record.internalGbRate()),
                money(record.operationThousandRate()),
                record.bucketCount(),
                record.objectCount(),
                record.usedBytes(),
                money(record.storageCost()),
                money(record.trafficCost()),
                money(record.operationCost()),
                money(record.estimatedTotalCost()),
                record.requestedBy(),
                record.approvedBy(),
                record.finalizedBy(),
                record.paymentRequestedBy(),
                record.paymentRecordedBy(),
                record.reason(),
                record.approvalNote(),
                record.finalizationNote(),
                record.paymentRequestNote(),
                record.paymentReference(),
                record.createdAt(),
                record.updatedAt(),
                record.approvedAt(),
                record.finalizedAt(),
                record.paymentRequestedAt(),
                record.paidAt(),
                record.note()
        );
    }

    static ChargebackPaymentProviderHandoffResponse paymentHandoffResponse(ChargebackPaymentProviderHandoffRecord record) {
        return new ChargebackPaymentProviderHandoffResponse(
                record.id() == null ? 0L : record.id(),
                record.finalInvoiceId(),
                record.invoiceNumber(),
                record.organizationId(),
                record.organizationName(),
                record.currency(),
                money(record.amount()),
                record.provider(),
                record.targetAccount(),
                record.status(),
                record.attemptCount(),
                record.nextAttemptAt(),
                record.payloadJson(),
                record.requestedBy(),
                record.reason(),
                record.createdAt(),
                record.updatedAt(),
                record.lastError()
        );
    }

    static ChargebackAlertNotificationDeliveryResponse deliveryResponse(ChargebackAlertNotificationDeliveryRecord record) {
        return new ChargebackAlertNotificationDeliveryResponse(
                record.id() == null ? 0L : record.id(),
                record.organizationId(),
                record.organizationName(),
                record.severity(),
                money(record.estimatedTotalCost()),
                money(record.warningAmount()),
                money(record.criticalAmount()),
                record.channel(),
                record.target(),
                record.status(),
                record.attemptCount(),
                record.nextAttemptAt(),
                record.subject(),
                record.message(),
                record.payloadJson(),
                record.requestedBy(),
                record.reason(),
                record.createdAt(),
                record.updatedAt(),
                record.lastError()
        );
    }

    private static String jsonValue(Object value) {
        if (value instanceof Number || value instanceof Boolean) {
            return String.valueOf(value);
        }
        return jsonString(value == null ? "" : String.valueOf(value));
    }

    private static String jsonString(String value) {
        return "\"" + value
                .replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\r", "\\r")
                .replace("\n", "\\n")
                + "\"";
    }
}
