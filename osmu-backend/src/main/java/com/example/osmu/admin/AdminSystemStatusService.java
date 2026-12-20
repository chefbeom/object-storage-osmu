package com.example.osmu.admin;

import com.example.osmu.accesskey.S3AccessPolicyProvisioner;
import com.example.osmu.accesskey.repository.AccessKeyRepository;
import com.example.osmu.admin.repository.BackupRestoreDrillEvidenceRepository;
import com.example.osmu.audit.repository.AuditLogRepository;
import com.example.osmu.auth.repository.RefreshTokenRepository;
import com.example.osmu.bucket.BucketService;
import com.example.osmu.bucket.BucketUsageSummary;
import com.example.osmu.bucket.repository.BucketRepository;
import com.example.osmu.dashboard.repository.DashboardLayoutRepository;
import com.example.osmu.object.ObjectSharePolicyService;
import com.example.osmu.object.repository.ObjectLifecycleRuleRepository;
import com.example.osmu.object.repository.ObjectMetadataRepository;
import com.example.osmu.object.repository.ObjectRetentionPolicyRepository;
import com.example.osmu.object.repository.ObjectShareLinkRepository;
import com.example.osmu.object.repository.ObjectVersionRepository;
import com.example.osmu.object.repository.PresignedUploadSessionRepository;
import com.example.osmu.organization.repository.OrganizationRepository;
import com.example.osmu.storage.ObjectStorageAdapter;
import com.example.osmu.user.repository.UserRepository;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Aggregates database, object storage, backup drill, and storage backend health snapshots for admin status endpoints.
 */
@Service
public class AdminSystemStatusService {

    private final BucketService bucketService;
    private final BucketRepository bucketRepository;
    private final UserRepository userRepository;
    private final DashboardLayoutRepository dashboardLayoutRepository;
    private final OrganizationRepository organizationRepository;
    private final AuditLogRepository auditLogRepository;
    private final BackupRestoreDrillEvidenceRepository restoreDrillEvidenceRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final AccessKeyRepository accessKeyRepository;
    private final ObjectMetadataRepository objectMetadataRepository;
    private final ObjectLifecycleRuleRepository lifecycleRuleRepository;
    private final ObjectRetentionPolicyRepository retentionPolicyRepository;
    private final ObjectVersionRepository objectVersionRepository;
    private final PresignedUploadSessionRepository uploadSessionRepository;
    private final ObjectShareLinkRepository shareLinkRepository;
    private final ObjectSharePolicyService sharePolicyService;
    private final S3AccessPolicyProvisioner policyProvisioner;
    private final ObjectStorageAdapter storageAdapter;
    private final StorageBackendMetricsProvider storageBackendMetricsProvider;
    private final AdminOperationsReadinessService operationsReadinessService;
    private final String storageMode;
    private final String metadataMode;
    private final boolean restoreDrillExecuted;
    private final String lastBackupAt;
    private final String lastRestoreDrillAt;

    public AdminSystemStatusService(
            BucketService bucketService,
            BucketRepository bucketRepository,
            UserRepository userRepository,
            DashboardLayoutRepository dashboardLayoutRepository,
            OrganizationRepository organizationRepository,
            AuditLogRepository auditLogRepository,
            BackupRestoreDrillEvidenceRepository restoreDrillEvidenceRepository,
            RefreshTokenRepository refreshTokenRepository,
            AccessKeyRepository accessKeyRepository,
            ObjectMetadataRepository objectMetadataRepository,
            ObjectLifecycleRuleRepository lifecycleRuleRepository,
            ObjectRetentionPolicyRepository retentionPolicyRepository,
            ObjectVersionRepository objectVersionRepository,
            PresignedUploadSessionRepository uploadSessionRepository,
            ObjectShareLinkRepository shareLinkRepository,
            ObjectSharePolicyService sharePolicyService,
            S3AccessPolicyProvisioner policyProvisioner,
            ObjectStorageAdapter storageAdapter,
            StorageBackendMetricsProvider storageBackendMetricsProvider,
            AdminOperationsReadinessService operationsReadinessService,
            @Value("${osmu.storage.mode:in-memory}") String storageMode,
            @Value("${osmu.metadata.mode:in-memory}") String metadataMode,
            @Value("${osmu.backup.restore-drill-executed:false}") boolean restoreDrillExecuted,
            @Value("${osmu.backup.last-backup-at:}") String lastBackupAt,
            @Value("${osmu.backup.last-restore-drill-at:}") String lastRestoreDrillAt
    ) {
        this.bucketService = bucketService;
        this.bucketRepository = bucketRepository;
        this.userRepository = userRepository;
        this.dashboardLayoutRepository = dashboardLayoutRepository;
        this.organizationRepository = organizationRepository;
        this.auditLogRepository = auditLogRepository;
        this.restoreDrillEvidenceRepository = restoreDrillEvidenceRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.accessKeyRepository = accessKeyRepository;
        this.objectMetadataRepository = objectMetadataRepository;
        this.lifecycleRuleRepository = lifecycleRuleRepository;
        this.retentionPolicyRepository = retentionPolicyRepository;
        this.objectVersionRepository = objectVersionRepository;
        this.uploadSessionRepository = uploadSessionRepository;
        this.shareLinkRepository = shareLinkRepository;
        this.sharePolicyService = sharePolicyService;
        this.policyProvisioner = policyProvisioner;
        this.storageAdapter = storageAdapter;
        this.storageBackendMetricsProvider = storageBackendMetricsProvider;
        this.operationsReadinessService = operationsReadinessService;
        this.storageMode = storageMode;
        this.metadataMode = metadataMode;
        this.restoreDrillExecuted = restoreDrillExecuted;
        this.lastBackupAt = blankToNull(lastBackupAt);
        this.lastRestoreDrillAt = blankToNull(lastRestoreDrillAt);
    }

    public DashboardSystemStatusResponse systemStatusSnapshot() {
        return new DashboardSystemStatusResponse(
                "UP",
                allMetadataRepositoriesHealthy() ? "UP" : "DOWN",
                storageAdapter.isHealthy() ? "UP" : "DOWN",
                policyProvisioner.isHealthy() ? "UP" : "DOWN",
                mode(metadataMode),
                mode(storageMode)
        );
    }

    public BackupStatusResponse backupStatusSnapshot() {
        boolean databaseHealthy = allMetadataRepositoriesHealthy() && policyProvisioner.isHealthy();
        boolean storageHealthy = storageAdapter.isHealthy();
        String normalizedMetadataMode = mode(metadataMode);
        String normalizedStorageMode = mode(storageMode);
        List<String> pendingGates = new ArrayList<>();
        if (!"mariadb".equals(normalizedMetadataMode)) {
            pendingGates.add("MariaDB metadata mode is not enabled.");
        }
        if (!"minio".equals(normalizedStorageMode)) {
            pendingGates.add("MinIO object storage mode is not enabled.");
        }
        BackupRestoreDrillEvidenceResponse latestSuccessfulDrill = latestRestoreDrillEvidence("SUCCESS");
        BackupRestoreDrillEvidenceResponse latestAnyDrill = latestRestoreDrillEvidence(null);
        boolean successfulRestoreDrillExecuted = restoreDrillExecuted || latestSuccessfulDrill != null;
        String effectiveLastRestoreDrillAt = lastRestoreDrillAt;
        if (effectiveLastRestoreDrillAt == null && latestSuccessfulDrill != null) {
            effectiveLastRestoreDrillAt = latestSuccessfulDrill.recordedAt();
        }
        if (effectiveLastRestoreDrillAt == null && latestAnyDrill != null) {
            effectiveLastRestoreDrillAt = latestAnyDrill.recordedAt();
        }
        if (!successfulRestoreDrillExecuted) {
            pendingGates.add("Successful restore drill evidence has not been recorded.");
        }
        return new BackupStatusResponse(
                pendingGates.isEmpty() && databaseHealthy && storageHealthy ? "READY" : "DRILL_PENDING",
                normalizedMetadataMode,
                normalizedStorageMode,
                databaseHealthy,
                storageHealthy,
                "24h",
                "4h",
                true,
                successfulRestoreDrillExecuted,
                lastBackupAt,
                effectiveLastRestoreDrillAt,
                latestSuccessfulDrill == null ? latestAnyDrill : latestSuccessfulDrill,
                List.copyOf(pendingGates)
        );
    }

    public StorageBackendStatusResponse storageBackendStatusSnapshot() {
        String normalizedStorageMode = mode(storageMode);
        String normalizedMetadataMode = mode(metadataMode);
        boolean storageHealthy = storageAdapter.isHealthy();
        boolean accessKeyProvisionerHealthy = policyProvisioner.isHealthy();
        BucketUsageSummary bucketUsage = bucketService.usageSummary();
        long quotaBytes = bucketUsage.totalQuotaBytes();
        long usedBytes = bucketUsage.totalUsedBytes();
        long bucketCount = bucketUsage.bucketCount();
        long objectCount = bucketUsage.totalObjectCount();
        StorageBackendMetricsSnapshot directMetrics = storageBackendMetricsProvider.snapshot();
        boolean directMetricsReady = directMetrics.ready();
        boolean minioMode = "minio".equals(normalizedStorageMode);
        DashboardStorageBackendTelemetryEvidenceResponse telemetry =
                operationsReadinessService.storageBackendTelemetryEvidenceSnapshot();
        boolean telemetryCapacityReady = minioMode
                && "passed".equalsIgnoreCase(telemetry.result())
                && telemetry.capacityKnown()
                && telemetry.totalBytes() > 0L;
        long effectiveQuotaBytes = directMetricsReady
                ? directMetrics.totalBytes()
                : telemetryCapacityReady ? telemetry.totalBytes() : quotaBytes;
        long effectiveRemainingBytes = directMetricsReady
                ? directMetrics.freeBytes()
                : telemetryCapacityReady ? telemetry.freeBytes() : Math.max(0L, quotaBytes - usedBytes);
        long effectiveUsedBytes = directMetricsReady
                ? Math.max(0L, directMetrics.totalBytes() - directMetrics.freeBytes())
                : telemetryCapacityReady ? telemetry.usedBytes() : usedBytes;
        String capacitySource = directMetricsReady
                ? directMetrics.source()
                : telemetryCapacityReady ? "storage_backend_telemetry_evidence" : "bucket_metadata_usage";
        List<String> pendingGates = new ArrayList<>();
        if (!storageHealthy) {
            pendingGates.add("Object storage health check is DOWN.");
        }
        if (!accessKeyProvisionerHealthy) {
            pendingGates.add("Access key policy provisioner health check is DOWN.");
        }
        if (!minioMode) {
            pendingGates.add("MinIO object storage mode is not enabled.");
        } else if (!directMetrics.ready() && !telemetryCapacityReady) {
            pendingGates.add("Direct MinIO capacity metrics are not ready: " + directMetrics.detail());
        }
        String readiness;
        if (!storageHealthy) {
            readiness = "UNHEALTHY";
        } else if (!minioMode) {
            readiness = "DEMO_ONLY";
        } else if (!accessKeyProvisionerHealthy) {
            readiness = "PROVISIONER_ATTENTION";
        } else if (directMetricsReady) {
            readiness = "DIRECT_METRICS_READY";
        } else if (telemetryCapacityReady) {
            readiness = "TELEMETRY_EVIDENCE_READY";
        } else {
            readiness = "METADATA_USAGE_READY";
        }
        return new StorageBackendStatusResponse(
                normalizedStorageMode,
                normalizedMetadataMode,
                storageHealthy,
                accessKeyProvisionerHealthy,
                bucketCount,
                objectCount,
                effectiveUsedBytes,
                effectiveQuotaBytes,
                effectiveRemainingBytes,
                directMetrics.totalBytes(),
                directMetrics.freeBytes(),
                capacitySource,
                directMetricsReady,
                directMetricsReady && "minio_prometheus_metrics".equals(directMetrics.source()),
                directMetrics.status(),
                directMetrics.source(),
                directMetrics.detail(),
                directMetrics.metricNames(),
                readiness,
                List.copyOf(pendingGates),
                OffsetDateTime.now(),
                directMetricsReady
                        ? "OSMU storage backend status uses direct MinIO capacity metrics with metadata counts for buckets and objects."
                        : telemetryCapacityReady
                        ? "OSMU storage backend status uses the latest passed MinIO admin info telemetry evidence for capacity with metadata counts for buckets and objects."
                        : "OSMU storage backend status uses bucket metadata usage and health probes until direct MinIO capacity metrics or storage backend telemetry evidence are ready."
        );
    }

    private boolean allMetadataRepositoriesHealthy() {
        return bucketRepository.isHealthy()
                && userRepository.isHealthy()
                && dashboardLayoutRepository.isHealthy()
                && organizationRepository.isHealthy()
                && auditLogRepository.isHealthy()
                && restoreDrillEvidenceRepository.isHealthy()
                && refreshTokenRepository.isHealthy()
                && accessKeyRepository.isHealthy()
                && objectMetadataRepository.isHealthy()
                && lifecycleRuleRepository.isHealthy()
                && retentionPolicyRepository.isHealthy()
                && objectVersionRepository.isHealthy()
                && uploadSessionRepository.isHealthy()
                && shareLinkRepository.isHealthy()
                && sharePolicyService.isHealthy();
    }

    private BackupRestoreDrillEvidenceResponse latestRestoreDrillEvidence(String result) {
        return restoreDrillEvidenceRepository.findLatestByResult(result).orElse(null);
    }

    private String mode(String value) {
        return value == null || value.isBlank() ? "in-memory" : value.trim().toLowerCase(Locale.ROOT);
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
