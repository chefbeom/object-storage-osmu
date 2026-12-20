package com.example.osmu.admin;

import com.example.osmu.audit.AuditLogEntry;
import com.example.osmu.audit.AuditLogService;
import com.example.osmu.bucket.BucketService;
import com.example.osmu.bucket.BucketUsageSummary;
import com.example.osmu.common.api.ApiResponse;
import com.example.osmu.common.api.ListResponse;
import com.example.osmu.monitoring.DataFlowMonitoringResponse;
import com.example.osmu.monitoring.DataFlowMonitoringService;
import com.example.osmu.object.repository.ObjectShareLinkRepository;
import com.example.osmu.quota.QuotaPolicyResponse;
import com.example.osmu.quota.QuotaPolicyService;
import java.time.OffsetDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final BucketService bucketService;
    private final ObjectShareLinkRepository shareLinkRepository;
    private final QuotaPolicyService quotaPolicyService;
    private final AuditLogService auditLogService;
    private final DataFlowMonitoringService dataFlowMonitoringService;
    private final AdminOperationsReadinessService operationsReadinessService;
    private final AdminObjectLifecycleController objectLifecycleController;
    private final AdminSystemStatusService systemStatusService;

    public AdminController(
            BucketService bucketService,
            ObjectShareLinkRepository shareLinkRepository,
            QuotaPolicyService quotaPolicyService,
            AuditLogService auditLogService,
            DataFlowMonitoringService dataFlowMonitoringService,
            AdminOperationsReadinessService operationsReadinessService,
            AdminObjectLifecycleController objectLifecycleController,
            AdminSystemStatusService systemStatusService
    ) {
        this.bucketService = bucketService;
        this.shareLinkRepository = shareLinkRepository;
        this.quotaPolicyService = quotaPolicyService;
        this.auditLogService = auditLogService;
        this.dataFlowMonitoringService = dataFlowMonitoringService;
        this.operationsReadinessService = operationsReadinessService;
        this.objectLifecycleController = objectLifecycleController;
        this.systemStatusService = systemStatusService;
    }

    @GetMapping("/dashboard/summary")
    public ApiResponse<DashboardSummaryResponse> dashboardSummary() {
        UsageResponse usage = usageSnapshot();
        DashboardSystemStatusResponse system = systemStatusService.systemStatusSnapshot();
        BackupStatusResponse backup = systemStatusService.backupStatusSnapshot();
        ObjectRetentionStatusResponse retention = objectLifecycleController.retentionStatus();
        ObjectShareAnalyticsResponse shareAnalytics = shareAnalyticsSnapshot(10);
        DashboardQuotaSummaryResponse quota = quotaSummarySnapshot();
        DashboardReadinessResponse readiness = operationsReadinessService.readinessSnapshot(
                usage,
                system,
                backup,
                shareAnalytics,
                quota
        );
        DataFlowMonitoringResponse dataFlow = dataFlowMonitoringService.snapshot();
        ListResponse<AuditLogEntry> recentAuditLogs = auditLogService.list(
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                10
        );
        return ApiResponse.of(new DashboardSummaryResponse(
                usage,
                system,
                backup,
                retention,
                shareAnalytics,
                quota,
                readiness,
                dataFlow,
                recentAuditLogs,
                OffsetDateTime.now()
        ));
    }

    @GetMapping("/usage")
    public ApiResponse<UsageResponse> usage() {
        return ApiResponse.of(usageSnapshot());
    }

    @GetMapping("/dashboard/readiness")
    public ApiResponse<DashboardReadinessResponse> dashboardReadiness() {
        UsageResponse usage = usageSnapshot();
        DashboardSystemStatusResponse system = systemStatusService.systemStatusSnapshot();
        BackupStatusResponse backup = systemStatusService.backupStatusSnapshot();
        ObjectShareAnalyticsResponse shareAnalytics = shareAnalyticsSnapshot(10);
        DashboardQuotaSummaryResponse quota = quotaSummarySnapshot();
        return ApiResponse.of(operationsReadinessService.readinessSnapshot(
                usage,
                system,
                backup,
                shareAnalytics,
                quota
        ));
    }

    @GetMapping("/system/status")
    public ApiResponse<Map<String, String>> systemStatus() {
        DashboardSystemStatusResponse status = systemStatusService.systemStatusSnapshot();
        return ApiResponse.of(Map.of(
                "backend", status.backend(),
                "database", status.database(),
                "storage", status.storage(),
                "accessKeyProvisioner", status.accessKeyProvisioner(),
                "metadataEngine", status.metadataEngine(),
                "storageEngine", status.storageEngine()
        ));
    }

    @GetMapping("/storage/backend-status")
    public ApiResponse<StorageBackendStatusResponse> storageBackendStatus() {
        return ApiResponse.of(systemStatusService.storageBackendStatusSnapshot());
    }

    private UsageResponse usageSnapshot() {
        BucketUsageSummary bucketUsage = bucketService.usageSummary();
        long quotaBytes = bucketUsage.totalQuotaBytes();
        long usedBytes = bucketUsage.totalUsedBytes();
        return new UsageResponse(
                quotaBytes,
                usedBytes,
                Math.max(0L, quotaBytes - usedBytes),
                bucketUsage.bucketCount(),
                bucketUsage.totalObjectCount()
        );
    }

    private ObjectShareAnalyticsResponse shareAnalyticsSnapshot(int limit) {
        return ObjectShareAnalyticsResponse.of(shareLinkRepository.analytics("", "", limit));
    }

    private DashboardQuotaSummaryResponse quotaSummarySnapshot() {
        List<QuotaPolicyResponse> policies = quotaPolicyService.listAllForDashboardSummary();
        List<QuotaPolicyResponse> topPolicies = policies.stream()
                .sorted(Comparator.comparingDouble(this::quotaUsageRatio).reversed()
                        .thenComparingLong(QuotaPolicyResponse::remainingBytes))
                .limit(5)
                .toList();
        return new DashboardQuotaSummaryResponse(
                policies.size(),
                policies.stream().filter(this::isQuotaWarning).count(),
                policies.stream().filter(this::isQuotaExhausted).count(),
                policies.stream().mapToLong(QuotaPolicyResponse::quotaBytes).sum(),
                policies.stream().mapToLong(QuotaPolicyResponse::usedBytes).sum(),
                policies.stream().mapToLong(QuotaPolicyResponse::remainingBytes).sum(),
                topPolicies
        );
    }

    private boolean isQuotaWarning(QuotaPolicyResponse policy) {
        return policy.quotaBytes() > 0
                && !isQuotaExhausted(policy)
                && policy.usedBytes() * 100.0 / policy.quotaBytes() >= 80.0;
    }

    private boolean isQuotaExhausted(QuotaPolicyResponse policy) {
        return policy.quotaBytes() > 0 && policy.remainingBytes() <= 0;
    }

    private double quotaUsageRatio(QuotaPolicyResponse policy) {
        if (policy.quotaBytes() <= 0) {
            return 0.0;
        }
        return (double) policy.usedBytes() / (double) policy.quotaBytes();
    }
}
