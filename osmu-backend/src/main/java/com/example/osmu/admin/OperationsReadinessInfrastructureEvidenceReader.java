package com.example.osmu.admin;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Reads infrastructure readiness evidence: storage expansion, Kubernetes HA/DR, data-flow storage/retention/runbook,
 * storage backend telemetry, monitoring thresholds, network/Helm hardening, and MinIO bucket CORS verification.
 */
@Component
public class OperationsReadinessInfrastructureEvidenceReader {

    private final OperationsReadinessProperties properties;
    private final ReadinessEvidenceFileReader reader;

    public OperationsReadinessInfrastructureEvidenceReader(
            OperationsReadinessProperties properties,
            ReadinessEvidenceFileReader reader
    ) {
        this.properties = properties;
        this.reader = reader;
    }

    public void addItems(ArrayList<DashboardReadinessItemResponse> items) {
        addStorageExpansionFinalizeItem(items);
        addKubernetesHaDrReadinessItem(items);
        addKubernetesDrFinalizeItem(items);
        addDataFlowStoragePlanItem(items);
        addDataFlowQueryRetentionBudgetItem(items);
        addDataFlowStorageTransitionRunbookItem(items);
        addStorageBackendTelemetryEvidenceItem(items);
        addMonitoringThresholdEvidenceItem(items);
        addClusterNetworkAccessReviewEvidenceItem(items);
        addHelmValuesHardeningEvidenceItem(items);
        addMinioBucketCorsVerificationItem(items);
    }

    public DashboardStorageExpansionFinalizeResponse storageExpansionFinalizeSnapshot() {
        JsonNode report = reader.readOptionalJsonReport(properties.getStorageExpansionFinalizeReportPath());
        if (report == null) {
            return DashboardStorageExpansionFinalizeResponse.empty();
        }
        JsonNode backend = report.path("backend");
        JsonNode telemetry = report.path("storageBackendTelemetry");
        return new DashboardStorageExpansionFinalizeResponse(
                reader.jsonText(report, "result"),
                reader.jsonText(report, "generatedAt"),
                reader.jsonText(report, "startedAt"),
                reader.jsonText(report, "completedAt"),
                reader.jsonText(report, "namespace"),
                reader.jsonText(report, "tenantName"),
                reader.jsonText(report, "serviceAccount"),
                reader.jsonBoolean(report, "impersonateRunner"),
                reader.jsonBoolean(backend, "runDryRunRunner"),
                reader.jsonBoolean(backend, "runApply"),
                reader.jsonBoolean(backend, "confirmApply"),
                reader.jsonBoolean(telemetry, "runEvidence"),
                reader.jsonInt(report, "failedCount"),
                Map.copyOf(reader.jsonTextMap(report.path("evidence"))),
                reader.jsonTextList(report, "gaps"),
                operationsGateSteps(report.path("steps")),
                reader.jsonText(report, "secretPolicy")
        );
    }

    public DashboardKubernetesHaDrReadinessResponse kubernetesHaDrReadinessSnapshot() {
        JsonNode report = reader.readOptionalJsonReport(properties.getKubernetesHaDrReadinessReportPath());
        if (report == null) {
            return DashboardKubernetesHaDrReadinessResponse.empty();
        }
        return new DashboardKubernetesHaDrReadinessResponse(
                reader.jsonText(report, "result"),
                reader.jsonText(report, "generatedAt"),
                reader.jsonText(report, "namespace"),
                reader.jsonText(report, "kubectlPath"),
                reader.jsonText(report, "restoreManifestPath"),
                reader.jsonInt(report, "failureCount"),
                operationsGateChecks(report.path("checks"))
        );
    }

    public DashboardKubernetesDrFinalizeResponse kubernetesDrFinalizeSnapshot() {
        JsonNode report = reader.readOptionalJsonReport(properties.getKubernetesDrFinalizeReportPath());
        if (report == null) {
            return DashboardKubernetesDrFinalizeResponse.empty();
        }
        List<DashboardOperationsGateStepResponse> steps = operationsGateSteps(report.path("steps"));
        return new DashboardKubernetesDrFinalizeResponse(
                reader.jsonText(report, "result"),
                reader.jsonText(report, "status"),
                reader.jsonText(report, "generatedAt"),
                reader.jsonText(report, "startedAt"),
                reader.jsonText(report, "completedAt"),
                reader.jsonText(report, "sourceNamespace"),
                reader.jsonText(report, "restoreNamespace"),
                reader.jsonText(report, "backupTimestamp"),
                reader.jsonBoolean(report, "serverDryRunOnly"),
                reader.jsonBoolean(report, "confirmRestore"),
                reader.jsonBoolean(report, "runBackupDrill"),
                reader.jsonBoolean(report, "runRestoreSmoke"),
                reader.jsonBoolean(report, "writeEvidenceRequest"),
                reader.jsonBoolean(report, "submitEvidence"),
                reader.jsonBoolean(report, "runS3ClientSmoke"),
                (int) steps.stream().filter(step -> "failed".equalsIgnoreCase(step.result())).count(),
                reader.jsonTextList(report, "gaps"),
                operationsGateCommands(report.path("commands")),
                steps,
                reader.jsonText(report, "secretPolicy")
        );
    }

    public DashboardDataFlowStoragePlanResponse dataFlowStoragePlanSnapshot() {
        JsonNode planReport = reader.readOptionalJsonReport(properties.getDataFlowStoragePlanReportPath());
        return dataFlowStoragePlanSnapshotFromNode(planReport, true);
    }

    public DashboardDataFlowStoragePlanResponse dataFlowStoragePlanSnapshotFromNode(JsonNode planReport, boolean emptyWhenMissing) {
        if (planReport == null || planReport.isMissingNode() || planReport.isNull() || !planReport.isObject()) {
            return emptyWhenMissing ? DashboardDataFlowStoragePlanResponse.empty() : null;
        }
        ArrayList<DashboardDataFlowStoragePlanCheckResponse> checks = new ArrayList<>();
        JsonNode checkNodes = reader.firstArrayNode(planReport.path("checks"), planReport.path("topPendingChecks"));
        if (checkNodes.isArray()) {
            for (JsonNode check : checkNodes) {
                checks.add(new DashboardDataFlowStoragePlanCheckResponse(
                        reader.jsonText(check, "id"),
                        reader.jsonText(check, "title"),
                        reader.jsonText(check, "status"),
                        reader.jsonText(check, "detail"),
                        reader.jsonText(check, "nextAction")
                ));
            }
        }
        return new DashboardDataFlowStoragePlanResponse(
                reader.jsonText(planReport, "result"),
                reader.jsonText(planReport, "recordedAt"),
                reader.jsonText(planReport, "environmentName"),
                reader.jsonText(planReport, "targetCluster"),
                reader.firstNonBlank(reader.jsonText(planReport, "operator"), reader.jsonText(planReport, "operatorName")),
                reader.jsonText(planReport, "evidenceRef"),
                reader.jsonText(planReport, "candidateStore"),
                reader.jsonInt(planReport, "expectedPeakEventsPerDay"),
                reader.jsonInt(planReport, "expectedQueryWindowDays"),
                reader.jsonInt(planReport, "targetP95QueryLatencyMs"),
                reader.jsonInt(planReport, "eventRetentionDays"),
                reader.jsonInt(planReport, "dailyRollupRetentionDays"),
                reader.jsonInt(planReport, "monthlyRollupRetentionMonths"),
                reader.jsonInt(planReport, "checkCount"),
                reader.jsonInt(planReport, "passedCount"),
                reader.jsonInt(planReport, "pendingCount"),
                List.copyOf(checks),
                dataFlowStoragePlanCandidateDecisionSnapshot(planReport.path("candidateDecision")),
                dataFlowQueryPlanEvidenceSnapshot(planReport.path("queryPlanEvidence")),
                reader.jsonText(planReport, "scopePolicy")
        );
    }

    public DashboardDataFlowQueryRetentionBudgetResponse dataFlowQueryRetentionBudgetSnapshot() {
        JsonNode report = reader.readOptionalJsonReport(properties.getDataFlowQueryRetentionBudgetReportPath());
        return dataFlowQueryRetentionBudgetSnapshotFromNode(report, true);
    }

    public DashboardDataFlowQueryRetentionBudgetResponse dataFlowQueryRetentionBudgetSnapshotFromNode(
            JsonNode report,
            boolean emptyWhenMissing
    ) {
        if (report == null || report.isMissingNode() || report.isNull() || !report.isObject()) {
            return emptyWhenMissing ? DashboardDataFlowQueryRetentionBudgetResponse.empty() : null;
        }
        ArrayList<DashboardDataFlowQueryRetentionBudgetCheckResponse> checks = new ArrayList<>();
        JsonNode checkNodes = report.path("topFailedChecks");
        boolean explicitTopFailedChecks = checkNodes.isArray();
        if (!explicitTopFailedChecks) {
            checkNodes = report.path("checks");
        }
        if (checkNodes.isArray()) {
            for (JsonNode check : checkNodes) {
                boolean passed = reader.jsonBoolean(check, "passed") || "PASS".equalsIgnoreCase(reader.jsonText(check, "status"));
                if (passed && !explicitTopFailedChecks) {
                    continue;
                }
                checks.add(new DashboardDataFlowQueryRetentionBudgetCheckResponse(
                        reader.jsonText(check, "id"),
                        reader.jsonText(check, "name"),
                        reader.jsonText(check, "status"),
                        passed,
                        reader.jsonText(check, "detail")
                ));
            }
        }
        JsonNode planSnapshot = report.path("dataFlowStoragePlanSnapshot");
        JsonNode queryLatencyBudget = report.path("queryLatencyBudget");
        JsonNode retentionBudget = report.path("retentionBudget");
        JsonNode summary = report.path("summary");
        int targetP95 = Math.max(
                reader.jsonInt(queryLatencyBudget, "targetP95QueryLatencyMs"),
                Math.max(reader.jsonInt(report, "targetP95QueryLatencyMs"), reader.jsonInt(planSnapshot, "targetP95QueryLatencyMs"))
        );
        return new DashboardDataFlowQueryRetentionBudgetResponse(
                reader.jsonText(report, "result"),
                reader.jsonText(report, "generatedAt"),
                reader.jsonText(report, "environmentName"),
                reader.jsonText(report, "targetCluster"),
                reader.firstNonBlank(reader.jsonText(report, "operatorName"), reader.jsonText(report, "operator")),
                reader.jsonText(report, "evidenceRef"),
                reader.firstNonBlank(reader.jsonText(report, "storagePlanResult"), reader.jsonText(planSnapshot, "result")),
                reader.firstNonBlank(reader.jsonText(report, "candidateStore"), reader.jsonText(planSnapshot, "candidateStore")),
                targetP95,
                Math.max(reader.jsonInt(queryLatencyBudget, "observedP95QueryLatencyMs"), reader.jsonInt(report, "observedP95QueryLatencyMs")),
                Math.max(reader.jsonInt(queryLatencyBudget, "observedP99QueryLatencyMs"), reader.jsonInt(report, "observedP99QueryLatencyMs")),
                Math.max(reader.jsonInt(queryLatencyBudget, "querySampleCount"), reader.jsonInt(report, "querySampleCount")),
                Math.max(reader.jsonInt(queryLatencyBudget, "observedQueryWindowDays"), reader.jsonInt(report, "observedQueryWindowDays")),
                Math.max(reader.jsonInt(retentionBudget, "budgetSeconds"), reader.jsonInt(report, "retentionBudgetSeconds")),
                Math.max(reader.jsonInt(retentionBudget, "detailedRetentionObservedSeconds"), reader.jsonInt(report, "detailedRetentionObservedSeconds")),
                Math.max(reader.jsonInt(retentionBudget, "dailyRollupRetentionObservedSeconds"), reader.jsonInt(report, "dailyRollupRetentionObservedSeconds")),
                Math.max(reader.jsonInt(retentionBudget, "monthlyRollupRetentionObservedSeconds"), reader.jsonInt(report, "monthlyRollupRetentionObservedSeconds")),
                Math.max(reader.jsonInt(retentionBudget, "detailedRetentionDeletedRows"), reader.jsonInt(report, "detailedRetentionDeletedRows")),
                Math.max(reader.jsonInt(retentionBudget, "dailyRollupRetentionDeletedRows"), reader.jsonInt(report, "dailyRollupRetentionDeletedRows")),
                Math.max(reader.jsonInt(retentionBudget, "monthlyRollupRetentionDeletedRows"), reader.jsonInt(report, "monthlyRollupRetentionDeletedRows")),
                reader.jsonBoolean(queryLatencyBudget, "withinBudget") || reader.jsonBoolean(report, "queryLatencyWithinBudget"),
                reader.jsonBoolean(retentionBudget, "withinBudget") || reader.jsonBoolean(report, "retentionJobsWithinBudget"),
                Math.max(reader.jsonInt(report, "failureCount"), reader.jsonInt(summary, "failureCount")),
                Math.max(reader.jsonInt(report, "checkCount"), reader.jsonInt(summary, "checkCount")),
                Map.copyOf(reader.jsonBooleanMap(report.path("confirmations"))),
                List.copyOf(checks),
                reader.jsonText(report, "scopePolicy")
        );
    }

    public DashboardDataFlowStorageTransitionRunbookResponse dataFlowStorageTransitionRunbookSnapshot() {
        JsonNode report = reader.readOptionalJsonReport(properties.getDataFlowStorageTransitionRunbookReportPath());
        return dataFlowStorageTransitionRunbookSnapshotFromNode(report, true);
    }

    public DashboardDataFlowStorageTransitionRunbookResponse dataFlowStorageTransitionRunbookSnapshotFromNode(
            JsonNode snapshot,
            boolean emptyWhenMissing
    ) {
        if (snapshot == null || snapshot.isMissingNode() || snapshot.isNull() || !snapshot.isObject()) {
            return emptyWhenMissing ? DashboardDataFlowStorageTransitionRunbookResponse.empty() : null;
        }
        ArrayList<DashboardDataFlowStorageTransitionRunbookCheckResponse> checks = new ArrayList<>();
        JsonNode checkNodes = reader.firstArrayNode(snapshot.path("topFailedChecks"), snapshot.path("checks"));
        if (checkNodes.isArray()) {
            for (JsonNode check : checkNodes) {
                checks.add(new DashboardDataFlowStorageTransitionRunbookCheckResponse(
                        reader.jsonText(check, "id"),
                        reader.jsonText(check, "name"),
                        reader.jsonText(check, "status"),
                        reader.jsonBoolean(check, "passed"),
                        reader.jsonText(check, "detail")
                ));
            }
        }
        JsonNode summary = snapshot.path("summary");
        JsonNode planSnapshot = snapshot.path("dataFlowStoragePlanSnapshot");
        return new DashboardDataFlowStorageTransitionRunbookResponse(
                reader.jsonText(snapshot, "result"),
                reader.jsonText(snapshot, "generatedAt"),
                reader.jsonText(snapshot, "environmentName"),
                reader.jsonText(snapshot, "targetCluster"),
                reader.jsonText(snapshot, "operatorName"),
                reader.jsonText(snapshot, "evidenceRef"),
                reader.firstNonBlank(reader.jsonText(snapshot, "storagePlanResult"), reader.jsonText(planSnapshot, "result")),
                reader.firstNonBlank(reader.jsonText(snapshot, "candidateStore"), reader.jsonText(planSnapshot, "candidateStore")),
                Math.max(reader.jsonInt(snapshot, "targetP95QueryLatencyMs"), reader.jsonInt(planSnapshot, "targetP95QueryLatencyMs")),
                Math.max(reader.jsonInt(snapshot, "failureCount"), reader.jsonInt(summary, "failureCount")),
                Math.max(reader.jsonInt(snapshot, "checkCount"), reader.jsonInt(summary, "checkCount")),
                Map.copyOf(reader.jsonBooleanMap(snapshot.path("confirmations"))),
                List.copyOf(checks),
                reader.jsonText(snapshot, "scopePolicy")
        );
    }

    public DashboardStorageBackendTelemetryEvidenceResponse storageBackendTelemetryEvidenceSnapshot() {
        JsonNode telemetryReport = reader.readOptionalJsonReport(properties.getStorageBackendTelemetryReportPath());
        if (telemetryReport == null) {
            return DashboardStorageBackendTelemetryEvidenceResponse.empty();
        }
        JsonNode source = telemetryReport.path("source");
        JsonNode summary = telemetryReport.path("summary");
        return new DashboardStorageBackendTelemetryEvidenceResponse(
                reader.jsonText(telemetryReport, "result"),
                reader.jsonText(telemetryReport, "generatedAt"),
                reader.jsonText(telemetryReport, "environmentName"),
                reader.jsonText(telemetryReport, "targetCluster"),
                reader.jsonText(telemetryReport, "operatorName"),
                reader.jsonText(source, "mode"),
                reader.jsonText(source, "minioAlias"),
                reader.jsonText(source, "evidenceRef"),
                reader.jsonText(source, "adminInfoJsonSha256"),
                reader.jsonBoolean(source, "rawAdminInfoStored"),
                reader.jsonInt(summary, "poolCount"),
                reader.jsonInt(summary, "serverCount"),
                reader.jsonInt(summary, "onlineServerCount"),
                reader.jsonInt(summary, "offlineServerCount"),
                reader.jsonInt(summary, "driveCount"),
                reader.jsonLong(summary, "totalBytes"),
                reader.jsonLong(summary, "usedBytes"),
                reader.jsonLong(summary, "freeBytes"),
                reader.jsonBoolean(summary, "capacityKnown"),
                reader.jsonInt(summary, "failureCount"),
                reader.jsonInt(summary, "plannedCount"),
                reader.jsonText(telemetryReport, "decisionRule"),
                reader.jsonText(telemetryReport, "scopePolicy")
        );
    }

    public DashboardMonitoringThresholdEvidenceResponse monitoringThresholdEvidenceSnapshot() {
        JsonNode report = reader.readOptionalJsonReport(properties.getMonitoringThresholdEvidenceReportPath());
        return monitoringThresholdEvidenceSnapshotFromNode(report, true);
    }

    public DashboardMonitoringThresholdEvidenceResponse monitoringThresholdEvidenceSnapshotFromNode(
            JsonNode report,
            boolean emptyWhenMissing
    ) {
        if (report == null || report.isMissingNode() || report.isNull() || !report.isObject()) {
            return emptyWhenMissing ? DashboardMonitoringThresholdEvidenceResponse.empty() : null;
        }
        JsonNode thresholdSummary = report.path("thresholdTargetSummary");
        if (!thresholdSummary.isObject()) {
            thresholdSummary = report;
        }
        JsonNode summary = reader.summaryOrSelf(report);
        return new DashboardMonitoringThresholdEvidenceResponse(
                reader.jsonText(report, "result"),
                reader.jsonText(report, "generatedAt"),
                reader.jsonText(report, "environmentName"),
                reader.jsonText(report, "targetCluster"),
                reader.jsonText(report, "operatorName"),
                reader.jsonText(report, "evidenceRef"),
                Map.copyOf(reader.jsonTextMap(report.path("reviewWindow"))),
                reader.jsonText(report, "thresholdTargetsPath"),
                reader.jsonInt(thresholdSummary, "requiredAlertCount"),
                reader.jsonInt(thresholdSummary, "mappedAlertCount"),
                reader.jsonTextList(thresholdSummary, "missingAlerts"),
                reader.jsonInt(thresholdSummary, "routeCount"),
                reader.jsonTextList(thresholdSummary, "routes"),
                reader.jsonInt(thresholdSummary, "grafanaPanelCount"),
                reader.jsonInt(thresholdSummary, "tuningEvidenceCount"),
                reader.jsonBoolean(thresholdSummary, "alertTargetCoverageComplete"),
                reader.jsonBoolean(thresholdSummary, "routeCoverageComplete"),
                reader.jsonBoolean(thresholdSummary, "grafanaPanelCoverageComplete"),
                reader.jsonBoolean(thresholdSummary, "tuningEvidenceCoverageComplete"),
                reader.jsonBoolean(thresholdSummary, "thresholdMappingComplete"),
                Map.copyOf(reader.jsonTextMap(report.path("evidenceRefs"))),
                Map.copyOf(reader.jsonBooleanMap(report.path("confirmations"))),
                reader.jsonInt(summary, "failureCount"),
                reader.jsonInt(summary, "checkCount"),
                monitoringThresholdChecks(report.path("checks")),
                reader.jsonText(report, "decisionRule"),
                reader.jsonText(report, "secretPolicy")
        );
    }

    public DashboardHardeningEvidenceResponse clusterNetworkAccessReviewEvidenceSnapshot() {
        return hardeningEvidenceSnapshot(properties.getClusterNetworkAccessReviewEvidenceReportPath(), "staticControlSnapshot");
    }

    public DashboardHardeningEvidenceResponse helmValuesHardeningEvidenceSnapshot() {
        DashboardHardeningEvidenceResponse response = hardeningEvidenceSnapshot(
                properties.getHelmValuesHardeningEvidenceReportPath(),
                "staticHardeningSnapshot"
        );
        JsonNode report = reader.readOptionalJsonReport(properties.getHelmValuesHardeningEvidenceReportPath());
        if (report == null) {
            return response;
        }
        LinkedHashMap<String, String> staticSnapshot = new LinkedHashMap<>(response.staticSnapshot());
        JsonNode chartSnapshot = report.path("chartSnapshot");
        reader.putIfNotBlank(staticSnapshot, "chartDirectory", reader.jsonText(chartSnapshot, "chartDirectory"));
        JsonNode chartFiles = chartSnapshot.path("files");
        if (chartFiles.isArray()) {
            staticSnapshot.put("chartFileCount", Integer.toString(chartFiles.size()));
        }
        return new DashboardHardeningEvidenceResponse(
                response.result(),
                response.generatedAt(),
                response.environmentName(),
                response.targetCluster(),
                response.operatorName(),
                response.reviewWindow(),
                response.evidence(),
                Map.copyOf(staticSnapshot),
                response.confirmations(),
                response.passCount(),
                response.failureCount(),
                response.totalCount(),
                response.checks(),
                response.scopePolicy(),
                response.secretPolicy(),
                response.decisionRule()
        );
    }

    public DashboardHardeningEvidenceResponse hardeningEvidenceSnapshotFromNode(JsonNode report, String staticSnapshotFieldName) {
        if (report == null || !report.isObject()) {
            return DashboardHardeningEvidenceResponse.empty();
        }
        JsonNode summary = reader.summaryOrSelf(report);
        LinkedHashMap<String, String> evidence = new LinkedHashMap<>(reader.jsonTextMap(report.path("evidence")));
        reader.putIfNotBlank(evidence, "evidenceRef", reader.jsonText(report, "evidenceRef"));
        reader.putIfNotBlank(evidence, "path", reader.jsonText(report, "path"));
        String operator = reader.firstNonBlank(reader.jsonText(report, "operatorName"), reader.jsonText(report, "operator"));
        JsonNode checks = reader.firstArrayNode(report.path("checks"), report.path("topChecks"));
        return new DashboardHardeningEvidenceResponse(
                reader.jsonText(report, "result"),
                reader.jsonText(report, "generatedAt"),
                reader.jsonText(report, "environmentName"),
                reader.jsonText(report, "targetCluster"),
                operator,
                Map.copyOf(reader.jsonTextMap(report.path("reviewWindow"))),
                Map.copyOf(evidence),
                Map.copyOf(reader.jsonTextMap(report.path(staticSnapshotFieldName))),
                Map.copyOf(reader.jsonBooleanMap(report.path("confirmations"))),
                reader.jsonInt(summary, "passCount"),
                reader.jsonInt(summary, "failureCount"),
                reader.jsonInt(summary, "totalCount"),
                hardeningEvidenceChecks(checks),
                reader.jsonText(report, "scopePolicy"),
                reader.jsonText(report, "secretPolicy"),
                reader.jsonText(report, "decisionRule")
        );
    }

    public DashboardMinioBucketCorsVerificationResponse minioBucketCorsVerificationSnapshot() {
        JsonNode report = reader.readOptionalJsonReport(properties.getMinioBucketCorsVerificationReportPath());
        if (report == null) {
            return DashboardMinioBucketCorsVerificationResponse.empty();
        }
        JsonNode source = report.path("source");
        JsonNode summary = report.path("summary");
        JsonNode cors = report.path("cors");
        JsonNode commands = report.path("operatorCommands");
        return new DashboardMinioBucketCorsVerificationResponse(
                reader.jsonText(report, "result"),
                reader.jsonText(report, "generatedAt"),
                reader.jsonText(source, "mode"),
                reader.jsonText(source, "bucketName"),
                reader.jsonText(source, "minioAlias"),
                reader.jsonText(source, "sourceRef"),
                reader.jsonBoolean(source, "executeRequested"),
                reader.jsonBoolean(source, "rawCorsXmlStored"),
                reader.jsonInt(summary, "ruleCount"),
                reader.jsonInt(summary, "exposedHeaderCount"),
                reader.jsonInt(summary, "failureCount"),
                reader.jsonInt(summary, "plannedCount"),
                reader.jsonTextList(cors, "allowedOrigins"),
                reader.jsonTextList(cors, "allowedMethods"),
                reader.jsonTextList(cors, "allowedHeaders"),
                reader.jsonTextList(cors, "exposeHeaders"),
                reader.jsonIntList(cors, "maxAgeSeconds"),
                minioBucketCorsChecks(report.path("checks")),
                reader.jsonText(report, "decisionRule"),
                reader.jsonText(report, "scopePolicy"),
                new DashboardMinioBucketCorsCommandsResponse(
                        reader.jsonText(commands, "collectWithMc"),
                        reader.jsonText(commands, "verifyFromFile"),
                        reader.jsonText(commands, "collectAndVerify")
                )
        );
    }

    private void addStorageExpansionFinalizeItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardStorageExpansionFinalizeResponse evidence = storageExpansionFinalizeSnapshot();
        if (evidence.result().isBlank() || "passed".equalsIgnoreCase(evidence.result())) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "STORAGE_EXPANSION_FINALIZE",
                "Storage expansion finalizer is %s: failures=%d, gaps=%d, telemetry=%s.".formatted(
                        evidence.result(),
                        evidence.failedCount(),
                        evidence.gaps().size(),
                        evidence.runStorageBackendTelemetry() ? "selected" : "missing"
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Storage expansion",
                reader.nonNullPath(properties.getStorageExpansionFinalizeReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\finalize-storage-expansion.ps1",
                ".github/workflows/storage-expansion-finalizer-ci.yml",
                "",
                evidence.secretPolicy().isBlank()
                        ? "Run target storage expansion finalizer evidence before production/B2B readiness."
                        : evidence.secretPolicy()
        );
    }

    private void addKubernetesHaDrReadinessItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardKubernetesHaDrReadinessResponse evidence = kubernetesHaDrReadinessSnapshot();
        if (evidence.result().isBlank() || "passed".equalsIgnoreCase(evidence.result())) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "KUBERNETES_HA_DR_READINESS",
                "Kubernetes HA/DR readiness is %s: failures=%d, checks=%d.".formatted(
                        evidence.result(),
                        evidence.failureCount(),
                        evidence.checks().size()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Kubernetes HA/DR",
                reader.nonNullPath(properties.getKubernetesHaDrReadinessReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\verify-kubernetes-ha-dr-readiness.ps1 -Namespace osmu -RestoreManifestPath .\\infra\\k8s\\examples\\restore-from-backup.example.yaml",
                ".github/workflows/kubernetes-ha-dr-readiness-ci.yml",
                "",
                "Run target cluster HA/DR readiness evidence before production/B2B readiness."
        );
    }

    private void addKubernetesDrFinalizeItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardKubernetesDrFinalizeResponse evidence = kubernetesDrFinalizeSnapshot();
        if (evidence.result().isBlank() || "ready".equalsIgnoreCase(evidence.result())) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "KUBERNETES_DR_FINALIZE",
                "Kubernetes DR finalizer is %s: status=%s, gaps=%d, failedSteps=%d.".formatted(
                        evidence.result(),
                        evidence.status().isBlank() ? "unknown" : evidence.status(),
                        evidence.gaps().size(),
                        evidence.failedStepCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Kubernetes DR",
                reader.nonNullPath(properties.getKubernetesDrFinalizeReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\finalize-kubernetes-dr-drill.ps1 -BackupTimestamp <YYYYMMDDTHHMMSSZ> -ConfirmRestore",
                ".github/workflows/kubernetes-dr-finalizer-ci.yml",
                "",
                evidence.secretPolicy().isBlank()
                        ? "Run target Kubernetes DR finalizer evidence before production/B2B readiness."
                        : evidence.secretPolicy()
        );
    }

    private void addDataFlowStoragePlanItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardDataFlowStoragePlanResponse plan = dataFlowStoragePlanSnapshot();
        if (plan.result().isBlank() || "passed".equalsIgnoreCase(plan.result())) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "DATA_FLOW_STORAGE_PLAN",
                "Data-flow storage plan is %s: store=%s, pending=%d/%d.".formatted(
                        plan.result(),
                        plan.candidateStore().isBlank() ? "unknown" : plan.candidateStore(),
                        plan.pendingCount(),
                        plan.checkCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Data-flow plan",
                reader.nonNullPath(properties.getDataFlowStoragePlanReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-data-flow-storage-plan.ps1 -CandidateStore <store> -ExpectedPeakEventsPerDay <n> -ExpectedQueryWindowDays <days> -TargetP95QueryLatencyMs <p95-ms> -ConfirmNoObjectKeyInAggregates -ConfirmBackfillPlan -ConfirmRollbackPlan -ConfirmDashboardCutoverPlan -ConfirmRetentionJobBudget -ConfirmExplainEvidence -QueryPlanEvidenceJsonPath .\\.osmu-run\\latest-mariadb-query-plan-evidence.json -RequireQueryPlanEvidence",
                "",
                "",
                plan.scopePolicy()
        );
    }

    private void addDataFlowQueryRetentionBudgetItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardDataFlowQueryRetentionBudgetResponse evidence = dataFlowQueryRetentionBudgetSnapshot();
        if (evidence.result().isBlank() || "passed".equalsIgnoreCase(evidence.result())) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "DATA_FLOW_QUERY_RETENTION_BUDGET",
                "Data-flow query/retention budget evidence is %s: p95=%d/%dms, retention=%d/%ds, failures=%d/%d.".formatted(
                        evidence.result(),
                        evidence.observedP95QueryLatencyMs(),
                        evidence.targetP95QueryLatencyMs(),
                        Math.max(
                                evidence.detailedRetentionObservedSeconds(),
                                Math.max(evidence.dailyRollupRetentionObservedSeconds(), evidence.monthlyRollupRetentionObservedSeconds())
                        ),
                        evidence.retentionBudgetSeconds(),
                        evidence.failureCount(),
                        evidence.checkCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Data-flow query budget",
                reader.nonNullPath(properties.getDataFlowQueryRetentionBudgetReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-data-flow-query-retention-budget-evidence.ps1 -EnvironmentName <env> -TargetCluster <cluster> -Operator <operator> -ReviewStartedAt <iso-time> -ReviewCompletedAt <iso-time> -DataFlowStoragePlanJsonPath .\\.osmu-run\\latest-data-flow-storage-plan.json -QueryLatencyEvidenceRef <ref> -RetentionBudgetEvidenceRef <ref> -EvidenceRef <run-ref> -ObservedP95QueryLatencyMs <ms> -ObservedP99QueryLatencyMs <ms> -QuerySampleCount <n> -ObservedQueryWindowDays <days> -RetentionJobBudgetSeconds <seconds> -DetailedRetentionObservedSeconds <seconds> -DailyRollupRetentionObservedSeconds <seconds> -MonthlyRollupRetentionObservedSeconds <seconds> -DetailedRetentionDeletedRows <n> -DailyRollupRetentionDeletedRows <n> -MonthlyRollupRetentionDeletedRows <n> -ConfirmQueryLatencyReviewed -ConfirmRetentionJobsWithinBudget -ConfirmNoObjectKeysInEvidence -ConfirmNoRawSqlOrExplain -ConfirmNoSecretValues -FailIfNotPassed",
                ".github/workflows/manual-data-flow-query-retention-budget-evidence.yml",
                "",
                evidence.scopePolicy().isBlank()
                        ? "Collect target query latency and retention budget evidence before production/B2B readiness."
                        : evidence.scopePolicy()
        );
    }

    private void addDataFlowStorageTransitionRunbookItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardDataFlowStorageTransitionRunbookResponse evidence = dataFlowStorageTransitionRunbookSnapshot();
        if (evidence.result().isBlank() || "passed".equalsIgnoreCase(evidence.result())) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "DATA_FLOW_STORAGE_TRANSITION_RUNBOOK",
                "Data-flow transition runbook evidence is %s: store=%s, failures=%d/%d.".formatted(
                        evidence.result(),
                        evidence.candidateStore().isBlank() ? "unknown" : evidence.candidateStore(),
                        evidence.failureCount(),
                        evidence.checkCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Data-flow runbook",
                reader.nonNullPath(properties.getDataFlowStorageTransitionRunbookReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-data-flow-storage-transition-runbook-evidence.ps1 -EnvironmentName <env> -TargetCluster <cluster> -Operator <operator> -ReviewStartedAt <iso-time> -ReviewCompletedAt <iso-time> -ChangeApprovalRef <change-id> -DataFlowStoragePlanJsonPath .\\.osmu-run\\latest-data-flow-storage-plan.json -DataFlowStoragePlanEvidenceRef <ref> -BackfillEvidenceRef <ref> -DualWriteOrPartitionToggleEvidenceRef <ref> -RollbackEvidenceRef <ref> -ReconciliationEvidenceRef <ref> -DashboardCutoverEvidenceRef <ref> -RetentionDryRunEvidenceRef <ref> -EvidenceRef <run-ref> -ConfirmBackfillRehearsed -ConfirmDualWriteOrPartitionToggleReviewed -ConfirmRollbackRehearsed -ConfirmReconciliationPassed -ConfirmDashboardCutoverReviewed -ConfirmRetentionDryRunReviewed -ConfirmNoObjectKeysInAggregates -ConfirmNoSecretValues -FailIfNotPassed",
                ".github/workflows/manual-data-flow-storage-transition-runbook-evidence.yml",
                "",
                evidence.scopePolicy().isBlank()
                        ? "Collect target transition runbook evidence before production/B2B readiness."
                        : evidence.scopePolicy()
        );
    }

    private void addStorageBackendTelemetryEvidenceItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardStorageBackendTelemetryEvidenceResponse telemetry = storageBackendTelemetryEvidenceSnapshot();
        if (telemetry.result().isBlank() || "passed".equalsIgnoreCase(telemetry.result())) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "STORAGE_BACKEND_TELEMETRY_EVIDENCE",
                "Storage backend telemetry evidence is %s: pools=%d, servers=%d, offline=%d, drives=%d.".formatted(
                        telemetry.result(),
                        telemetry.poolCount(),
                        telemetry.serverCount(),
                        telemetry.offlineServerCount(),
                        telemetry.driveCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Storage telemetry",
                reader.nonNullPath(properties.getStorageBackendTelemetryReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-storage-backend-telemetry-evidence.ps1 -EnvironmentName <env> -TargetCluster <cluster> -Operator <operator> -MinioAlias <alias> -EvidenceRef <run-ref> -AdminInfoJsonPath .\\.osmu-run\\minio-admin-info.json -FailIfNotPassed",
                "",
                "",
                telemetry.scopePolicy()
        );
    }

    private void addMonitoringThresholdEvidenceItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardMonitoringThresholdEvidenceResponse evidence = monitoringThresholdEvidenceSnapshot();
        if (evidence.result().isBlank() || "passed".equalsIgnoreCase(evidence.result())) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "MONITORING_THRESHOLD_EVIDENCE",
                "Monitoring threshold evidence is %s: alerts=%d/%d, routes=%d, failures=%d/%d.".formatted(
                        evidence.result(),
                        evidence.mappedAlertCount(),
                        evidence.requiredAlertCount(),
                        evidence.routeCount(),
                        evidence.failureCount(),
                        evidence.checkCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Monitoring thresholds",
                reader.nonNullPath(properties.getMonitoringThresholdEvidenceReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-monitoring-threshold-evidence.ps1 -EnvironmentName <env> -TargetCluster <cluster> -Operator <operator> -ReviewStartedAt <iso-time> -ReviewCompletedAt <iso-time> -ChangeApprovalRef <change-id> -EvidenceRef <run-ref> -PrometheusRulesEvidenceRef <ref> -GrafanaDashboardEvidenceRef <ref> -AlertmanagerRouteEvidenceRef <ref> -TargetBaselineEvidenceRef <ref> -IncidentRoutingEvidenceRef <ref> -ConfirmPrometheusRulesLoaded -ConfirmGrafanaDashboardImported -ConfirmAlertmanagerRoutesReviewed -ConfirmTargetBaselinesReviewed -ConfirmIncidentRoutingReviewed -ConfirmNoSecretValues -FailIfNotPassed",
                ".github/workflows/manual-monitoring-threshold-evidence.yml",
                "",
                evidence.secretPolicy().isBlank()
                        ? "Collect target monitoring threshold evidence before production/B2B readiness."
                        : evidence.secretPolicy()
        );
    }

    private void addClusterNetworkAccessReviewEvidenceItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardHardeningEvidenceResponse evidence = clusterNetworkAccessReviewEvidenceSnapshot();
        if (evidence.result().isBlank() || "passed".equalsIgnoreCase(evidence.result())) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "CLUSTER_NETWORK_ACCESS_REVIEW_EVIDENCE",
                "Cluster network access review evidence is %s: failures=%d/%d.".formatted(
                        evidence.result(),
                        evidence.failureCount(),
                        evidence.totalCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Cluster network access review",
                reader.nonNullPath(properties.getClusterNetworkAccessReviewEvidenceReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-cluster-network-access-review-evidence.ps1 -EnvironmentName <env> -TargetCluster <cluster> -Operator <operator> -ReviewStartedAt <iso-time> -ReviewCompletedAt <iso-time> -ChangeApprovalRef <change-id> -DnsEgressReviewRef <ref> -MariaDbAccessReviewRef <ref> -MinioAccessReviewRef <ref> -BackupAccessReviewRef <ref> -PublicIngressReviewRef <ref> -DefaultDenyReviewRef <ref> -ObservabilityScrapeReviewRef <ref> -K8sVerifierEvidenceRef <ref> -HelmVerifierEvidenceRef <ref> -EvidenceRef <ref> -ConfirmBackendOnlyMariaDb -ConfirmBackendOnlyMinio -ConfirmBackupOnlyMariaDbMinio -ConfirmDnsEgressScoped -ConfirmMariaDbIngressBackendBackupOnly -ConfirmMinioIngressBackendBackupOnly -ConfirmPublicIngressLimited -ConfirmNamespaceDefaultDenyReviewed -ConfirmObservabilityScrapeReviewed -ConfirmHelmNetworkPolicyEnabled -ConfirmNoCredentialValues -FailIfNotPassed",
                ".github/workflows/manual-cluster-network-access-review-evidence.yml",
                "",
                evidence.secretPolicy().isBlank()
                        ? "Record reviewed static NetworkPolicy controls and non-secret access review references before operations handoff package finalization."
                        : evidence.secretPolicy()
        );
    }

    private void addHelmValuesHardeningEvidenceItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardHardeningEvidenceResponse evidence = helmValuesHardeningEvidenceSnapshot();
        if (evidence.result().isBlank() || "passed".equalsIgnoreCase(evidence.result())) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "HELM_VALUES_HARDENING_EVIDENCE",
                "Helm values hardening evidence is %s: failures=%d/%d.".formatted(
                        evidence.result(),
                        evidence.failureCount(),
                        evidence.totalCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Helm values hardening",
                reader.nonNullPath(properties.getHelmValuesHardeningEvidenceReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-helm-values-hardening-evidence.ps1 -EnvironmentName <env> -TargetCluster <cluster> -Operator <operator> -ReviewStartedAt <iso-time> -ReviewCompletedAt <iso-time> -ChangeApprovalRef <change-id> -HelmVerifierEvidenceRef <ref> -KubernetesVerifierEvidenceRef <ref> -ContainerHardeningEvidenceRef <ref> -ClusterNetworkAccessReviewEvidenceRef <ref> -EvidenceRef <ref> -ConfirmSecretsExternalized -ConfirmDefaultSecretPlaceholdersNotUsed -ConfirmHaReplicasReviewed -ConfirmResourcesBounded -ConfirmSecurityContextsReviewed -ConfirmNetworkPolicyEnabled -ConfirmTlsIngressReviewed -ConfirmOperationsReportsReadOnly -ConfirmStorageExpansionRbacDisabledByDefault -ConfirmNoCredentialValues -FailIfNotPassed",
                ".github/workflows/manual-helm-values-hardening-evidence.yml",
                "",
                evidence.secretPolicy().isBlank()
                        ? "Record reviewed Helm values/templates hardening references before operations handoff package finalization."
                        : evidence.secretPolicy()
        );
    }

    private void addMinioBucketCorsVerificationItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardMinioBucketCorsVerificationResponse evidence = minioBucketCorsVerificationSnapshot();
        if (evidence.result().isBlank() || "passed".equalsIgnoreCase(evidence.result())) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "MINIO_BUCKET_CORS_VERIFICATION",
                "MinIO bucket CORS verification is %s: rules=%d, exposedHeaders=%d, failures=%d, planned=%d.".formatted(
                        evidence.result(),
                        evidence.ruleCount(),
                        evidence.exposedHeaderCount(),
                        evidence.failureCount(),
                        evidence.plannedCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Bucket CORS",
                reader.nonNullPath(properties.getMinioBucketCorsVerificationReportPath()),
                evidence.operatorCommands().collectAndVerify().isBlank()
                        ? "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\verify-minio-bucket-cors.ps1 -BucketName <bucket> -MinioAlias <alias> -Execute -FailIfNotPassed"
                        : evidence.operatorCommands().collectAndVerify(),
                "",
                "",
                evidence.scopePolicy()
        );
    }

    private DashboardHardeningEvidenceResponse hardeningEvidenceSnapshot(String reportPath, String staticSnapshotFieldName) {
        return hardeningEvidenceSnapshotFromNode(reader.readOptionalJsonReport(reportPath), staticSnapshotFieldName);
    }

    private List<DashboardOperationsGateCommandResponse> operationsGateCommands(JsonNode commandNodes) {
        if (!commandNodes.isArray()) {
            return List.of();
        }
        ArrayList<DashboardOperationsGateCommandResponse> commands = new ArrayList<>();
        for (JsonNode command : commandNodes) {
            commands.add(new DashboardOperationsGateCommandResponse(
                    reader.jsonText(command, "name"),
                    reader.jsonText(command, "command")
            ));
        }
        return List.copyOf(commands);
    }

    private List<DashboardOperationsGateStepResponse> operationsGateSteps(JsonNode stepNodes) {
        if (!stepNodes.isArray()) {
            return List.of();
        }
        ArrayList<DashboardOperationsGateStepResponse> steps = new ArrayList<>();
        for (JsonNode step : stepNodes) {
            steps.add(new DashboardOperationsGateStepResponse(
                    reader.jsonText(step, "name"),
                    reader.jsonText(step, "result"),
                    reader.jsonInt(step, "exitCode"),
                    reader.jsonText(step, "notes")
            ));
        }
        return List.copyOf(steps);
    }

    private List<DashboardOperationsGateCheckResponse> operationsGateChecks(JsonNode checkNodes) {
        if (!checkNodes.isArray()) {
            return List.of();
        }
        ArrayList<DashboardOperationsGateCheckResponse> checks = new ArrayList<>();
        for (JsonNode check : checkNodes) {
            checks.add(new DashboardOperationsGateCheckResponse(
                    reader.jsonText(check, "name"),
                    reader.jsonText(check, "category"),
                    reader.jsonBoolean(check, "passed"),
                    reader.jsonText(check, "summary"),
                    reader.jsonInt(check, "exitCode")
            ));
        }
        return List.copyOf(checks);
    }

    private DashboardDataFlowStoragePlanCandidateDecisionResponse dataFlowStoragePlanCandidateDecisionSnapshot(JsonNode decision) {
        if (decision == null || decision.isMissingNode() || decision.isNull()) {
            return DashboardDataFlowStoragePlanCandidateDecisionResponse.empty();
        }
        return new DashboardDataFlowStoragePlanCandidateDecisionResponse(
                reader.jsonText(decision, "candidateStore"),
                reader.jsonText(decision, "decision"),
                reader.jsonText(decision, "evidenceModel"),
                reader.jsonBoolean(decision, "requiresMariaDbQueryEvidence"),
                reader.jsonBoolean(decision, "requiresTargetStoreEvidence"),
                reader.jsonBoolean(decision, "queryPlanEvidenceRequired"),
                reader.jsonBoolean(decision, "queryPlanEvidencePassed"),
                reader.jsonBoolean(decision, "targetStoreEvidenceConfirmed"),
                reader.jsonText(decision, "safeDataPolicy"),
                reader.jsonText(decision, "nextAction")
        );
    }

    private DashboardDataFlowQueryPlanEvidenceResponse dataFlowQueryPlanEvidenceSnapshot(JsonNode evidence) {
        if (evidence == null || evidence.isMissingNode() || evidence.isNull()) {
            return DashboardDataFlowQueryPlanEvidenceResponse.empty();
        }
        ArrayList<DashboardDataFlowQueryPlanFailedCheckResponse> failedChecks = new ArrayList<>();
        JsonNode failedCheckNodes = evidence.path("failedChecks");
        if (failedCheckNodes.isArray()) {
            for (JsonNode failedCheck : failedCheckNodes) {
                failedChecks.add(new DashboardDataFlowQueryPlanFailedCheckResponse(
                        reader.jsonText(failedCheck, "id"),
                        reader.jsonText(failedCheck, "table"),
                        reader.jsonText(failedCheck, "queryPath"),
                        reader.jsonText(failedCheck, "expectedIndex"),
                        reader.jsonText(failedCheck, "status"),
                        reader.jsonBoolean(failedCheck, "usesExpectedIndex"),
                        reader.jsonText(failedCheck, "errorMessage")
                ));
            }
        }
        return new DashboardDataFlowQueryPlanEvidenceResponse(
                reader.jsonBoolean(evidence, "provided"),
                reader.jsonText(evidence, "path"),
                reader.jsonBoolean(evidence, "parsed"),
                reader.jsonText(evidence, "formatVersion"),
                reader.jsonText(evidence, "expectedFormatVersion"),
                reader.jsonBoolean(evidence, "validFormatVersion"),
                reader.jsonText(evidence, "result"),
                reader.jsonText(evidence, "mode"),
                reader.jsonInt(evidence, "checkCount"),
                reader.jsonInt(evidence, "passedCount"),
                reader.jsonInt(evidence, "failedCount"),
                List.copyOf(failedChecks),
                reader.jsonText(evidence, "detail")
        );
    }

    private List<DashboardMonitoringThresholdCheckResponse> monitoringThresholdChecks(JsonNode checkNodes) {
        if (!checkNodes.isArray()) {
            return List.of();
        }
        ArrayList<DashboardMonitoringThresholdCheckResponse> checks = new ArrayList<>();
        for (JsonNode check : checkNodes) {
            checks.add(new DashboardMonitoringThresholdCheckResponse(
                    reader.jsonText(check, "id"),
                    reader.jsonText(check, "name"),
                    reader.jsonText(check, "status"),
                    reader.jsonBoolean(check, "passed"),
                    reader.jsonText(check, "detail")
            ));
        }
        return List.copyOf(checks);
    }

    private List<DashboardHardeningEvidenceCheckResponse> hardeningEvidenceChecks(JsonNode checkNodes) {
        if (!checkNodes.isArray()) {
            return List.of();
        }
        ArrayList<DashboardHardeningEvidenceCheckResponse> checks = new ArrayList<>();
        for (JsonNode check : checkNodes) {
            checks.add(new DashboardHardeningEvidenceCheckResponse(
                    reader.jsonText(check, "id"),
                    reader.jsonText(check, "name"),
                    reader.jsonText(check, "status"),
                    reader.jsonBoolean(check, "passed"),
                    reader.jsonText(check, "detail"),
                    reader.jsonText(check, "evidenceRef")
            ));
        }
        return List.copyOf(checks);
    }

    private List<DashboardMinioBucketCorsCheckResponse> minioBucketCorsChecks(JsonNode checkNodes) {
        if (checkNodes == null || !checkNodes.isArray()) {
            return List.of();
        }
        ArrayList<DashboardMinioBucketCorsCheckResponse> checks = new ArrayList<>();
        for (JsonNode check : checkNodes) {
            checks.add(new DashboardMinioBucketCorsCheckResponse(
                    reader.jsonText(check, "id"),
                    reader.jsonText(check, "name"),
                    reader.jsonBoolean(check, "passed"),
                    reader.jsonText(check, "detail")
            ));
        }
        return List.copyOf(checks);
    }
}
