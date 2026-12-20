package com.example.osmu.admin;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * Orchestrates dashboard readiness checks and aggregates operations evidence snapshots.
 */
@Service
public class AdminOperationsReadinessService {

    private final ReadinessEvidenceFileReader reader;
    private final OperationsReadinessWorkflowEvidenceReader workflowReader;
    private final OperationsReadinessInfrastructureEvidenceReader infrastructureReader;
    private final OperationsReadinessSecurityCommercialEvidenceReader securityCommercialReader;

    public AdminOperationsReadinessService(
            ReadinessEvidenceFileReader reader,
            OperationsReadinessWorkflowEvidenceReader workflowReader,
            OperationsReadinessInfrastructureEvidenceReader infrastructureReader,
            OperationsReadinessSecurityCommercialEvidenceReader securityCommercialReader
    ) {
        this.reader = reader;
        this.workflowReader = workflowReader;
        this.infrastructureReader = infrastructureReader;
        this.securityCommercialReader = securityCommercialReader;
    }

    public DashboardReadinessResponse readinessSnapshot(
            UsageResponse usage,
            DashboardSystemStatusResponse system,
            BackupStatusResponse backup,
            ObjectShareAnalyticsResponse shareAnalytics,
            DashboardQuotaSummaryResponse quota
    ) {
        ArrayList<DashboardReadinessItemResponse> items = new ArrayList<>();
        reader.addBlockerIfNotUp(items, "SYSTEM", "BACKEND_DOWN", "Backend API", system.backend(), "dashboard", "status-list", "Backend check");
        reader.addBlockerIfNotUp(items, "SYSTEM", "DATABASE_DOWN", "Metadata database", system.database(), "dashboard", "status-list", "Database check");
        reader.addBlockerIfNotUp(items, "SYSTEM", "STORAGE_DOWN", "Object storage", system.storage(), "dashboard", "status-list", "Storage check");
        reader.addBlockerIfNotUp(items, "SECURITY", "ACCESS_KEY_PROVISIONER_DOWN", "Access key provisioner", system.accessKeyProvisioner(), "admin", "admin-access-keys", "Access key check");

        String metadataEngine = mode(system.metadataEngine());
        String storageEngine = mode(system.storageEngine());
        if (!"mariadb".equals(metadataEngine)) {
            reader.addReadinessItem(items, "WARNING", "RUNTIME", "METADATA_ENGINE", "MariaDB metadata mode is not enabled.", "dashboard", "dashboard-widget-runtime", "Runtime check");
        }
        if (!"minio".equals(storageEngine)) {
            reader.addReadinessItem(items, "WARNING", "RUNTIME", "STORAGE_ENGINE", "MinIO object storage mode is not enabled.", "dashboard", "dashboard-widget-runtime", "Runtime check");
        }
        backup.pendingGates().forEach(
                gate -> reader.addUniqueReadinessItem(items, "WARNING", "BACKUP", "BACKUP_GATE", gate, "dashboard", "backup-status-panel", "Backup check")
        );

        workflowReader.addLeadItems(items);
        infrastructureReader.addItems(items);
        securityCommercialReader.addItems(items);
        workflowReader.addTrailingItems(items);

        if (usage.bucketCount() == 0) {
            reader.addReadinessItem(items, "WARNING", "STORAGE", "NO_BUCKET", "No bucket exists for a demo workflow.", "storage", "storage-buckets", "Create bucket");
        }
        if (quota.exhaustedPolicyCount() > 0) {
            reader.addReadinessItem(items, "WARNING", "QUOTA", "QUOTA_EXHAUSTED", "%d quota policies are exhausted.".formatted(quota.exhaustedPolicyCount()), "admin", "admin-quota-policies", "Quota check");
        } else if (quota.warningPolicyCount() > 0) {
            reader.addReadinessItem(items, "WARNING", "QUOTA", "QUOTA_WARNING", "%d quota policies are near limit.".formatted(quota.warningPolicyCount()), "admin", "admin-quota-policies", "Quota check");
        }
        if (shareAnalytics.expiredLinks() > 0) {
            reader.addReadinessItem(items, "WARNING", "SHARING", "EXPIRED_SHARE_LINKS", "%d expired share links need cleanup.".formatted(shareAnalytics.expiredLinks()), "admin", "admin-object-share", "Share cleanup");
        }

        List<String> blockers = items.stream()
                .filter(item -> "BLOCKER".equals(item.severity()))
                .map(DashboardReadinessItemResponse::message)
                .toList();
        List<String> warnings = items.stream()
                .filter(item -> "WARNING".equals(item.severity()))
                .map(DashboardReadinessItemResponse::message)
                .toList();
        String status = !blockers.isEmpty()
                ? "ACTION_REQUIRED"
                : warnings.isEmpty() ? "READY" : "REVIEW";
        return new DashboardReadinessResponse(
                status,
                runtimeProfile(metadataEngine, storageEngine),
                blockers.size(),
                warnings.size(),
                List.copyOf(blockers),
                List.copyOf(warnings),
                readinessSeveritySummaries(items),
                readinessCategorySummaries(items),
                List.copyOf(items),
                workflowReader.operationsReadinessSummarySnapshot(),
                workflowReader.operationsEvidencePlanSnapshot(),
                workflowReader.operationsEvidenceInvocationSnapshot(),
                workflowReader.operationsInvocationUnblockPlanSnapshot(),
                workflowReader.operationsDispatchPreflightSnapshot(),
                workflowReader.operationsWorkflowRunIdPlanSnapshot(),
                workflowReader.operationsArtifactCollectionPlanSnapshot(),
                workflowReader.operationsReadinessArtifactImportSnapshot(),
                workflowReader.operationsReadinessFinalizeSnapshot(),
                workflowReader.operationsHandoffPackageSnapshot(),
                infrastructureReader.storageExpansionFinalizeSnapshot(),
                infrastructureReader.kubernetesHaDrReadinessSnapshot(),
                infrastructureReader.kubernetesDrFinalizeSnapshot(),
                securityCommercialReader.iamRbacEvidenceSnapshot(),
                securityCommercialReader.securityEvidenceSnapshot(),
                securityCommercialReader.secretRotationEvidenceSnapshot(),
                securityCommercialReader.commercialIntegrationEvidenceSnapshot(),
                securityCommercialReader.commercialApprovalEvidenceSnapshot(),
                securityCommercialReader.enterpriseAuthSmokeEvidenceSnapshot(),
                securityCommercialReader.enterpriseAuthJitRollbackEvidenceSnapshot(),
                infrastructureReader.dataFlowStoragePlanSnapshot(),
                infrastructureReader.dataFlowQueryRetentionBudgetSnapshot(),
                infrastructureReader.dataFlowStorageTransitionRunbookSnapshot(),
                infrastructureReader.storageBackendTelemetryEvidenceSnapshot(),
                infrastructureReader.monitoringThresholdEvidenceSnapshot(),
                infrastructureReader.clusterNetworkAccessReviewEvidenceSnapshot(),
                infrastructureReader.helmValuesHardeningEvidenceSnapshot(),
                securityCommercialReader.supportEscalationHandoffEvidenceSnapshot(),
                infrastructureReader.minioBucketCorsVerificationSnapshot(),
                workflowReader.operationsEvidenceHandoffSnapshot(),
                workflowReader.operationsReadinessConvergenceSnapshot(),
                workflowReader.kubernetesOperationsReportSyncSnapshot(),
                OffsetDateTime.now()
        );
    }

    public DashboardStorageBackendTelemetryEvidenceResponse storageBackendTelemetryEvidenceSnapshot() {
        return infrastructureReader.storageBackendTelemetryEvidenceSnapshot();
    }

    private String mode(String value) {
        return value == null || value.isBlank() ? "in-memory" : value.trim().toLowerCase(Locale.ROOT);
    }

    private List<DashboardReadinessCategoryResponse> readinessCategorySummaries(List<DashboardReadinessItemResponse> items) {
        Map<String, List<DashboardReadinessItemResponse>> grouped = items.stream()
                .collect(Collectors.groupingBy(
                        item -> item.category() == null || item.category().isBlank() ? "GENERAL" : item.category(),
                        LinkedHashMap::new,
                        Collectors.toList()
                ));
        return grouped.entrySet().stream()
                .map(entry -> new DashboardReadinessCategoryResponse(
                        entry.getKey(),
                        entry.getValue().size(),
                        (int) entry.getValue().stream().filter(item -> "BLOCKER".equals(item.severity())).count(),
                        (int) entry.getValue().stream().filter(item -> "WARNING".equals(item.severity())).count()
                ))
                .toList();
    }

    private List<DashboardReadinessSeverityResponse> readinessSeveritySummaries(List<DashboardReadinessItemResponse> items) {
        Map<String, List<DashboardReadinessItemResponse>> grouped = items.stream()
                .collect(Collectors.groupingBy(
                        item -> item.severity() == null || item.severity().isBlank() ? "UNKNOWN" : item.severity(),
                        LinkedHashMap::new,
                        Collectors.toList()
                ));
        return grouped.entrySet().stream()
                .map(entry -> new DashboardReadinessSeverityResponse(entry.getKey(), entry.getValue().size()))
                .toList();
    }

    private String runtimeProfile(String metadataEngine, String storageEngine) {
        if ("mariadb".equals(metadataEngine) && "minio".equals(storageEngine)) {
            return "MariaDB + MinIO";
        }
        if ("in-memory".equals(metadataEngine) || "in-memory".equals(storageEngine)) {
            return "Local demo runtime";
        }
        return "%s + %s".formatted(metadataEngine, storageEngine);
    }
}
