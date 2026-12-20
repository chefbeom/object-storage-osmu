package com.example.osmu.billing;

import com.example.osmu.auth.AuthenticatedUser;
import com.example.osmu.billing.repository.ChargebackFinalInvoiceRepository;
import com.example.osmu.billing.repository.ChargebackPaymentProviderHandoffRepository;
import com.example.osmu.common.error.ApiErrorCode;
import com.example.osmu.common.error.ApiException;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Handles payment provider handoff preview, outbox queuing, adapter readiness, and delivery attempts.
 */
@Component
public class ChargebackPaymentHandoffService {

    private final ChargebackFinalInvoiceRepository finalInvoiceRepository;
    private final ChargebackPaymentProviderHandoffRepository paymentHandoffRepository;
    private final ChargebackPaymentProviderAdapter paymentProviderAdapter;

    public ChargebackPaymentHandoffService(
            ChargebackFinalInvoiceRepository finalInvoiceRepository,
            ChargebackPaymentProviderHandoffRepository paymentHandoffRepository,
            ChargebackPaymentProviderAdapter paymentProviderAdapter
    ) {
        this.finalInvoiceRepository = finalInvoiceRepository;
        this.paymentHandoffRepository = paymentHandoffRepository;
        this.paymentProviderAdapter = paymentProviderAdapter;
    }

    public ChargebackPaymentProviderHandoffPreviewResponse paymentProviderHandoffPreview(
            AuthenticatedUser actor,
            long invoiceId,
            String provider,
            String targetAccount
    ) {
        ChargebackSupport.requireAdmin(actor, "Chargeback payment provider handoff preview requires ADMIN.");
        ChargebackFinalInvoiceRecord invoice = paymentHandoffReadyInvoice(invoiceId);
        String normalizedProvider = normalizePaymentProvider(provider);
        String normalizedTarget = ChargebackSupport.normalizeSingleLine(
                targetAccount,
                "paymentTargetAccount",
                "UNCONFIGURED",
                512
        );
        Map<String, Object> payload = paymentProviderPayload(invoice, normalizedProvider, normalizedTarget);
        return new ChargebackPaymentProviderHandoffPreviewResponse(
                "PREVIEW",
                normalizedProvider,
                normalizedTarget,
                paymentProviderAdapter.isConfigured(normalizedProvider),
                ChargebackSupport.finalInvoiceResponse(invoice),
                payload,
                OffsetDateTime.now(),
                "Preview only - no external payment provider was called."
        );
    }

    public ChargebackPaymentProviderHandoffQueueResponse queuePaymentProviderHandoff(
            AuthenticatedUser actor,
            long invoiceId,
            String provider,
            String targetAccount,
            String reason
    ) {
        ChargebackPaymentProviderHandoffPreviewResponse preview =
                paymentProviderHandoffPreview(actor, invoiceId, provider, targetAccount);
        OffsetDateTime now = OffsetDateTime.now();
        ChargebackFinalInvoiceResponse invoice = preview.invoice();
        String normalizedReason = ChargebackSupport.normalizeSingleLine(
                reason,
                "reason",
                "Chargeback payment provider handoff queued from admin billing panel.",
                512
        );
        ChargebackPaymentProviderHandoffRecord saved = paymentHandoffRepository.save(
                new ChargebackPaymentProviderHandoffRecord(
                        null,
                        invoice.id(),
                        invoice.invoiceNumber(),
                        invoice.organizationId(),
                        invoice.organizationName(),
                        invoice.currency(),
                        ChargebackSupport.money(invoice.estimatedTotalCost()),
                        preview.provider(),
                        preview.targetAccount(),
                        "PENDING_PAYMENT_PROVIDER_ADAPTER",
                        0,
                        null,
                        ChargebackSupport.payloadJson(preview.payload()),
                        actor.loginId(),
                        normalizedReason,
                        now,
                        now,
                        null
                )
        );
        return new ChargebackPaymentProviderHandoffQueueResponse(
                "OUTBOX",
                "PENDING_PAYMENT_PROVIDER_ADAPTER",
                preview.externalPaymentEnabled(),
                ChargebackSupport.paymentHandoffResponse(saved),
                OffsetDateTime.now(),
                preview.externalPaymentEnabled()
                        ? "Recorded in payment provider handoff outbox; configured "
                        + paymentProviderAdapterModeLabel(paymentProviderAdapter.adapterMode(preview.provider()))
                        + " adapter can be sent by ADMIN or retry worker."
                        : "Recorded in payment provider handoff outbox; no external payment provider was called."
        );
    }

    public ChargebackPaymentProviderHandoffListResponse paymentProviderHandoffs(
            AuthenticatedUser actor,
            String status,
            int limit
    ) {
        ChargebackSupport.requireAdmin(actor, "Chargeback payment provider handoff access requires ADMIN.");
        String normalizedStatus = normalizePaymentHandoffStatusFilter(status);
        List<ChargebackPaymentProviderHandoffRecord> records = normalizedStatus.isBlank()
                ? paymentHandoffRepository.findAll(limit)
                : paymentHandoffRepository.findByStatus(normalizedStatus, limit);
        return new ChargebackPaymentProviderHandoffListResponse(
                records.size(),
                records.stream().map(ChargebackSupport::paymentHandoffResponse).toList(),
                OffsetDateTime.now()
        );
    }

    public ChargebackPaymentProviderAdapterReadinessResponse paymentProviderAdapterReadiness(AuthenticatedUser actor) {
        ChargebackSupport.requireAdmin(actor, "Chargeback payment provider adapter readiness requires ADMIN.");
        List<ChargebackPaymentProviderAdapterProfileResponse> profiles = List.of(
                paymentProviderAdapterProfile("GENERIC", "MANUAL_AP"),
                paymentProviderAdapterProfile("CARD", "CARD_PROVIDER"),
                paymentProviderAdapterProfile("BANK", "BANK_PROVIDER"),
                paymentProviderAdapterProfile("TAX", "TAX_PROVIDER"),
                paymentProviderAdapterProfile("ERP", "ERP_PROVIDER")
        );
        int webhookReadyProfileCount = (int) profiles.stream()
                .filter(ChargebackPaymentProviderAdapterProfileResponse::webhookProfileConfigured)
                .count();
        int nativeApiReadyProfileCount = (int) profiles.stream()
                .filter(ChargebackPaymentProviderAdapterProfileResponse::nativeApiReady)
                .count();
        boolean nativeApiSupported = profiles.stream()
                .anyMatch(ChargebackPaymentProviderAdapterProfileResponse::nativeApiSupported);
        boolean nativeApiReady = nativeApiReadyProfileCount > 0;
        String status = nativeApiReady
                ? "NATIVE_API_READY"
                : (webhookReadyProfileCount == 0 ? "ACTION_REQUIRED" : "WEBHOOK_PROFILE_READY");
        return new ChargebackPaymentProviderAdapterReadinessResponse(
                "PAYMENT_PROVIDER_ADAPTER_READINESS",
                status,
                nativeApiSupported,
                nativeApiReady,
                profiles.size(),
                webhookReadyProfileCount,
                nativeApiReadyProfileCount,
                profiles,
                OffsetDateTime.now(),
                "This readiness view checks OSMU payment-provider handoff adapter configuration only; it does not call card, bank, tax, ERP, webhook, or payment-provider APIs.",
                "Only configuration presence and sanitized profile metadata are exposed. Webhook/native endpoint URLs, secret/auth header values, HMAC/signing secrets, certificates, provider credentials, raw provider responses, and customer payment data are never returned.",
                nativeApiReady
                        ? "At least one native payment provider API adapter is configured; webhook profiles remain available as fallback where configured."
                        : (webhookReadyProfileCount == 0
                        ? "Configure the generic payment-provider webhook, provider-specific CARD/BANK/TAX/ERP webhook profiles, or CARD/BANK/TAX/ERP native API URL plus auth-header value before sending handoff rows."
                        : "At least one webhook handoff profile is configured. CARD/BANK/TAX/ERP native API bridge profiles remain available when endpoint URL plus auth-header value are configured.")
        );
    }

    public ChargebackPaymentProviderHandoffAttemptResponse recordPaymentProviderHandoffAdapterResult(
            AuthenticatedUser actor,
            long handoffId,
            String result,
            Integer retryDelayMinutes,
            String lastError
    ) {
        ChargebackSupport.requireAdmin(actor, "Chargeback payment provider handoff adapter result access denied.");
        ChargebackPaymentProviderHandoffRecord record = paymentHandoffRepository.findById(handoffId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Chargeback payment handoff not found."));
        ChargebackSupport.rejectCompletedAdapterStatus(
                record.status(),
                "Chargeback payment provider handoff adapter result already recorded."
        );
        String normalizedResult = ChargebackSupport.normalizeAdapterResult(result);
        return updatePaymentProviderHandoffAttempt(
                record,
                normalizedResult,
                retryDelayMinutes,
                lastError,
                false,
                OffsetDateTime.now(),
                ChargebackSupport.adapterResultNote(normalizedResult, "payment provider")
        );
    }

    public ChargebackPaymentProviderHandoffAttemptResponse sendPaymentProviderHandoffAdapter(
            AuthenticatedUser actor,
            long handoffId,
            Integer retryDelayMinutes
    ) {
        ChargebackSupport.requireAdmin(actor, "Chargeback payment provider handoff adapter send access denied.");
        ChargebackPaymentProviderHandoffRecord record = paymentHandoffRepository.findById(handoffId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Chargeback payment handoff not found."));
        ChargebackSupport.rejectCompletedAdapterStatus(
                record.status(),
                "Chargeback payment provider handoff adapter already succeeded."
        );
        OffsetDateTime now = OffsetDateTime.now();
        boolean externalPaymentEnabled = paymentProviderAdapter.isConfigured(record.provider());
        ChargebackPaymentProviderAdapterResult adapterResult = externalPaymentEnabled
                ? paymentProviderAdapter.deliver(record)
                : ChargebackPaymentProviderAdapterResult.blocked("Payment provider adapter is not configured.");
        String normalizedResult = ChargebackSupport.normalizeAdapterResult(adapterResult.result());
        return updatePaymentProviderHandoffAttempt(
                record,
                normalizedResult,
                retryDelayMinutes,
                adapterResult.lastError(),
                externalPaymentEnabled,
                now,
                paymentProviderAdapterSendNote(normalizedResult, externalPaymentEnabled)
        );
    }

    private ChargebackPaymentProviderHandoffAttemptResponse updatePaymentProviderHandoffAttempt(
            ChargebackPaymentProviderHandoffRecord record,
            String normalizedResult,
            Integer retryDelayMinutes,
            String lastError,
            boolean externalPaymentEnabled,
            OffsetDateTime now,
            String note
    ) {
        String status = paymentHandoffAdapterStatus(normalizedResult);
        OffsetDateTime nextAttemptAt = ChargebackSupport.nextAdapterAttemptAt(normalizedResult, retryDelayMinutes, now);
        String error = ChargebackSupport.adapterLastError(
                normalizedResult,
                lastError,
                "Payment provider adapter waiting for credential/configuration reference.",
                "Payment provider adapter retry scheduled."
        );
        ChargebackPaymentProviderHandoffRecord updated = new ChargebackPaymentProviderHandoffRecord(
                record.id(),
                record.finalInvoiceId(),
                record.invoiceNumber(),
                record.organizationId(),
                record.organizationName(),
                record.currency(),
                record.amount(),
                record.provider(),
                record.targetAccount(),
                status,
                record.attemptCount() + 1,
                nextAttemptAt,
                record.payloadJson(),
                record.requestedBy(),
                record.reason(),
                record.createdAt(),
                now,
                error
        );
        ChargebackPaymentProviderHandoffRecord saved = paymentHandoffRepository.update(updated);
        return new ChargebackPaymentProviderHandoffAttemptResponse(
                "ADAPTER_RESULT",
                saved.status(),
                externalPaymentEnabled,
                ChargebackSupport.paymentHandoffResponse(saved),
                now,
                note
        );
    }

    private ChargebackFinalInvoiceRecord paymentHandoffReadyInvoice(long invoiceId) {
        ChargebackFinalInvoiceRecord invoice = finalInvoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Chargeback final invoice not found."));
        if (!"PAYMENT_REQUESTED".equals(invoice.status())) {
            throw new ApiException(
                    ApiErrorCode.VALIDATION_ERROR,
                    "Only PAYMENT_REQUESTED invoices can be queued for payment provider handoff."
            );
        }
        return invoice;
    }

    private ChargebackPaymentProviderAdapterProfileResponse paymentProviderAdapterProfile(
            String providerProfile,
            String sampleProvider
    ) {
        boolean webhookConfigured = paymentProviderAdapter.webhookProfileConfigured(sampleProvider);
        boolean nativeSupported = paymentProviderAdapter.nativeApiSupported(sampleProvider);
        boolean nativeReady = paymentProviderAdapter.nativeApiReady(sampleProvider);
        String adapterMode = paymentProviderAdapter.adapterMode(sampleProvider);
        return new ChargebackPaymentProviderAdapterProfileResponse(
                providerProfile,
                sampleProvider,
                adapterMode,
                paymentProviderAdapterProfileStatus(webhookConfigured, nativeSupported, nativeReady),
                webhookConfigured,
                nativeSupported,
                nativeReady,
                paymentProviderAdapterRequirement(providerProfile),
                nativeReady
                        ? providerProfile + " handoff can use a configured native provider API adapter."
                        : (webhookConfigured
                        ? providerProfile + " handoff can use the configured webhook profile or generic payment-provider webhook fallback."
                        : providerProfile + " handoff needs a configured webhook profile or native provider API adapter before external send.")
        );
    }

    private static Map<String, Object> paymentProviderPayload(
            ChargebackFinalInvoiceRecord invoice,
            String provider,
            String targetAccount
    ) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("eventType", "chargeback.payment_provider.handoff");
        payload.put("finalInvoiceId", invoice.id() == null ? 0L : invoice.id());
        payload.put("invoiceNumber", invoice.invoiceNumber());
        payload.put("organizationId", invoice.organizationId());
        payload.put("organizationName", invoice.organizationName());
        payload.put("currency", invoice.currency());
        payload.put("amount", ChargebackSupport.money(invoice.estimatedTotalCost()));
        payload.put("paymentStatus", invoice.paymentStatus());
        payload.put("provider", provider);
        payload.put("providerProfile", paymentProviderProfile(provider));
        payload.put("targetAccount", targetAccount);
        payload.put("externalPaymentEnabled", false);
        return payload;
    }

    private static String normalizePaymentProvider(String value) {
        String provider = value == null || value.isBlank()
                ? "MANUAL_AP"
                : value.trim().toUpperCase(Locale.ROOT).replace(' ', '_');
        if (!provider.matches("[A-Z0-9_-]{1,64}")) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "paymentProvider must be 1-64 alphanumeric, dash, or underscore characters.");
        }
        return provider;
    }

    private static String paymentProviderProfile(String provider) {
        String normalizedProvider = normalizePaymentProvider(provider);
        if (normalizedProvider.startsWith("CARD")) {
            return "CARD";
        }
        if (normalizedProvider.startsWith("BANK")) {
            return "BANK";
        }
        if (normalizedProvider.startsWith("TAX")) {
            return "TAX";
        }
        if (normalizedProvider.startsWith("ERP")) {
            return "ERP";
        }
        return "GENERIC";
    }

    private static String normalizePaymentHandoffStatusFilter(String value) {
        if (value == null || value.isBlank()) {
            return "";
        }
        String status = value.trim().toUpperCase(Locale.ROOT);
        if (!List.of(
                "PENDING_PAYMENT_PROVIDER_ADAPTER",
                "PAYMENT_PROVIDER_ADAPTER_RETRY_SCHEDULED",
                "PAYMENT_PROVIDER_ADAPTER_BLOCKED_CREDENTIAL",
                "PAYMENT_PROVIDER_ADAPTER_SUCCEEDED"
        ).contains(status)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "status must be a supported payment provider adapter state.");
        }
        return status;
    }

    private static String paymentHandoffAdapterStatus(String result) {
        return switch (result) {
            case "SUCCESS" -> "PAYMENT_PROVIDER_ADAPTER_SUCCEEDED";
            case "RETRY" -> "PAYMENT_PROVIDER_ADAPTER_RETRY_SCHEDULED";
            default -> "PAYMENT_PROVIDER_ADAPTER_BLOCKED_CREDENTIAL";
        };
    }

    private static String paymentProviderAdapterSendNote(String result, boolean externalPaymentEnabled) {
        if (!externalPaymentEnabled) {
            return "Payment provider adapter is not configured; handoff row was blocked without an external call.";
        }
        return switch (result) {
            case "SUCCESS" -> "Payment provider adapter delivered this handoff row.";
            case "RETRY" -> "Payment provider adapter returned a retryable result and scheduled the next attempt.";
            default -> "Payment provider adapter blocked this handoff row without storing credentials or raw provider responses.";
        };
    }

    private static String paymentProviderAdapterModeLabel(String adapterMode) {
        return "NATIVE_API".equals(adapterMode) ? "native payment provider API" : "payment-provider webhook";
    }

    private static String paymentProviderAdapterProfileStatus(
            boolean webhookConfigured,
            boolean nativeSupported,
            boolean nativeReady
    ) {
        if (nativeReady) {
            return "NATIVE_API_READY";
        }
        if (webhookConfigured) {
            return "WEBHOOK_READY";
        }
        if (nativeSupported) {
            return "NATIVE_API_CONFIGURATION_REQUIRED";
        }
        return "ACTION_REQUIRED";
    }

    private static String paymentProviderAdapterRequirement(String providerProfile) {
        return switch (providerProfile) {
            case "CARD" -> "Set osmu.billing.payment-provider.card.webhook-url, the generic payment-provider webhook, or osmu.billing.payment-provider.card.native-api-url plus osmu.billing.payment-provider.card.native-api-auth-header-value.";
            case "BANK" -> "Set osmu.billing.payment-provider.bank.webhook-url, the generic payment-provider webhook, or osmu.billing.payment-provider.bank.native-api-url plus osmu.billing.payment-provider.bank.native-api-auth-header-value.";
            case "TAX" -> "Set osmu.billing.payment-provider.tax.webhook-url, the generic payment-provider webhook, or osmu.billing.payment-provider.tax.native-api-url plus osmu.billing.payment-provider.tax.native-api-auth-header-value.";
            case "ERP" -> "Set osmu.billing.payment-provider.erp.webhook-url, the generic payment-provider webhook, or osmu.billing.payment-provider.erp.native-api-url plus osmu.billing.payment-provider.erp.native-api-auth-header-value.";
            default -> "Set osmu.billing.payment-provider.webhook-url for generic/manual payment-provider handoff delivery.";
        };
    }
}
