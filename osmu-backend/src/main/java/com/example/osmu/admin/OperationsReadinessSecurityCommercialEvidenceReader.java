package com.example.osmu.admin;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Reads security, commercial, enterprise authentication, and support escalation readiness evidence reports.
 */
@Component
public class OperationsReadinessSecurityCommercialEvidenceReader {

    private final OperationsReadinessProperties properties;
    private final ReadinessEvidenceFileReader reader;

    public OperationsReadinessSecurityCommercialEvidenceReader(
            OperationsReadinessProperties properties,
            ReadinessEvidenceFileReader reader
    ) {
        this.properties = properties;
        this.reader = reader;
    }

    public void addItems(ArrayList<DashboardReadinessItemResponse> items) {
        addIamRbacEvidenceItem(items);
        addSecurityEvidenceItem(items);
        addSecretRotationEvidenceItem(items);
        addCommercialIntegrationEvidenceItem(items);
        addCommercialApprovalEvidenceItem(items);
        addEnterpriseAuthSmokeEvidenceItem(items);
        addEnterpriseAuthJitRollbackEvidenceItem(items);
        addSupportEscalationHandoffEvidenceItem(items);
    }

    public DashboardIamRbacEvidenceResponse iamRbacEvidenceSnapshot() {
        JsonNode report = reader.readOptionalJsonReport(properties.getIamRbacEvidenceReportPath());
        if (report == null) {
            return DashboardIamRbacEvidenceResponse.empty();
        }
        return new DashboardIamRbacEvidenceResponse(
                reader.jsonText(report, "result"),
                reader.jsonText(report, "status"),
                reader.jsonText(report, "generatedAt"),
                reader.jsonText(report, "startedAt"),
                reader.jsonText(report, "completedAt"),
                reader.jsonText(report, "namespace"),
                reader.jsonText(report, "serviceAccount"),
                reader.jsonText(report, "powerShellCommand"),
                reader.jsonText(report, "gradleCommand"),
                reader.jsonBoolean(report, "runBackendPolicyTests"),
                reader.jsonBoolean(report, "runKubernetesLiveAuth"),
                reader.jsonInt(report, "failedCount"),
                reader.jsonTextList(report, "gaps"),
                iamRbacEvidenceCommands(report.path("commands")),
                iamRbacEvidenceSteps(report.path("steps")),
                reader.jsonText(report, "decisionRule"),
                reader.jsonText(report, "secretPolicy")
        );
    }

    public DashboardSecurityEvidenceResponse securityEvidenceSnapshot() {
        JsonNode finalizeReport = reader.readOptionalJsonReport(properties.getSecurityEvidenceFinalizeReportPath());
        DashboardImageSigningEvidenceResponse imageSigning = imageSigningEvidenceSnapshot();
        DashboardContainerSecurityEvidenceResponse containerSecurity = containerSecurityEvidenceSnapshot();
        if (finalizeReport == null) {
            if (imageSigning.result().isBlank() && containerSecurity.result().isBlank()) {
                return DashboardSecurityEvidenceResponse.empty();
            }
            return new DashboardSecurityEvidenceResponse(
                    "",
                    "",
                    0,
                    false,
                    Map.of(),
                    Map.of(),
                    Map.of(),
                    Map.of(),
                    List.of(),
                    imageSigning,
                    containerSecurity,
                    "",
                    ""
            );
        }
        return new DashboardSecurityEvidenceResponse(
                reader.jsonText(finalizeReport, "result"),
                reader.jsonText(finalizeReport, "generatedAt"),
                reader.jsonInt(finalizeReport, "failureCount"),
                reader.jsonBoolean(finalizeReport, "allowSyntheticEvidence"),
                Map.copyOf(reader.jsonTextMap(finalizeReport.path("inputs"))),
                Map.copyOf(reader.jsonTextMap(finalizeReport.path("promoted"))),
                Map.copyOf(reader.jsonTextMap(finalizeReport.path("source"))),
                Map.copyOf(reader.jsonTextMap(finalizeReport.path("images"))),
                securityEvidenceChecks(finalizeReport.path("checks")),
                imageSigning,
                containerSecurity,
                reader.jsonText(finalizeReport, "decisionRule"),
                reader.jsonText(finalizeReport, "secretPolicy")
        );
    }

    public DashboardSecretRotationEvidenceResponse secretRotationEvidenceSnapshot() {
        JsonNode report = reader.readOptionalJsonReport(properties.getSecretRotationEvidenceReportPath());
        if (report == null) {
            return DashboardSecretRotationEvidenceResponse.empty();
        }
        return secretRotationEvidenceSnapshotFromNode(report, true);
    }

    public DashboardSecretRotationEvidenceResponse secretRotationEvidenceSnapshotFromNode(JsonNode report, boolean includePolicies) {
        if (report == null || report.isMissingNode() || report.isNull() || !report.isObject()) {
            return null;
        }
        JsonNode summary = report.path("summary");
        JsonNode checkNodes = reader.firstArrayNode(report.path("checks"), report.path("topChecks"));
        return new DashboardSecretRotationEvidenceResponse(
                reader.jsonText(report, "result"),
                reader.jsonText(report, "generatedAt"),
                reader.jsonText(report, "environmentName"),
                reader.jsonText(report, "targetCluster"),
                reader.jsonText(report, "operatorName"),
                Map.copyOf(reader.jsonTextMap(report.path("rotationWindow"))),
                Map.copyOf(reader.jsonTextMap(report.path("evidenceRefs"))),
                Map.copyOf(reader.jsonBooleanMap(report.path("confirmations"))),
                Math.max(reader.jsonInt(report, "rotatedCount"), reader.jsonInt(summary, "rotatedCount")),
                Math.max(reader.jsonInt(report, "coreRotatedCount"), reader.jsonInt(summary, "coreRotatedCount")),
                Math.max(reader.jsonInt(report, "coreRequiredCount"), reader.jsonInt(summary, "coreRequiredCount")),
                Math.max(reader.jsonInt(report, "failureCount"), reader.jsonInt(summary, "failureCount")),
                Math.max(reader.jsonInt(report, "plannedCount"), reader.jsonInt(summary, "plannedCount")),
                secretRotationItems(report.path("rotations")),
                secretRotationChecks(checkNodes),
                includePolicies ? reader.jsonText(report, "decisionRule") : "",
                includePolicies ? reader.jsonText(report, "secretPolicy") : ""
        );
    }

    public DashboardCommercialIntegrationEvidenceResponse commercialIntegrationEvidenceSnapshot() {
        JsonNode report = reader.readOptionalJsonReport(properties.getCommercialIntegrationEvidenceReportPath());
        return commercialIntegrationEvidenceSnapshotFromNode(report, true);
    }

    public DashboardCommercialIntegrationEvidenceResponse commercialIntegrationEvidenceSnapshotFromNode(
            JsonNode report,
            boolean emptyWhenMissing
    ) {
        if (report == null || report.isMissingNode() || report.isNull() || !report.isObject()) {
            return emptyWhenMissing ? DashboardCommercialIntegrationEvidenceResponse.empty() : null;
        }
        JsonNode summary = reader.summaryOrSelf(report);
        return new DashboardCommercialIntegrationEvidenceResponse(
                reader.jsonText(report, "result"),
                reader.jsonText(report, "generatedAt"),
                reader.jsonText(report, "environmentName"),
                reader.jsonText(report, "targetCluster"),
                reader.jsonText(report, "operatorName"),
                reader.jsonInt(summary, "integrationCount"),
                reader.jsonInt(summary, "verifiedCount"),
                reader.jsonInt(summary, "requiredCount"),
                reader.jsonInt(summary, "requiredVerifiedCount"),
                reader.jsonBoolean(summary, "paymentProviderAdapterReadinessReviewed"),
                reader.jsonText(summary, "paymentProviderAdapterReadinessStatus"),
                reader.jsonInt(summary, "paymentProviderAdapterWebhookReadyProfileCount"),
                reader.jsonInt(summary, "paymentProviderAdapterNativeReadyProfileCount"),
                reader.jsonInt(summary, "failureCount"),
                reader.jsonInt(summary, "plannedCount"),
                commercialEvidenceChecks(reader.firstArrayNode(report.path("checks"), report.path("topChecks"))),
                reader.jsonText(report, "decisionRule"),
                reader.jsonText(report, "scopePolicy"),
                reader.jsonText(report, "secretPolicy")
        );
    }

    public DashboardCommercialApprovalEvidenceResponse commercialApprovalEvidenceSnapshot() {
        JsonNode report = reader.readOptionalJsonReport(properties.getCommercialApprovalEvidenceReportPath());
        return commercialApprovalEvidenceSnapshotFromNode(report, true);
    }

    public DashboardCommercialApprovalEvidenceResponse commercialApprovalEvidenceSnapshotFromNode(
            JsonNode report,
            boolean emptyWhenMissing
    ) {
        if (report == null || report.isMissingNode() || report.isNull() || !report.isObject()) {
            return emptyWhenMissing ? DashboardCommercialApprovalEvidenceResponse.empty() : null;
        }
        JsonNode summary = reader.summaryOrSelf(report);
        return new DashboardCommercialApprovalEvidenceResponse(
                reader.jsonText(report, "result"),
                reader.jsonText(report, "generatedAt"),
                reader.jsonText(report, "productVersion"),
                reader.jsonText(report, "approvedBy"),
                reader.jsonText(report, "approvedAt"),
                reader.jsonInt(summary, "passedCount"),
                reader.jsonInt(summary, "failureCount"),
                reader.jsonInt(summary, "checkCount"),
                reader.jsonBoolean(summary, "pricingPolicyProposalCommercialApproved"),
                reader.jsonInt(summary, "pricingPolicyProposalCommercialApprovedCount"),
                reader.jsonInt(summary, "pricingPolicyProposalApprovedPriceListCount"),
                Map.copyOf(reader.jsonBooleanMap(report.path("confirmations"))),
                Map.copyOf(reader.jsonTextMap(report.path("evidenceRefs"))),
                commercialEvidenceChecks(reader.firstArrayNode(report.path("checks"), report.path("topChecks"))),
                reader.jsonText(report, "decisionRule"),
                reader.jsonText(report, "scopePolicy"),
                reader.jsonText(report, "secretPolicy")
        );
    }

    public DashboardChargebackCloseoutEvidenceResponse chargebackCloseoutEvidenceSnapshotFromNode(
            JsonNode report,
            boolean emptyWhenMissing
    ) {
        if (report == null || report.isMissingNode() || report.isNull() || !report.isObject()) {
            return emptyWhenMissing ? DashboardChargebackCloseoutEvidenceResponse.empty() : null;
        }
        JsonNode target = report.path("target");
        JsonNode summary = reader.summaryOrSelf(report);
        JsonNode closeoutSnapshot = report.path("chargebackCloseoutSnapshot");
        JsonNode closeoutCounts = closeoutSnapshot.path("counts");
        JsonNode rawDataFlags = closeoutSnapshot.path("rawDataFlags");
        JsonNode paymentProviderAdapterReadiness = report.path("paymentProviderAdapterReadiness");
        return new DashboardChargebackCloseoutEvidenceResponse(
                reader.jsonText(report, "result"),
                reader.jsonText(report, "generatedAt"),
                reader.firstNonBlank(reader.jsonText(report, "environmentName"), reader.jsonText(target, "environmentName")),
                reader.firstNonBlank(reader.jsonText(report, "targetCluster"), reader.jsonText(target, "targetCluster")),
                reader.firstNonBlank(reader.jsonText(report, "operatorName"), reader.jsonText(target, "operator")),
                reader.firstNonBlank(reader.jsonText(report, "billingPeriod"), reader.jsonText(target, "billingPeriod")),
                chargebackCloseoutWindow(report, target),
                reader.jsonInt(summary, "checkCount"),
                reader.jsonInt(summary, "passCount"),
                reader.jsonInt(summary, "failureCount"),
                reader.jsonInt(summary, "plannedCount"),
                reader.jsonBoolean(report, "summaryValid"),
                reader.jsonBoolean(report, "confirmationsValid"),
                reader.jsonBoolean(closeoutSnapshot, "valid"),
                reader.jsonBoolean(closeoutSnapshot, "statusClosed"),
                reader.jsonBoolean(closeoutSnapshot, "billingPeriodMatches"),
                reader.jsonInt(closeoutCounts, "scanLimit"),
                reader.jsonBoolean(closeoutSnapshot, "sourceTruncated"),
                reader.jsonBoolean(closeoutSnapshot, "sourceComplete"),
                reader.jsonInt(closeoutCounts, "truncationBlockerCount"),
                reader.jsonBoolean(closeoutSnapshot, "closeoutReady"),
                reader.jsonBoolean(report, "noRawDataStored") || reader.jsonBoolean(closeoutSnapshot, "noRawDataStored"),
                Math.max(reader.jsonLong(report, "reconciliationDifferenceMinorUnits"), reader.jsonLong(closeoutCounts, "reconciliationDifferenceMinorUnits")),
                reader.jsonInt(closeoutCounts, "invoiceDraftCount"),
                reader.jsonInt(closeoutCounts, "finalInvoiceCount"),
                reader.jsonInt(closeoutCounts, "paymentRequestedCount"),
                reader.jsonInt(closeoutCounts, "paymentHandoffCount"),
                reader.jsonInt(closeoutCounts, "paidInvoiceCount"),
                reader.jsonBoolean(rawDataFlags, "rawCustomerPaymentDataStored"),
                reader.jsonBoolean(rawDataFlags, "rawProviderResponseStored"),
                reader.jsonBoolean(rawDataFlags, "rawSecretValuesStored"),
                reader.jsonText(paymentProviderAdapterReadiness, "status"),
                reader.jsonInt(paymentProviderAdapterReadiness, "profileCount"),
                reader.jsonInt(paymentProviderAdapterReadiness, "webhookReadyProfileCount"),
                reader.jsonInt(paymentProviderAdapterReadiness, "nativeApiReadyProfileCount"),
                Map.copyOf(reader.jsonBooleanMap(report.path("confirmations"))),
                Map.copyOf(reader.jsonTextMap(report.path("evidenceRefs"))),
                commercialEvidenceChecks(reader.firstArrayNode(report.path("checks"), report.path("topChecks"))),
                reader.jsonText(report, "decisionRule"),
                reader.jsonText(report, "scopePolicy"),
                reader.jsonText(report, "secretPolicy")
        );
    }

    public DashboardEnterpriseAuthSmokeEvidenceResponse enterpriseAuthSmokeEvidenceSnapshot() {
        JsonNode report = reader.readOptionalJsonReport(properties.getEnterpriseAuthSmokeEvidenceReportPath());
        return enterpriseAuthSmokeEvidenceSnapshotFromNode(report, true);
    }

    public DashboardEnterpriseAuthSmokeEvidenceResponse enterpriseAuthSmokeEvidenceSnapshotFromNode(
            JsonNode report,
            boolean emptyWhenMissing
    ) {
        if (report == null || report.isMissingNode() || report.isNull() || !report.isObject()) {
            return emptyWhenMissing ? DashboardEnterpriseAuthSmokeEvidenceResponse.empty() : null;
        }
        JsonNode summary = reader.summaryOrSelf(report);
        return new DashboardEnterpriseAuthSmokeEvidenceResponse(
                reader.jsonText(report, "result"),
                reader.jsonText(report, "generatedAt"),
                reader.jsonText(report, "executionMode"),
                reader.jsonText(report, "apiBase"),
                reader.jsonBoolean(report, "requireOidc"),
                reader.jsonBoolean(report, "requireLdap"),
                reader.jsonBoolean(report, "requireAuditEvents"),
                Map.copyOf(reader.jsonBooleanMap(report.path("inputs"))),
                Map.copyOf(reader.jsonTextMap(report.path("scopeOut"))),
                reader.jsonInt(summary, "passCount"),
                reader.jsonInt(summary, "failCount"),
                reader.jsonInt(summary, "blockedCount"),
                reader.jsonInt(summary, "plannedCount"),
                reader.jsonInt(summary, "skippedCount"),
                enterpriseAuthSmokeChecks(reader.firstArrayNode(report.path("checks"), report.path("topChecks"))),
                reader.jsonText(report, "decisionRule"),
                reader.jsonText(report, "secretPolicy")
        );
    }

    public DashboardEnterpriseAuthJitRollbackEvidenceResponse enterpriseAuthJitRollbackEvidenceSnapshot() {
        JsonNode report = reader.readOptionalJsonReport(properties.getEnterpriseAuthJitRollbackEvidenceReportPath());
        return enterpriseAuthJitRollbackEvidenceSnapshotFromNode(report, true);
    }

    public DashboardEnterpriseAuthJitRollbackEvidenceResponse enterpriseAuthJitRollbackEvidenceSnapshotFromNode(
            JsonNode report,
            boolean emptyWhenMissing
    ) {
        if (report == null || report.isMissingNode() || report.isNull() || !report.isObject()) {
            return emptyWhenMissing ? DashboardEnterpriseAuthJitRollbackEvidenceResponse.empty() : null;
        }
        JsonNode summary = reader.summaryOrSelf(report);
        return new DashboardEnterpriseAuthJitRollbackEvidenceResponse(
                reader.jsonText(report, "result"),
                reader.jsonText(report, "generatedAt"),
                reader.jsonText(report, "environmentName"),
                reader.jsonText(report, "targetCluster"),
                reader.jsonText(report, "operatorName"),
                reader.jsonText(report, "evidenceRef"),
                Map.copyOf(reader.jsonTextMap(report.path("reviewWindow"))),
                enterpriseAuthJitRollbackSmokeSummary(report.path("enterpriseAuthSmokeSnapshot")),
                Map.copyOf(reader.jsonTextMap(report.path("evidenceRefs"))),
                Map.copyOf(reader.jsonBooleanMap(report.path("confirmations"))),
                reader.jsonInt(summary, "failureCount"),
                reader.jsonInt(summary, "checkCount"),
                commercialEvidenceChecks(reader.firstArrayNode(report.path("checks"), report.path("topChecks"))),
                reader.jsonText(report, "decisionRule"),
                reader.jsonText(report, "scopePolicy"),
                reader.jsonText(report, "secretPolicy")
        );
    }

    public DashboardSupportEscalationHandoffEvidenceResponse supportEscalationHandoffEvidenceSnapshot() {
        JsonNode report = reader.readOptionalJsonReport(properties.getSupportEscalationHandoffEvidenceReportPath());
        if (report == null) {
            return DashboardSupportEscalationHandoffEvidenceResponse.empty();
        }
        JsonNode summary = reader.summaryOrSelf(report);
        return new DashboardSupportEscalationHandoffEvidenceResponse(
                reader.jsonText(report, "result"),
                reader.jsonText(report, "generatedAt"),
                reader.jsonText(report, "environmentName"),
                reader.jsonText(report, "targetCluster"),
                reader.jsonText(report, "operator"),
                Map.copyOf(reader.jsonTextMap(report.path("reviewWindow"))),
                Map.copyOf(reader.jsonTextMap(report.path("evidence"))),
                Map.copyOf(reader.jsonBooleanMap(report.path("documentSnapshot"))),
                Map.copyOf(reader.jsonBooleanMap(report.path("confirmations"))),
                reader.jsonInt(summary, "passCount"),
                reader.jsonInt(summary, "failureCount"),
                reader.jsonInt(summary, "totalCount"),
                supportEscalationHandoffChecks(report.path("checks")),
                reader.jsonText(report, "scopePolicy"),
                reader.jsonText(report, "secretPolicy"),
                reader.jsonText(report, "decisionRule")
        );
    }

    private void addIamRbacEvidenceItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardIamRbacEvidenceResponse evidence = iamRbacEvidenceSnapshot();
        if (evidence.result().isBlank() || "passed".equalsIgnoreCase(evidence.result())) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "IAM_RBAC_EVIDENCE",
                "IAM/RBAC evidence is %s: status=%s, failures=%d, gaps=%d.".formatted(
                        evidence.result(),
                        evidence.status().isBlank() ? "unknown" : evidence.status(),
                        evidence.failedCount(),
                        evidence.gaps().size()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "IAM/RBAC evidence",
                reader.nonNullPath(properties.getIamRbacEvidenceReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\finalize-iam-rbac-readiness.ps1 -FailIfNotPassed",
                ".github/workflows/iam-rbac-finalizer-ci.yml",
                "",
                evidence.secretPolicy().isBlank()
                        ? "Run IAM/RBAC finalizer evidence before production/B2B readiness."
                        : evidence.secretPolicy()
        );
    }

    private void addSecurityEvidenceItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardSecurityEvidenceResponse evidence = securityEvidenceSnapshot();
        if (evidence.result().isBlank() || "passed".equalsIgnoreCase(evidence.result())) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "SECURITY_EVIDENCE_FINALIZE",
                "Security evidence finalizer is %s: failures=%d, image=%s, container=%s.".formatted(
                        evidence.result(),
                        evidence.failureCount(),
                        evidence.imageSigning().result().isBlank() ? "missing" : evidence.imageSigning().result(),
                        evidence.containerSecurity().result().isBlank() ? "missing" : evidence.containerSecurity().result()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Security evidence",
                reader.nonNullPath(properties.getSecurityEvidenceFinalizeReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\finalize-security-evidence.ps1",
                ".github/workflows/security-evidence-finalizer-ci.yml",
                "",
                evidence.secretPolicy().isBlank()
                        ? "Promote non-synthetic image signing and container scan/SBOM evidence before production/B2B readiness."
                        : evidence.secretPolicy()
        );
    }

    private DashboardImageSigningEvidenceResponse imageSigningEvidenceSnapshot() {
        JsonNode report = reader.readOptionalJsonReport(properties.getImageSigningEvidenceReportPath());
        if (report == null) {
            return DashboardImageSigningEvidenceResponse.empty();
        }
        JsonNode backend = report.path("backend");
        JsonNode frontend = report.path("frontend");
        return new DashboardImageSigningEvidenceResponse(
                reader.jsonText(report, "result"),
                reader.jsonText(report, "generatedAt"),
                reader.jsonInt(report, "failureCount"),
                reader.jsonText(report, "version"),
                reader.jsonText(report, "commitSha"),
                reader.jsonText(report, "sourceRunUrl"),
                reader.jsonText(report, "issuer"),
                reader.jsonText(report, "signingMode"),
                reader.jsonText(backend, "versionRef"),
                reader.jsonText(backend, "shaRef"),
                reader.jsonText(backend, "digest"),
                reader.jsonBoolean(backend, "versionSignatureVerified"),
                reader.jsonBoolean(backend, "shaSignatureVerified"),
                reader.jsonText(frontend, "versionRef"),
                reader.jsonText(frontend, "shaRef"),
                reader.jsonText(frontend, "digest"),
                reader.jsonBoolean(frontend, "versionSignatureVerified"),
                reader.jsonBoolean(frontend, "shaSignatureVerified"),
                reader.jsonText(report, "secretPolicy")
        );
    }

    private DashboardContainerSecurityEvidenceResponse containerSecurityEvidenceSnapshot() {
        JsonNode report = reader.readOptionalJsonReport(properties.getContainerSecurityEvidenceReportPath());
        if (report == null) {
            return DashboardContainerSecurityEvidenceResponse.empty();
        }
        JsonNode scans = report.path("scans");
        JsonNode sbom = report.path("sbom");
        JsonNode backendSbom = sbom.path("backend");
        JsonNode frontendSbom = sbom.path("frontend");
        return new DashboardContainerSecurityEvidenceResponse(
                reader.jsonText(report, "result"),
                reader.jsonText(report, "generatedAt"),
                reader.jsonInt(report, "failureCount"),
                reader.jsonText(report, "backendImage"),
                reader.jsonText(report, "frontendImage"),
                reader.jsonText(report, "commitSha"),
                reader.jsonText(report, "sourceRunUrl"),
                reader.jsonText(report, "artifactName"),
                reader.jsonText(scans, "severity"),
                reader.jsonBoolean(scans, "ignoreUnfixed"),
                reader.jsonBoolean(scans, "backendScanPassed"),
                reader.jsonBoolean(scans, "frontendScanPassed"),
                reader.jsonBoolean(backendSbom, "valid"),
                reader.jsonInt(backendSbom, "packageCount"),
                reader.jsonLong(backendSbom, "byteSize"),
                reader.jsonText(backendSbom, "sha256"),
                reader.jsonBoolean(frontendSbom, "valid"),
                reader.jsonInt(frontendSbom, "packageCount"),
                reader.jsonLong(frontendSbom, "byteSize"),
                reader.jsonText(frontendSbom, "sha256"),
                reader.jsonText(report, "secretPolicy")
        );
    }

    private void addSecretRotationEvidenceItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardSecretRotationEvidenceResponse evidence = secretRotationEvidenceSnapshot();
        if (evidence.result().isBlank() || "passed".equalsIgnoreCase(evidence.result())) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "SECRET_ROTATION_EVIDENCE",
                "Secret rotation evidence is %s: coreRotated=%d/%d, failures=%d, planned=%d.".formatted(
                        evidence.result(),
                        evidence.coreRotatedCount(),
                        evidence.coreRequiredCount(),
                        evidence.failureCount(),
                        evidence.plannedCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Secret rotation",
                reader.nonNullPath(properties.getSecretRotationEvidenceReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-secret-rotation-evidence.ps1",
                ".github/workflows/manual-secret-rotation-evidence.yml",
                "",
                evidence.secretPolicy().isBlank()
                        ? "Collect target secret/certificate rotation evidence before production/B2B readiness."
                        : evidence.secretPolicy()
        );
    }

    private void addCommercialIntegrationEvidenceItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardCommercialIntegrationEvidenceResponse evidence = commercialIntegrationEvidenceSnapshot();
        if (evidence.result().isBlank() || "passed".equalsIgnoreCase(evidence.result())) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "COMMERCIAL_INTEGRATION_EVIDENCE",
                "Commercial integration evidence is %s: requiredVerified=%d/%d, failures=%d, planned=%d.".formatted(
                        evidence.result(),
                        evidence.requiredVerifiedCount(),
                        evidence.requiredCount(),
                        evidence.failureCount(),
                        evidence.plannedCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Commercial integration",
                reader.nonNullPath(properties.getCommercialIntegrationEvidenceReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-commercial-integration-evidence.ps1",
                ".github/workflows/manual-commercial-integration-evidence.yml",
                "",
                evidence.secretPolicy().isBlank()
                        ? "Collect sanitized target commercial integration evidence before production/B2B readiness."
                        : evidence.secretPolicy()
        );
    }

    private void addCommercialApprovalEvidenceItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardCommercialApprovalEvidenceResponse evidence = commercialApprovalEvidenceSnapshot();
        if (evidence.result().isBlank() || "passed".equalsIgnoreCase(evidence.result())) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "COMMERCIAL_APPROVAL_EVIDENCE",
                "Commercial approval evidence is %s: failures=%d, checks=%d, priceListApproved=%d.".formatted(
                        evidence.result(),
                        evidence.failureCount(),
                        evidence.checkCount(),
                        evidence.pricingPolicyProposalApprovedPriceListCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Commercial approval",
                reader.nonNullPath(properties.getCommercialApprovalEvidenceReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-commercial-approval-evidence.ps1",
                ".github/workflows/manual-commercial-approval-evidence.yml",
                "",
                evidence.secretPolicy().isBlank()
                        ? "Collect sanitized target commercial/legal approval evidence before production/B2B readiness."
                        : evidence.secretPolicy()
        );
    }

    private void addEnterpriseAuthSmokeEvidenceItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardEnterpriseAuthSmokeEvidenceResponse evidence = enterpriseAuthSmokeEvidenceSnapshot();
        if (evidence.result().isBlank() || "passed".equalsIgnoreCase(evidence.result()) || "scope-out".equalsIgnoreCase(evidence.result())) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "ENTERPRISE_AUTH_SMOKE_EVIDENCE",
                "Enterprise auth smoke evidence is %s: pass=%d, fail=%d, blocked=%d, planned=%d.".formatted(
                        evidence.result(),
                        evidence.passCount(),
                        evidence.failCount(),
                        evidence.blockedCount(),
                        evidence.plannedCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Enterprise auth smoke",
                reader.nonNullPath(properties.getEnterpriseAuthSmokeEvidenceReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-enterprise-auth-smoke-plan.ps1",
                ".github/workflows/enterprise-auth-smoke-ci.yml",
                "",
                evidence.secretPolicy().isBlank()
                        ? "Collect target IdP/directory smoke evidence or record an explicit commercial scope-out."
                        : evidence.secretPolicy()
        );
    }

    private void addEnterpriseAuthJitRollbackEvidenceItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardEnterpriseAuthJitRollbackEvidenceResponse evidence = enterpriseAuthJitRollbackEvidenceSnapshot();
        if (evidence.result().isBlank() || "passed".equalsIgnoreCase(evidence.result())) {
            return;
        }
        String smokeResult = evidence.enterpriseAuthSmokeSnapshot() == null
                ? "missing"
                : evidence.enterpriseAuthSmokeSnapshot().result().isBlank()
                        ? "missing"
                        : evidence.enterpriseAuthSmokeSnapshot().result();
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "ENTERPRISE_AUTH_JIT_ROLLBACK_EVIDENCE",
                "Enterprise auth JIT rollback evidence is %s: failures=%d, checks=%d, smoke=%s.".formatted(
                        evidence.result(),
                        evidence.failureCount(),
                        evidence.checkCount(),
                        smokeResult
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Enterprise auth JIT rollback",
                reader.nonNullPath(properties.getEnterpriseAuthJitRollbackEvidenceReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-enterprise-auth-jit-rollback-evidence.ps1",
                "",
                "",
                evidence.secretPolicy().isBlank()
                        ? "Collect target JIT rollback/runbook evidence when admin-approved JIT provisioning is in production scope."
                        : evidence.secretPolicy()
        );
    }

    private void addSupportEscalationHandoffEvidenceItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardSupportEscalationHandoffEvidenceResponse evidence = supportEscalationHandoffEvidenceSnapshot();
        if (evidence.result().isBlank() || "passed".equalsIgnoreCase(evidence.result())) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "SUPPORT_ESCALATION_HANDOFF_EVIDENCE",
                "Support escalation handoff evidence is %s: failures=%d/%d.".formatted(
                        evidence.result(),
                        evidence.failureCount(),
                        evidence.totalCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Support escalation handoff",
                reader.nonNullPath(properties.getSupportEscalationHandoffEvidenceReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-support-escalation-handoff-evidence.ps1 -EnvironmentName <env> -TargetCluster <cluster> -Operator <operator> -ReviewStartedAt <iso-time> -ReviewCompletedAt <iso-time> -ChangeApprovalRef <change-id> -OperationsHandoffPackageRef <ref> -RunbookReviewRef <ref> -TroubleshootingReviewRef <ref> -RollbackReviewRef <ref> -SupportEscalationRef <ref> -SupportSlaRef <ref> -KnownGapsRef <ref> -EvidenceRef <ref> -ConfirmRunbookReviewed -ConfirmTroubleshootingReviewed -ConfirmRollbackPathReviewed -ConfirmSupportEscalationReviewed -ConfirmSupportSlaReviewed -ConfirmKnownGapsAccepted -ConfirmOperationsHandoffReferenceReady -ConfirmNoCredentialValues -FailIfNotPassed",
                ".github/workflows/manual-support-escalation-handoff-evidence.yml",
                "",
                evidence.secretPolicy().isBlank()
                        ? "Record reviewed support escalation, support SLA, runbook, rollback, and known-gap references before operations handoff package finalization."
                        : evidence.secretPolicy()
        );
    }

    private List<DashboardIamRbacEvidenceCommandResponse> iamRbacEvidenceCommands(JsonNode commandNodes) {
        if (!commandNodes.isArray()) {
            return List.of();
        }
        ArrayList<DashboardIamRbacEvidenceCommandResponse> commands = new ArrayList<>();
        for (JsonNode command : commandNodes) {
            commands.add(new DashboardIamRbacEvidenceCommandResponse(
                    reader.jsonText(command, "name"),
                    reader.jsonText(command, "command"),
                    reader.jsonText(command, "workingDirectory")
            ));
        }
        return List.copyOf(commands);
    }

    private List<DashboardIamRbacEvidenceStepResponse> iamRbacEvidenceSteps(JsonNode stepNodes) {
        if (!stepNodes.isArray()) {
            return List.of();
        }
        ArrayList<DashboardIamRbacEvidenceStepResponse> steps = new ArrayList<>();
        for (JsonNode step : stepNodes) {
            steps.add(new DashboardIamRbacEvidenceStepResponse(
                    reader.jsonText(step, "name"),
                    reader.jsonText(step, "result"),
                    reader.jsonInt(step, "exitCode"),
                    reader.jsonText(step, "notes")
            ));
        }
        return List.copyOf(steps);
    }

    private List<DashboardSecurityEvidenceCheckResponse> securityEvidenceChecks(JsonNode checkNodes) {
        if (!checkNodes.isArray()) {
            return List.of();
        }
        ArrayList<DashboardSecurityEvidenceCheckResponse> checks = new ArrayList<>();
        for (JsonNode check : checkNodes) {
            checks.add(new DashboardSecurityEvidenceCheckResponse(
                    reader.jsonText(check, "name"),
                    reader.jsonBoolean(check, "passed"),
                    reader.jsonText(check, "detail"),
                    reader.jsonText(check, "evidencePath")
            ));
        }
        return List.copyOf(checks);
    }

    private List<DashboardSecretRotationItemResponse> secretRotationItems(JsonNode rotationNodes) {
        if (!rotationNodes.isArray()) {
            return List.of();
        }
        ArrayList<DashboardSecretRotationItemResponse> rotations = new ArrayList<>();
        for (JsonNode rotation : rotationNodes) {
            rotations.add(new DashboardSecretRotationItemResponse(
                    reader.jsonText(rotation, "id"),
                    reader.jsonText(rotation, "name"),
                    reader.jsonBoolean(rotation, "core"),
                    reader.jsonBoolean(rotation, "rotated"),
                    reader.jsonText(rotation, "note")
            ));
        }
        return List.copyOf(rotations);
    }

    private List<DashboardSecretRotationCheckResponse> secretRotationChecks(JsonNode checkNodes) {
        if (!checkNodes.isArray()) {
            return List.of();
        }
        ArrayList<DashboardSecretRotationCheckResponse> checks = new ArrayList<>();
        for (JsonNode check : checkNodes) {
            checks.add(new DashboardSecretRotationCheckResponse(
                    reader.jsonText(check, "id"),
                    reader.jsonText(check, "name"),
                    reader.jsonText(check, "status"),
                    reader.jsonBoolean(check, "passed"),
                    reader.jsonText(check, "detail")
            ));
        }
        return List.copyOf(checks);
    }

    private Map<String, String> chargebackCloseoutWindow(JsonNode report, JsonNode target) {
        JsonNode closeoutWindow = report.path("closeoutWindow");
        if (closeoutWindow.isObject()) {
            return Map.copyOf(reader.jsonTextMap(closeoutWindow));
        }
        LinkedHashMap<String, String> window = new LinkedHashMap<>();
        reader.putIfNotBlank(window, "startedAt", reader.jsonText(target, "closeoutStartedAt"));
        reader.putIfNotBlank(window, "completedAt", reader.jsonText(target, "closeoutCompletedAt"));
        return Map.copyOf(window);
    }

    private List<DashboardCommercialEvidenceCheckResponse> commercialEvidenceChecks(JsonNode checkNodes) {
        if (!checkNodes.isArray()) {
            return List.of();
        }
        ArrayList<DashboardCommercialEvidenceCheckResponse> checks = new ArrayList<>();
        for (JsonNode check : checkNodes) {
            checks.add(new DashboardCommercialEvidenceCheckResponse(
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

    private List<DashboardEnterpriseAuthSmokeCheckResponse> enterpriseAuthSmokeChecks(JsonNode checkNodes) {
        if (!checkNodes.isArray()) {
            return List.of();
        }
        ArrayList<DashboardEnterpriseAuthSmokeCheckResponse> checks = new ArrayList<>();
        for (JsonNode check : checkNodes) {
            checks.add(new DashboardEnterpriseAuthSmokeCheckResponse(
                    reader.jsonText(check, "id"),
                    reader.jsonText(check, "name"),
                    reader.jsonText(check, "category"),
                    reader.jsonText(check, "endpoint"),
                    reader.jsonText(check, "status"),
                    reader.jsonText(check, "detail"),
                    reader.jsonTextList(check, "requiredInputs")
            ));
        }
        return List.copyOf(checks);
    }

    private DashboardEnterpriseAuthJitRollbackSmokeSummaryResponse enterpriseAuthJitRollbackSmokeSummary(JsonNode summary) {
        if (summary == null || summary.isMissingNode() || summary.isNull() || !summary.isObject()) {
            return DashboardEnterpriseAuthJitRollbackSmokeSummaryResponse.empty();
        }
        return new DashboardEnterpriseAuthJitRollbackSmokeSummaryResponse(
                reader.jsonBoolean(summary, "provided"),
                reader.jsonBoolean(summary, "parsed"),
                reader.jsonText(summary, "formatVersion"),
                reader.jsonText(summary, "result"),
                reader.jsonText(summary, "executionMode"),
                reader.jsonInt(summary, "passCount"),
                reader.jsonInt(summary, "failCount"),
                reader.jsonInt(summary, "blockedCount"),
                reader.jsonInt(summary, "plannedCount"),
                reader.jsonBoolean(summary, "scopeOutAccepted"),
                reader.jsonText(summary, "detail")
        );
    }

    private List<DashboardSupportEscalationHandoffCheckResponse> supportEscalationHandoffChecks(JsonNode checkNodes) {
        if (!checkNodes.isArray()) {
            return List.of();
        }
        ArrayList<DashboardSupportEscalationHandoffCheckResponse> checks = new ArrayList<>();
        for (JsonNode check : checkNodes) {
            checks.add(new DashboardSupportEscalationHandoffCheckResponse(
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
}
