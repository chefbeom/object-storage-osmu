package com.example.osmu.admin;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Configurable filesystem locations for operations readiness evidence reports.
 */
@Component
@ConfigurationProperties(prefix = "osmu.operations.readiness")
public class OperationsReadinessProperties {

    private String reportPath = ".osmu-run/latest-operations-readiness.json";
    private String finalizeReportPath = ".osmu-run/latest-operations-readiness-finalize.json";
    private String artifactImportReportPath = ".osmu-run/latest-operations-readiness-artifact-import.json";
    private String evidencePlanReportPath = ".osmu-run/latest-operations-evidence-plan.json";
    private String evidencePlanInvocationReportPath = ".osmu-run/latest-operations-evidence-plan-invocation.json";
    private String invocationUnblockPlanReportPath = ".osmu-run/latest-operations-invocation-unblock-plan.json";
    private String dispatchPreflightReportPath = ".osmu-run/latest-operations-dispatch-preflight.json";
    private String workflowRunIdPlanReportPath = ".osmu-run/latest-operations-workflow-run-ids.json";
    private String artifactCollectionPlanReportPath = ".osmu-run/latest-operations-artifact-collection-plan.json";
    private String evidenceHandoffReportPath = ".osmu-run/latest-operations-evidence-handoff.json";
    private String handoffPackageReportPath = ".osmu-run/latest-operations-handoff-package.json";
    private String storageExpansionFinalizeReportPath = ".osmu-run/latest-storage-expansion-finalize.json";
    private String kubernetesHaDrReadinessReportPath = ".osmu-run/latest-kubernetes-ha-dr-readiness.json";
    private String kubernetesDrFinalizeReportPath = ".osmu-run/latest-kubernetes-dr-finalize.json";
    private String iamRbacEvidenceReportPath = ".osmu-run/latest-iam-rbac-finalize.json";
    private String securityEvidenceFinalizeReportPath = ".osmu-run/latest-security-evidence-finalize.json";
    private String imageSigningEvidenceReportPath = ".osmu-run/latest-image-signing-evidence.json";
    private String containerSecurityEvidenceReportPath = ".osmu-run/latest-container-security-evidence.json";
    private String secretRotationEvidenceReportPath = ".osmu-run/latest-secret-rotation-evidence.json";
    private String commercialIntegrationEvidenceReportPath = ".osmu-run/latest-commercial-integration-evidence.json";
    private String commercialApprovalEvidenceReportPath = ".osmu-run/latest-commercial-approval-evidence.json";
    private String enterpriseAuthSmokeEvidenceReportPath = ".osmu-run/latest-enterprise-auth-smoke.json";
    private String enterpriseAuthJitRollbackEvidenceReportPath = ".osmu-run/latest-enterprise-auth-jit-rollback-evidence.json";
    private String dataFlowStoragePlanReportPath = ".osmu-run/latest-data-flow-storage-plan.json";
    private String dataFlowQueryRetentionBudgetReportPath = ".osmu-run/latest-data-flow-query-retention-budget-evidence.json";
    private String dataFlowStorageTransitionRunbookReportPath = ".osmu-run/latest-data-flow-storage-transition-runbook-evidence.json";
    private String storageBackendTelemetryReportPath = ".osmu-run/latest-storage-backend-telemetry.json";
    private String monitoringThresholdEvidenceReportPath = ".osmu-run/latest-monitoring-threshold-evidence.json";
    private String clusterNetworkAccessReviewEvidenceReportPath = ".osmu-run/latest-cluster-network-access-review-evidence.json";
    private String helmValuesHardeningEvidenceReportPath = ".osmu-run/latest-helm-values-hardening-evidence.json";
    private String supportEscalationHandoffEvidenceReportPath = ".osmu-run/latest-support-escalation-handoff-evidence.json";
    private String minioBucketCorsVerificationReportPath = ".osmu-run/latest-minio-bucket-cors-verification.json";
    private String convergenceReportPath = ".osmu-run/latest-operations-readiness-convergence.json";
    private String kubernetesReportSyncReportPath = ".osmu-run/latest-kubernetes-operations-report-sync.json";

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    public String getReportPath() {
        return blankToNull(reportPath);
    }

    public void setReportPath(String reportPath) {
        this.reportPath = reportPath;
    }

    public String getFinalizeReportPath() {
        return blankToNull(finalizeReportPath);
    }

    public void setFinalizeReportPath(String finalizeReportPath) {
        this.finalizeReportPath = finalizeReportPath;
    }

    public String getArtifactImportReportPath() {
        return blankToNull(artifactImportReportPath);
    }

    public void setArtifactImportReportPath(String artifactImportReportPath) {
        this.artifactImportReportPath = artifactImportReportPath;
    }

    public String getEvidencePlanReportPath() {
        return blankToNull(evidencePlanReportPath);
    }

    public void setEvidencePlanReportPath(String evidencePlanReportPath) {
        this.evidencePlanReportPath = evidencePlanReportPath;
    }

    public String getEvidencePlanInvocationReportPath() {
        return blankToNull(evidencePlanInvocationReportPath);
    }

    public void setEvidencePlanInvocationReportPath(String evidencePlanInvocationReportPath) {
        this.evidencePlanInvocationReportPath = evidencePlanInvocationReportPath;
    }

    public String getInvocationUnblockPlanReportPath() {
        return blankToNull(invocationUnblockPlanReportPath);
    }

    public void setInvocationUnblockPlanReportPath(String invocationUnblockPlanReportPath) {
        this.invocationUnblockPlanReportPath = invocationUnblockPlanReportPath;
    }

    public String getDispatchPreflightReportPath() {
        return blankToNull(dispatchPreflightReportPath);
    }

    public void setDispatchPreflightReportPath(String dispatchPreflightReportPath) {
        this.dispatchPreflightReportPath = dispatchPreflightReportPath;
    }

    public String getWorkflowRunIdPlanReportPath() {
        return blankToNull(workflowRunIdPlanReportPath);
    }

    public void setWorkflowRunIdPlanReportPath(String workflowRunIdPlanReportPath) {
        this.workflowRunIdPlanReportPath = workflowRunIdPlanReportPath;
    }

    public String getArtifactCollectionPlanReportPath() {
        return blankToNull(artifactCollectionPlanReportPath);
    }

    public void setArtifactCollectionPlanReportPath(String artifactCollectionPlanReportPath) {
        this.artifactCollectionPlanReportPath = artifactCollectionPlanReportPath;
    }

    public String getEvidenceHandoffReportPath() {
        return blankToNull(evidenceHandoffReportPath);
    }

    public void setEvidenceHandoffReportPath(String evidenceHandoffReportPath) {
        this.evidenceHandoffReportPath = evidenceHandoffReportPath;
    }

    public String getHandoffPackageReportPath() {
        return blankToNull(handoffPackageReportPath);
    }

    public void setHandoffPackageReportPath(String handoffPackageReportPath) {
        this.handoffPackageReportPath = handoffPackageReportPath;
    }

    public String getStorageExpansionFinalizeReportPath() {
        return blankToNull(storageExpansionFinalizeReportPath);
    }

    public void setStorageExpansionFinalizeReportPath(String storageExpansionFinalizeReportPath) {
        this.storageExpansionFinalizeReportPath = storageExpansionFinalizeReportPath;
    }

    public String getKubernetesHaDrReadinessReportPath() {
        return blankToNull(kubernetesHaDrReadinessReportPath);
    }

    public void setKubernetesHaDrReadinessReportPath(String kubernetesHaDrReadinessReportPath) {
        this.kubernetesHaDrReadinessReportPath = kubernetesHaDrReadinessReportPath;
    }

    public String getKubernetesDrFinalizeReportPath() {
        return blankToNull(kubernetesDrFinalizeReportPath);
    }

    public void setKubernetesDrFinalizeReportPath(String kubernetesDrFinalizeReportPath) {
        this.kubernetesDrFinalizeReportPath = kubernetesDrFinalizeReportPath;
    }

    public String getIamRbacEvidenceReportPath() {
        return blankToNull(iamRbacEvidenceReportPath);
    }

    public void setIamRbacEvidenceReportPath(String iamRbacEvidenceReportPath) {
        this.iamRbacEvidenceReportPath = iamRbacEvidenceReportPath;
    }

    public String getSecurityEvidenceFinalizeReportPath() {
        return blankToNull(securityEvidenceFinalizeReportPath);
    }

    public void setSecurityEvidenceFinalizeReportPath(String securityEvidenceFinalizeReportPath) {
        this.securityEvidenceFinalizeReportPath = securityEvidenceFinalizeReportPath;
    }

    public String getImageSigningEvidenceReportPath() {
        return blankToNull(imageSigningEvidenceReportPath);
    }

    public void setImageSigningEvidenceReportPath(String imageSigningEvidenceReportPath) {
        this.imageSigningEvidenceReportPath = imageSigningEvidenceReportPath;
    }

    public String getContainerSecurityEvidenceReportPath() {
        return blankToNull(containerSecurityEvidenceReportPath);
    }

    public void setContainerSecurityEvidenceReportPath(String containerSecurityEvidenceReportPath) {
        this.containerSecurityEvidenceReportPath = containerSecurityEvidenceReportPath;
    }

    public String getSecretRotationEvidenceReportPath() {
        return blankToNull(secretRotationEvidenceReportPath);
    }

    public void setSecretRotationEvidenceReportPath(String secretRotationEvidenceReportPath) {
        this.secretRotationEvidenceReportPath = secretRotationEvidenceReportPath;
    }

    public String getCommercialIntegrationEvidenceReportPath() {
        return blankToNull(commercialIntegrationEvidenceReportPath);
    }

    public void setCommercialIntegrationEvidenceReportPath(String commercialIntegrationEvidenceReportPath) {
        this.commercialIntegrationEvidenceReportPath = commercialIntegrationEvidenceReportPath;
    }

    public String getCommercialApprovalEvidenceReportPath() {
        return blankToNull(commercialApprovalEvidenceReportPath);
    }

    public void setCommercialApprovalEvidenceReportPath(String commercialApprovalEvidenceReportPath) {
        this.commercialApprovalEvidenceReportPath = commercialApprovalEvidenceReportPath;
    }

    public String getEnterpriseAuthSmokeEvidenceReportPath() {
        return blankToNull(enterpriseAuthSmokeEvidenceReportPath);
    }

    public void setEnterpriseAuthSmokeEvidenceReportPath(String enterpriseAuthSmokeEvidenceReportPath) {
        this.enterpriseAuthSmokeEvidenceReportPath = enterpriseAuthSmokeEvidenceReportPath;
    }

    public String getEnterpriseAuthJitRollbackEvidenceReportPath() {
        return blankToNull(enterpriseAuthJitRollbackEvidenceReportPath);
    }

    public void setEnterpriseAuthJitRollbackEvidenceReportPath(String enterpriseAuthJitRollbackEvidenceReportPath) {
        this.enterpriseAuthJitRollbackEvidenceReportPath = enterpriseAuthJitRollbackEvidenceReportPath;
    }

    public String getDataFlowStoragePlanReportPath() {
        return blankToNull(dataFlowStoragePlanReportPath);
    }

    public void setDataFlowStoragePlanReportPath(String dataFlowStoragePlanReportPath) {
        this.dataFlowStoragePlanReportPath = dataFlowStoragePlanReportPath;
    }

    public String getDataFlowQueryRetentionBudgetReportPath() {
        return blankToNull(dataFlowQueryRetentionBudgetReportPath);
    }

    public void setDataFlowQueryRetentionBudgetReportPath(String dataFlowQueryRetentionBudgetReportPath) {
        this.dataFlowQueryRetentionBudgetReportPath = dataFlowQueryRetentionBudgetReportPath;
    }

    public String getDataFlowStorageTransitionRunbookReportPath() {
        return blankToNull(dataFlowStorageTransitionRunbookReportPath);
    }

    public void setDataFlowStorageTransitionRunbookReportPath(String dataFlowStorageTransitionRunbookReportPath) {
        this.dataFlowStorageTransitionRunbookReportPath = dataFlowStorageTransitionRunbookReportPath;
    }

    public String getStorageBackendTelemetryReportPath() {
        return blankToNull(storageBackendTelemetryReportPath);
    }

    public void setStorageBackendTelemetryReportPath(String storageBackendTelemetryReportPath) {
        this.storageBackendTelemetryReportPath = storageBackendTelemetryReportPath;
    }

    public String getMonitoringThresholdEvidenceReportPath() {
        return blankToNull(monitoringThresholdEvidenceReportPath);
    }

    public void setMonitoringThresholdEvidenceReportPath(String monitoringThresholdEvidenceReportPath) {
        this.monitoringThresholdEvidenceReportPath = monitoringThresholdEvidenceReportPath;
    }

    public String getClusterNetworkAccessReviewEvidenceReportPath() {
        return blankToNull(clusterNetworkAccessReviewEvidenceReportPath);
    }

    public void setClusterNetworkAccessReviewEvidenceReportPath(String clusterNetworkAccessReviewEvidenceReportPath) {
        this.clusterNetworkAccessReviewEvidenceReportPath = clusterNetworkAccessReviewEvidenceReportPath;
    }

    public String getHelmValuesHardeningEvidenceReportPath() {
        return blankToNull(helmValuesHardeningEvidenceReportPath);
    }

    public void setHelmValuesHardeningEvidenceReportPath(String helmValuesHardeningEvidenceReportPath) {
        this.helmValuesHardeningEvidenceReportPath = helmValuesHardeningEvidenceReportPath;
    }

    public String getSupportEscalationHandoffEvidenceReportPath() {
        return blankToNull(supportEscalationHandoffEvidenceReportPath);
    }

    public void setSupportEscalationHandoffEvidenceReportPath(String supportEscalationHandoffEvidenceReportPath) {
        this.supportEscalationHandoffEvidenceReportPath = supportEscalationHandoffEvidenceReportPath;
    }

    public String getMinioBucketCorsVerificationReportPath() {
        return blankToNull(minioBucketCorsVerificationReportPath);
    }

    public void setMinioBucketCorsVerificationReportPath(String minioBucketCorsVerificationReportPath) {
        this.minioBucketCorsVerificationReportPath = minioBucketCorsVerificationReportPath;
    }

    public String getConvergenceReportPath() {
        return blankToNull(convergenceReportPath);
    }

    public void setConvergenceReportPath(String convergenceReportPath) {
        this.convergenceReportPath = convergenceReportPath;
    }

    public String getKubernetesReportSyncReportPath() {
        return blankToNull(kubernetesReportSyncReportPath);
    }

    public void setKubernetesReportSyncReportPath(String kubernetesReportSyncReportPath) {
        this.kubernetesReportSyncReportPath = kubernetesReportSyncReportPath;
    }
}
