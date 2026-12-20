package com.example.osmu.billing;

import com.example.osmu.auth.AuthenticatedUser;
import com.example.osmu.billing.repository.ChargebackFinalInvoiceRepository;
import com.example.osmu.billing.repository.ChargebackInvoiceDraftRepository;
import com.example.osmu.billing.repository.ChargebackNotificationDeliveryRepository;
import com.example.osmu.billing.repository.ChargebackPaymentProviderHandoffRepository;
import com.example.osmu.common.error.ApiErrorCode;
import com.example.osmu.common.error.ApiException;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Component;

/**
 * Manages chargeback invoice draft approval, final invoice issuance, payment status, and period closeout reconciliation.
 */
@Component
public class ChargebackInvoiceLifecycleService {

    private final ChargebackInvoiceDraftRepository invoiceDraftRepository;
    private final ChargebackFinalInvoiceRepository finalInvoiceRepository;
    private final ChargebackPaymentProviderHandoffRepository paymentHandoffRepository;
    private final ChargebackNotificationDeliveryRepository notificationDeliveryRepository;

    public ChargebackInvoiceLifecycleService(
            ChargebackInvoiceDraftRepository invoiceDraftRepository,
            ChargebackFinalInvoiceRepository finalInvoiceRepository,
            ChargebackPaymentProviderHandoffRepository paymentHandoffRepository,
            ChargebackNotificationDeliveryRepository notificationDeliveryRepository
    ) {
        this.invoiceDraftRepository = invoiceDraftRepository;
        this.finalInvoiceRepository = finalInvoiceRepository;
        this.paymentHandoffRepository = paymentHandoffRepository;
        this.notificationDeliveryRepository = notificationDeliveryRepository;
    }

    public ChargebackInvoiceDraftCreateResponse persistInvoiceDrafts(
            AuthenticatedUser actor,
            ChargebackPreviewResponse preview,
            String reason
    ) {
        ChargebackSupport.requireAdmin(actor, "Chargeback invoice draft persistence requires ADMIN.");
        OffsetDateTime now = OffsetDateTime.now();
        String normalizedReason = ChargebackSupport.normalizeSingleLine(
                reason,
                "reason",
                "Chargeback alert notification queued from admin billing panel.",
                512
        );
        List<ChargebackInvoiceDraftRecord> records = preview.organizations().stream()
                .map(organization -> invoiceDraftRecord(preview, organization, actor.loginId(), normalizedReason, now))
                .toList();
        List<ChargebackInvoiceDraftRecord> saved = invoiceDraftRepository.saveAll(records);
        return new ChargebackInvoiceDraftCreateResponse(
                "DRAFT_REVIEW",
                "DRAFT_REVIEW",
                false,
                false,
                saved.size(),
                saved.stream().map(ChargebackSupport::invoiceResponse).toList(),
                OffsetDateTime.now(),
                "Persisted for internal review only - not a final legal invoice or payment request."
        );
    }

    public ChargebackInvoiceDraftListResponse invoiceDrafts(AuthenticatedUser actor, String status, int limit) {
        ChargebackSupport.requireAdmin(actor, "Chargeback invoice draft access requires ADMIN.");
        String normalizedStatus = normalizeInvoiceStatusFilter(status);
        List<ChargebackInvoiceDraftRecord> records = normalizedStatus.isBlank()
                ? invoiceDraftRepository.findAll(limit)
                : invoiceDraftRepository.findByStatus(normalizedStatus, limit);
        return new ChargebackInvoiceDraftListResponse(
                records.size(),
                records.stream().map(ChargebackSupport::invoiceResponse).toList(),
                OffsetDateTime.now()
        );
    }

    public ChargebackInvoiceDraftApprovalResponse approveInvoiceDraft(
            AuthenticatedUser actor,
            long invoiceId,
            String approvalNote
    ) {
        ChargebackSupport.requireAdmin(actor, "Chargeback invoice draft approval requires ADMIN.");
        ChargebackInvoiceDraftRecord current = invoiceDraftRepository.findById(invoiceId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Chargeback invoice draft not found."));
        if (!"DRAFT_REVIEW".equals(current.status())) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Only DRAFT_REVIEW invoice drafts can be approved.");
        }
        String normalizedApprovalNote = ChargebackSupport.normalizeSingleLine(
                approvalNote,
                "approvalNote",
                "Internal chargeback invoice draft approved.",
                512
        );
        ChargebackInvoiceDraftRecord approved = invoiceDraftRepository.updateApproval(
                invoiceId,
                "APPROVED_INTERNAL",
                actor.loginId(),
                normalizedApprovalNote
        );
        return new ChargebackInvoiceDraftApprovalResponse(
                "APPROVED_INTERNAL",
                false,
                false,
                ChargebackSupport.invoiceResponse(approved),
                OffsetDateTime.now(),
                "Approved internally for chargeback review only - not a final legal invoice or payment request."
        );
    }

    public ChargebackFinalInvoiceActionResponse finalizeInvoiceDraft(
            AuthenticatedUser actor,
            long invoiceId,
            String finalizationNote
    ) {
        ChargebackSupport.requireAdmin(actor, "Chargeback final invoice creation requires ADMIN.");
        ChargebackInvoiceDraftRecord draft = invoiceDraftRepository.findById(invoiceId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Chargeback invoice draft not found."));
        if (!"APPROVED_INTERNAL".equals(draft.status())) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Only APPROVED_INTERNAL invoice drafts can become final invoices.");
        }
        if (finalInvoiceRepository.findBySourceDraftId(invoiceId).isPresent()) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Chargeback invoice draft already has a final invoice.");
        }
        OffsetDateTime now = OffsetDateTime.now();
        String normalizedFinalizationNote = ChargebackSupport.normalizeSingleLine(
                finalizationNote,
                "finalizationNote",
                "Final chargeback invoice created from approved internal draft.",
                512
        );
        ChargebackFinalInvoiceRecord saved = finalInvoiceRepository.save(finalInvoiceRecord(
                draft,
                actor.loginId(),
                normalizedFinalizationNote,
                now
        ));
        return new ChargebackFinalInvoiceActionResponse(
                "FINAL_INVOICE",
                "FINALIZED",
                "NOT_REQUESTED",
                true,
                false,
                ChargebackSupport.finalInvoiceResponse(saved),
                OffsetDateTime.now(),
                "Final invoice created from approved internal chargeback draft; no payment request has been sent."
        );
    }

    public ChargebackFinalInvoiceListResponse finalInvoices(AuthenticatedUser actor, String status, int limit) {
        ChargebackSupport.requireAdmin(actor, "Chargeback final invoice access requires ADMIN.");
        String normalizedStatus = normalizeFinalInvoiceStatusFilter(status);
        List<ChargebackFinalInvoiceRecord> records = normalizedStatus.isBlank()
                ? finalInvoiceRepository.findAll(limit)
                : finalInvoiceRepository.findByStatus(normalizedStatus, limit);
        return new ChargebackFinalInvoiceListResponse(
                records.size(),
                records.stream().map(ChargebackSupport::finalInvoiceResponse).toList(),
                OffsetDateTime.now()
        );
    }

    public ChargebackCloseoutSummaryResponse closeoutSummary(
            AuthenticatedUser actor,
            String billingPeriod,
            OffsetDateTime from,
            OffsetDateTime to,
            int limit
    ) {
        ChargebackSupport.requireAdmin(actor, "Chargeback closeout summary requires ADMIN.");
        String normalizedBillingPeriod = normalizeCloseoutBillingPeriod(billingPeriod);
        CloseoutWindow window = closeoutWindow(normalizedBillingPeriod, from, to);
        int safeLimit = normalizeCloseoutLimit(limit);
        int fetchLimit = safeLimit + 1;
        List<ChargebackInvoiceDraftRecord> draftSource =
                invoiceDraftRepository.findForCloseoutWindow(window.from(), window.to(), fetchLimit);
        List<ChargebackFinalInvoiceRecord> finalInvoiceSource =
                finalInvoiceRepository.findForCloseoutWindow(window.from(), window.to(), fetchLimit);
        boolean draftSourceTruncated = draftSource.size() > safeLimit;
        boolean finalInvoiceSourceTruncated = finalInvoiceSource.size() > safeLimit;
        List<ChargebackInvoiceDraftRecord> drafts = bounded(draftSource, safeLimit);
        List<ChargebackFinalInvoiceRecord> finalInvoices = bounded(finalInvoiceSource, safeLimit);
        List<Long> finalInvoiceIds = finalInvoices.stream()
                .map(ChargebackFinalInvoiceRecord::id)
                .filter(id -> id != null && id > 0)
                .toList();
        List<Long> finalInvoiceOrganizationIds = finalInvoices.stream()
                .map(ChargebackFinalInvoiceRecord::organizationId)
                .distinct()
                .toList();
        List<ChargebackPaymentProviderHandoffRecord> handoffSource = paymentHandoffRepository.findForCloseout(
                finalInvoiceIds, window.from(), window.to(), fetchLimit);
        List<ChargebackAlertNotificationDeliveryRecord> notificationSource = notificationDeliveryRepository.findForCloseout(
                finalInvoiceOrganizationIds, window.from(), window.to(), fetchLimit);
        List<ChargebackPaymentProviderHandoffRecord> handoffs = bounded(handoffSource, safeLimit);
        List<ChargebackAlertNotificationDeliveryRecord> notifications = bounded(notificationSource, safeLimit);
        boolean sourceTruncated = draftSourceTruncated
                || finalInvoiceSourceTruncated
                || handoffSource.size() > safeLimit
                || notificationSource.size() > safeLimit;

        int paymentRequestedCount = (int) finalInvoices.stream().filter(ChargebackInvoiceLifecycleService::isPaymentRequested).count();
        int paidInvoiceCount = (int) finalInvoices.stream().filter(ChargebackInvoiceLifecycleService::isPaidInvoice).count();
        int unpaidInvoiceCount = Math.max(0, finalInvoices.size() - paidInvoiceCount);
        int openHandoffCount = (int) handoffs.stream()
                .filter(record -> !"PAYMENT_PROVIDER_ADAPTER_SUCCEEDED".equals(record.status()))
                .count();
        int openNotificationCount = (int) notifications.stream()
                .filter(record -> !"DELIVERY_ADAPTER_SUCCEEDED".equals(record.status()))
                .count();
        int adapterRetryCount = (int) (handoffs.stream().filter(ChargebackInvoiceLifecycleService::hasAdapterRetryState).count()
                + notifications.stream().filter(ChargebackInvoiceLifecycleService::hasAdapterRetryState).count());
        long finalInvoiceTotalMinorUnits = finalInvoices.stream()
                .mapToLong(record -> ChargebackSupport.minorUnits(record.estimatedTotalCost()))
                .sum();
        long paidInvoiceTotalMinorUnits = finalInvoices.stream()
                .filter(ChargebackInvoiceLifecycleService::isPaidInvoice)
                .mapToLong(record -> ChargebackSupport.minorUnits(record.estimatedTotalCost()))
                .sum();
        long paymentRequestedTotalMinorUnits = finalInvoices.stream()
                .filter(ChargebackInvoiceLifecycleService::isPaymentRequested)
                .mapToLong(record -> ChargebackSupport.minorUnits(record.estimatedTotalCost()))
                .sum();
        long reconciliationDifferenceMinorUnits = finalInvoiceTotalMinorUnits - paidInvoiceTotalMinorUnits;
        int missingFinalInvoiceBlockerCount = finalInvoices.isEmpty() ? 1 : 0;
        int missingPaymentRequestBlockerCount = Math.max(0, finalInvoices.size() - paymentRequestedCount);
        int reconciliationBlockerCount = reconciliationDifferenceMinorUnits == 0 ? 0 : 1;
        int truncationBlockerCount = sourceTruncated ? 1 : 0;
        boolean invoiceFinalizationComplete = missingFinalInvoiceBlockerCount == 0;
        boolean paymentRequestsComplete = invoiceFinalizationComplete && missingPaymentRequestBlockerCount == 0;
        boolean paymentsSettled = invoiceFinalizationComplete && unpaidInvoiceCount == 0;
        boolean paymentHandoffsClosed = openHandoffCount == 0;
        boolean notificationDeliveriesClosed = openNotificationCount == 0;
        boolean reconciliationBalanced = reconciliationBlockerCount == 0;
        int blockerCount = missingFinalInvoiceBlockerCount
                + missingPaymentRequestBlockerCount
                + unpaidInvoiceCount
                + openHandoffCount
                + openNotificationCount
                + reconciliationBlockerCount
                + truncationBlockerCount;
        boolean closeoutReady = invoiceFinalizationComplete
                && paymentRequestsComplete
                && paymentsSettled
                && paymentHandoffsClosed
                && notificationDeliveriesClosed
                && reconciliationBalanced
                && !sourceTruncated;
        String closeoutStatus = closeoutReady ? "RECONCILED" : "PENDING";
        return new ChargebackCloseoutSummaryResponse(
                "CHARGEBACK_CLOSEOUT_SUMMARY",
                normalizedBillingPeriod,
                closeoutStatus,
                closeoutStatus,
                closeoutCurrency(finalInvoices),
                window.from(),
                window.to(),
                drafts.size(),
                finalInvoices.size(),
                paymentRequestedCount,
                handoffs.size(),
                paidInvoiceCount,
                notifications.size(),
                adapterRetryCount,
                safeLimit,
                sourceTruncated,
                truncationBlockerCount,
                unpaidInvoiceCount,
                openHandoffCount,
                openNotificationCount,
                finalInvoiceTotalMinorUnits,
                paidInvoiceTotalMinorUnits,
                paymentRequestedTotalMinorUnits,
                reconciliationDifferenceMinorUnits,
                blockerCount,
                closeoutReady,
                invoiceFinalizationComplete,
                paymentRequestsComplete,
                paymentsSettled,
                paymentHandoffsClosed,
                notificationDeliveriesClosed,
                reconciliationBalanced,
                blockerCount,
                missingFinalInvoiceBlockerCount,
                missingPaymentRequestBlockerCount,
                unpaidInvoiceCount,
                openHandoffCount,
                openNotificationCount,
                reconciliationBlockerCount,
                false,
                false,
                false,
                OffsetDateTime.now(),
                "ADMIN-only bounded chargeback closeout snapshot for target billing evidence; truncated sources fail closed.",
                "Response contains typed counts, reduced totals, and booleans only; it does not expose customer payment data, provider payloads/responses, endpoint URLs, credentials, price tables, or invoice documents.",
                "Use this response as ChargebackCloseoutSnapshotJsonPath input for scripts/write-chargeback-closeout-evidence.ps1 after external evidence references have been reviewed."
        );
    }

    public ChargebackFinalInvoiceActionResponse requestFinalInvoicePayment(
            AuthenticatedUser actor,
            long invoiceId,
            String paymentRequestNote
    ) {
        ChargebackSupport.requireAdmin(actor, "Chargeback payment request requires ADMIN.");
        ChargebackFinalInvoiceRecord current = finalInvoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Chargeback final invoice not found."));
        if (!"FINALIZED".equals(current.status())) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Only FINALIZED invoices can request payment.");
        }
        String note = ChargebackSupport.normalizeSingleLine(
                paymentRequestNote,
                "payment note",
                "Manual chargeback payment workflow update.",
                512
        );
        ChargebackFinalInvoiceRecord updated = finalInvoiceRepository.updatePaymentRequest(
                invoiceId,
                "PAYMENT_REQUESTED",
                "REQUESTED",
                actor.loginId(),
                note
        );
        return new ChargebackFinalInvoiceActionResponse(
                "PAYMENT_REQUEST",
                "PAYMENT_REQUESTED",
                "REQUESTED",
                true,
                true,
                ChargebackSupport.finalInvoiceResponse(updated),
                OffsetDateTime.now(),
                "Payment request recorded for the final chargeback invoice."
        );
    }

    public ChargebackFinalInvoiceActionResponse recordFinalInvoicePayment(
            AuthenticatedUser actor,
            long invoiceId,
            String paymentReference,
            String paymentNote
    ) {
        ChargebackSupport.requireAdmin(actor, "Chargeback payment record requires ADMIN.");
        ChargebackFinalInvoiceRecord current = finalInvoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Chargeback final invoice not found."));
        if (!"PAYMENT_REQUESTED".equals(current.status())) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Only PAYMENT_REQUESTED invoices can be marked paid.");
        }
        ChargebackFinalInvoiceRecord updated = finalInvoiceRepository.updatePaymentRecord(
                invoiceId,
                "PAID",
                "PAID",
                actor.loginId(),
                normalizePaymentReference(paymentReference),
                ChargebackSupport.normalizeSingleLine(paymentNote, "payment note", "Manual chargeback payment workflow update.", 512)
        );
        return new ChargebackFinalInvoiceActionResponse(
                "PAYMENT_RECORD",
                "PAID",
                "PAID",
                true,
                true,
                ChargebackSupport.finalInvoiceResponse(updated),
                OffsetDateTime.now(),
                "Payment record attached to the final chargeback invoice."
        );
    }

    private static ChargebackInvoiceDraftRecord invoiceDraftRecord(
            ChargebackPreviewResponse preview,
            ChargebackOrganizationPreviewResponse organization,
            String requestedBy,
            String reason,
            OffsetDateTime now
    ) {
        BigDecimal trafficCost = ChargebackSupport.money(organization.ingressCost()
                .add(organization.egressCost())
                .add(organization.internalCost()));
        return new ChargebackInvoiceDraftRecord(
                null,
                ChargebackSupport.draftInvoiceNumber(preview, organization),
                "DRAFT_REVIEW",
                organization.organizationId(),
                organization.organizationName(),
                preview.currency(),
                preview.from(),
                preview.to(),
                preview.generatedAt(),
                preview.eventScanLimit(),
                ChargebackSupport.money(preview.rates().storageGbMonthRate()),
                ChargebackSupport.money(preview.rates().ingressGbRate()),
                ChargebackSupport.money(preview.rates().egressGbRate()),
                ChargebackSupport.money(preview.rates().internalGbRate()),
                ChargebackSupport.money(preview.rates().operationThousandRate()),
                organization.bucketCount(),
                organization.objectCount(),
                organization.usedBytes(),
                ChargebackSupport.money(organization.projectedStorageCost()),
                trafficCost,
                ChargebackSupport.money(organization.operationCost()),
                ChargebackSupport.money(organization.estimatedTotalCost()),
                requestedBy,
                null,
                reason,
                null,
                now,
                now,
                null,
                "Internal review only - not a final legal invoice or payment request."
        );
    }

    private static ChargebackFinalInvoiceRecord finalInvoiceRecord(
            ChargebackInvoiceDraftRecord draft,
            String finalizedBy,
            String finalizationNote,
            OffsetDateTime now
    ) {
        return new ChargebackFinalInvoiceRecord(
                null,
                draft.id() == null ? 0L : draft.id(),
                finalInvoiceNumber(draft),
                "FINALIZED",
                "NOT_REQUESTED",
                draft.organizationId(),
                draft.organizationName(),
                draft.currency(),
                draft.from(),
                draft.to(),
                draft.previewGeneratedAt(),
                draft.eventScanLimit(),
                ChargebackSupport.money(draft.storageGbMonthRate()),
                ChargebackSupport.money(draft.ingressGbRate()),
                ChargebackSupport.money(draft.egressGbRate()),
                ChargebackSupport.money(draft.internalGbRate()),
                ChargebackSupport.money(draft.operationThousandRate()),
                draft.bucketCount(),
                draft.objectCount(),
                draft.usedBytes(),
                ChargebackSupport.money(draft.storageCost()),
                ChargebackSupport.money(draft.trafficCost()),
                ChargebackSupport.money(draft.operationCost()),
                ChargebackSupport.money(draft.estimatedTotalCost()),
                draft.requestedBy(),
                draft.approvedBy(),
                finalizedBy,
                null,
                null,
                draft.reason(),
                draft.approvalNote(),
                finalizationNote,
                null,
                null,
                now,
                now,
                draft.approvedAt(),
                now,
                null,
                null,
                "Final legal chargeback invoice created; payment request is not sent until explicitly requested."
        );
    }

    private static String finalInvoiceNumber(ChargebackInvoiceDraftRecord draft) {
        String source = draft.invoiceNumber() == null || draft.invoiceNumber().isBlank()
                ? "OSMU-DRAFT-" + (draft.id() == null ? "0" : draft.id())
                : draft.invoiceNumber();
        return source.startsWith("OSMU-DRAFT-")
                ? "OSMU-FINAL-" + source.substring("OSMU-DRAFT-".length())
                : "OSMU-FINAL-" + source;
    }

    private static String normalizeInvoiceStatusFilter(String value) {
        if (value == null || value.isBlank()) {
            return "";
        }
        String status = value.trim().toUpperCase(Locale.ROOT);
        if (!List.of("DRAFT_REVIEW", "APPROVED_INTERNAL").contains(status)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "status must be DRAFT_REVIEW or APPROVED_INTERNAL.");
        }
        return status;
    }

    private static String normalizeFinalInvoiceStatusFilter(String value) {
        if (value == null || value.isBlank()) {
            return "";
        }
        String status = value.trim().toUpperCase(Locale.ROOT);
        if (!List.of("FINALIZED", "PAYMENT_REQUESTED", "PAID").contains(status)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "status must be FINALIZED, PAYMENT_REQUESTED, or PAID.");
        }
        return status;
    }

    private static String normalizeCloseoutBillingPeriod(String value) {
        if (value == null || value.isBlank()) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "billingPeriod is required for chargeback closeout summary.");
        }
        return ChargebackSupport.normalizeSingleLine(value, "billingPeriod", "", 64);
    }

    private static String normalizePaymentReference(String value) {
        if (value == null || value.isBlank()) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "paymentReference is required.");
        }
        return ChargebackSupport.normalizeSingleLine(value, "paymentReference", "", 512);
    }

    private static <T> List<T> bounded(List<T> records, int limit) {
        return records.size() <= limit ? records : List.copyOf(records.subList(0, limit));
    }

    private static int normalizeCloseoutLimit(int limit) {
        return limit <= 0 ? 500 : Math.min(limit, 1000);
    }

    private static CloseoutWindow closeoutWindow(String billingPeriod, OffsetDateTime from, OffsetDateTime to) {
        ChargebackSupport.validateWindow(from, to);
        if (from != null || to != null) {
            return new CloseoutWindow(from, to);
        }
        if (!billingPeriod.matches("\\d{4}-\\d{2}")) {
            return new CloseoutWindow(null, null);
        }
        try {
            YearMonth month = YearMonth.parse(billingPeriod);
            OffsetDateTime start = month.atDay(1).atStartOfDay().atOffset(ZoneOffset.UTC);
            OffsetDateTime end = month.plusMonths(1).atDay(1).atStartOfDay().atOffset(ZoneOffset.UTC);
            return new CloseoutWindow(start, end);
        } catch (DateTimeParseException exception) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "billingPeriod must be yyyy-MM when from/to are omitted.");
        }
    }

    private static boolean isPaymentRequested(ChargebackFinalInvoiceRecord record) {
        return record.paymentRequestedAt() != null
                || "REQUESTED".equals(record.paymentStatus())
                || "PAID".equals(record.paymentStatus())
                || "PAYMENT_REQUESTED".equals(record.status())
                || "PAID".equals(record.status());
    }

    private static boolean isPaidInvoice(ChargebackFinalInvoiceRecord record) {
        return "PAID".equals(record.paymentStatus()) || "PAID".equals(record.status()) || record.paidAt() != null;
    }

    private static boolean hasAdapterRetryState(ChargebackPaymentProviderHandoffRecord record) {
        return record.attemptCount() > 0 || containsRetryState(record.status());
    }

    private static boolean hasAdapterRetryState(ChargebackAlertNotificationDeliveryRecord record) {
        return record.attemptCount() > 0 || containsRetryState(record.status());
    }

    private static boolean containsRetryState(String status) {
        return status != null && status.toUpperCase(Locale.ROOT).contains("RETRY");
    }

    private static String closeoutCurrency(List<ChargebackFinalInvoiceRecord> finalInvoices) {
        List<String> currencies = finalInvoices.stream()
                .map(ChargebackFinalInvoiceRecord::currency)
                .filter(value -> value != null && !value.isBlank())
                .map(value -> value.trim().toUpperCase(Locale.ROOT))
                .distinct()
                .toList();
        if (currencies.isEmpty()) {
            return "N/A";
        }
        return currencies.size() == 1 ? currencies.get(0) : "MIXED";
    }

    private record CloseoutWindow(OffsetDateTime from, OffsetDateTime to) {
    }
}
