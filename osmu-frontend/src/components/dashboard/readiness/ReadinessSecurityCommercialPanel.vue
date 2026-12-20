<template>
      <div
        v-if="iamRbacEvidence.result"
        class="readiness-invocation-summary"
        data-testid="readiness-iam-rbac-evidence-summary"
      >
        <strong>IAM/RBAC evidence: {{ iamRbacEvidence.result }}</strong>
        <small>
          {{ iamRbacEvidence.namespace || 'unknown namespace' }} /
          {{ iamRbacEvidence.serviceAccount || 'unknown service account' }} /
          status {{ iamRbacEvidence.status || 'unknown' }} /
          failures {{ iamRbacEvidence.failedCount || 0 }} /
          backend tests {{ iamRbacEvidence.runBackendPolicyTests ? 'selected' : 'not selected' }} /
          live auth {{ iamRbacEvidence.runKubernetesLiveAuth ? 'selected' : 'not selected' }}
        </small>
        <small
          v-if="iamRbacEvidenceWindowSummary"
          data-testid="readiness-iam-rbac-evidence-window"
        >
          Window: {{ iamRbacEvidenceWindowSummary }}
        </small>
        <small
          v-if="iamRbacEvidenceRunCommandSummary"
          data-testid="readiness-iam-rbac-evidence-run-commands"
        >
          Run commands: {{ iamRbacEvidenceRunCommandSummary }}
        </small>
        <small v-if="iamRbacEvidenceCommandSummary" data-testid="readiness-iam-rbac-evidence-commands">
          Commands: {{ iamRbacEvidenceCommandSummary }}
        </small>
        <small v-if="iamRbacEvidence.secretPolicy">
          {{ iamRbacEvidence.secretPolicy }}
        </small>
      </div>
      <ol
        v-if="iamRbacEvidenceSteps.length > 0"
        class="readiness-evidence-plan-actions readiness-iam-rbac-evidence-steps"
        data-testid="readiness-iam-rbac-evidence-steps"
      >
        <li
          v-for="step in iamRbacEvidenceSteps"
          :key="step.name"
        >
          <span>
            <strong>{{ step.result || 'unknown' }} / {{ step.name }}</strong>
            <small>{{ step.notes || 'exit code ' + (step.exitCode || 0) }}</small>
          </span>
        </li>
      </ol>
      <ol
        v-if="iamRbacEvidenceGaps.length > 0"
        class="readiness-evidence-plan-actions readiness-iam-rbac-evidence-gaps"
        data-testid="readiness-iam-rbac-evidence-gaps"
      >
        <li
          v-for="gap in iamRbacEvidenceGaps"
          :key="gap"
        >
          <span>
            <strong>Gap</strong>
            <small>{{ gap }}</small>
          </span>
        </li>
      </ol>
      <div
        v-if="securityEvidence.result || securityEvidence.imageSigning?.result || securityEvidence.containerSecurity?.result"
        class="readiness-invocation-summary"
        data-testid="readiness-security-evidence-summary"
      >
        <strong>Security evidence: {{ securityEvidence.result || 'pending finalizer' }}</strong>
        <small>
          failures {{ securityEvidence.failureCount || 0 }} /
          image {{ securityEvidence.imageSigning?.result || 'missing' }} /
          container {{ securityEvidence.containerSecurity?.result || 'missing' }} /
          image failures {{ securityEvidence.imageSigning?.failureCount || 0 }} /
          container failures {{ securityEvidence.containerSecurity?.failureCount || 0 }}
        </small>
        <small data-testid="readiness-security-evidence-mode">
          Mode: synthetic {{ securityEvidence.allowSyntheticEvidence ? 'allowed' : 'blocked' }}
        </small>
        <small v-if="securityEvidenceImageSummary" data-testid="readiness-security-evidence-images">
          Images: {{ securityEvidenceImageSummary }}
        </small>
        <small v-if="securityEvidenceSignatureSummary" data-testid="readiness-security-evidence-signatures">
          Signatures: {{ securityEvidenceSignatureSummary }}
        </small>
        <small v-if="securityEvidenceContainerSummary" data-testid="readiness-security-evidence-container">
          Container/SBOM: {{ securityEvidenceContainerSummary }}
        </small>
        <small v-if="securityEvidenceSourceSummary" data-testid="readiness-security-evidence-source">
          Source: {{ securityEvidenceSourceSummary }}
        </small>
        <small v-if="securityEvidencePromotedSummary" data-testid="readiness-security-evidence-promoted">
          Promoted: {{ securityEvidencePromotedSummary }}
        </small>
        <small v-if="securityEvidence.secretPolicy">
          {{ securityEvidence.secretPolicy }}
        </small>
      </div>
      <ol
        v-if="securityEvidenceChecks.length > 0"
        class="readiness-evidence-plan-actions readiness-security-evidence-checks"
        data-testid="readiness-security-evidence-checks"
      >
        <li
          v-for="check in securityEvidenceChecks.slice(0, 4)"
          :key="check.name"
        >
          <span>
            <strong>{{ check.passed ? 'PASS' : 'FAIL' }} / {{ check.name }}</strong>
            <small>{{ check.detail || check.evidencePath || 'detail unavailable' }}</small>
          </span>
        </li>
      </ol>
      <div
        v-if="secretRotationEvidence.result"
        class="readiness-invocation-summary"
        data-testid="readiness-secret-rotation-evidence-summary"
      >
        <strong>Secret rotation evidence: {{ secretRotationEvidence.result }}</strong>
        <small>
          {{ secretRotationEvidence.environmentName || 'unknown env' }} /
          {{ secretRotationEvidence.targetCluster || 'unknown cluster' }} /
          {{ secretRotationEvidence.operatorName || 'unknown operator' }} /
          core {{ secretRotationEvidence.coreRotatedCount || 0 }} of {{ secretRotationEvidence.coreRequiredCount || 0 }} /
          rotated {{ secretRotationEvidence.rotatedCount || 0 }} /
          failures {{ secretRotationEvidence.failureCount || 0 }} /
          planned {{ secretRotationEvidence.plannedCount || 0 }}
        </small>
        <small
          v-if="secretRotationWindowSummary"
          data-testid="readiness-secret-rotation-window"
        >
          Rotation window: {{ secretRotationWindowSummary }}
        </small>
        <small
          v-if="secretRotationEvidenceRefSummary"
          data-testid="readiness-secret-rotation-evidence-refs"
        >
          Evidence refs: {{ secretRotationEvidenceRefSummary }}
        </small>
        <small
          v-if="secretRotationConfirmationSummary"
          data-testid="readiness-secret-rotation-confirmations"
        >
          Confirmations: {{ secretRotationConfirmationSummary }}
        </small>
        <small v-if="secretRotationEvidence.secretPolicy">
          {{ secretRotationEvidence.secretPolicy }}
        </small>
      </div>
      <ol
        v-if="secretRotationEvidenceRotations.length > 0"
        class="readiness-evidence-plan-actions readiness-secret-rotation-evidence-rotations"
        data-testid="readiness-secret-rotation-evidence-rotations"
      >
        <li
          v-for="rotation in secretRotationEvidenceRotations"
          :key="rotation.id || rotation.name"
        >
          <span>
            <strong>{{ rotation.rotated ? 'ROTATED' : 'PENDING' }} / {{ rotation.core ? 'core' : 'optional' }} / {{ rotation.name || rotation.id }}</strong>
            <small>{{ rotation.note || 'detail unavailable' }}</small>
          </span>
        </li>
      </ol>
      <ol
        v-if="secretRotationEvidenceChecks.length > 0"
        class="readiness-evidence-plan-actions readiness-secret-rotation-evidence-checks"
        data-testid="readiness-secret-rotation-evidence-checks"
      >
        <li
          v-for="check in secretRotationEvidenceChecks"
          :key="check.id || check.name"
        >
          <span>
            <strong>{{ check.status || 'UNKNOWN' }} / {{ check.name || check.id }}</strong>
            <small>{{ check.detail || 'detail unavailable' }}</small>
          </span>
        </li>
      </ol>
      <div
        v-if="commercialIntegrationEvidence.result"
        class="readiness-invocation-summary"
        data-testid="readiness-commercial-integration-evidence-summary"
      >
        <strong>Commercial integration evidence: {{ commercialIntegrationEvidence.result }}</strong>
        <small>
          {{ commercialIntegrationEvidence.environmentName || 'unknown env' }} /
          {{ commercialIntegrationEvidence.targetCluster || 'unknown cluster' }} /
          {{ commercialIntegrationEvidence.operatorName || 'unknown operator' }} /
          verified {{ commercialIntegrationEvidence.verifiedCount || 0 }} of {{ commercialIntegrationEvidence.integrationCount || 0 }} /
          required {{ commercialIntegrationEvidence.requiredVerifiedCount || 0 }} of {{ commercialIntegrationEvidence.requiredCount || 0 }} /
          payment adapters {{ commercialIntegrationEvidence.paymentProviderAdapterReadinessStatus || 'unknown' }} /
          failures {{ commercialIntegrationEvidence.failureCount || 0 }} /
          planned {{ commercialIntegrationEvidence.plannedCount || 0 }}
        </small>
        <small
          v-if="commercialIntegrationAdapterSummary"
          data-testid="readiness-commercial-integration-adapters"
        >
          Adapter readiness: {{ commercialIntegrationAdapterSummary }}
        </small>
        <small v-if="commercialIntegrationEvidence.scopePolicy">
          {{ commercialIntegrationEvidence.scopePolicy }}
        </small>
        <small v-if="commercialIntegrationEvidence.secretPolicy">
          {{ commercialIntegrationEvidence.secretPolicy }}
        </small>
      </div>
      <ol
        v-if="commercialIntegrationEvidenceChecks.length > 0"
        class="readiness-evidence-plan-actions readiness-commercial-integration-evidence-checks"
        data-testid="readiness-commercial-integration-evidence-checks"
      >
        <li
          v-for="check in commercialIntegrationEvidenceChecks"
          :key="check.id || check.name"
        >
          <span>
            <strong>{{ check.status || 'UNKNOWN' }} / {{ check.name || check.id }}</strong>
            <small>{{ check.detail || check.evidenceRef || 'detail unavailable' }}</small>
          </span>
        </li>
      </ol>
      <div
        v-if="commercialApprovalEvidence.result"
        class="readiness-invocation-summary"
        data-testid="readiness-commercial-approval-evidence-summary"
      >
        <strong>Commercial approval evidence: {{ commercialApprovalEvidence.result }}</strong>
        <small>
          {{ commercialApprovalEvidence.productVersion || 'unknown version' }} /
          approved by {{ commercialApprovalEvidence.approvedBy || 'unknown' }} /
          approved at {{ commercialApprovalEvidence.approvedAt || 'unknown time' }} /
          passed {{ commercialApprovalEvidence.passedCount || 0 }} /
          failures {{ commercialApprovalEvidence.failureCount || 0 }} /
          checks {{ commercialApprovalEvidence.checkCount || 0 }} /
          commercial proposal approvals {{ commercialApprovalEvidence.pricingPolicyProposalCommercialApprovedCount || 0 }} /
          price-list approvals {{ commercialApprovalEvidence.pricingPolicyProposalApprovedPriceListCount || 0 }}
        </small>
        <small
          v-if="commercialApprovalEvidenceRefSummary"
          data-testid="readiness-commercial-approval-evidence-refs"
        >
          Evidence refs: {{ commercialApprovalEvidenceRefSummary }}
        </small>
        <small
          v-if="commercialApprovalConfirmationSummary"
          data-testid="readiness-commercial-approval-confirmations"
        >
          Confirmations: {{ commercialApprovalConfirmationSummary }}
        </small>
        <small v-if="commercialApprovalEvidence.scopePolicy">
          {{ commercialApprovalEvidence.scopePolicy }}
        </small>
        <small v-if="commercialApprovalEvidence.secretPolicy">
          {{ commercialApprovalEvidence.secretPolicy }}
        </small>
      </div>
      <ol
        v-if="commercialApprovalEvidenceChecks.length > 0"
        class="readiness-evidence-plan-actions readiness-commercial-approval-evidence-checks"
        data-testid="readiness-commercial-approval-evidence-checks"
      >
        <li
          v-for="check in commercialApprovalEvidenceChecks"
          :key="check.id || check.name"
        >
          <span>
            <strong>{{ check.status || 'UNKNOWN' }} / {{ check.name || check.id }}</strong>
            <small>{{ check.detail || check.evidenceRef || 'detail unavailable' }}</small>
          </span>
        </li>
      </ol>
      <div
        v-if="enterpriseAuthSmokeEvidence.result"
        class="readiness-invocation-summary"
        data-testid="readiness-enterprise-auth-smoke-evidence-summary"
      >
        <strong>Enterprise auth smoke: {{ enterpriseAuthSmokeEvidence.result }}</strong>
        <small>
          mode {{ enterpriseAuthSmokeEvidence.executionMode || 'unknown' }} /
          OIDC {{ enterpriseAuthSmokeEvidence.requireOidc ? 'required' : 'optional' }} /
          LDAP {{ enterpriseAuthSmokeEvidence.requireLdap ? 'required' : 'optional' }} /
          audit {{ enterpriseAuthSmokeEvidence.requireAuditEvents ? 'required' : 'optional' }} /
          pass {{ enterpriseAuthSmokeEvidence.passCount || 0 }} /
          fail {{ enterpriseAuthSmokeEvidence.failCount || 0 }} /
          blocked {{ enterpriseAuthSmokeEvidence.blockedCount || 0 }} /
          planned {{ enterpriseAuthSmokeEvidence.plannedCount || 0 }} /
          skipped {{ enterpriseAuthSmokeEvidence.skippedCount || 0 }}
        </small>
        <small
          v-if="enterpriseAuthSmokeEvidence.apiBase"
          data-testid="readiness-enterprise-auth-smoke-api-base"
        >
          API base: {{ enterpriseAuthSmokeEvidence.apiBase }}
        </small>
        <small
          v-if="enterpriseAuthSmokeInputSummary"
          data-testid="readiness-enterprise-auth-smoke-inputs"
        >
          Inputs: {{ enterpriseAuthSmokeInputSummary }}
        </small>
        <small
          v-if="enterpriseAuthSmokeScopeOutSummary"
          data-testid="readiness-enterprise-auth-smoke-scope-out"
        >
          Scope-out: {{ enterpriseAuthSmokeScopeOutSummary }}
        </small>
        <small v-if="enterpriseAuthSmokeEvidence.secretPolicy">
          {{ enterpriseAuthSmokeEvidence.secretPolicy }}
        </small>
      </div>
      <ol
        v-if="enterpriseAuthSmokeEvidenceChecks.length > 0"
        class="readiness-evidence-plan-actions readiness-enterprise-auth-smoke-evidence-checks"
        data-testid="readiness-enterprise-auth-smoke-evidence-checks"
      >
        <li
          v-for="check in enterpriseAuthSmokeEvidenceChecks"
          :key="check.id || check.name"
        >
          <span>
            <strong>{{ check.status || 'UNKNOWN' }} / {{ check.category || '-' }} / {{ check.name || check.id }}</strong>
            <small>{{ check.detail || check.endpoint || 'detail unavailable' }}</small>
          </span>
        </li>
      </ol>
      <div
        v-if="enterpriseAuthJitRollbackEvidence.result"
        class="readiness-invocation-summary"
        data-testid="readiness-enterprise-auth-jit-rollback-evidence-summary"
      >
        <strong>Enterprise auth JIT rollback: {{ enterpriseAuthJitRollbackEvidence.result }}</strong>
        <small>
          {{ enterpriseAuthJitRollbackEvidence.environmentName || 'unknown env' }} /
          {{ enterpriseAuthJitRollbackEvidence.targetCluster || 'unknown cluster' }} /
          operator {{ enterpriseAuthJitRollbackEvidence.operatorName || 'unknown' }} /
          failures {{ enterpriseAuthJitRollbackEvidence.failureCount || 0 }} /
          checks {{ enterpriseAuthJitRollbackEvidence.checkCount || 0 }}
        </small>
        <small
          v-if="enterpriseAuthJitRollbackSmoke.result || enterpriseAuthJitRollbackSmoke.provided"
          data-testid="readiness-enterprise-auth-jit-rollback-smoke"
        >
          Smoke snapshot:
          {{ enterpriseAuthJitRollbackSmoke.result || 'missing' }} /
          mode {{ enterpriseAuthJitRollbackSmoke.executionMode || '-' }} /
          pass {{ enterpriseAuthJitRollbackSmoke.passCount || 0 }} /
          fail {{ enterpriseAuthJitRollbackSmoke.failCount || 0 }} /
          scope-out {{ enterpriseAuthJitRollbackSmoke.scopeOutAccepted ? 'accepted' : 'not accepted' }}
        </small>
        <small
          v-if="enterpriseAuthJitRollbackRefSummary"
          data-testid="readiness-enterprise-auth-jit-rollback-refs"
        >
          Evidence refs: {{ enterpriseAuthJitRollbackRefSummary }}
        </small>
        <small
          v-if="enterpriseAuthJitRollbackConfirmationSummary"
          data-testid="readiness-enterprise-auth-jit-rollback-confirmations"
        >
          Confirmations: {{ enterpriseAuthJitRollbackConfirmationSummary }}
        </small>
        <small v-if="enterpriseAuthJitRollbackEvidence.scopePolicy">
          {{ enterpriseAuthJitRollbackEvidence.scopePolicy }}
        </small>
        <small v-if="enterpriseAuthJitRollbackEvidence.secretPolicy">
          {{ enterpriseAuthJitRollbackEvidence.secretPolicy }}
        </small>
      </div>
      <ol
        v-if="enterpriseAuthJitRollbackChecks.length > 0"
        class="readiness-evidence-plan-actions readiness-enterprise-auth-jit-rollback-evidence-checks"
        data-testid="readiness-enterprise-auth-jit-rollback-evidence-checks"
      >
        <li
          v-for="check in enterpriseAuthJitRollbackChecks"
          :key="check.id || check.name"
        >
          <span>
            <strong>{{ check.status || 'UNKNOWN' }} / {{ check.name || check.id }}</strong>
            <small>{{ check.detail || check.evidenceRef || 'detail unavailable' }}</small>
          </span>
        </li>
      </ol>
</template>

<script setup>
import { inject } from 'vue'
import { DASHBOARD_READINESS_VIEW_KEY } from '../../../composables/workspaceKeys.js'

const {
  readinessSummary,
  readinessPassedCount,
  readinessTotalCount,
  operationsReadinessItems,
  operationsReadinessPrimaryMessage,
  operationsEvidencePlanItem,
  operationsEvidenceInvocationItem,
  operationsInvocationUnblockPlanItem,
  operationsDispatchPreflightItem,
  operationsWorkflowRunIdPlanItem,
  operationsArtifactCollectionPlanItem,
  operationsReadinessArtifactImportItem,
  operationsReadinessFinalizeItem,
  operationsEvidenceHandoffItem,
  operationsHandoffPackageItem,
  dataFlowStoragePlanItem,
  dataFlowQueryRetentionBudgetItem,
  minioBucketCorsVerificationItem,
  operationsReadinessConvergenceItem,
  kubernetesOperationsReportSyncItem,
  operationsEvidencePlanActions,
  operationsEvidencePlanSummary,
  operationsReadinessSummary,
  operationsReadinessSourceSummaryText,
  operationsReadinessPendingCategorySummaryText,
  operationsReadinessPendingRemediationSummaryText,
  operationsEvidencePlanSourceSummaryText,
  operationsEvidencePlanRemediationCoverageText,
  operationsEvidencePlanSummaryText,
  operationsEvidencePlanPendingCategorySummaryText,
  formatOperationsSourceCounts,
  formatOperationsReadinessCounts,
  operationsEvidenceInvocation,
  operationsEvidenceInvocationSourceSummaryText,
  operationsEvidenceInvocationActionOrderSummary,
  operationsEvidenceInvocationActions,
  operationsInvocationUnblockPlan,
  operationsInvocationUnblockSourceSummaryText,
  operationsInvocationUnblockActions,
  operationsInvocationUnblockConfirmationGroups,
  operationsInvocationUnblockRequiredInputGroups,
  operationsInvocationUnblockGroupRows,
  operationsDispatchPreflight,
  operationsDispatchPreflightChecks,
  operationsDispatchPreflightInputs,
  operationsDispatchPreflightInputTemplates,
  operationsDispatchPreflightWorkflowFiles,
  operationsDispatchPreflightSelectedOrderSummary,
  operationsDispatchPreflightReadyOrderSummary,
  operationsDispatchPreflightBlockedOrderSummary,
  operationsDispatchPreflightSourceSummary,
  operationsDispatchPreflightGitHubCliSummary,
  operationsDispatchPreflightGitRefSafety,
  operationsDispatchPreflightGitRefSafetySummary,
  operationsWorkflowRunIdPlan,
  operationsWorkflowRunIdPlanWorkflows,
  operationsWorkflowRunIdPlanSourceSummary,
  operationsWorkflowRunIdPlanTargetSummary,
  operationsWorkflowRunIdPlanActionOrderSummary,
  operationsWorkflowRunIdPlanJsonDirectorySummary,
  operationsWorkflowRunIdPlanSecurityFinalizerSummary,
  operationsWorkflowRunIdPlanSecurityFinalizerNote,
  operationsWorkflowRunIdPlanSecurityFinalizerHints,
  formatSecurityFinalizerRunIdHintSummary,
  operationsWorkflowRunIdPlanSecurityFinalizerHintSummary,
  operationsArtifactCollectionPlan,
  operationsArtifactCollectionArtifacts,
  operationsArtifactCollectionSecurityInputs,
  operationsArtifactCollectionPlanSourceSummary,
  operationsArtifactCollectionPlanActionOrderSummary,
  operationsReadinessArtifactImport,
  operationsReadinessArtifactImportEntries,
  operationsReadinessFinalize,
  operationsReadinessFinalizeCommands,
  operationsReadinessFinalizeSteps,
  operationsReadinessFinalizeGaps,
  operationsReadinessFinalizeContextSummary,
  operationsReadinessFinalizeSelectedStepSummary,
  operationsReadinessFinalizePathSummary,
  operationsEvidenceHandoff,
  operationsEvidenceHandoffNextStep,
  operationsEvidenceHandoffCurrentBottleneck,
  operationsEvidenceHandoffNextStepDispatchUrls,
  operationsEvidenceHandoffStages,
  operationsEvidenceHandoffPostDispatchCommands,
  operationsEvidenceHandoffDispatchWorkflows,
  operationsEvidenceHandoffBrowserDispatchChecklist,
  operationsEvidenceHandoffSecurityFinalizerHints,
  operationsEvidenceHandoffSecurityFinalizerHintSummary,
  operationsEvidenceHandoffReadinessSummary,
  operationsEvidenceHandoffScopeSummary,
  operationsEvidenceHandoffRunIdQuerySummary,
  operationsEvidenceHandoffRequiredSecretsSummary,
  operationsEvidenceHandoffOperatorInputNonReadyActions,
  operationsEvidenceHandoffOperatorInputProfileSummary,
  operationsEvidenceHandoffOperatorInputSummary,
  operationsEvidenceHandoffInputFreeReviewSummary,
  operationsEvidenceHandoffInputFreeBlockedActions,
  formatEvidenceHandoffInputFreeBlockedActionMeta,
  operationsEvidenceHandoffDispatchSummary,
  operationsHandoffPackage,
  operationsHandoffPackageEvidenceRefSummary,
  operationsHandoffPackageReadinessSnapshot,
  operationsHandoffPackageConvergenceSnapshot,
  operationsHandoffPackageDataFlowStoragePlanSnapshot,
  operationsHandoffPackageDataFlowStoragePlanCandidateDecision,
  operationsHandoffPackageDataFlowQueryPlanSnapshot,
  operationsHandoffPackageDataFlowQueryRetentionBudgetSnapshot,
  operationsHandoffPackageDataFlowStorageTransitionRunbookSnapshot,
  operationsHandoffPackageSecretRotationSnapshot,
  operationsHandoffPackageCommercialIntegrationSnapshot,
  operationsHandoffPackageCommercialApprovalSnapshot,
  operationsHandoffPackageChargebackCloseoutSnapshot,
  operationsHandoffPackageEnterpriseAuthSmokeSnapshot,
  operationsHandoffPackageEnterpriseAuthJitRollbackSnapshot,
  operationsHandoffPackageEnterpriseAuthJitRollbackSmokeSnapshot,
  operationsHandoffPackageEnterpriseAuthJitRollbackConfirmations,
  operationsHandoffPackageMonitoringThresholdSnapshot,
  operationsHandoffPackageClusterNetworkAccessReviewSnapshot,
  operationsHandoffPackageClusterNetworkAccessReviewStaticSummary,
  operationsHandoffPackageClusterNetworkAccessReviewConfirmationSummary,
  operationsHandoffPackageHelmValuesHardeningSnapshot,
  operationsHandoffPackageHelmValuesHardeningStaticSummary,
  operationsHandoffPackageHelmValuesHardeningConfirmationSummary,
  operationsHandoffPackageEnterpriseAuthSmokeScopeOutSummary,
  operationsHandoffPackageChecks,
  storageExpansionFinalize,
  storageExpansionFinalizeSteps,
  storageExpansionFinalizeGaps,
  storageExpansionFinalizeEvidenceSummary,
  storageExpansionFinalizeWindowSummary,
  kubernetesHaDrReadiness,
  kubernetesHaDrInputSummary,
  kubernetesHaDrChecks,
  kubernetesDrFinalize,
  kubernetesDrFinalizeSteps,
  kubernetesDrFinalizeGaps,
  kubernetesDrFinalizeCommands,
  kubernetesDrFinalizeCommandSummary,
  kubernetesDrFinalizeWindowSummary,
  kubernetesDrFinalizeOptionSummary,
  iamRbacEvidence,
  iamRbacEvidenceCommands,
  iamRbacEvidenceSteps,
  iamRbacEvidenceGaps,
  iamRbacEvidenceCommandSummary,
  iamRbacEvidenceWindowSummary,
  iamRbacEvidenceRunCommandSummary,
  securityEvidence,
  securityEvidenceChecks,
  securityEvidenceImageSummary,
  securityEvidenceSignatureSummary,
  securityEvidenceContainerSummary,
  securityEvidenceSourceSummary,
  securityEvidencePromotedSummary,
  secretRotationEvidence,
  secretRotationEvidenceRefSummary,
  secretRotationWindowSummary,
  secretRotationConfirmationSummary,
  secretRotationEvidenceRotations,
  secretRotationEvidenceChecks,
  commercialIntegrationEvidence,
  commercialIntegrationAdapterSummary,
  commercialIntegrationEvidenceChecks,
  commercialApprovalEvidence,
  commercialApprovalEvidenceRefSummary,
  commercialApprovalConfirmationSummary,
  commercialApprovalEvidenceChecks,
  enterpriseAuthSmokeEvidence,
  enterpriseAuthSmokeInputSummary,
  enterpriseAuthSmokeScopeOutSummary,
  enterpriseAuthSmokeEvidenceChecks,
  enterpriseAuthJitRollbackEvidence,
  enterpriseAuthJitRollbackSmoke,
  enterpriseAuthJitRollbackRefSummary,
  enterpriseAuthJitRollbackConfirmationSummary,
  enterpriseAuthJitRollbackChecks,
  dataFlowStoragePlan,
  dataFlowStoragePlanCandidateDecision,
  dataFlowQueryPlanEvidence,
  dataFlowQueryPlanFailedChecks,
  dataFlowStoragePlanChecks,
  dataFlowQueryRetentionBudget,
  dataFlowQueryRetentionBudgetObservedMaxSeconds,
  dataFlowQueryRetentionBudgetConfirmationSummary,
  dataFlowQueryRetentionBudgetChecks,
  dataFlowStorageTransitionRunbook,
  dataFlowStorageTransitionRunbookConfirmationSummary,
  dataFlowStorageTransitionRunbookChecks,
  storageBackendTelemetryEvidence,
  monitoringThresholdEvidence,
  monitoringThresholdEvidenceRefSummary,
  monitoringThresholdReviewWindowSummary,
  monitoringThresholdRouteSummary,
  monitoringThresholdMissingAlertSummary,
  monitoringThresholdConfirmationSummary,
  monitoringThresholdEvidenceChecks,
  summarizeReadinessObject,
  clusterNetworkAccessReviewEvidence,
  clusterNetworkAccessReviewWindowSummary,
  clusterNetworkAccessReviewEvidenceRefSummary,
  clusterNetworkAccessReviewStaticSummary,
  clusterNetworkAccessReviewConfirmationSummary,
  clusterNetworkAccessReviewChecks,
  helmValuesHardeningEvidence,
  helmValuesHardeningWindowSummary,
  helmValuesHardeningEvidenceRefSummary,
  helmValuesHardeningStaticSummary,
  helmValuesHardeningConfirmationSummary,
  helmValuesHardeningChecks,
  supportEscalationHandoffEvidence,
  supportEscalationHandoffReviewWindowSummary,
  supportEscalationHandoffEvidenceRefSummary,
  supportEscalationHandoffDocumentSummary,
  supportEscalationHandoffConfirmationSummary,
  supportEscalationHandoffChecks,
  minioBucketCorsVerification,
  minioBucketCorsChecks,
  minioBucketCorsExposeSummary,
  minioBucketCorsAllowedHeadersSummary,
  minioBucketCorsMaxAgeSummary,
  minioBucketCorsOperatorCommands,
  operationsReadinessConvergence,
  operationsReadinessConvergenceBottleneck,
  operationsReadinessConvergenceBottleneckDispatchUrls,
  operationsReadinessConvergenceDependencyNotes,
  operationsReadinessConvergenceSecurityFinalizerHintSummary,
  operationsReadinessConvergenceReadinessSummary,
  operationsReadinessConvergenceHandoffFreshness,
  operationsReadinessConvergenceRunIdQuerySummary,
  operationsReadinessConvergenceOperatorInputNonReadyActions,
  operationsReadinessConvergenceOperatorInputProfileSummary,
  operationsReadinessConvergenceOperatorInputSummary,
  operationsReadinessConvergenceRequiredSecretsSummary,
  operationsReadinessConvergenceInputFreeReviewSummary,
  operationsReadinessConvergenceCommands,
  convergenceCommandDispatchUrls,
  kubernetesOperationsReportSync,
  kubernetesOperationsReportSyncChecks,
  hasReadinessRemediation,
  evidencePlanActionCommand,
  formatEvidencePlanActionMeta,
  formatEvidenceInvocationActionMeta,
  formatInvocationBlockReasons,
  formatInvocationUnblockConfirmationMeta,
  formatInvocationUnblockOrderList,
  formatInvocationUnblockConfirmationGroup,
  formatInvocationUnblockRequiredInputGroup,
  formatInvocationUnblockActionMeta,
  formatInvocationUnblockInputs,
  formatDispatchPreflightSecrets,
  formatDispatchPreflightInputMeta,
  formatDispatchPreflightTemplateMeta,
  formatDispatchPreflightWorkflowMeta,
  formatWorkflowRunIdMeta,
  formatArtifactCollectionMeta,
  formatArtifactCollectionSecurityInputMeta,
  formatArtifactImportEntryMeta,
  formatDataFlowQueryPlanFailedCheckMeta,
  formatReadinessFinalizeCommandMeta,
  formatReadinessFinalizeStepMeta,
  formatEvidenceHandoffStageState,
  formatEvidenceHandoffStageMeta,
  formatEvidenceHandoffActionOrders,
  formatOperatorInputValueActionMeta,
  formatEvidenceHandoffDispatchWorkflowMeta,
  formatEvidenceHandoffBrowserChecklistMeta,
  formatKubernetesReportSyncCheckMeta,
  copyReadinessRemediationCommand,
} = inject(DASHBOARD_READINESS_VIEW_KEY)
</script>
