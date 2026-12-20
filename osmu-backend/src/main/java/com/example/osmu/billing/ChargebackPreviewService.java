package com.example.osmu.billing;

import com.example.osmu.auth.AuthenticatedUser;
import com.example.osmu.billing.repository.ChargebackFinalInvoiceRepository;
import com.example.osmu.billing.repository.ChargebackInvoiceDraftRepository;
import com.example.osmu.billing.repository.ChargebackNotificationDeliveryRepository;
import com.example.osmu.billing.repository.ChargebackPaymentProviderHandoffRepository;
import com.example.osmu.bucket.BucketRecord;
import com.example.osmu.bucket.repository.BucketRepository;
import com.example.osmu.common.error.ApiErrorCode;
import com.example.osmu.common.error.ApiException;
import com.example.osmu.monitoring.DataFlowDailyRollupPointResponse;
import com.example.osmu.monitoring.DataFlowEventFilter;
import com.example.osmu.monitoring.DataFlowEventRecord;
import com.example.osmu.monitoring.repository.DataFlowEventRepository;
import com.example.osmu.organization.OrganizationRecord;
import com.example.osmu.organization.repository.OrganizationRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Facade computing chargeback previews and daily rollups while delegating CSV, invoice, payment handoff, and alerts.
 */
@Service
public class ChargebackPreviewService {

    private static final BigDecimal BYTES_PER_GIB = BigDecimal.valueOf(1024L * 1024L * 1024L);
    private static final BigDecimal OPERATIONS_PER_THOUSAND = BigDecimal.valueOf(1000L);
    private static final int DEFAULT_DAILY_ROLLUP_DAYS = 30;
    private static final int MAX_DAILY_ROLLUP_DAYS = 366;
    private static final int DEFAULT_DAILY_ROLLUP_LIMIT = 200;
    private static final int MAX_DAILY_ROLLUP_LIMIT = 1000;

    private final OrganizationRepository organizationRepository;
    private final BucketRepository bucketRepository;
    private final DataFlowEventRepository dataFlowEventRepository;
    private final BillingPricingPolicyService pricingPolicyService;
    private final ChargebackCsvExporter csvExporter;
    private final ChargebackInvoiceLifecycleService invoiceLifecycleService;
    private final ChargebackPaymentHandoffService paymentHandoffService;
    private final ChargebackAlertNotificationService alertNotificationService;

    public ChargebackPreviewService(
            OrganizationRepository organizationRepository,
            BucketRepository bucketRepository,
            DataFlowEventRepository dataFlowEventRepository,
            BillingPricingPolicyService pricingPolicyService,
            ChargebackNotificationDeliveryRepository notificationDeliveryRepository,
            ChargebackInvoiceDraftRepository invoiceDraftRepository,
            ChargebackFinalInvoiceRepository finalInvoiceRepository,
            ChargebackPaymentProviderHandoffRepository paymentHandoffRepository,
            ChargebackNotificationDeliveryAdapter notificationDeliveryAdapter,
            ChargebackPaymentProviderAdapter paymentProviderAdapter
    ) {
        this(
                organizationRepository,
                bucketRepository,
                dataFlowEventRepository,
                pricingPolicyService,
                new ChargebackCsvExporter(),
                new ChargebackInvoiceLifecycleService(
                        invoiceDraftRepository,
                        finalInvoiceRepository,
                        paymentHandoffRepository,
                        notificationDeliveryRepository
                ),
                new ChargebackPaymentHandoffService(
                        finalInvoiceRepository,
                        paymentHandoffRepository,
                        paymentProviderAdapter
                ),
                new ChargebackAlertNotificationService(
                        notificationDeliveryRepository,
                        notificationDeliveryAdapter
                )
        );
    }

    @Autowired
    public ChargebackPreviewService(
            OrganizationRepository organizationRepository,
            BucketRepository bucketRepository,
            DataFlowEventRepository dataFlowEventRepository,
            BillingPricingPolicyService pricingPolicyService,
            ChargebackCsvExporter csvExporter,
            ChargebackInvoiceLifecycleService invoiceLifecycleService,
            ChargebackPaymentHandoffService paymentHandoffService,
            ChargebackAlertNotificationService alertNotificationService
    ) {
        this.organizationRepository = organizationRepository;
        this.bucketRepository = bucketRepository;
        this.dataFlowEventRepository = dataFlowEventRepository;
        this.pricingPolicyService = pricingPolicyService;
        this.csvExporter = csvExporter;
        this.invoiceLifecycleService = invoiceLifecycleService;
        this.paymentHandoffService = paymentHandoffService;
        this.alertNotificationService = alertNotificationService;
    }

    public ChargebackPreviewResponse preview(AuthenticatedUser actor, ChargebackPreviewRequest request) {
        ChargebackPreviewRequest safeRequest = request == null
                ? new ChargebackPreviewRequest(null, null, null, null, null, null, null, null, 0)
                : request;
        ChargebackSupport.validateWindow(safeRequest.from(), safeRequest.to());
        BillingPricingPolicy pricingPolicy = pricingPolicyService.current();
        ChargebackRateResponse rates = normalizeRates(safeRequest, pricingPolicy);
        String currency = BillingPricingPolicyService.normalizeCurrency(safeRequest.currency(), pricingPolicy.currency());
        int eventScanLimit = BillingPricingPolicyService.normalizeEventScanLimit(safeRequest.eventScanLimit(), pricingPolicy.eventScanLimit());
        List<OrganizationRecord> organizations = visibleOrganizations(actor);
        List<BucketRecord> buckets = organizationBuckets(organizations);

        Map<Long, OrganizationAccumulator> organizationAccumulators = new LinkedHashMap<>();
        for (OrganizationRecord organization : organizations) {
            organizationAccumulators.put(organization.id(), new OrganizationAccumulator(organization));
        }

        Map<String, Long> bucketOrganizationIds = new LinkedHashMap<>();
        for (BucketRecord bucket : buckets) {
            if (!"ORG".equals(bucket.ownerType())) {
                continue;
            }
            OrganizationAccumulator accumulator = organizationAccumulators.get(bucket.ownerId());
            if (accumulator == null) {
                continue;
            }
            bucketOrganizationIds.put(bucket.name(), bucket.ownerId());
            accumulator.recordBucket(bucket);
        }

        List<DataFlowEventRecord> events = dataFlowEventRepository.find(
                new DataFlowEventFilter(null, null, null, null, null, safeRequest.from(), safeRequest.to()),
                eventScanLimit
        );
        for (DataFlowEventRecord event : events) {
            Long organizationId = bucketOrganizationIds.get(event.bucketName());
            if (organizationId == null) {
                continue;
            }
            OrganizationAccumulator accumulator = organizationAccumulators.get(organizationId);
            if (accumulator != null) {
                accumulator.recordEvent(event);
            }
        }

        List<ChargebackOrganizationPreviewResponse> previews = organizationAccumulators.values().stream()
                .map(accumulator -> accumulator.snapshot(rates))
                .toList();

        Totals totals = new Totals();
        previews.forEach(totals::record);

        return new ChargebackPreviewResponse(
                currency,
                safeRequest.from(),
                safeRequest.to(),
                rates,
                eventScanLimit,
                events.size(),
                previews.size(),
                totals.bucketCount,
                totals.usedBytes,
                totals.ingressBytes,
                totals.egressBytes,
                totals.internalBytes,
                totals.billableOperationCount,
                totals.failedOperationCount,
                totals.cancelledOperationCount,
                ChargebackSupport.money(totals.estimatedTotalCost),
                previews,
                OffsetDateTime.now()
        );
    }

    public ChargebackDailyRollupResponse dailyRollup(
            AuthenticatedUser actor,
            ChargebackPreviewRequest request,
            Integer days,
            Integer limit,
            boolean materialized
    ) {
        ChargebackPreviewRequest safeRequest = request == null
                ? new ChargebackPreviewRequest(null, null, null, null, null, null, null, null, 0)
                : request;
        ChargebackSupport.validateWindow(safeRequest.from(), safeRequest.to());
        OffsetDateTime generatedAt = OffsetDateTime.now();
        int normalizedDays = normalizeDailyRollupDays(days);
        int normalizedLimit = normalizeDailyRollupLimit(limit);
        BillingPricingPolicy pricingPolicy = pricingPolicyService.current();
        ChargebackRateResponse rates = normalizeRates(safeRequest, pricingPolicy);
        String currency = BillingPricingPolicyService.normalizeCurrency(safeRequest.currency(), pricingPolicy.currency());

        List<OrganizationRecord> organizations = visibleOrganizations(actor);
        OrganizationUsageContext usageContext = organizationUsageContext(organizations);
        Map<Long, OrganizationUsageSnapshot> organizationUsage = usageContext.organizationUsage();
        Map<String, Long> bucketOrganizationIds = usageContext.bucketOrganizationIds();
        DataFlowEventFilter rollupFilter = chargebackRollupFilter(safeRequest, normalizedDays, generatedAt);
        List<DataFlowDailyRollupPointResponse> inputPoints = materialized
                ? dataFlowEventRepository.materializedDailyRollup(rollupFilter, normalizedLimit)
                : dataFlowEventRepository.dailyRollup(rollupFilter, normalizedLimit);

        Map<String, ChargebackDailyAccumulator> accumulators = new LinkedHashMap<>();
        int visibleInputPointCount = 0;
        for (DataFlowDailyRollupPointResponse point : inputPoints) {
            Long organizationId = bucketOrganizationIds.get(point.bucketName());
            if (organizationId == null) {
                continue;
            }
            OrganizationUsageSnapshot usage = organizationUsage.get(organizationId);
            if (usage == null) {
                continue;
            }
            visibleInputPointCount += 1;
            accumulators.computeIfAbsent(
                    point.day() + "|" + organizationId,
                    ignored -> new ChargebackDailyAccumulator(point.day(), usage)
            ).record(point);
        }

        List<ChargebackDailyRollupPointResponse> points = accumulators.values().stream()
                .map(accumulator -> accumulator.snapshot(rates))
                .sorted(Comparator
                        .comparing(ChargebackDailyRollupPointResponse::day, Comparator.reverseOrder())
                        .thenComparing(ChargebackDailyRollupPointResponse::estimatedTotalCost, Comparator.reverseOrder())
                        .thenComparing(ChargebackDailyRollupPointResponse::organizationName))
                .toList();
        BigDecimal totalEstimatedCost = points.stream()
                .map(ChargebackDailyRollupPointResponse::estimatedTotalCost)
                .reduce(ChargebackSupport.money(BigDecimal.ZERO), BigDecimal::add);

        return new ChargebackDailyRollupResponse(
                "CHARGEBACK_DAILY_ROLLUP",
                materialized ? "MATERIALIZED_DATA_FLOW_DAILY_ROLLUP" : "DATA_FLOW_DAILY_ROLLUP",
                "UTC_DAY",
                currency,
                normalizedDays,
                normalizedLimit,
                visibleInputPointCount,
                points.size(),
                ChargebackSupport.money(totalEstimatedCost),
                points,
                generatedAt,
                "ADMIN/ORG_ADMIN scoped chargeback trend from data-flow daily rollups; no raw object keys or provider responses are returned.",
                "Daily points apply the current organization bucket storage snapshot to each active rollup day and combine it with per-day ingress, egress, internal copy, and operation counts. This is OSMU chargeback planning, not AWS billing parity."
        );
    }

    public String exportCsv(AuthenticatedUser actor, ChargebackPreviewRequest request) {
        return csvExporter.exportPreviewCsv(preview(actor, request));
    }

    public String exportDailyRollupCsv(
            AuthenticatedUser actor,
            ChargebackPreviewRequest request,
            Integer days,
            Integer limit,
            boolean materialized
    ) {
        return csvExporter.exportDailyRollupCsv(dailyRollup(actor, request, days, limit, materialized));
    }

    public String exportInvoiceDraftCsv(AuthenticatedUser actor, ChargebackPreviewRequest request) {
        return csvExporter.exportInvoiceDraftCsv(preview(actor, request));
    }

    public ChargebackInvoiceDraftCreateResponse persistInvoiceDrafts(
            AuthenticatedUser actor,
            ChargebackPreviewRequest request,
            String reason
    ) {
        return invoiceLifecycleService.persistInvoiceDrafts(actor, preview(actor, request), reason);
    }

    public ChargebackInvoiceDraftListResponse invoiceDrafts(AuthenticatedUser actor, String status, int limit) {
        return invoiceLifecycleService.invoiceDrafts(actor, status, limit);
    }

    public ChargebackInvoiceDraftApprovalResponse approveInvoiceDraft(
            AuthenticatedUser actor,
            long invoiceId,
            String approvalNote
    ) {
        return invoiceLifecycleService.approveInvoiceDraft(actor, invoiceId, approvalNote);
    }

    public ChargebackFinalInvoiceActionResponse finalizeInvoiceDraft(
            AuthenticatedUser actor,
            long invoiceId,
            String finalizationNote
    ) {
        return invoiceLifecycleService.finalizeInvoiceDraft(actor, invoiceId, finalizationNote);
    }

    public ChargebackFinalInvoiceListResponse finalInvoices(AuthenticatedUser actor, String status, int limit) {
        return invoiceLifecycleService.finalInvoices(actor, status, limit);
    }

    public ChargebackCloseoutSummaryResponse closeoutSummary(
            AuthenticatedUser actor,
            String billingPeriod,
            OffsetDateTime from,
            OffsetDateTime to,
            int limit
    ) {
        return invoiceLifecycleService.closeoutSummary(actor, billingPeriod, from, to, limit);
    }

    public ChargebackFinalInvoiceActionResponse requestFinalInvoicePayment(
            AuthenticatedUser actor,
            long invoiceId,
            String paymentRequestNote
    ) {
        return invoiceLifecycleService.requestFinalInvoicePayment(actor, invoiceId, paymentRequestNote);
    }

    public ChargebackFinalInvoiceActionResponse recordFinalInvoicePayment(
            AuthenticatedUser actor,
            long invoiceId,
            String paymentReference,
            String paymentNote
    ) {
        return invoiceLifecycleService.recordFinalInvoicePayment(actor, invoiceId, paymentReference, paymentNote);
    }

    public ChargebackPaymentProviderHandoffPreviewResponse paymentProviderHandoffPreview(
            AuthenticatedUser actor,
            long invoiceId,
            String provider,
            String targetAccount
    ) {
        return paymentHandoffService.paymentProviderHandoffPreview(actor, invoiceId, provider, targetAccount);
    }

    public ChargebackPaymentProviderHandoffQueueResponse queuePaymentProviderHandoff(
            AuthenticatedUser actor,
            long invoiceId,
            String provider,
            String targetAccount,
            String reason
    ) {
        return paymentHandoffService.queuePaymentProviderHandoff(actor, invoiceId, provider, targetAccount, reason);
    }

    public ChargebackPaymentProviderHandoffListResponse paymentProviderHandoffs(
            AuthenticatedUser actor,
            String status,
            int limit
    ) {
        return paymentHandoffService.paymentProviderHandoffs(actor, status, limit);
    }

    public ChargebackPaymentProviderAdapterReadinessResponse paymentProviderAdapterReadiness(AuthenticatedUser actor) {
        return paymentHandoffService.paymentProviderAdapterReadiness(actor);
    }

    public ChargebackAlertResponse alerts(AuthenticatedUser actor, ChargebackPreviewRequest request) {
        return alertNotificationService.alerts(preview(actor, request), pricingPolicyService.current());
    }

    public ChargebackPaymentProviderHandoffAttemptResponse recordPaymentProviderHandoffAdapterResult(
            AuthenticatedUser actor,
            long handoffId,
            String result,
            Integer retryDelayMinutes,
            String lastError
    ) {
        return paymentHandoffService.recordPaymentProviderHandoffAdapterResult(
                actor,
                handoffId,
                result,
                retryDelayMinutes,
                lastError
        );
    }

    public ChargebackPaymentProviderHandoffAttemptResponse sendPaymentProviderHandoffAdapter(
            AuthenticatedUser actor,
            long handoffId,
            Integer retryDelayMinutes
    ) {
        return paymentHandoffService.sendPaymentProviderHandoffAdapter(actor, handoffId, retryDelayMinutes);
    }

    public ChargebackAlertNotificationPreviewResponse alertNotificationPreview(
            AuthenticatedUser actor,
            ChargebackPreviewRequest request,
            String notificationChannel,
            String notificationTarget
    ) {
        return alertNotificationService.alertNotificationPreview(
                alerts(actor, request),
                notificationChannel,
                notificationTarget
        );
    }

    public ChargebackAlertNotificationDispatchResponse queueAlertNotifications(
            AuthenticatedUser actor,
            ChargebackPreviewRequest request,
            String notificationChannel,
            String notificationTarget,
            String reason
    ) {
        return alertNotificationService.queueAlertNotifications(
                actor,
                alerts(actor, request),
                notificationChannel,
                notificationTarget,
                reason
        );
    }

    public ChargebackAlertNotificationOutboxResponse notificationOutbox(AuthenticatedUser actor, int limit) {
        return alertNotificationService.notificationOutbox(actor, limit);
    }

    public ChargebackAlertNotificationDeliveryAttemptResponse recordNotificationDeliveryAdapterResult(
            AuthenticatedUser actor,
            long deliveryId,
            String result,
            Integer retryDelayMinutes,
            String lastError
    ) {
        return alertNotificationService.recordNotificationDeliveryAdapterResult(
                actor,
                deliveryId,
                result,
                retryDelayMinutes,
                lastError
        );
    }

    public ChargebackAlertNotificationDeliveryAttemptResponse sendNotificationDeliveryAdapter(
            AuthenticatedUser actor,
            long deliveryId,
            Integer retryDelayMinutes
    ) {
        return alertNotificationService.sendNotificationDeliveryAdapter(actor, deliveryId, retryDelayMinutes);
    }

    private List<OrganizationRecord> visibleOrganizations(AuthenticatedUser actor) {
        if (actor == null) {
            throw new ApiException(ApiErrorCode.AUTHENTICATION_REQUIRED, "Authentication required.");
        }
        if (actor.isAdmin()) {
            return organizationRepository.findAll();
        }
        if (actor.isOrgAdmin() && actor.organizationId() != null) {
            OrganizationRecord organization = organizationRepository.findById(actor.organizationId())
                    .orElseThrow(() -> new ApiException(ApiErrorCode.AUTHORIZATION_FAILED, "Organization access denied."));
            return List.of(organization);
        }
        throw new ApiException(ApiErrorCode.AUTHORIZATION_FAILED, "Chargeback preview access denied.");
    }

    private List<BucketRecord> organizationBuckets(List<OrganizationRecord> organizations) {
        return bucketRepository.findByOwners(
                "ORG",
                organizations.stream().map(OrganizationRecord::id).toList()
        );
    }

    private OrganizationUsageContext organizationUsageContext(List<OrganizationRecord> organizations) {
        Map<Long, OrganizationUsageSnapshot> usage = new LinkedHashMap<>();
        for (OrganizationRecord organization : organizations) {
            usage.put(organization.id(), new OrganizationUsageSnapshot(organization));
        }
        Map<String, Long> bucketOrganizationIds = new LinkedHashMap<>();
        for (BucketRecord bucket : organizationBuckets(organizations)) {
            OrganizationUsageSnapshot snapshot = usage.get(bucket.ownerId());
            if (snapshot == null) {
                continue;
            }
            snapshot.recordBucket(bucket);
            bucketOrganizationIds.put(bucket.name(), bucket.ownerId());
        }
        return new OrganizationUsageContext(usage, bucketOrganizationIds);
    }

    private DataFlowEventFilter chargebackRollupFilter(
            ChargebackPreviewRequest request,
            int normalizedDays,
            OffsetDateTime generatedAt
    ) {
        OffsetDateTime from = request.from();
        if (from == null) {
            from = generatedAt.minusDays(normalizedDays - 1L)
                    .toLocalDate()
                    .atStartOfDay()
                    .atOffset(ZoneOffset.UTC);
        }
        return new DataFlowEventFilter(null, null, null, null, null, from, request.to());
    }

    private int normalizeDailyRollupDays(Integer days) {
        return days == null || days <= 0 ? DEFAULT_DAILY_ROLLUP_DAYS : Math.min(MAX_DAILY_ROLLUP_DAYS, days);
    }

    private int normalizeDailyRollupLimit(Integer limit) {
        return limit == null || limit <= 0 ? DEFAULT_DAILY_ROLLUP_LIMIT : Math.min(MAX_DAILY_ROLLUP_LIMIT, limit);
    }

    private ChargebackRateResponse normalizeRates(ChargebackPreviewRequest request, BillingPricingPolicy pricingPolicy) {
        return new ChargebackRateResponse(
                BillingPricingPolicyService.normalizeRate(request.storageGbMonthRate(), pricingPolicy.storageGbMonthRate(), "storageGbMonthRate"),
                BillingPricingPolicyService.normalizeRate(request.ingressGbRate(), pricingPolicy.ingressGbRate(), "ingressGbRate"),
                BillingPricingPolicyService.normalizeRate(request.egressGbRate(), pricingPolicy.egressGbRate(), "egressGbRate"),
                BillingPricingPolicyService.normalizeRate(request.internalGbRate(), pricingPolicy.internalGbRate(), "internalGbRate"),
                BillingPricingPolicyService.normalizeRate(request.operationThousandRate(), pricingPolicy.operationThousandRate(), "operationThousandRate")
        );
    }

    private static BigDecimal costForBytes(BigDecimal rate, long bytes) {
        if (bytes <= 0 || rate.compareTo(BigDecimal.ZERO) == 0) {
            return ChargebackSupport.money(BigDecimal.ZERO);
        }
        return ChargebackSupport.money(rate.multiply(BigDecimal.valueOf(bytes)).divide(BYTES_PER_GIB, 6, RoundingMode.HALF_UP));
    }

    private static BigDecimal costForOperations(BigDecimal rate, long count) {
        if (count <= 0 || rate.compareTo(BigDecimal.ZERO) == 0) {
            return ChargebackSupport.money(BigDecimal.ZERO);
        }
        return ChargebackSupport.money(rate.multiply(BigDecimal.valueOf(count)).divide(OPERATIONS_PER_THOUSAND, 6, RoundingMode.HALF_UP));
    }

    private static final class OrganizationAccumulator {
        private final OrganizationRecord organization;
        private long bucketCount;
        private long objectCount;
        private long usedBytes;
        private long ingressBytes;
        private long egressBytes;
        private long internalBytes;
        private long billableOperationCount;
        private long failedOperationCount;
        private long cancelledOperationCount;

        private OrganizationAccumulator(OrganizationRecord organization) {
            this.organization = organization;
        }

        private void recordBucket(BucketRecord bucket) {
            bucketCount += 1;
            objectCount += bucket.objectCount();
            usedBytes += Math.max(0L, bucket.usedBytes());
        }

        private void recordEvent(DataFlowEventRecord event) {
            if ("FAILED".equalsIgnoreCase(event.status()) || "FAILURE".equalsIgnoreCase(event.eventType())) {
                failedOperationCount += 1;
                return;
            }
            if ("CANCELLED".equalsIgnoreCase(event.status()) || "CANCEL".equalsIgnoreCase(event.eventType())) {
                cancelledOperationCount += 1;
                return;
            }
            if (!"SUCCESS".equalsIgnoreCase(event.status())) {
                return;
            }
            billableOperationCount += 1;
            long bytes = Math.max(0L, event.sizeBytes());
            String direction = event.direction() == null ? "" : event.direction().toUpperCase(Locale.ROOT);
            switch (direction) {
                case "INGRESS" -> ingressBytes += bytes;
                case "EGRESS" -> egressBytes += bytes;
                case "INTERNAL" -> internalBytes += bytes;
                default -> {
                }
            }
        }

        private ChargebackOrganizationPreviewResponse snapshot(ChargebackRateResponse rates) {
            BigDecimal projectedStorageCost = costForBytes(rates.storageGbMonthRate(), usedBytes);
            BigDecimal ingressCost = costForBytes(rates.ingressGbRate(), ingressBytes);
            BigDecimal egressCost = costForBytes(rates.egressGbRate(), egressBytes);
            BigDecimal internalCost = costForBytes(rates.internalGbRate(), internalBytes);
            BigDecimal operationCost = costForOperations(rates.operationThousandRate(), billableOperationCount);
            BigDecimal total = ChargebackSupport.money(projectedStorageCost
                    .add(ingressCost)
                    .add(egressCost)
                    .add(internalCost)
                    .add(operationCost));
            return new ChargebackOrganizationPreviewResponse(
                    organization.id(),
                    organization.name(),
                    bucketCount,
                    objectCount,
                    usedBytes,
                    ingressBytes,
                    egressBytes,
                    internalBytes,
                    billableOperationCount,
                    failedOperationCount,
                    cancelledOperationCount,
                    projectedStorageCost,
                    ingressCost,
                    egressCost,
                    internalCost,
                    operationCost,
                    total
            );
        }
    }

    private record OrganizationUsageContext(
            Map<Long, OrganizationUsageSnapshot> organizationUsage,
            Map<String, Long> bucketOrganizationIds
    ) {
    }

    private static final class OrganizationUsageSnapshot {
        private final OrganizationRecord organization;
        private long bucketCount;
        private long objectCount;
        private long usedBytes;

        private OrganizationUsageSnapshot(OrganizationRecord organization) {
            this.organization = organization;
        }

        private void recordBucket(BucketRecord bucket) {
            bucketCount += 1;
            objectCount += bucket.objectCount();
            usedBytes += Math.max(0L, bucket.usedBytes());
        }
    }

    private static final class ChargebackDailyAccumulator {
        private final LocalDate day;
        private final OrganizationUsageSnapshot usage;
        private long ingressBytes;
        private long egressBytes;
        private long internalBytes;
        private long billableOperationCount;
        private long failedOperationCount;
        private long cancelledOperationCount;

        private ChargebackDailyAccumulator(LocalDate day, OrganizationUsageSnapshot usage) {
            this.day = day;
            this.usage = usage;
        }

        private void record(DataFlowDailyRollupPointResponse point) {
            billableOperationCount += Math.max(0L, point.successCount());
            failedOperationCount += Math.max(0L, point.failureCount());
            cancelledOperationCount += Math.max(0L, point.cancelCount());
            ingressBytes += Math.max(0L, point.uploadedBytes());
            egressBytes += Math.max(0L, point.downloadedBytes());
            internalBytes += Math.max(0L, point.copiedBytes());
        }

        private ChargebackDailyRollupPointResponse snapshot(ChargebackRateResponse rates) {
            BigDecimal projectedStorageCost = costForBytes(rates.storageGbMonthRate(), usage.usedBytes);
            BigDecimal ingressCost = costForBytes(rates.ingressGbRate(), ingressBytes);
            BigDecimal egressCost = costForBytes(rates.egressGbRate(), egressBytes);
            BigDecimal internalCost = costForBytes(rates.internalGbRate(), internalBytes);
            BigDecimal operationCost = costForOperations(rates.operationThousandRate(), billableOperationCount);
            BigDecimal total = ChargebackSupport.money(projectedStorageCost
                    .add(ingressCost)
                    .add(egressCost)
                    .add(internalCost)
                    .add(operationCost));
            return new ChargebackDailyRollupPointResponse(
                    day,
                    usage.organization.id(),
                    usage.organization.name(),
                    usage.bucketCount,
                    usage.objectCount,
                    usage.usedBytes,
                    ingressBytes,
                    egressBytes,
                    internalBytes,
                    billableOperationCount,
                    failedOperationCount,
                    cancelledOperationCount,
                    projectedStorageCost,
                    ingressCost,
                    egressCost,
                    internalCost,
                    operationCost,
                    total
            );
        }
    }

    private static final class Totals {
        private long bucketCount;
        private long usedBytes;
        private long ingressBytes;
        private long egressBytes;
        private long internalBytes;
        private long billableOperationCount;
        private long failedOperationCount;
        private long cancelledOperationCount;
        private BigDecimal estimatedTotalCost = ChargebackSupport.money(BigDecimal.ZERO);

        private void record(ChargebackOrganizationPreviewResponse preview) {
            bucketCount += preview.bucketCount();
            usedBytes += preview.usedBytes();
            ingressBytes += preview.ingressBytes();
            egressBytes += preview.egressBytes();
            internalBytes += preview.internalBytes();
            billableOperationCount += preview.billableOperationCount();
            failedOperationCount += preview.failedOperationCount();
            cancelledOperationCount += preview.cancelledOperationCount();
            estimatedTotalCost = estimatedTotalCost.add(preview.estimatedTotalCost());
        }
    }
}
