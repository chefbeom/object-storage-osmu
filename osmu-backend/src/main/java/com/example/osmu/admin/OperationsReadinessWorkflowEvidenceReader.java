package com.example.osmu.admin;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Reads operations readiness summary, evidence plan/invocation/unblock/preflight/run-id/collection/import/finalize,
 * handoff, handoff package, convergence, and Kubernetes report sync artifacts.
 */
@Component
public class OperationsReadinessWorkflowEvidenceReader {

    private final OperationsReadinessProperties properties;
    private final ReadinessEvidenceFileReader reader;
    private final OperationsReadinessInfrastructureEvidenceReader infrastructureReader;
    private final OperationsReadinessSecurityCommercialEvidenceReader securityCommercialReader;

    public OperationsReadinessWorkflowEvidenceReader(
            OperationsReadinessProperties properties,
            ReadinessEvidenceFileReader reader,
            OperationsReadinessInfrastructureEvidenceReader infrastructureReader,
            OperationsReadinessSecurityCommercialEvidenceReader securityCommercialReader
    ) {
        this.properties = properties;
        this.reader = reader;
        this.infrastructureReader = infrastructureReader;
        this.securityCommercialReader = securityCommercialReader;
    }

    public void addLeadItems(ArrayList<DashboardReadinessItemResponse> items) {
        JsonNode readinessReport = reader.readOptionalJsonReport(properties.getReportPath());
        if (readinessReport != null) {
            String result = reader.jsonText(readinessReport, "result");
            String summary = reader.jsonText(readinessReport, "summary");
            if (!"ready".equalsIgnoreCase(result)) {
                reader.addReadinessItem(
                        items,
                        "WARNING",
                        "OPERATIONS",
                        "OPERATIONS_READINESS_PENDING",
                        "Operations readiness remains %s%s.".formatted(
                                result.isBlank() ? "unknown" : result,
                                summary.isBlank() ? "" : ": " + summary
                        ),
                        "dashboard",
                        "dashboard-readiness-panel",
                        "Operations readiness"
                );
            }
            addOperationsEvidencePlanItem(items);
            addOperationsEvidenceInvocationItem(items);
            addOperationsInvocationUnblockPlanItem(items);
            addOperationsDispatchPreflightItem(items);
            addOperationsWorkflowRunIdPlanItem(items);
            addOperationsArtifactCollectionPlanItem(items);
            addPendingOperationsReadinessChecks(items, readinessReport);
        }
        addOperationsEvidenceHandoffItem(items);
        addOperationsHandoffPackageItem(items);
    }

    public void addTrailingItems(ArrayList<DashboardReadinessItemResponse> items) {
        addOperationsReadinessArtifactImportItem(items);
        addOperationsReadinessFinalizeItem(items);
        addOperationsReadinessConvergenceItem(items);
        addKubernetesOperationsReportSyncItem(items);
    }

    public DashboardOperationsReadinessSummaryResponse operationsReadinessSummarySnapshot() {
        JsonNode readinessReport = reader.readOptionalJsonReport(properties.getReportPath());
        if (readinessReport == null) {
            return DashboardOperationsReadinessSummaryResponse.empty();
        }
        ArrayList<DashboardOperationsReadinessCategoryCountResponse> pendingCategoryCounts = new ArrayList<>();
        JsonNode pendingCategoryNodes = readinessReport.path("pendingCategoryCounts");
        if (pendingCategoryNodes.isArray()) {
            for (JsonNode categoryCount : pendingCategoryNodes) {
                pendingCategoryCounts.add(new DashboardOperationsReadinessCategoryCountResponse(
                        reader.jsonText(categoryCount, "category"),
                        reader.jsonInt(categoryCount, "count")
                ));
            }
        }
        ArrayList<DashboardOperationsReadinessRemediationResponse> pendingRemediations = new ArrayList<>();
        JsonNode pendingRemediationNodes = readinessReport.path("pendingRemediations");
        if (pendingRemediationNodes.isArray()) {
            for (JsonNode remediation : pendingRemediationNodes) {
                pendingRemediations.add(new DashboardOperationsReadinessRemediationResponse(
                        reader.jsonText(remediation, "name"),
                        reader.jsonText(remediation, "category"),
                        reader.jsonText(remediation, "evidencePath"),
                        reader.jsonText(remediation, "requiredEvidence"),
                        reader.jsonText(remediation, "detail"),
                        reader.jsonText(remediation, "command"),
                        reader.jsonText(remediation, "workflow"),
                        reader.jsonText(remediation, "workflowCommand"),
                        reader.jsonText(remediation, "note")
                ));
            }
        }
        return new DashboardOperationsReadinessSummaryResponse(
                reader.jsonText(readinessReport, "result"),
                reader.jsonText(readinessReport, "summary"),
                reader.nonNullPath(properties.getReportPath()),
                reader.jsonText(readinessReport, "generatedAt"),
                reader.jsonInt(readinessReport, "passedCount"),
                reader.jsonInt(readinessReport, "pendingCount"),
                reader.jsonInt(readinessReport, "totalCount"),
                reader.jsonInt(readinessReport, "checkCount"),
                reader.jsonText(readinessReport, "pendingCategorySummary"),
                List.copyOf(pendingCategoryCounts),
                reader.jsonInt(readinessReport, "pendingRemediationCount"),
                List.copyOf(pendingRemediations),
                reader.jsonText(readinessReport, "decisionRule")
        );
    }

    public DashboardOperationsEvidencePlanResponse operationsEvidencePlanSnapshot() {
        JsonNode evidencePlanReport = reader.readOptionalJsonReport(properties.getEvidencePlanReportPath());
        if (evidencePlanReport == null) {
            return DashboardOperationsEvidencePlanResponse.empty();
        }
        ArrayList<DashboardOperationsEvidenceActionResponse> actions = new ArrayList<>();
        JsonNode actionNodes = evidencePlanReport.path("actions");
        if (actionNodes.isArray()) {
            for (JsonNode action : actionNodes) {
                actions.add(new DashboardOperationsEvidenceActionResponse(
                        reader.jsonInt(action, "order"),
                        reader.jsonText(action, "name"),
                        reader.jsonText(action, "category"),
                        reader.jsonText(action, "actionType"),
                        reader.jsonText(action, "evidencePath"),
                        reader.jsonText(action, "requiredEvidence"),
                        reader.jsonText(action, "currentDetail"),
                        reader.jsonText(action, "localCommand"),
                        reader.jsonText(action, "workflow"),
                        reader.jsonText(action, "workflowCommand"),
                        reader.jsonText(action, "dispatchUrl"),
                        reader.jsonText(action, "recommendedCommand"),
                        reader.jsonTextList(action, "operatorInputs"),
                        reader.jsonBoolean(action, "hasPlaceholders"),
                        reader.jsonBoolean(action, "requiresOperatorApproval"),
                        reader.jsonBoolean(action, "requiresKubeconfigSecret"),
                        reader.jsonText(action, "note")
                ));
            }
        }
        ArrayList<DashboardOperationsEvidencePlanCategoryCountResponse> pendingCategoryCounts = new ArrayList<>();
        JsonNode pendingCategoryNodes = evidencePlanReport.path("pendingCategoryCounts");
        if (pendingCategoryNodes.isArray()) {
            for (JsonNode categoryCount : pendingCategoryNodes) {
                pendingCategoryCounts.add(new DashboardOperationsEvidencePlanCategoryCountResponse(
                        reader.jsonText(categoryCount, "category"),
                        reader.jsonInt(categoryCount, "count")
                ));
            }
        }
        JsonNode actionSummary = evidencePlanReport.path("actionSummary");
        return new DashboardOperationsEvidencePlanResponse(
                reader.jsonText(evidencePlanReport, "result"),
                reader.jsonText(evidencePlanReport, "sourceSummary"),
                reader.jsonText(evidencePlanReport, "sourceReport"),
                reader.jsonInt(evidencePlanReport, "sourcePassedCount"),
                reader.jsonInt(evidencePlanReport, "sourcePendingCount"),
                reader.jsonInt(evidencePlanReport, "sourceTotalCount"),
                reader.jsonInt(evidencePlanReport, "sourceCheckCount"),
                reader.jsonInt(evidencePlanReport, "sourcePendingRemediationCount"),
                reader.jsonInt(evidencePlanReport, "sourcePendingRemediationEntryCount"),
                reader.jsonInt(evidencePlanReport, "sourcePendingRemediationActionCount"),
                reader.jsonInt(evidencePlanReport, "sourcePendingRemediationMissingActionCount"),
                reader.jsonBoolean(evidencePlanReport, "sourcePendingRemediationCoverageReady"),
                reader.jsonInt(evidencePlanReport, "pendingCount"),
                reader.jsonInt(evidencePlanReport, "actionCount"),
                reader.jsonInt(evidencePlanReport, "unplannedCount"),
                reader.jsonText(evidencePlanReport, "pendingCategorySummary"),
                List.copyOf(pendingCategoryCounts),
                new DashboardOperationsEvidencePlanSummaryResponse(
                        reader.jsonInt(actionSummary, "totalActions"),
                        reader.jsonInt(actionSummary, "kubernetesLiveActions"),
                        reader.jsonInt(actionSummary, "securityCiActions"),
                        reader.jsonInt(actionSummary, "operatorRemediationActions"),
                        reader.jsonInt(actionSummary, "requiresOperatorApprovalCount"),
                        reader.jsonInt(actionSummary, "requiresKubeconfigSecretCount"),
                        reader.jsonInt(actionSummary, "actionsWithPlaceholdersCount"),
                        reader.jsonInt(actionSummary, "unplannedCheckCount")
                ),
                List.copyOf(actions)
        );
    }

    public DashboardOperationsEvidenceInvocationResponse operationsEvidenceInvocationSnapshot() {
        JsonNode invocationReport = reader.readOptionalJsonReport(properties.getEvidencePlanInvocationReportPath());
        if (invocationReport == null) {
            return DashboardOperationsEvidenceInvocationResponse.empty();
        }
        ArrayList<DashboardOperationsEvidenceInvocationActionResponse> actions = new ArrayList<>();
        JsonNode actionNodes = invocationReport.path("actions");
        if (actionNodes.isArray()) {
            for (JsonNode action : actionNodes) {
                actions.add(new DashboardOperationsEvidenceInvocationActionResponse(
                        reader.jsonInt(action, "order"),
                        reader.jsonText(action, "name"),
                        reader.jsonText(action, "category"),
                        reader.jsonText(action, "actionType"),
                        reader.jsonText(action, "evidencePath"),
                        reader.jsonText(action, "commandMode"),
                        reader.jsonText(action, "command"),
                        reader.jsonText(action, "status"),
                        reader.jsonTextList(action, "blockReasons"),
                        reader.jsonTextList(action, "unresolvedPlaceholders"),
                        reader.jsonTextList(action, "invalidPlaceholders"),
                        reader.jsonBoolean(action, "requiresOperatorApproval"),
                        reader.jsonBoolean(action, "requiresKubeconfigSecret"),
                        reader.jsonNullableInt(action, "exitCode")
                ));
            }
        }
        return new DashboardOperationsEvidenceInvocationResponse(
                reader.jsonText(invocationReport, "result"),
                reader.jsonText(invocationReport, "sourceSummary"),
                reader.jsonText(invocationReport, "sourcePlan"),
                reader.jsonInt(invocationReport, "sourcePassedCount"),
                reader.jsonInt(invocationReport, "sourcePendingCount"),
                reader.jsonInt(invocationReport, "sourceTotalCount"),
                reader.jsonInt(invocationReport, "sourceCheckCount"),
                reader.jsonText(invocationReport, "commandMode"),
                reader.jsonText(invocationReport, "executionMode"),
                reader.jsonInt(invocationReport, "selectedActionCount"),
                reader.jsonIntList(invocationReport, "selectedActionOrders"),
                reader.jsonInt(invocationReport, "plannedCount"),
                reader.jsonInt(invocationReport, "blockedCount"),
                reader.jsonInt(invocationReport, "executedCount"),
                reader.jsonInt(invocationReport, "failedCount"),
                List.copyOf(actions)
        );
    }

    public DashboardOperationsInvocationUnblockPlanResponse operationsInvocationUnblockPlanSnapshot() {
        JsonNode unblockPlanReport = reader.readOptionalJsonReport(properties.getInvocationUnblockPlanReportPath());
        if (unblockPlanReport == null) {
            return DashboardOperationsInvocationUnblockPlanResponse.empty();
        }
        ArrayList<DashboardOperationsInvocationUnblockConfirmationGroupResponse> confirmationGroups = new ArrayList<>();
        JsonNode confirmationGroupNodes = unblockPlanReport.path("confirmationGroups");
        if (confirmationGroupNodes.isArray()) {
            for (JsonNode group : confirmationGroupNodes) {
                confirmationGroups.add(new DashboardOperationsInvocationUnblockConfirmationGroupResponse(
                        reader.jsonText(group, "kind"),
                        reader.jsonText(group, "label"),
                        reader.jsonText(group, "flag"),
                        reader.jsonInt(group, "actionCount"),
                        reader.jsonIntList(group, "actionOrders"),
                        reader.jsonText(group, "note")
                ));
            }
        }
        ArrayList<DashboardOperationsInvocationUnblockInputGroupResponse> requiredInputGroups = new ArrayList<>();
        JsonNode requiredInputGroupNodes = unblockPlanReport.path("requiredInputGroups");
        if (requiredInputGroupNodes.isArray()) {
            for (JsonNode group : requiredInputGroupNodes) {
                requiredInputGroups.add(new DashboardOperationsInvocationUnblockInputGroupResponse(
                        reader.jsonText(group, "placeholder"),
                        reader.jsonText(group, "parameter"),
                        reader.jsonText(group, "valueTemplate"),
                        reader.jsonInt(group, "actionCount"),
                        reader.jsonIntList(group, "actionOrders"),
                        reader.jsonTextList(group, "workflowInputs"),
                        reader.jsonInt(group, "occurrenceCount"),
                        reader.jsonBoolean(group, "ambiguousRepeatedPlaceholder"),
                        reader.jsonText(group, "note")
                ));
            }
        }
        ArrayList<DashboardOperationsInvocationUnblockActionResponse> actions = new ArrayList<>();
        JsonNode actionNodes = unblockPlanReport.path("actions");
        if (actionNodes.isArray()) {
            for (JsonNode action : actionNodes) {
                ArrayList<DashboardOperationsInvocationUnblockInputResponse> requiredInputs = new ArrayList<>();
                JsonNode inputNodes = action.path("requiredInputs");
                if (inputNodes.isArray()) {
                    for (JsonNode input : inputNodes) {
                        requiredInputs.add(new DashboardOperationsInvocationUnblockInputResponse(
                                reader.jsonText(input, "placeholder"),
                                reader.jsonText(input, "parameter"),
                                reader.jsonText(input, "valueTemplate"),
                                reader.jsonTextList(input, "workflowInputs"),
                                reader.jsonInt(input, "occurrenceCount"),
                                reader.jsonBoolean(input, "ambiguousRepeatedPlaceholder"),
                                reader.jsonText(input, "note")
                        ));
                    }
                }
                actions.add(new DashboardOperationsInvocationUnblockActionResponse(
                        reader.jsonInt(action, "order"),
                        reader.jsonText(action, "name"),
                        reader.jsonText(action, "category"),
                        reader.jsonText(action, "actionType"),
                        reader.jsonText(action, "evidencePath"),
                        reader.jsonText(action, "status"),
                        reader.jsonText(action, "commandMode"),
                        reader.jsonText(action, "command"),
                        reader.jsonTextList(action, "blockReasons"),
                        reader.jsonTextList(action, "unresolvedPlaceholders"),
                        reader.jsonTextList(action, "invalidPlaceholders"),
                        reader.jsonBoolean(action, "requiresOperatorApproval"),
                        reader.jsonBoolean(action, "requiresKubeconfigSecret"),
                        reader.jsonBoolean(action, "needsOperatorApprovalConfirmation"),
                        reader.jsonBoolean(action, "needsKubeconfigSecretConfirmation"),
                        List.copyOf(requiredInputs),
                        reader.jsonBoolean(action, "ambiguousRepeatedPlaceholders"),
                        reader.jsonText(action, "planCommand")
                ));
            }
        }
        return new DashboardOperationsInvocationUnblockPlanResponse(
                reader.jsonText(unblockPlanReport, "result"),
                reader.jsonText(unblockPlanReport, "sourceInvocationReport"),
                reader.jsonText(unblockPlanReport, "sourceResult"),
                reader.jsonText(unblockPlanReport, "sourceSummary"),
                reader.jsonInt(unblockPlanReport, "sourcePassedCount"),
                reader.jsonInt(unblockPlanReport, "sourcePendingCount"),
                reader.jsonInt(unblockPlanReport, "sourceTotalCount"),
                reader.jsonInt(unblockPlanReport, "sourceCheckCount"),
                reader.jsonInt(unblockPlanReport, "selectedActionCount"),
                reader.jsonInt(unblockPlanReport, "plannedCount"),
                reader.jsonInt(unblockPlanReport, "blockedCount"),
                reader.jsonInt(unblockPlanReport, "failedCount"),
                reader.jsonBoolean(unblockPlanReport, "needsKubeconfigSecretConfirmation"),
                reader.jsonBoolean(unblockPlanReport, "needsOperatorApprovalConfirmation"),
                reader.jsonInt(unblockPlanReport, "requiredPlaceholderCount"),
                reader.jsonInt(unblockPlanReport, "ambiguousRepeatedPlaceholderCount"),
                reader.jsonInt(unblockPlanReport, "confirmationGroupCount"),
                reader.jsonInt(unblockPlanReport, "requiredInputGroupCount"),
                reader.jsonIntList(unblockPlanReport, "blockedActionOrders"),
                reader.jsonIntList(unblockPlanReport, "plannedActionOrders"),
                reader.jsonText(unblockPlanReport, "confirmedPlanCommand"),
                reader.jsonText(unblockPlanReport, "blockedOnlyPlanCommand"),
                reader.jsonText(unblockPlanReport, "plannedOnlyCommand"),
                reader.jsonText(unblockPlanReport, "decisionRule"),
                List.copyOf(confirmationGroups),
                List.copyOf(requiredInputGroups),
                List.copyOf(actions)
        );
    }

    public DashboardOperationsDispatchPreflightResponse operationsDispatchPreflightSnapshot() {
        JsonNode preflightReport = reader.readOptionalJsonReport(properties.getDispatchPreflightReportPath());
        if (preflightReport == null) {
            return DashboardOperationsDispatchPreflightResponse.empty();
        }
        ArrayList<DashboardOperationsDispatchPreflightWorkflowFileResponse> workflowFiles = new ArrayList<>();
        JsonNode workflowNodes = preflightReport.path("workflowFiles");
        if (workflowNodes.isArray()) {
            for (JsonNode workflow : workflowNodes) {
                workflowFiles.add(new DashboardOperationsDispatchPreflightWorkflowFileResponse(
                        reader.jsonInt(workflow, "actionOrder"),
                        reader.jsonText(workflow, "workflow"),
                        reader.jsonText(workflow, "path"),
                        reader.jsonBoolean(workflow, "exists"),
                        reader.jsonText(workflow, "defaultBranchRef"),
                        reader.jsonBoolean(workflow, "existsOnDefaultBranch"),
                        reader.jsonText(workflow, "dispatchUrl"),
                        reader.jsonTextList(workflow, "requiredSecrets")
                ));
            }
        }
        ArrayList<DashboardOperationsDispatchPreflightCheckResponse> checks = new ArrayList<>();
        JsonNode checkNodes = preflightReport.path("checks");
        if (checkNodes.isArray()) {
            for (JsonNode check : checkNodes) {
                checks.add(new DashboardOperationsDispatchPreflightCheckResponse(
                        reader.jsonText(check, "code"),
                        reader.jsonText(check, "status"),
                        reader.jsonText(check, "message")
                ));
            }
        }
        ArrayList<DashboardOperationsDispatchPreflightInputResponse> requiredInputs = dispatchPreflightInputs(preflightReport.path("requiredInputs"));
        DashboardOperationsDispatchPreflightGitRefSafetyResponse gitRefSafety = null;
        JsonNode gitRefSafetyNode = preflightReport.path("gitRefSafety");
        if (gitRefSafetyNode.isObject()) {
            gitRefSafety = new DashboardOperationsDispatchPreflightGitRefSafetyResponse(
                    reader.jsonBoolean(gitRefSafetyNode, "checked"),
                    reader.jsonText(gitRefSafetyNode, "status"),
                    reader.jsonText(gitRefSafetyNode, "githubRef"),
                    reader.jsonText(gitRefSafetyNode, "currentBranch"),
                    reader.jsonText(gitRefSafetyNode, "commitSha"),
                    reader.jsonText(gitRefSafetyNode, "shortCommitSha"),
                    reader.jsonText(gitRefSafetyNode, "upstreamRef"),
                    reader.jsonText(gitRefSafetyNode, "upstreamCommitSha"),
                    reader.jsonInt(gitRefSafetyNode, "aheadCount"),
                    reader.jsonInt(gitRefSafetyNode, "behindCount"),
                    reader.jsonBoolean(gitRefSafetyNode, "workingTreeDirty"),
                    reader.jsonBoolean(gitRefSafetyNode, "githubRefMatchesCurrentBranch"),
                    reader.jsonBoolean(gitRefSafetyNode, "githubRefLikelyContainsCommit"),
                    reader.jsonText(gitRefSafetyNode, "suggestedGitHubRef"),
                    reader.jsonText(gitRefSafetyNode, "suggestedPushCommand"),
                    reader.jsonText(gitRefSafetyNode, "note")
            );
        }
        ArrayList<DashboardOperationsDispatchPreflightInputTemplateResponse> inputTemplates = new ArrayList<>();
        JsonNode templateNodes = preflightReport.path("inputTemplates");
        if (templateNodes.isArray()) {
            for (JsonNode template : templateNodes) {
                ArrayList<DashboardOperationsDispatchPreflightInputResponse> templateInputs =
                        dispatchPreflightInputs(template.path("inputs"));
                inputTemplates.add(new DashboardOperationsDispatchPreflightInputTemplateResponse(
                        reader.jsonInt(template, "actionOrder"),
                        reader.jsonText(template, "name"),
                        reader.jsonText(template, "category"),
                        reader.jsonText(template, "actionType"),
                        reader.jsonText(template, "commandMode"),
                        reader.jsonText(template, "workflow"),
                        reader.jsonText(template, "dispatchUrl"),
                        reader.jsonBoolean(template, "needsOperatorApprovalConfirmation"),
                        reader.jsonBoolean(template, "needsKubeconfigSecretConfirmation"),
                        reader.jsonTextList(template, "requiredSecrets"),
                        reader.jsonTextList(template, "workflowInputNames"),
                        reader.jsonBoolean(template, "readyToDispatch"),
                        reader.jsonInt(template, "missingInputCount"),
                        reader.jsonInt(template, "unsafeInputCount"),
                        reader.jsonInt(template, "invalidInputCount"),
                        reader.jsonInt(template, "ambiguousInputCount"),
                        reader.jsonTextList(template, "missingInputParameters"),
                        reader.jsonTextList(template, "unsafeInputParameters"),
                        reader.jsonTextList(template, "invalidInputParameters"),
                        List.copyOf(templateInputs),
                        reader.jsonTextList(template, "operatorChecklist")
                ));
            }
        }
        return new DashboardOperationsDispatchPreflightResponse(
                reader.jsonText(preflightReport, "result"),
                reader.jsonText(preflightReport, "sourceUnblockPlan"),
                reader.jsonText(preflightReport, "sourceResult"),
                reader.jsonInt(preflightReport, "sourcePassedCount"),
                reader.jsonInt(preflightReport, "sourcePendingCount"),
                reader.jsonInt(preflightReport, "sourceTotalCount"),
                reader.jsonInt(preflightReport, "sourceCheckCount"),
                reader.jsonInt(preflightReport, "selectedActionCount"),
                reader.jsonIntList(preflightReport, "selectedActionOrders"),
                reader.jsonInt(preflightReport, "readyActionCount"),
                reader.jsonIntList(preflightReport, "readyActionOrders"),
                reader.jsonInt(preflightReport, "blockedActionCount"),
                reader.jsonIntList(preflightReport, "blockedActionOrders"),
                reader.jsonBoolean(preflightReport, "needsKubeconfigSecretConfirmation"),
                reader.jsonBoolean(preflightReport, "needsOperatorApprovalConfirmation"),
                reader.jsonInt(preflightReport, "requiredInputCount"),
                reader.jsonInt(preflightReport, "missingInputCount"),
                reader.jsonInt(preflightReport, "ambiguousInputCount"),
                reader.jsonInt(preflightReport, "unsafeInputCount"),
                reader.jsonInt(preflightReport, "invalidInputCount"),
                reader.jsonInt(preflightReport, "failedCheckCount"),
                reader.jsonInt(preflightReport, "warningCheckCount"),
                reader.jsonTextList(preflightReport, "requiredGitHubSecrets"),
                reader.jsonText(preflightReport, "githubCliPath"),
                reader.jsonBoolean(preflightReport, "githubCliAvailableForDispatch"),
                reader.jsonText(preflightReport, "githubRepository"),
                reader.jsonText(preflightReport, "githubRef"),
                reader.jsonText(preflightReport, "defaultBranchRef"),
                reader.jsonBoolean(preflightReport, "githubApiTokenPresent"),
                reader.jsonBoolean(preflightReport, "githubApiDispatchAvailable"),
                reader.jsonTextList(preflightReport, "githubApiDispatchUnavailableReasons"),
                gitRefSafety,
                List.copyOf(workflowFiles),
                List.copyOf(checks),
                reader.jsonText(preflightReport, "readyPlanCommand"),
                reader.jsonText(preflightReport, "executeCommand"),
                reader.jsonText(preflightReport, "apiExecuteCommand"),
                reader.jsonText(preflightReport, "readySubsetPlanCommand"),
                reader.jsonText(preflightReport, "readySubsetExecuteCommand"),
                reader.jsonText(preflightReport, "readySubsetApiExecuteCommand"),
                List.copyOf(requiredInputs),
                List.copyOf(inputTemplates),
                reader.jsonText(preflightReport, "decisionRule")
        );
    }

    public DashboardOperationsWorkflowRunIdPlanResponse operationsWorkflowRunIdPlanSnapshot() {
        JsonNode runIdPlanReport = reader.readOptionalJsonReport(properties.getWorkflowRunIdPlanReportPath());
        if (runIdPlanReport == null) {
            return DashboardOperationsWorkflowRunIdPlanResponse.empty();
        }
        List<DashboardOperationsWorkflowRunIdInputResponse> workflowRunIdInputs = workflowRunIdInputs(runIdPlanReport.path("workflowRunIdInputs"));
        List<DashboardOperationsWorkflowRunIdInputResponse> securityEvidenceFinalizerRunIdInputHints =
                workflowRunIdInputs(runIdPlanReport.path("securityEvidenceFinalizerRunIdInputHints"));
        List<DashboardOperationsReadinessConvergenceCommandResponse> recommendedCommands =
                convergenceCommands(runIdPlanReport.path("recommendedCommands"));
        ArrayList<DashboardOperationsWorkflowRunResponse> workflows = new ArrayList<>();
        JsonNode workflowNodes = runIdPlanReport.path("workflows");
        if (workflowNodes.isArray()) {
            for (JsonNode workflow : workflowNodes) {
                workflows.add(new DashboardOperationsWorkflowRunResponse(
                        reader.jsonText(workflow, "workflow"),
                        reader.jsonInt(workflow, "sourceActionCount"),
                        reader.jsonInt(workflow, "primaryActionOrder"),
                        reader.jsonText(workflow, "primaryActionName"),
                        reader.jsonText(workflow, "primaryActionStatus"),
                        reader.jsonIntList(workflow, "actionOrders"),
                        reader.jsonTextList(workflow, "actionNames"),
                        reader.jsonTextList(workflow, "actionStatuses"),
                        reader.jsonTextList(workflow, "actionCategories"),
                        reader.jsonTextList(workflow, "actionTypes"),
                        reader.jsonText(workflow, "group"),
                        reader.jsonText(workflow, "queryCommand"),
                        reader.jsonText(workflow, "gitHubApiQueryUrl"),
                        reader.jsonText(workflow, "runListJsonFile"),
                        reader.jsonText(workflow, "runListJsonPath"),
                        reader.jsonBoolean(workflow, "runListJsonExists"),
                        reader.jsonText(workflow, "runListJsonNote"),
                        reader.jsonText(workflow, "runsUrl"),
                        reader.jsonText(workflow, "queryMode"),
                        reader.jsonInt(workflow, "candidateCount"),
                        reader.jsonText(workflow, "latestRunId"),
                        reader.jsonText(workflow, "latestStatus"),
                        reader.jsonText(workflow, "latestConclusion"),
                        reader.jsonText(workflow, "latestCreatedAt"),
                        reader.jsonText(workflow, "latestHeadSha"),
                        reader.jsonText(workflow, "latestUrl"),
                        reader.jsonText(workflow, "recommendedRunId"),
                        reader.jsonText(workflow, "recommendedHeadSha"),
                        reader.jsonText(workflow, "recommendedCreatedAt"),
                        reader.jsonText(workflow, "recommendedUrl"),
                        reader.jsonBoolean(workflow, "latestRunIsRecommended"),
                        reader.jsonBoolean(workflow, "readyForArtifactDownload"),
                        reader.jsonBoolean(workflow, "requiredForReadiness"),
                        reader.jsonText(workflow, "runIdParameter"),
                        reader.jsonText(workflow, "artifactName"),
                        reader.jsonText(workflow, "note")
                ));
            }
        }
        return new DashboardOperationsWorkflowRunIdPlanResponse(
                reader.jsonText(runIdPlanReport, "result"),
                reader.jsonText(runIdPlanReport, "sourceInvocationReport"),
                reader.jsonText(runIdPlanReport, "invocationResult"),
                reader.jsonText(runIdPlanReport, "sourceSummary"),
                reader.jsonInt(runIdPlanReport, "sourcePassedCount"),
                reader.jsonInt(runIdPlanReport, "sourcePendingCount"),
                reader.jsonInt(runIdPlanReport, "sourceTotalCount"),
                reader.jsonInt(runIdPlanReport, "sourceCheckCount"),
                reader.jsonIntList(runIdPlanReport, "selectedActionOrders"),
                reader.jsonText(runIdPlanReport, "branch"),
                reader.jsonText(runIdPlanReport, "githubRepository"),
                reader.jsonText(runIdPlanReport, "queryMode"),
                reader.jsonBoolean(runIdPlanReport, "githubApiTokenPresent"),
                reader.jsonBoolean(runIdPlanReport, "githubApiUnauthenticated"),
                reader.jsonBoolean(runIdPlanReport, "queryExecuted"),
                reader.jsonInt(runIdPlanReport, "queryExecutedCount"),
                reader.jsonInt(runIdPlanReport, "queryWorkflowCount"),
                reader.jsonInt(runIdPlanReport, "querySucceededCount"),
                reader.jsonInt(runIdPlanReport, "queryErrorCount"),
                reader.jsonInt(runIdPlanReport, "candidateCount"),
                reader.jsonText(runIdPlanReport, "runListJsonDirectory"),
                reader.jsonText(runIdPlanReport, "runListJsonDirectoryCommand"),
                reader.jsonText(runIdPlanReport, "githubApiRunListCommand"),
                reader.jsonText(runIdPlanReport, "githubApiBaseUrl"),
                reader.jsonText(runIdPlanReport, "runListJsonFilePattern"),
                reader.jsonText(runIdPlanReport, "runListJsonHandoffNote"),
                reader.jsonTextList(runIdPlanReport, "browserWorkflowRunsUrls"),
                workflowRunIdInputs,
                recommendedCommands,
                reader.jsonInt(runIdPlanReport, "limit"),
                reader.jsonInt(runIdPlanReport, "workflowCount"),
                reader.jsonInt(runIdPlanReport, "readyWorkflowCount"),
                reader.jsonInt(runIdPlanReport, "missingWorkflowCount"),
                reader.jsonInt(runIdPlanReport, "staleWorkflowCount"),
                reader.jsonText(runIdPlanReport, "imageSigningVersion"),
                reader.jsonText(runIdPlanReport, "commitSha"),
                reader.jsonText(runIdPlanReport, "artifactCollectionPlanCommand"),
                reader.jsonBoolean(runIdPlanReport, "securityEvidenceFinalizerReady"),
                reader.jsonTextList(runIdPlanReport, "securityEvidenceFinalizerRunIdInputs"),
                securityEvidenceFinalizerRunIdInputHints,
                reader.jsonTextList(runIdPlanReport, "securityEvidenceFinalizerMissingRunIdInputs"),
                reader.jsonText(runIdPlanReport, "securityEvidenceFinalizerDependencyNote"),
                reader.jsonText(runIdPlanReport, "securityEvidenceFinalizerCommand"),
                reader.jsonText(runIdPlanReport, "decisionRule"),
                List.copyOf(workflows)
        );
    }

    public DashboardOperationsArtifactCollectionPlanResponse operationsArtifactCollectionPlanSnapshot() {
        JsonNode collectionPlanReport = reader.readOptionalJsonReport(properties.getArtifactCollectionPlanReportPath());
        if (collectionPlanReport == null) {
            return DashboardOperationsArtifactCollectionPlanResponse.empty();
        }
        ArrayList<DashboardOperationsArtifactCollectionArtifactResponse> artifacts = new ArrayList<>();
        JsonNode artifactNodes = collectionPlanReport.path("artifacts");
        if (artifactNodes.isArray()) {
            for (JsonNode artifact : artifactNodes) {
                artifacts.add(new DashboardOperationsArtifactCollectionArtifactResponse(
                        reader.jsonText(artifact, "group"),
                        reader.jsonText(artifact, "workflow"),
                        reader.jsonText(artifact, "runId"),
                        reader.jsonText(artifact, "runIdInput"),
                        reader.jsonText(artifact, "artifactName"),
                        reader.jsonText(artifact, "artifactNameInput"),
                        reader.jsonText(artifact, "downloadPath"),
                        reader.jsonText(artifact, "downloadCommand"),
                        reader.jsonBoolean(artifact, "requiredForReadiness"),
                        reader.jsonBoolean(artifact, "ready"),
                        reader.jsonText(artifact, "note")
                ));
            }
        }
        ArrayList<DashboardOperationsArtifactCollectionSecurityInputResponse> securityFinalizerInputs = new ArrayList<>();
        JsonNode securityInputNodes = collectionPlanReport.path("securityEvidenceFinalizerInputs");
        if (securityInputNodes.isArray()) {
            for (JsonNode input : securityInputNodes) {
                securityFinalizerInputs.add(new DashboardOperationsArtifactCollectionSecurityInputResponse(
                        reader.jsonText(input, "name"),
                        reader.jsonText(input, "runIdParameter"),
                        reader.jsonText(input, "workflow"),
                        reader.jsonText(input, "artifactName"),
                        reader.jsonText(input, "artifactNameParameter"),
                        reader.jsonText(input, "runId"),
                        reader.jsonBoolean(input, "ready"),
                        reader.jsonBoolean(input, "sourceArtifactSelected"),
                        reader.jsonBoolean(input, "sourceArtifactReady"),
                        reader.jsonBoolean(input, "requiredForSecurityFinalizer"),
                        reader.jsonText(input, "note")
                ));
            }
        }
        return new DashboardOperationsArtifactCollectionPlanResponse(
                reader.jsonText(collectionPlanReport, "result"),
                reader.jsonText(collectionPlanReport, "sourceInvocationReport"),
                reader.jsonText(collectionPlanReport, "invocationResult"),
                reader.jsonText(collectionPlanReport, "sourceSummary"),
                reader.jsonInt(collectionPlanReport, "sourcePassedCount"),
                reader.jsonInt(collectionPlanReport, "sourcePendingCount"),
                reader.jsonInt(collectionPlanReport, "sourceTotalCount"),
                reader.jsonInt(collectionPlanReport, "sourceCheckCount"),
                reader.jsonIntList(collectionPlanReport, "selectedActionOrders"),
                reader.jsonText(collectionPlanReport, "invocationSummary"),
                reader.jsonInt(collectionPlanReport, "artifactCount"),
                reader.jsonInt(collectionPlanReport, "requiredArtifactCount"),
                reader.jsonInt(collectionPlanReport, "readyArtifactCount"),
                reader.jsonInt(collectionPlanReport, "missingRequiredArtifactCount"),
                reader.jsonInt(collectionPlanReport, "securitySourceArtifactCount"),
                reader.jsonInt(collectionPlanReport, "readySecuritySourceArtifactCount"),
                reader.jsonInt(collectionPlanReport, "missingSecuritySourceArtifactCount"),
                reader.jsonBoolean(collectionPlanReport, "securityEvidenceFinalizerReady"),
                List.copyOf(securityFinalizerInputs),
                reader.jsonTextList(collectionPlanReport, "securityEvidenceFinalizerMissingRunIdInputs"),
                reader.jsonText(collectionPlanReport, "securityEvidenceFinalizerCommand"),
                reader.jsonText(collectionPlanReport, "operationsArtifactFinalizerCommand"),
                reader.jsonText(collectionPlanReport, "dataFlowStoragePlanInputNote"),
                reader.jsonText(collectionPlanReport, "dataFlowQueryRetentionBudgetInputNote"),
                reader.jsonText(collectionPlanReport, "dataFlowStorageTransitionRunbookInputNote"),
                reader.jsonText(collectionPlanReport, "minioBucketCorsInputNote"),
                reader.jsonText(collectionPlanReport, "localImportCommand"),
                reader.jsonText(collectionPlanReport, "decisionRule"),
                List.copyOf(artifacts)
        );
    }

    public DashboardOperationsReadinessArtifactImportResponse operationsReadinessArtifactImportSnapshot() {
        JsonNode importReport = reader.readOptionalJsonReport(properties.getArtifactImportReportPath());
        if (importReport == null) {
            return DashboardOperationsReadinessArtifactImportResponse.empty();
        }
        ArrayList<DashboardOperationsReadinessArtifactImportEntryResponse> entries = new ArrayList<>();
        JsonNode entryNodes = importReport.path("entries");
        if (entryNodes.isArray()) {
            for (JsonNode entry : entryNodes) {
                entries.add(new DashboardOperationsReadinessArtifactImportEntryResponse(
                        reader.jsonText(entry, "group"),
                        reader.jsonText(entry, "fileName"),
                        reader.jsonText(entry, "status"),
                        reader.jsonBoolean(entry, "passed"),
                        reader.jsonText(entry, "detail"),
                        reader.jsonText(entry, "sourcePath"),
                        reader.jsonText(entry, "destinationPath")
                ));
            }
        }
        return new DashboardOperationsReadinessArtifactImportResponse(
                reader.jsonText(importReport, "result"),
                reader.jsonText(importReport, "status"),
                reader.jsonInt(importReport, "selectedGroupCount"),
                reader.jsonInt(importReport, "importedCount"),
                reader.jsonInt(importReport, "failedCount"),
                reader.jsonText(importReport, "outputDirectory"),
                reader.jsonText(importReport, "secretPolicy"),
                List.copyOf(entries)
        );
    }

    public DashboardOperationsReadinessFinalizeResponse operationsReadinessFinalizeSnapshot() {
        JsonNode finalizeReport = reader.readOptionalJsonReport(properties.getFinalizeReportPath());
        if (finalizeReport == null) {
            return DashboardOperationsReadinessFinalizeResponse.empty();
        }
        LinkedHashMap<String, Boolean> selectedSteps = reader.jsonCoercedBooleanMap(finalizeReport.path("selectedSteps"));
        LinkedHashMap<String, String> paths = reader.jsonRawTextMap(finalizeReport.path("paths"));
        ArrayList<DashboardOperationsReadinessFinalizeCommandResponse> commands = new ArrayList<>();
        JsonNode commandNodes = finalizeReport.path("commands");
        if (commandNodes.isArray()) {
            for (JsonNode command : commandNodes) {
                commands.add(new DashboardOperationsReadinessFinalizeCommandResponse(
                        reader.jsonText(command, "name"),
                        reader.jsonText(command, "script"),
                        reader.jsonTextList(command, "arguments"),
                        reader.jsonText(command, "command")
                ));
            }
        }
        ArrayList<DashboardOperationsReadinessFinalizeStepResponse> steps = new ArrayList<>();
        JsonNode stepNodes = finalizeReport.path("steps");
        if (stepNodes.isArray()) {
            for (JsonNode step : stepNodes) {
                steps.add(new DashboardOperationsReadinessFinalizeStepResponse(
                        reader.jsonText(step, "name"),
                        reader.jsonText(step, "script"),
                        reader.jsonTextList(step, "arguments"),
                        reader.jsonText(step, "command"),
                        reader.jsonText(step, "result"),
                        reader.jsonInt(step, "exitCode"),
                        reader.jsonText(step, "output"),
                        reader.jsonText(step, "notes")
                ));
            }
        }
        return new DashboardOperationsReadinessFinalizeResponse(
                reader.jsonText(finalizeReport, "result"),
                reader.jsonText(finalizeReport, "status"),
                reader.jsonText(finalizeReport, "readinessResult"),
                reader.jsonText(finalizeReport, "readinessSummary"),
                reader.jsonText(finalizeReport, "namespace"),
                reader.jsonText(finalizeReport, "sourceNamespace"),
                reader.jsonText(finalizeReport, "restoreNamespace"),
                reader.jsonText(finalizeReport, "backupTimestamp"),
                reader.jsonText(finalizeReport, "powerShellCommand"),
                reader.jsonInt(finalizeReport, "failedCount"),
                Map.copyOf(selectedSteps),
                Map.copyOf(paths),
                List.copyOf(commands),
                List.copyOf(steps),
                reader.jsonTextList(finalizeReport, "gaps"),
                reader.jsonText(finalizeReport, "secretPolicy")
        );
    }

    public DashboardOperationsHandoffPackageResponse operationsHandoffPackageSnapshot() {
        JsonNode packageReport = reader.readOptionalJsonReport(properties.getHandoffPackageReportPath());
        if (packageReport == null) {
            return DashboardOperationsHandoffPackageResponse.empty();
        }
        LinkedHashMap<String, Boolean> confirmations = reader.jsonCoercedBooleanMap(packageReport.path("confirmations"));
        LinkedHashMap<String, String> evidenceRefs = reader.jsonTextMap(packageReport.path("evidenceRefs"));
        ArrayList<DashboardOperationsHandoffPackageCheckResponse> checks = new ArrayList<>();
        JsonNode checkNodes = packageReport.path("checks");
        if (checkNodes.isArray()) {
            for (JsonNode check : checkNodes) {
                checks.add(new DashboardOperationsHandoffPackageCheckResponse(
                        reader.jsonText(check, "id"),
                        reader.jsonText(check, "name"),
                        reader.jsonText(check, "status"),
                        reader.jsonBoolean(check, "passed"),
                        reader.jsonText(check, "detail"),
                        reader.jsonText(check, "evidenceRef")
                ));
            }
        }
        JsonNode summary = packageReport.path("summary");
        JsonNode operationSnapshots = packageReport.path("operationsSnapshots");
        JsonNode targetEvidenceSnapshots = packageReport.path("targetEvidenceSnapshots");
        return new DashboardOperationsHandoffPackageResponse(
                reader.jsonText(packageReport, "result"),
                reader.jsonText(packageReport, "generatedAt"),
                reader.jsonText(packageReport, "environmentName"),
                reader.jsonText(packageReport, "targetCluster"),
                reader.jsonText(packageReport, "operatorName"),
                reader.jsonInt(summary, "passedCount"),
                reader.jsonInt(summary, "failureCount"),
                reader.jsonInt(summary, "plannedCount"),
                reader.jsonInt(summary, "checkCount"),
                Map.copyOf(confirmations),
                Map.copyOf(evidenceRefs),
                operationsHandoffPackageReadinessSnapshot(operationSnapshots.path("readiness")),
                operationsHandoffPackageConvergenceSnapshot(operationSnapshots.path("convergence")),
                infrastructureReader.dataFlowStoragePlanSnapshotFromNode(targetEvidenceSnapshots.path("dataFlowStoragePlan"), false),
                infrastructureReader.dataFlowQueryRetentionBudgetSnapshotFromNode(targetEvidenceSnapshots.path("dataFlowQueryRetentionBudget"), false),
                infrastructureReader.dataFlowStorageTransitionRunbookSnapshotFromNode(targetEvidenceSnapshots.path("dataFlowStorageTransitionRunbook"), false),
                securityCommercialReader.secretRotationEvidenceSnapshotFromNode(targetEvidenceSnapshots.path("secretRotation"), false),
                securityCommercialReader.commercialIntegrationEvidenceSnapshotFromNode(targetEvidenceSnapshots.path("commercialIntegration"), false),
                securityCommercialReader.commercialApprovalEvidenceSnapshotFromNode(targetEvidenceSnapshots.path("commercialApproval"), false),
                securityCommercialReader.chargebackCloseoutEvidenceSnapshotFromNode(targetEvidenceSnapshots.path("chargebackCloseout"), false),
                securityCommercialReader.enterpriseAuthSmokeEvidenceSnapshotFromNode(targetEvidenceSnapshots.path("enterpriseAuthSmoke"), false),
                securityCommercialReader.enterpriseAuthJitRollbackEvidenceSnapshotFromNode(targetEvidenceSnapshots.path("enterpriseAuthJitRollback"), false),
                infrastructureReader.monitoringThresholdEvidenceSnapshotFromNode(targetEvidenceSnapshots.path("monitoringThreshold"), false),
                infrastructureReader.hardeningEvidenceSnapshotFromNode(targetEvidenceSnapshots.path("clusterNetworkAccessReview"), "staticControls"),
                infrastructureReader.hardeningEvidenceSnapshotFromNode(targetEvidenceSnapshots.path("helmValuesHardening"), "staticHardening"),
                List.copyOf(checks),
                reader.jsonText(packageReport, "decisionRule"),
                reader.jsonText(packageReport, "scopePolicy"),
                reader.jsonText(packageReport, "secretPolicy")
        );
    }

    public DashboardOperationsEvidenceHandoffResponse operationsEvidenceHandoffSnapshot() {
        JsonNode handoffReport = reader.readOptionalJsonReport(properties.getEvidenceHandoffReportPath());
        if (handoffReport == null) {
            return DashboardOperationsEvidenceHandoffResponse.empty();
        }
        ArrayList<DashboardOperationsEvidenceHandoffStageResponse> stages = new ArrayList<>();
        JsonNode stageNodes = handoffReport.path("stages");
        if (stageNodes.isArray()) {
            for (JsonNode stage : stageNodes) {
                stages.add(new DashboardOperationsEvidenceHandoffStageResponse(
                        reader.jsonText(stage, "name"),
                        reader.jsonText(stage, "reportPath"),
                        reader.jsonBoolean(stage, "exists"),
                        reader.jsonText(stage, "result"),
                        reader.jsonText(stage, "summary"),
                        reader.jsonBoolean(stage, "ready"),
                        reader.jsonText(stage, "command"),
                        reader.jsonText(stage, "note")
                ));
            }
        }
        List<DashboardOperationsEvidenceHandoffDispatchWorkflowResponse> readyDispatchWorkflows =
                operationsEvidenceHandoffDispatchWorkflows(handoffReport, "readyDispatchWorkflows");
        List<DashboardOperationsEvidenceHandoffDispatchWorkflowResponse> blockedDispatchWorkflows =
                operationsEvidenceHandoffDispatchWorkflows(handoffReport, "blockedDispatchWorkflows");
        List<DashboardOperationsEvidenceHandoffBrowserDispatchChecklistResponse> browserDispatchChecklist =
                operationsEvidenceHandoffBrowserDispatchChecklist(handoffReport);
        List<DashboardOperationsWorkflowRunIdInputResponse> securityEvidenceFinalizerRunIdInputHints =
                workflowRunIdInputs(handoffReport.path("securityEvidenceFinalizerRunIdInputHints"));
        List<DashboardOperationsEvidenceHandoffPostDispatchCommandResponse> postDispatchCommands =
                reader.operationsPostDispatchCommands(handoffReport, "postDispatchCommands");
        List<DashboardOperationsHandoffInputFreeBlockedActionResponse> inputFreeBlockedActions =
                operationsHandoffInputFreeBlockedActions(handoffReport);
        List<DashboardOperationsHandoffRequiredSecretSummaryResponse> requiredGitHubSecretSummaries =
                operationsRequiredSecretSummaries(handoffReport, "requiredGitHubSecretSummaries");
        List<DashboardOperationsInputValueActionSummaryResponse> operatorInputValuesCheckNonReadyActionSummaries =
                operationsInputValueActionSummaries(handoffReport, "operatorInputValuesCheckNonReadyActionSummaries");
        JsonNode nextStep = handoffReport.path("nextStep");
        JsonNode currentBottleneck = handoffReport.path("currentBottleneck");
        if (currentBottleneck.isMissingNode() || currentBottleneck.isNull()) {
            currentBottleneck = nextStep;
        }
        return new DashboardOperationsEvidenceHandoffResponse(
                reader.jsonText(handoffReport, "result"),
                reader.jsonText(handoffReport, "generatedAt"),
                handoffStepResponse(nextStep),
                handoffStepResponse(currentBottleneck),
                reader.jsonInt(handoffReport, "stageCount"),
                reader.jsonInt(handoffReport, "readyStageCount"),
                reader.jsonText(handoffReport, "readinessSummary"),
                reader.jsonInt(handoffReport, "readinessPassedCount"),
                reader.jsonInt(handoffReport, "readinessPendingCount"),
                reader.jsonInt(handoffReport, "readinessTotalCount"),
                reader.jsonInt(handoffReport, "readinessCheckCount"),
                reader.jsonText(handoffReport, "dispatchPreflightResult"),
                reader.jsonText(handoffReport, "dispatchGithubRepository"),
                reader.jsonInt(handoffReport, "requiredGitHubSecretCount"),
                reader.jsonTextList(handoffReport, "requiredGitHubSecrets"),
                requiredGitHubSecretSummaries,
                reader.jsonInt(handoffReport, "readyDispatchTemplateCount"),
                reader.jsonInt(handoffReport, "blockedDispatchTemplateCount"),
                reader.jsonIntList(handoffReport, "readyDispatchActionOrders"),
                reader.jsonIntList(handoffReport, "blockedDispatchActionOrders"),
                reader.jsonIntList(handoffReport, "invocationSelectedActionOrders"),
                reader.jsonIntList(handoffReport, "dispatchPreflightSelectedActionOrders"),
                reader.jsonIntList(handoffReport, "workflowRunIdPlanActionOrders"),
                reader.jsonIntList(handoffReport, "artifactCollectionActionOrders"),
                reader.jsonBoolean(handoffReport, "dispatchPreflightScopeMismatch"),
                reader.jsonBoolean(handoffReport, "workflowRunIdPlanStale"),
                reader.jsonBoolean(handoffReport, "workflowRunIdPlanScopeMismatch"),
                reader.jsonText(handoffReport, "workflowRunIdPlanQueryMode"),
                reader.jsonBoolean(handoffReport, "workflowRunIdPlanGithubApiTokenPresent"),
                reader.jsonBoolean(handoffReport, "workflowRunIdPlanGithubApiUnauthenticated"),
                reader.jsonBoolean(handoffReport, "workflowRunIdPlanQueryExecuted"),
                reader.jsonInt(handoffReport, "workflowRunIdPlanQueryExecutedCount"),
                reader.jsonInt(handoffReport, "workflowRunIdPlanQueryWorkflowCount"),
                reader.jsonInt(handoffReport, "workflowRunIdPlanQuerySucceededCount"),
                reader.jsonInt(handoffReport, "workflowRunIdPlanQueryErrorCount"),
                reader.jsonInt(handoffReport, "workflowRunIdPlanCandidateCount"),
                reader.jsonBoolean(handoffReport, "inputFreeBlockedReviewReportExists"),
                reader.jsonText(handoffReport, "inputFreeBlockedReviewReportResult"),
                reader.jsonText(handoffReport, "inputFreeBlockedReviewReportGeneratedAt"),
                reader.jsonInt(handoffReport, "inputFreeBlockedReviewReportSelectedActionCount"),
                reader.jsonInt(handoffReport, "inputFreeBlockedReviewReportPlannedCount"),
                reader.jsonInt(handoffReport, "inputFreeBlockedReviewReportBlockedCount"),
                reader.jsonInt(handoffReport, "inputFreeBlockedReviewReportFailedCount"),
                reader.jsonInt(handoffReport, "inputFreeBlockedReviewReportExecutedCount"),
                reader.jsonIntList(handoffReport, "inputFreeBlockedReviewReportActionOrders"),
                reader.jsonBoolean(handoffReport, "inputFreeBlockedReviewReportStale"),
                reader.jsonBoolean(handoffReport, "inputFreeBlockedReviewReportScopeMismatch"),
                inputFreeBlockedActions,
                reader.jsonText(handoffReport, "operatorInputValuesProfileReportPath"),
                reader.jsonBoolean(handoffReport, "operatorInputValuesProfileExists"),
                reader.jsonText(handoffReport, "operatorInputValuesProfileResult"),
                reader.jsonText(handoffReport, "operatorInputValuesProfileGeneratedAt"),
                reader.jsonBoolean(handoffReport, "operatorInputValuesProfileDefaultsUsed"),
                reader.jsonBoolean(handoffReport, "operatorInputValuesProfileDefaultsSkipped"),
                reader.jsonText(handoffReport, "operatorInputValuesProfileDefaultsSkipReason"),
                reader.jsonInt(handoffReport, "operatorInputValuesProfileDefaultValueCount"),
                reader.jsonInt(handoffReport, "operatorInputValuesProfileFilledValueCount"),
                reader.jsonInt(handoffReport, "operatorInputValuesProfileBlankValueCount"),
                reader.jsonText(handoffReport, "operatorInputValuesProfileCommand"),
                reader.jsonText(handoffReport, "operatorInputValuesCheckCommand"),
                reader.jsonText(handoffReport, "operatorInputValuesCheckResult"),
                reader.jsonInt(handoffReport, "operatorInputValuesCheckValueCount"),
                reader.jsonInt(handoffReport, "operatorInputValuesCheckReadyValueCount"),
                reader.jsonInt(handoffReport, "operatorInputValuesCheckMissingValueCount"),
                reader.jsonInt(handoffReport, "operatorInputValuesCheckUnsafeValueCount"),
                reader.jsonInt(handoffReport, "operatorInputValuesCheckInvalidValueCount"),
                reader.jsonInt(handoffReport, "operatorInputValuesCheckValueReadyActionCount"),
                reader.jsonInt(handoffReport, "operatorInputValuesCheckNonReadyActionCount"),
                reader.jsonInt(handoffReport, "operatorInputValuesCheckActionSummaryCount"),
                reader.jsonIntList(handoffReport, "operatorInputValuesCheckNonReadyActionOrders"),
                operatorInputValuesCheckNonReadyActionSummaries,
                reader.jsonBoolean(handoffReport, "artifactCollectionStale"),
                reader.jsonBoolean(handoffReport, "artifactCollectionScopeMismatch"),
                readyDispatchWorkflows,
                blockedDispatchWorkflows,
                reader.jsonInt(handoffReport, "browserDispatchChecklistCount"),
                browserDispatchChecklist,
                reader.jsonInt(handoffReport, "securityEvidenceFinalizerRunIdInputHintCount"),
                securityEvidenceFinalizerRunIdInputHints,
                reader.jsonInt(handoffReport, "staleReportCount"),
                reader.jsonInt(handoffReport, "blockedActionCount"),
                reader.jsonInt(handoffReport, "missingWorkflowRunCount"),
                reader.jsonInt(handoffReport, "missingRequiredArtifactCount"),
                reader.jsonInt(handoffReport, "failedImportCount"),
                reader.jsonInt(handoffReport, "finalizerFailedCount"),
                reader.jsonInt(handoffReport, "finalizerGapCount"),
                postDispatchCommands,
                List.copyOf(stages)
        );
    }

    public DashboardOperationsReadinessConvergenceResponse operationsReadinessConvergenceSnapshot() {
        JsonNode convergenceReport = reader.readOptionalJsonReport(properties.getConvergenceReportPath());
        if (convergenceReport == null) {
            return DashboardOperationsReadinessConvergenceResponse.empty();
        }
        JsonNode bottleneck = convergenceReport.path("currentBottleneck");
        List<DashboardOperationsEvidenceHandoffPostDispatchCommandResponse> handoffPostDispatchCommands =
                reader.operationsPostDispatchCommands(convergenceReport, "handoffPostDispatchCommands");
        List<DashboardOperationsWorkflowRunIdInputResponse> handoffSecurityEvidenceFinalizerRunIdInputHints =
                workflowRunIdInputs(convergenceReport.path("handoffSecurityEvidenceFinalizerRunIdInputHints"));
        List<DashboardOperationsReadinessConvergenceCommandResponse> recommendedCommands =
                convergenceCommands(convergenceReport.path("recommendedCommands"));
        List<DashboardOperationsHandoffRequiredSecretSummaryResponse> handoffRequiredGitHubSecretSummaries =
                operationsRequiredSecretSummaries(convergenceReport, "handoffRequiredGitHubSecretSummaries");
        List<DashboardOperationsInputValueActionSummaryResponse> handoffOperatorInputValuesCheckNonReadyActionSummaries =
                operationsInputValueActionSummaries(convergenceReport, "handoffOperatorInputValuesCheckNonReadyActionSummaries");
        return new DashboardOperationsReadinessConvergenceResponse(
                reader.jsonText(convergenceReport, "result"),
                reader.jsonText(convergenceReport, "generatedAt"),
                reader.jsonText(convergenceReport, "handoffReportPath"),
                reader.jsonText(convergenceReport, "readinessReportPath"),
                reader.jsonText(convergenceReport, "operationsReadinessFinalizeReportPath"),
                reader.jsonBoolean(convergenceReport, "handoffExists"),
                reader.jsonText(convergenceReport, "handoffResult"),
                reader.jsonBoolean(convergenceReport, "handoffStale"),
                reader.jsonText(convergenceReport, "handoffTimestamp"),
                reader.jsonText(convergenceReport, "handoffTimestampSource"),
                reader.jsonText(convergenceReport, "readinessTimestamp"),
                reader.jsonText(convergenceReport, "readinessTimestampSource"),
                reader.jsonBoolean(convergenceReport, "readinessExists"),
                reader.jsonText(convergenceReport, "readinessResult"),
                reader.jsonText(convergenceReport, "readinessSummary"),
                reader.jsonInt(convergenceReport, "readinessPassedCount"),
                reader.jsonInt(convergenceReport, "readinessPendingCount"),
                reader.jsonInt(convergenceReport, "readinessTotalCount"),
                reader.jsonInt(convergenceReport, "readinessCheckCount"),
                reader.jsonBoolean(convergenceReport, "finalizerExists"),
                reader.jsonText(convergenceReport, "finalizerResult"),
                reader.jsonText(convergenceReport, "finalizerReadinessResult"),
                reader.jsonInt(convergenceReport, "finalizerFailedCount"),
                reader.jsonBoolean(convergenceReport, "finalizerFailedCountValid"),
                reader.jsonText(convergenceReport, "finalizerFailedCountRaw"),
                reader.jsonText(convergenceReport, "kubernetesOperationsReportSyncReportPath"),
                reader.jsonBoolean(convergenceReport, "kubernetesReportSyncExists"),
                reader.jsonText(convergenceReport, "kubernetesReportSyncResult"),
                reader.jsonBoolean(convergenceReport, "kubernetesReportSyncStale"),
                reader.jsonText(convergenceReport, "kubernetesReportSyncTimestamp"),
                reader.jsonText(convergenceReport, "kubernetesReportSyncTimestampSource"),
                reader.jsonText(convergenceReport, "kubernetesReportSyncFreshnessReason"),
                reader.jsonInt(convergenceReport, "kubernetesReportSyncFailedCount"),
                reader.jsonBoolean(convergenceReport, "kubernetesReportSyncFailedCountValid"),
                reader.jsonText(convergenceReport, "kubernetesReportSyncFailedCountRaw"),
                reader.jsonText(convergenceReport, "kubernetesReportSyncConfigMapName"),
                reader.jsonText(convergenceReport, "kubernetesReportSyncConfigMapKey"),
                reader.jsonText(convergenceReport, "kubernetesReportSyncSourceReportResult"),
                reader.jsonText(convergenceReport, "kubernetesReportSyncWorkflowCommand"),
                reader.jsonText(convergenceReport, "kubernetesReportSyncWorkflowNote"),
                reader.jsonBoolean(convergenceReport, "kubernetesReportSyncReady"),
                reader.jsonInt(convergenceReport, "finalizerGapCount"),
                reader.jsonInt(convergenceReport, "stageCount"),
                reader.jsonInt(convergenceReport, "readyStageCount"),
                reader.jsonInt(convergenceReport, "blockedActionCount"),
                reader.jsonInt(convergenceReport, "handoffRequiredGitHubSecretCount"),
                reader.jsonTextList(convergenceReport, "handoffRequiredGitHubSecrets"),
                handoffRequiredGitHubSecretSummaries,
                reader.jsonBoolean(convergenceReport, "handoffInputFreeBlockedReviewReportExists"),
                reader.jsonText(convergenceReport, "handoffInputFreeBlockedReviewReportResult"),
                reader.jsonText(convergenceReport, "handoffInputFreeBlockedReviewReportGeneratedAt"),
                reader.jsonInt(convergenceReport, "handoffInputFreeBlockedReviewReportSelectedActionCount"),
                reader.jsonInt(convergenceReport, "handoffInputFreeBlockedReviewReportPlannedCount"),
                reader.jsonInt(convergenceReport, "handoffInputFreeBlockedReviewReportBlockedCount"),
                reader.jsonInt(convergenceReport, "handoffInputFreeBlockedReviewReportFailedCount"),
                reader.jsonInt(convergenceReport, "handoffInputFreeBlockedReviewReportExecutedCount"),
                reader.jsonIntList(convergenceReport, "handoffInputFreeBlockedReviewReportActionOrders"),
                reader.jsonBoolean(convergenceReport, "handoffInputFreeBlockedReviewReportStale"),
                reader.jsonBoolean(convergenceReport, "handoffInputFreeBlockedReviewReportScopeMismatch"),
                reader.jsonText(convergenceReport, "handoffOperatorInputValuesProfileReportPath"),
                reader.jsonBoolean(convergenceReport, "handoffOperatorInputValuesProfileExists"),
                reader.jsonText(convergenceReport, "handoffOperatorInputValuesProfileResult"),
                reader.jsonText(convergenceReport, "handoffOperatorInputValuesProfileGeneratedAt"),
                reader.jsonBoolean(convergenceReport, "handoffOperatorInputValuesProfileDefaultsUsed"),
                reader.jsonBoolean(convergenceReport, "handoffOperatorInputValuesProfileDefaultsSkipped"),
                reader.jsonText(convergenceReport, "handoffOperatorInputValuesProfileDefaultsSkipReason"),
                reader.jsonInt(convergenceReport, "handoffOperatorInputValuesProfileDefaultValueCount"),
                reader.jsonInt(convergenceReport, "handoffOperatorInputValuesProfileFilledValueCount"),
                reader.jsonInt(convergenceReport, "handoffOperatorInputValuesProfileBlankValueCount"),
                reader.jsonText(convergenceReport, "handoffOperatorInputValuesCheckResult"),
                reader.jsonInt(convergenceReport, "handoffOperatorInputValuesCheckValueCount"),
                reader.jsonInt(convergenceReport, "handoffOperatorInputValuesCheckReadyValueCount"),
                reader.jsonInt(convergenceReport, "handoffOperatorInputValuesCheckMissingValueCount"),
                reader.jsonInt(convergenceReport, "handoffOperatorInputValuesCheckUnsafeValueCount"),
                reader.jsonInt(convergenceReport, "handoffOperatorInputValuesCheckInvalidValueCount"),
                reader.jsonInt(convergenceReport, "handoffOperatorInputValuesCheckValueReadyActionCount"),
                reader.jsonInt(convergenceReport, "handoffOperatorInputValuesCheckNonReadyActionCount"),
                reader.jsonInt(convergenceReport, "handoffOperatorInputValuesCheckActionSummaryCount"),
                reader.jsonIntList(convergenceReport, "handoffOperatorInputValuesCheckNonReadyActionOrders"),
                handoffOperatorInputValuesCheckNonReadyActionSummaries,
                reader.jsonText(convergenceReport, "handoffWorkflowRunIdPlanQueryMode"),
                reader.jsonBoolean(convergenceReport, "handoffWorkflowRunIdPlanGithubApiTokenPresent"),
                reader.jsonBoolean(convergenceReport, "handoffWorkflowRunIdPlanGithubApiUnauthenticated"),
                reader.jsonBoolean(convergenceReport, "handoffWorkflowRunIdPlanQueryExecuted"),
                reader.jsonInt(convergenceReport, "handoffWorkflowRunIdPlanQueryExecutedCount"),
                reader.jsonInt(convergenceReport, "handoffWorkflowRunIdPlanQueryWorkflowCount"),
                reader.jsonInt(convergenceReport, "handoffWorkflowRunIdPlanQuerySucceededCount"),
                reader.jsonInt(convergenceReport, "handoffWorkflowRunIdPlanQueryErrorCount"),
                reader.jsonInt(convergenceReport, "handoffWorkflowRunIdPlanCandidateCount"),
                reader.jsonInt(convergenceReport, "missingWorkflowRunCount"),
                reader.jsonInt(convergenceReport, "missingRequiredArtifactCount"),
                reader.jsonInt(convergenceReport, "failedImportCount"),
                new DashboardOperationsReadinessConvergenceBottleneckResponse(
                        reader.jsonText(bottleneck, "code"),
                        reader.jsonText(bottleneck, "title"),
                        reader.jsonText(bottleneck, "reason"),
                        reader.jsonText(bottleneck, "command"),
                        reader.jsonText(bottleneck, "note"),
                        reader.jsonTextList(bottleneck, "dispatchUrls")
                ),
                handoffPostDispatchCommands,
                reader.jsonTextList(convergenceReport, "handoffBrowserDispatchDependencyNotes"),
                reader.jsonInt(convergenceReport, "handoffSecurityEvidenceFinalizerRunIdInputHintCount"),
                handoffSecurityEvidenceFinalizerRunIdInputHints,
                recommendedCommands,
                reader.jsonText(convergenceReport, "decisionRule"),
                reader.jsonText(convergenceReport, "safetyPolicy")
        );
    }

    public DashboardKubernetesOperationsReportSyncResponse kubernetesOperationsReportSyncSnapshot() {
        JsonNode report = reader.readOptionalJsonReport(properties.getKubernetesReportSyncReportPath());
        if (report == null) {
            return DashboardKubernetesOperationsReportSyncResponse.empty();
        }
        ArrayList<DashboardKubernetesOperationsReportSyncCheckResponse> checks = new ArrayList<>();
        JsonNode checkNodes = report.path("checks");
        if (checkNodes.isArray()) {
            for (JsonNode check : checkNodes) {
                checks.add(new DashboardKubernetesOperationsReportSyncCheckResponse(
                        reader.jsonText(check, "name"),
                        reader.jsonBoolean(check, "passed"),
                        reader.jsonText(check, "summary"),
                        reader.jsonText(check, "command"),
                        reader.jsonInt(check, "exitCode")
                ));
            }
        }
        return new DashboardKubernetesOperationsReportSyncResponse(
                reader.jsonText(report, "result"),
                reader.jsonText(report, "generatedAt"),
                reader.jsonText(report, "namespace"),
                reader.jsonText(report, "configMapName"),
                reader.jsonText(report, "configMapKey"),
                reader.jsonText(report, "evidenceConfigMapKey"),
                reader.jsonText(report, "dataFlowStoragePlanConfigMapKey"),
                reader.jsonText(report, "dataFlowStorageTransitionRunbookConfigMapKey"),
                reader.jsonText(report, "dataFlowQueryRetentionBudgetConfigMapKey"),
                reader.jsonBoolean(report, "publishDataFlowStoragePlanToConfigMap"),
                reader.jsonBoolean(report, "publishDataFlowStorageTransitionRunbookToConfigMap"),
                reader.jsonBoolean(report, "publishDataFlowQueryRetentionBudgetToConfigMap"),
                reader.jsonText(report, "sourceReportPath"),
                reader.jsonText(report, "sourceReportFormatVersion"),
                reader.jsonText(report, "sourceReportResult"),
                reader.jsonLong(report, "sourceReportBytes"),
                reader.jsonText(report, "sourceReportSha256"),
                reader.jsonText(report, "dataFlowQueryRetentionBudgetResult"),
                reader.jsonText(report, "dataFlowQueryRetentionBudgetStoragePlanResult"),
                reader.jsonText(report, "dataFlowQueryRetentionBudgetCandidateStore"),
                reader.jsonInt(report, "dataFlowQueryRetentionBudgetTargetP95QueryLatencyMs"),
                reader.jsonInt(report, "dataFlowQueryRetentionBudgetObservedP95QueryLatencyMs"),
                reader.jsonInt(report, "dataFlowQueryRetentionBudgetRetentionBudgetSeconds"),
                reader.jsonInt(report, "dataFlowQueryRetentionBudgetFailureCount"),
                reader.jsonInt(report, "dataFlowQueryRetentionBudgetCheckCount"),
                reader.jsonLong(report, "dataFlowQueryRetentionBudgetBytes"),
                reader.jsonText(report, "dataFlowQueryRetentionBudgetSha256"),
                reader.jsonText(report, "dataFlowStorageTransitionRunbookResult"),
                reader.jsonText(report, "dataFlowStorageTransitionRunbookStoragePlanResult"),
                reader.jsonText(report, "dataFlowStorageTransitionRunbookCandidateStore"),
                reader.jsonInt(report, "dataFlowStorageTransitionRunbookFailureCount"),
                reader.jsonInt(report, "dataFlowStorageTransitionRunbookCheckCount"),
                reader.jsonLong(report, "dataFlowStorageTransitionRunbookBytes"),
                reader.jsonText(report, "dataFlowStorageTransitionRunbookSha256"),
                reader.jsonText(report, "clientDryRunCommand"),
                reader.jsonText(report, "serverDryRunCommand"),
                reader.jsonText(report, "applyCommand"),
                reader.jsonInt(report, "checkCount"),
                reader.jsonInt(report, "failedCount"),
                List.copyOf(checks),
                reader.jsonText(report, "safetyPolicy")
        );
    }

    private void addOperationsEvidencePlanItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardOperationsEvidencePlanResponse evidencePlan = operationsEvidencePlanSnapshot();
        String result = evidencePlan.result();
        if (result.isBlank() || "ready".equalsIgnoreCase(result)) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "OPERATIONS_EVIDENCE_PLAN",
                "Operations evidence plan is %s%s%s.".formatted(
                        result,
                        ": actionCount=" + evidencePlan.actionCount(),
                        ", unplannedCount=" + evidencePlan.unplannedCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Evidence plan",
                reader.nonNullPath(properties.getEvidencePlanReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-evidence-plan.ps1",
                "",
                "",
                "Review the ordered evidence plan before running live Kubernetes or security evidence workflows."
        );
    }

    private void addOperationsEvidenceInvocationItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardOperationsEvidenceInvocationResponse invocation = operationsEvidenceInvocationSnapshot();
        String result = invocation.result();
        if (result.isBlank() || "ready".equalsIgnoreCase(result)) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "OPERATIONS_EVIDENCE_PLAN_INVOCATION",
                "Operations evidence invocation is %s%s%s%s.".formatted(
                        result,
                        ": selectedActionCount=" + invocation.selectedActionCount(),
                        ", plannedCount=" + invocation.plannedCount(),
                        ", blockedCount=" + invocation.blockedCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Evidence invocation",
                reader.nonNullPath(properties.getEvidencePlanInvocationReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\invoke-operations-evidence-plan.ps1",
                "",
                "",
                "Review blocked/planned invocation actions before dispatching live Kubernetes or security evidence workflows."
        );
    }

    private void addOperationsInvocationUnblockPlanItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardOperationsInvocationUnblockPlanResponse unblockPlan = operationsInvocationUnblockPlanSnapshot();
        String result = unblockPlan.result();
        if (result.isBlank() || "ready".equalsIgnoreCase(result)) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "OPERATIONS_INVOCATION_UNBLOCK_PLAN",
                "Operations invocation unblock plan is %s%s%s%s.".formatted(
                        result,
                        ": blockedActions=" + unblockPlan.blockedCount(),
                        ", requiredPlaceholders=" + unblockPlan.requiredPlaceholderCount(),
                        ", ambiguousPlaceholders=" + unblockPlan.ambiguousRepeatedPlaceholderCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Invocation unblock",
                reader.nonNullPath(properties.getInvocationUnblockPlanReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-invocation-unblock-plan.ps1",
                "",
                unblockPlan.confirmedPlanCommand(),
                unblockPlan.decisionRule()
        );
    }

    private void addOperationsDispatchPreflightItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardOperationsDispatchPreflightResponse preflight = operationsDispatchPreflightSnapshot();
        String result = preflight.result();
        if (result.isBlank() || "ready".equalsIgnoreCase(result)) {
            return;
        }
        String dispatchCommand = preflight.readySubsetPlanCommand();
        if (dispatchCommand.isBlank()) {
            dispatchCommand = preflight.readyPlanCommand();
        }
        if (!preflight.readySubsetApiExecuteCommand().isBlank()) {
            dispatchCommand = preflight.readySubsetApiExecuteCommand();
        }
        if (!preflight.readySubsetExecuteCommand().isBlank()) {
            dispatchCommand = preflight.readySubsetExecuteCommand();
        }
        if (!preflight.apiExecuteCommand().isBlank()) {
            dispatchCommand = preflight.apiExecuteCommand();
        }
        if (!preflight.executeCommand().isBlank()) {
            dispatchCommand = preflight.executeCommand();
        }
        DashboardOperationsDispatchPreflightGitRefSafetyResponse gitRefSafety = preflight.gitRefSafety();
        if (gitRefSafety != null && "action-required".equalsIgnoreCase(gitRefSafety.status())) {
            if (!gitRefSafety.suggestedPushCommand().isBlank()) {
                dispatchCommand = gitRefSafety.suggestedPushCommand();
            } else if (gitRefSafety.workingTreeDirty()) {
                dispatchCommand = "git status --short";
            }
        }
        String decisionRule = preflight.decisionRule();
        if (!preflight.readySubsetApiExecuteCommand().isBlank()
                && !decisionRule.contains("Ready subset GitHub REST API dispatch command")) {
            decisionRule = (decisionRule.isBlank() ? "" : decisionRule + " ")
                    + "Ready subset GitHub REST API dispatch command is available after setting GH_TOKEN or GITHUB_TOKEN.";
        }
        if (gitRefSafety != null && !gitRefSafety.note().isBlank()
                && !decisionRule.contains(gitRefSafety.note())) {
            decisionRule = (decisionRule.isBlank() ? "" : decisionRule + " ") + gitRefSafety.note();
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "OPERATIONS_DISPATCH_PREFLIGHT",
                "Operations dispatch preflight is %s%s%s%s%s.".formatted(
                        result,
                        ": failedChecks=" + preflight.failedCheckCount(),
                        ", missingInputs=" + preflight.missingInputCount(),
                        ", invalidInputs=" + preflight.invalidInputCount(),
                        ", warnings=" + preflight.warningCheckCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Dispatch preflight",
                reader.nonNullPath(properties.getDispatchPreflightReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-dispatch-preflight.ps1",
                "",
                dispatchCommand,
                decisionRule
        );
    }

    private void addOperationsWorkflowRunIdPlanItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardOperationsWorkflowRunIdPlanResponse runIdPlan = operationsWorkflowRunIdPlanSnapshot();
        String result = runIdPlan.result();
        if (result.isBlank() || "ready".equalsIgnoreCase(result)) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "OPERATIONS_WORKFLOW_RUN_ID_PLAN",
                "Operations workflow run id plan is %s%s%s.".formatted(
                        result,
                        ": workflows=" + runIdPlan.workflowCount(),
                        ", missingRuns=" + runIdPlan.missingWorkflowCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Workflow run ids",
                reader.nonNullPath(properties.getWorkflowRunIdPlanReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-workflow-run-id-plan.ps1",
                "",
                "",
                "Use the generated gh run list commands after workflow dispatch, then regenerate the artifact collection plan with recommended run ids."
        );
    }

    private void addOperationsArtifactCollectionPlanItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardOperationsArtifactCollectionPlanResponse collectionPlan = operationsArtifactCollectionPlanSnapshot();
        String result = collectionPlan.result();
        if (result.isBlank() || "ready".equalsIgnoreCase(result)) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "OPERATIONS_ARTIFACT_COLLECTION_PLAN",
                "Operations artifact collection plan is %s%s%s%s%s.".formatted(
                        result,
                        ": artifacts=" + collectionPlan.artifactCount(),
                        ", missingRequired=" + collectionPlan.missingRequiredArtifactCount(),
                        ", missingSecuritySources=" + collectionPlan.missingSecuritySourceArtifactCount(),
                        collectionPlan.securityEvidenceFinalizerMissingRunIdInputs().isEmpty()
                                ? ""
                                : ", missingSecurityFinalizerInputs=" + String.join("/", collectionPlan.securityEvidenceFinalizerMissingRunIdInputs())
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Artifact collection",
                reader.nonNullPath(properties.getArtifactCollectionPlanReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-artifact-collection-plan.ps1",
                ".github/workflows/operations-readiness-artifact-finalizer-ci.yml",
                collectionPlan.operationsArtifactFinalizerCommand(),
                "Fill workflow run ids after evidence workflow dispatch, then import artifacts locally or through the operations artifact finalizer workflow."
        );
    }

    private void addOperationsReadinessArtifactImportItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardOperationsReadinessArtifactImportResponse artifactImport = operationsReadinessArtifactImportSnapshot();
        String result = artifactImport.result();
        if (result.isBlank() || "passed".equalsIgnoreCase(result)) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "OPERATIONS_READINESS_ARTIFACT_IMPORT",
                "Operations readiness artifact import is %s%s%s.".formatted(
                        result,
                        artifactImport.status().isBlank() ? "" : ": status=" + artifactImport.status(),
                        ", failedCount=" + artifactImport.failedCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Evidence artifacts",
                reader.nonNullPath(properties.getArtifactImportReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\import-operations-readiness-artifacts.ps1",
                ".github/workflows/operations-readiness-artifact-finalizer-ci.yml",
                "",
                artifactImport.secretPolicy()
        );
    }

    private void addOperationsReadinessFinalizeItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardOperationsReadinessFinalizeResponse finalizeReport = operationsReadinessFinalizeSnapshot();
        String result = finalizeReport.result();
        if (result.isBlank() || "ready".equalsIgnoreCase(result)) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "OPERATIONS_READINESS_FINALIZER",
                "Operations readiness finalizer is %s%s%s.".formatted(
                        result,
                        finalizeReport.readinessResult().isBlank() ? "" : ": readinessResult=" + finalizeReport.readinessResult(),
                        ", failedCount=" + finalizeReport.failedCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Operations finalizer",
                reader.nonNullPath(properties.getFinalizeReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\finalize-operations-readiness.ps1",
                ".github/workflows/operations-readiness-finalizer-ci.yml",
                "",
                finalizeReport.secretPolicy().isBlank()
                        ? "Run selected evidence finalizers, then regenerate operations readiness."
                        : finalizeReport.secretPolicy()
        );
    }

    private void addOperationsHandoffPackageItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardOperationsHandoffPackageResponse handoffPackage = operationsHandoffPackageSnapshot();
        String result = handoffPackage.result();
        if (result.isBlank() || "passed".equalsIgnoreCase(result)) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "OPERATIONS_HANDOFF_PACKAGE",
                "Operations handoff package is %s: failures=%d, planned=%d, checks=%d.".formatted(
                        result,
                        handoffPackage.failureCount(),
                        handoffPackage.plannedCount(),
                        handoffPackage.checkCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Handoff package",
                reader.nonNullPath(properties.getHandoffPackageReportPath()),
                "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-handoff-package.ps1",
                "",
                "",
                handoffPackage.secretPolicy().isBlank()
                        ? "Record target handoff package evidence after runbook, troubleshooting, rollback, support, and known-gap review."
                        : handoffPackage.secretPolicy()
        );
    }

    private void addOperationsEvidenceHandoffItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardOperationsEvidenceHandoffResponse handoff = operationsEvidenceHandoffSnapshot();
        if (handoff.result().isBlank()) {
            return;
        }
        String result = handoff.result();
        String nextCode = handoff.nextStep().code();
        if ("ready".equalsIgnoreCase(result) || "none".equalsIgnoreCase(nextCode)) {
            return;
        }
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "OPERATIONS_EVIDENCE_HANDOFF",
                "Operations evidence handoff is %s%s%s%s%s%s%s%s%s.".formatted(
                        result,
                        nextCode.isBlank() ? "" : ": next=" + nextCode,
                        ", dispatchReady=" + handoff.readyDispatchTemplateCount(),
                        ", dispatchBlocked=" + handoff.blockedDispatchTemplateCount(),
                        ", blockedActions=" + handoff.blockedActionCount(),
                        ", missingRuns=" + handoff.missingWorkflowRunCount(),
                        ", missingArtifacts=" + handoff.missingRequiredArtifactCount(),
                        handoff.dispatchPreflightScopeMismatch() ? ", dispatchScopeMismatch=true" : "",
                        handoff.finalizerGapCount() == 0 ? "" : ", finalizerGaps=" + handoff.finalizerGapCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Evidence handoff",
                reader.nonNullPath(properties.getEvidenceHandoffReportPath()),
                handoff.nextStep().command(),
                "",
                "",
                "%s%s".formatted(
                        handoff.nextStep().reason(),
                        handoff.nextStep().note().isBlank() ? "" : " " + handoff.nextStep().note()
                ).trim()
        );
    }

    private void addOperationsReadinessConvergenceItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardOperationsReadinessConvergenceResponse convergence = operationsReadinessConvergenceSnapshot();
        String result = convergence.result();
        if (result.isBlank() || "ready".equalsIgnoreCase(result)) {
            return;
        }
        String bottleneckCode = convergence.currentBottleneck().code();
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "OPERATIONS_READINESS_CONVERGENCE",
                "Operations readiness convergence is %s%s%s%s.".formatted(
                        result,
                        bottleneckCode.isBlank() ? "" : ": bottleneck=" + bottleneckCode,
                        ", stages=" + convergence.readyStageCount() + "/" + convergence.stageCount(),
                        convergence.finalizerGapCount() == 0 ? "" : ", finalizerGaps=" + convergence.finalizerGapCount()
                ),
                "dashboard",
                "dashboard-readiness-panel",
                "Convergence",
                reader.nonNullPath(properties.getConvergenceReportPath()),
                convergence.currentBottleneck().command(),
                "",
                "",
                "%s%s%s".formatted(
                        convergence.currentBottleneck().reason(),
                        convergence.currentBottleneck().note().isBlank() ? "" : " " + convergence.currentBottleneck().note(),
                        convergence.safetyPolicy().isBlank() ? "" : " " + convergence.safetyPolicy()
                ).trim()
        );
    }

    private void addKubernetesOperationsReportSyncItem(ArrayList<DashboardReadinessItemResponse> items) {
        DashboardKubernetesOperationsReportSyncResponse reportSync = kubernetesOperationsReportSyncSnapshot();
        String result = reportSync.result();
        if (result.isBlank() || kubernetesOperationsReportSyncReady(reportSync)) {
            return;
        }
        String remediationCommand = switch (result.toLowerCase(Locale.ROOT)) {
            case "planned" -> reportSync.serverDryRunCommand();
            case "server-dry-run-passed" -> reportSync.applyCommand();
            default -> reportSync.clientDryRunCommand();
        };
        reader.addReadinessItem(
                items,
                "WARNING",
                "OPERATIONS",
                "KUBERNETES_OPERATIONS_REPORT_SYNC",
                "Kubernetes operations report sync is %s: namespace=%s, configMap=%s, failedCount=%d.".formatted(
                        result,
                        reportSync.namespace().isBlank() ? "unknown" : reportSync.namespace(),
                        reportSync.configMapName().isBlank() ? "unknown" : reportSync.configMapName(),
                        reportSync.failedCount()
                ) + (reportSync.sourceReportResult().isBlank() ? "" : " sourceReportResult=" + reportSync.sourceReportResult() + "."),
                "dashboard",
                "dashboard-readiness-panel",
                "Kubernetes sync",
                reader.nonNullPath(properties.getKubernetesReportSyncReportPath()),
                remediationCommand,
                ".github/workflows/kubernetes-operations-report-sync-ci.yml",
                reportSync.applyCommand(),
                reportSync.safetyPolicy()
        );
    }

    private boolean kubernetesOperationsReportSyncReady(DashboardKubernetesOperationsReportSyncResponse reportSync) {
        return "applied".equalsIgnoreCase(reportSync.result())
                && reportSync.failedCount() == 0
                && "ready".equalsIgnoreCase(reportSync.sourceReportResult());
    }

    private void addPendingOperationsReadinessChecks(
            ArrayList<DashboardReadinessItemResponse> items,
            JsonNode readinessReport
    ) {
        JsonNode checks = readinessReport.path("checks");
        if (!checks.isArray()) {
            return;
        }
        int count = 0;
        for (JsonNode check : checks) {
            if (check.path("passed").asBoolean(false)) {
                continue;
            }
            String name = reader.jsonText(check, "name");
            String category = reader.jsonText(check, "category");
            String detail = reader.jsonText(check, "detail");
            String evidencePath = reader.jsonText(check, "evidencePath");
            JsonNode remediation = check.path("remediation");
            reader.addReadinessItem(
                    items,
                    "WARNING",
                    "OPERATIONS",
                    "OPERATIONS_READINESS_CHECK",
                    "Operations readiness pending: %s%s%s.".formatted(
                            name.isBlank() ? "unnamed check" : name,
                            category.isBlank() ? "" : " / " + category,
                            detail.isBlank() ? "" : " - " + detail
                    ),
                    "dashboard",
                    "dashboard-readiness-panel",
                    "Evidence",
                    evidencePath,
                    reader.jsonText(remediation, "command"),
                    reader.jsonText(remediation, "workflow"),
                    reader.jsonText(remediation, "workflowCommand"),
                    reader.jsonText(remediation, "note")
            );
            count++;
            if (count >= 8) {
                return;
            }
        }
    }

    private ArrayList<DashboardOperationsDispatchPreflightInputResponse> dispatchPreflightInputs(JsonNode inputNodes) {
        ArrayList<DashboardOperationsDispatchPreflightInputResponse> inputs = new ArrayList<>();
        if (inputNodes.isArray()) {
            for (JsonNode input : inputNodes) {
                inputs.add(new DashboardOperationsDispatchPreflightInputResponse(
                        reader.jsonInt(input, "actionOrder"),
                        reader.jsonText(input, "placeholder"),
                        reader.jsonText(input, "parameter"),
                        reader.jsonText(input, "valueTemplate"),
                        reader.jsonTextList(input, "workflowInputs"),
                        reader.jsonBoolean(input, "supplied"),
                        reader.jsonBoolean(input, "safeValue"),
                        reader.jsonBoolean(input, "validValue"),
                        reader.jsonText(input, "valuePreview"),
                        reader.jsonBoolean(input, "ambiguousRepeatedPlaceholder"),
                        reader.jsonText(input, "note")
                ));
            }
        }
        return inputs;
    }

    private List<DashboardOperationsWorkflowRunIdInputResponse> workflowRunIdInputs(JsonNode inputNodes) {
        ArrayList<DashboardOperationsWorkflowRunIdInputResponse> inputs = new ArrayList<>();
        if (inputNodes.isArray()) {
            for (JsonNode input : inputNodes) {
                inputs.add(new DashboardOperationsWorkflowRunIdInputResponse(
                        reader.jsonText(input, "workflow"),
                        reader.jsonText(input, "group"),
                        reader.jsonIntList(input, "actionOrders"),
                        reader.jsonText(input, "runIdParameter"),
                        reader.jsonText(input, "recommendedRunId"),
                        reader.jsonText(input, "artifactName"),
                        reader.jsonBoolean(input, "requiredForReadiness"),
                        reader.jsonBoolean(input, "readyForArtifactDownload"),
                        reader.jsonText(input, "runsUrl"),
                        reader.jsonText(input, "runListJsonPath"),
                        reader.jsonText(input, "queryCommand"),
                        reader.jsonText(input, "gitHubApiQueryUrl"),
                        reader.jsonBoolean(input, "sourceSelected"),
                        reader.jsonBoolean(input, "supplementalForSecurityFinalizer")
                ));
            }
        }
        return List.copyOf(inputs);
    }

    private List<DashboardOperationsReadinessConvergenceCommandResponse> convergenceCommands(JsonNode commandNodes) {
        ArrayList<DashboardOperationsReadinessConvergenceCommandResponse> commands = new ArrayList<>();
        if (commandNodes.isArray()) {
            for (JsonNode command : commandNodes) {
                commands.add(new DashboardOperationsReadinessConvergenceCommandResponse(
                        reader.jsonInt(command, "order"),
                        reader.jsonText(command, "name"),
                        reader.jsonText(command, "command"),
                        reader.jsonText(command, "reason"),
                        reader.jsonText(command, "note"),
                        reader.jsonTextList(command, "dispatchUrls")
                ));
            }
        }
        return List.copyOf(commands);
    }

    private DashboardOperationsHandoffPackageReadinessSnapshotResponse operationsHandoffPackageReadinessSnapshot(JsonNode snapshot) {
        if (snapshot == null || !snapshot.isObject()) {
            return null;
        }
        return new DashboardOperationsHandoffPackageReadinessSnapshotResponse(
                reader.jsonBoolean(snapshot, "provided"),
                reader.jsonBoolean(snapshot, "parsed"),
                reader.jsonText(snapshot, "result"),
                reader.jsonBoolean(snapshot, "ready"),
                reader.jsonText(snapshot, "summary"),
                reader.jsonInt(snapshot, "passedCount"),
                reader.jsonInt(snapshot, "pendingCount"),
                reader.jsonInt(snapshot, "checkCount")
        );
    }

    private DashboardOperationsHandoffPackageConvergenceSnapshotResponse operationsHandoffPackageConvergenceSnapshot(JsonNode snapshot) {
        if (snapshot == null || !snapshot.isObject()) {
            return null;
        }
        List<DashboardOperationsEvidenceHandoffPostDispatchCommandResponse> handoffPostDispatchCommands =
                reader.operationsPostDispatchCommands(snapshot, "handoffPostDispatchCommands");
        return new DashboardOperationsHandoffPackageConvergenceSnapshotResponse(
                reader.jsonBoolean(snapshot, "provided"),
                reader.jsonBoolean(snapshot, "parsed"),
                reader.jsonText(snapshot, "result"),
                reader.jsonBoolean(snapshot, "ready"),
                reader.jsonText(snapshot, "readinessResult"),
                reader.jsonText(snapshot, "readinessSummary"),
                reader.jsonText(snapshot, "finalizerResult"),
                reader.jsonText(snapshot, "finalizerReadinessResult"),
                reader.jsonInt(snapshot, "finalizerFailedCount"),
                reader.jsonBoolean(snapshot, "finalizerFailedCountValid"),
                reader.jsonText(snapshot, "finalizerFailedCountRaw"),
                reader.jsonBoolean(snapshot, "finalizerGapCountValid"),
                reader.jsonText(snapshot, "finalizerGapCountRaw"),
                reader.jsonBoolean(snapshot, "kubernetesReportSyncReady"),
                reader.jsonBoolean(snapshot, "kubernetesReportSyncReadyValid"),
                reader.jsonText(snapshot, "kubernetesReportSyncReadyRaw"),
                reader.jsonText(snapshot, "kubernetesReportSyncResult"),
                reader.jsonInt(snapshot, "kubernetesReportSyncFailedCount"),
                reader.jsonBoolean(snapshot, "kubernetesReportSyncFailedCountValid"),
                reader.jsonText(snapshot, "kubernetesReportSyncFailedCountRaw"),
                reader.jsonText(snapshot, "kubernetesReportSyncSourceReportResult"),
                reader.jsonInt(snapshot, "stageCount"),
                reader.jsonInt(snapshot, "readyStageCount"),
                reader.jsonInt(snapshot, "finalizerGapCount"),
                reader.jsonText(snapshot, "currentBottleneckCode"),
                reader.jsonText(snapshot, "currentBottleneckTitle"),
                reader.jsonInt(snapshot, "recommendedCommandCount"),
                reader.jsonInt(snapshot, "handoffPostDispatchCommandCount"),
                handoffPostDispatchCommands
        );
    }

    private DashboardOperationsEvidenceHandoffNextStepResponse handoffStepResponse(JsonNode step) {
        return new DashboardOperationsEvidenceHandoffNextStepResponse(
                reader.jsonText(step, "code"),
                reader.jsonText(step, "title"),
                reader.jsonText(step, "command"),
                reader.jsonText(step, "reason"),
                reader.jsonText(step, "note"),
                reader.jsonTextList(step, "dispatchUrls")
        );
    }

    private List<DashboardOperationsEvidenceHandoffDispatchWorkflowResponse> operationsEvidenceHandoffDispatchWorkflows(
            JsonNode handoffReport,
            String fieldName
    ) {
        ArrayList<DashboardOperationsEvidenceHandoffDispatchWorkflowResponse> workflows = new ArrayList<>();
        JsonNode workflowNodes = handoffReport.path(fieldName);
        if (workflowNodes.isArray()) {
            for (JsonNode workflow : workflowNodes) {
                workflows.add(new DashboardOperationsEvidenceHandoffDispatchWorkflowResponse(
                        reader.jsonInt(workflow, "actionOrder"),
                        reader.jsonText(workflow, "name"),
                        reader.jsonText(workflow, "category"),
                        reader.jsonText(workflow, "actionType"),
                        reader.jsonText(workflow, "commandMode"),
                        reader.jsonText(workflow, "workflow"),
                        reader.jsonText(workflow, "dispatchUrl"),
                        reader.jsonBoolean(workflow, "readyToDispatch"),
                        reader.jsonInt(workflow, "missingInputCount"),
                        reader.jsonInt(workflow, "unsafeInputCount"),
                        reader.jsonInt(workflow, "invalidInputCount"),
                        reader.jsonInt(workflow, "ambiguousInputCount"),
                        reader.jsonTextList(workflow, "requiredSecrets"),
                        reader.jsonTextList(workflow, "workflowInputNames"),
                        reader.jsonTextList(workflow, "missingInputParameters"),
                        reader.jsonTextList(workflow, "operatorChecklist")
                ));
            }
        }
        return List.copyOf(workflows);
    }

    private List<DashboardOperationsEvidenceHandoffBrowserDispatchChecklistResponse> operationsEvidenceHandoffBrowserDispatchChecklist(
            JsonNode handoffReport
    ) {
        ArrayList<DashboardOperationsEvidenceHandoffBrowserDispatchChecklistResponse> checklist = new ArrayList<>();
        JsonNode itemNodes = handoffReport.path("browserDispatchChecklist");
        if (itemNodes.isArray()) {
            for (JsonNode item : itemNodes) {
                checklist.add(new DashboardOperationsEvidenceHandoffBrowserDispatchChecklistResponse(
                        reader.jsonInt(item, "actionOrder"),
                        reader.jsonText(item, "name"),
                        reader.jsonText(item, "category"),
                        reader.jsonText(item, "actionType"),
                        reader.jsonText(item, "workflow"),
                        reader.jsonText(item, "dispatchUrl"),
                        reader.jsonText(item, "runsUrl"),
                        reader.jsonText(item, "runIdParameter"),
                        reader.jsonText(item, "artifactName"),
                        reader.jsonText(item, "runListJsonPath"),
                        reader.jsonText(item, "runListJsonDirectoryCommand"),
                        reader.jsonText(item, "manualArtifactCollectionCommand"),
                        reader.jsonTextList(item, "workflowInputNames"),
                        reader.jsonTextList(item, "operatorChecklist"),
                        reader.jsonTextList(item, "securityFinalizerRunIdInputs"),
                        reader.jsonTextList(item, "securityFinalizerMissingRunIdInputs"),
                        reader.jsonText(item, "securityFinalizerDependencyNote"),
                        reader.jsonTextList(item, "steps")
                ));
            }
        }
        return List.copyOf(checklist);
    }

    private List<DashboardOperationsHandoffInputFreeBlockedActionResponse> operationsHandoffInputFreeBlockedActions(
            JsonNode handoffReport
    ) {
        ArrayList<DashboardOperationsHandoffInputFreeBlockedActionResponse> actions = new ArrayList<>();
        JsonNode actionNodes = handoffReport.path("inputFreeBlockedActions");
        if (actionNodes.isArray()) {
            for (JsonNode action : actionNodes) {
                actions.add(new DashboardOperationsHandoffInputFreeBlockedActionResponse(
                        reader.jsonInt(action, "actionOrder"),
                        reader.jsonText(action, "name"),
                        reader.jsonText(action, "status"),
                        reader.jsonInt(action, "blockReasonCount"),
                        reader.jsonTextList(action, "blockReasons"),
                        reader.jsonInt(action, "requiredInputCount"),
                        reader.jsonInt(action, "requiredSecretCount"),
                        reader.jsonTextList(action, "requiredSecrets"),
                        reader.jsonBoolean(action, "needsOperatorApprovalConfirmation"),
                        reader.jsonBoolean(action, "needsKubeconfigSecretConfirmation"),
                        reader.jsonBoolean(action, "defaultBranchWorkflowMissing"),
                        reader.jsonText(action, "reviewCommand"),
                        reader.jsonText(action, "confirmedPlanCommand"),
                        reader.jsonText(action, "planCommand")
                ));
            }
        }
        return List.copyOf(actions);
    }

    private List<DashboardOperationsHandoffRequiredSecretSummaryResponse> operationsRequiredSecretSummaries(
            JsonNode report,
            String fieldName
    ) {
        ArrayList<DashboardOperationsHandoffRequiredSecretSummaryResponse> summaries = new ArrayList<>();
        JsonNode summaryNodes = report.path(fieldName);
        if (summaryNodes.isArray()) {
            for (JsonNode summary : summaryNodes) {
                summaries.add(new DashboardOperationsHandoffRequiredSecretSummaryResponse(
                        reader.jsonText(summary, "secretName"),
                        reader.jsonInt(summary, "actionCount"),
                        reader.jsonIntList(summary, "actionOrders"),
                        reader.jsonInt(summary, "inputFreeBlockedActionCount"),
                        reader.jsonIntList(summary, "inputFreeBlockedActionOrders")
                ));
            }
        }
        return List.copyOf(summaries);
    }

    private List<DashboardOperationsInputValueActionSummaryResponse> operationsInputValueActionSummaries(
            JsonNode report,
            String fieldName
    ) {
        ArrayList<DashboardOperationsInputValueActionSummaryResponse> summaries = new ArrayList<>();
        JsonNode summaryNodes = report.path(fieldName);
        if (summaryNodes.isArray()) {
            for (JsonNode summary : summaryNodes) {
                summaries.add(new DashboardOperationsInputValueActionSummaryResponse(
                        reader.jsonInt(summary, "actionOrder"),
                        reader.jsonText(summary, "actionName"),
                        reader.jsonText(summary, "category"),
                        reader.jsonText(summary, "workflow"),
                        reader.jsonBoolean(summary, "inputFree"),
                        reader.jsonText(summary, "status"),
                        reader.jsonInt(summary, "valueCount"),
                        reader.jsonInt(summary, "readyValueCount"),
                        reader.jsonInt(summary, "missingValueCount"),
                        reader.jsonInt(summary, "unsafeValueCount"),
                        reader.jsonInt(summary, "invalidValueCount"),
                        reader.jsonTextList(summary, "nonReadyValueKeys")
                ));
            }
        }
        return List.copyOf(summaries);
    }
}
