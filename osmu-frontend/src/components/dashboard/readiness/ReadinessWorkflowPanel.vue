<template>
      <div
        v-if="operationsHandoffPackage.result"
        class="readiness-invocation-summary"
        data-testid="readiness-handoff-package-summary"
      >
        <strong>Handoff package: {{ operationsHandoffPackage.result }}</strong>
        <small>
          {{ operationsHandoffPackage.environmentName || 'unknown env' }} /
          {{ operationsHandoffPackage.targetCluster || 'unknown cluster' }} /
          failures {{ operationsHandoffPackage.failureCount || 0 }} /
          planned {{ operationsHandoffPackage.plannedCount || 0 }} /
          checks {{ operationsHandoffPackage.checkCount || 0 }}
        </small>
        <small v-if="operationsHandoffPackage.secretPolicy">
          {{ operationsHandoffPackage.secretPolicy }}
        </small>
        <small
          v-if="operationsHandoffPackageEvidenceRefSummary"
          data-testid="readiness-handoff-package-evidence-refs"
        >
          Evidence refs: {{ operationsHandoffPackageEvidenceRefSummary }}
        </small>
        <small
          v-if="operationsHandoffPackageReadinessSnapshot.result"
          data-testid="readiness-handoff-package-readiness-snapshot-summary"
        >
          Readiness snapshot:
          {{ operationsHandoffPackageReadinessSnapshot.result }} /
          passed {{ operationsHandoffPackageReadinessSnapshot.passedCount || 0 }} /
          pending {{ operationsHandoffPackageReadinessSnapshot.pendingCount || 0 }} /
          checks {{ operationsHandoffPackageReadinessSnapshot.checkCount || 0 }}
        </small>
        <small
          v-if="operationsHandoffPackageConvergenceSnapshot.result"
          data-testid="readiness-handoff-package-convergence-snapshot-summary"
        >
          Convergence snapshot:
          {{ operationsHandoffPackageConvergenceSnapshot.result }} /
          readiness {{ operationsHandoffPackageConvergenceSnapshot.readinessResult || '-' }} /
          sync {{ operationsHandoffPackageConvergenceSnapshot.kubernetesReportSyncReady ? 'ready' : 'not-ready' }} /
          source {{ operationsHandoffPackageConvergenceSnapshot.kubernetesReportSyncSourceReportResult || 'unknown' }} /
          finalizer failed {{ operationsHandoffPackageConvergenceSnapshot.finalizerFailedCount || 0 }} /
          finalizer gaps {{ operationsHandoffPackageConvergenceSnapshot.finalizerGapCount || 0 }} /
          post-dispatch {{ operationsHandoffPackageConvergenceSnapshot.handoffPostDispatchCommandCount || 0 }}
          <template v-if="operationsHandoffPackageConvergenceSnapshot.finalizerFailedCountValid === false">
            / finalizer count invalid {{ operationsHandoffPackageConvergenceSnapshot.finalizerFailedCountRaw || 'missing' }}
          </template>
          <template v-if="operationsHandoffPackageConvergenceSnapshot.finalizerGapCountValid === false">
            / finalizer gap invalid {{ operationsHandoffPackageConvergenceSnapshot.finalizerGapCountRaw || 'missing' }}
          </template>
          <template v-if="operationsHandoffPackageConvergenceSnapshot.kubernetesReportSyncReadyValid === false">
            / sync ready invalid {{ operationsHandoffPackageConvergenceSnapshot.kubernetesReportSyncReadyRaw || 'missing' }}
          </template>
          <template v-if="operationsHandoffPackageConvergenceSnapshot.kubernetesReportSyncFailedCountValid === false">
            / sync count invalid {{ operationsHandoffPackageConvergenceSnapshot.kubernetesReportSyncFailedCountRaw || 'missing' }}
          </template>
        </small>
        <small
          v-if="operationsHandoffPackageDataFlowStoragePlanSnapshot.result"
          data-testid="readiness-handoff-package-data-flow-snapshot-summary"
        >
          Data-flow snapshot:
          {{ operationsHandoffPackageDataFlowStoragePlanSnapshot.result }} /
          store {{ operationsHandoffPackageDataFlowStoragePlanSnapshot.candidateStore || '-' }} /
          passed {{ operationsHandoffPackageDataFlowStoragePlanSnapshot.passedCount || 0 }} /
          pending {{ operationsHandoffPackageDataFlowStoragePlanSnapshot.pendingCount || 0 }} /
          query-plan {{ operationsHandoffPackageDataFlowQueryPlanSnapshot.result || '-' }}
        </small>
        <small
          v-if="operationsHandoffPackageDataFlowStoragePlanCandidateDecision.decision || operationsHandoffPackageDataFlowStoragePlanCandidateDecision.evidenceModel"
          data-testid="readiness-handoff-package-data-flow-candidate-decision"
        >
          Data-flow candidate decision:
          {{ operationsHandoffPackageDataFlowStoragePlanCandidateDecision.decision || operationsHandoffPackageDataFlowStoragePlanSnapshot.candidateStore || 'not selected' }} /
          model {{ operationsHandoffPackageDataFlowStoragePlanCandidateDecision.evidenceModel || '-' }} /
          MariaDB evidence {{ operationsHandoffPackageDataFlowStoragePlanCandidateDecision.requiresMariaDbQueryEvidence ? 'required' : 'not required' }} /
          target-store evidence {{ operationsHandoffPackageDataFlowStoragePlanCandidateDecision.requiresTargetStoreEvidence ? 'required' : 'not required' }} /
          query plan {{ operationsHandoffPackageDataFlowStoragePlanCandidateDecision.queryPlanEvidencePassed ? 'passed' : 'not passed' }} /
          target store {{ operationsHandoffPackageDataFlowStoragePlanCandidateDecision.targetStoreEvidenceConfirmed ? 'confirmed' : 'not confirmed' }}
        </small>
        <small
          v-if="operationsHandoffPackageDataFlowStoragePlanCandidateDecision.nextAction"
          data-testid="readiness-handoff-package-data-flow-candidate-next-action"
        >
          {{ operationsHandoffPackageDataFlowStoragePlanCandidateDecision.nextAction }}
        </small>
        <small
          v-if="operationsHandoffPackageDataFlowQueryRetentionBudgetSnapshot.result"
          data-testid="readiness-handoff-package-data-flow-query-retention-budget-snapshot-summary"
        >
          Data-flow query budget snapshot:
          {{ operationsHandoffPackageDataFlowQueryRetentionBudgetSnapshot.result }} /
          p95 {{ operationsHandoffPackageDataFlowQueryRetentionBudgetSnapshot.observedP95QueryLatencyMs || 0 }}/{{ operationsHandoffPackageDataFlowQueryRetentionBudgetSnapshot.targetP95QueryLatencyMs || 0 }}ms /
          retention {{ operationsHandoffPackageDataFlowQueryRetentionBudgetSnapshot.retentionBudgetSeconds || 0 }}s /
          failures {{ operationsHandoffPackageDataFlowQueryRetentionBudgetSnapshot.failureCount || 0 }}
        </small>
        <small
          v-if="operationsHandoffPackageDataFlowStorageTransitionRunbookSnapshot.result"
          data-testid="readiness-handoff-package-data-flow-transition-runbook-snapshot-summary"
        >
          Data-flow runbook snapshot:
          {{ operationsHandoffPackageDataFlowStorageTransitionRunbookSnapshot.result }} /
          plan {{ operationsHandoffPackageDataFlowStorageTransitionRunbookSnapshot.storagePlanResult || '-' }} /
          store {{ operationsHandoffPackageDataFlowStorageTransitionRunbookSnapshot.candidateStore || '-' }} /
          failures {{ operationsHandoffPackageDataFlowStorageTransitionRunbookSnapshot.failureCount || 0 }}
        </small>
        <small
          v-if="operationsHandoffPackageSecretRotationSnapshot.result"
          data-testid="readiness-handoff-package-secret-rotation-snapshot-summary"
        >
          Secret rotation snapshot:
          {{ operationsHandoffPackageSecretRotationSnapshot.result }} /
          core {{ operationsHandoffPackageSecretRotationSnapshot.coreRotatedCount || 0 }} of {{ operationsHandoffPackageSecretRotationSnapshot.coreRequiredCount || 0 }} /
          failures {{ operationsHandoffPackageSecretRotationSnapshot.failureCount || 0 }}
        </small>
        <small
          v-if="operationsHandoffPackageCommercialIntegrationSnapshot.result"
          data-testid="readiness-handoff-package-commercial-integration-snapshot-summary"
        >
          Commercial integration snapshot:
          {{ operationsHandoffPackageCommercialIntegrationSnapshot.result }} /
          required {{ operationsHandoffPackageCommercialIntegrationSnapshot.requiredVerifiedCount || 0 }} of {{ operationsHandoffPackageCommercialIntegrationSnapshot.requiredCount || 0 }} /
          adapters {{ operationsHandoffPackageCommercialIntegrationSnapshot.paymentProviderAdapterReadinessStatus || '-' }} /
          failures {{ operationsHandoffPackageCommercialIntegrationSnapshot.failureCount || 0 }}
        </small>
        <small
          v-if="operationsHandoffPackageCommercialApprovalSnapshot.result"
          data-testid="readiness-handoff-package-commercial-approval-snapshot-summary"
        >
          Commercial approval snapshot:
          {{ operationsHandoffPackageCommercialApprovalSnapshot.result }} /
          {{ operationsHandoffPackageCommercialApprovalSnapshot.productVersion || 'unknown version' }} /
          price-list {{ operationsHandoffPackageCommercialApprovalSnapshot.pricingPolicyProposalApprovedPriceListCount || 0 }} /
          failures {{ operationsHandoffPackageCommercialApprovalSnapshot.failureCount || 0 }}
        </small>
        <small
          v-if="operationsHandoffPackageChargebackCloseoutSnapshot.result"
          data-testid="readiness-handoff-package-chargeback-closeout-snapshot-summary"
        >
          Chargeback closeout snapshot:
          {{ operationsHandoffPackageChargebackCloseoutSnapshot.result }} /
          period {{ operationsHandoffPackageChargebackCloseoutSnapshot.billingPeriod || '-' }} /
          invoices {{ operationsHandoffPackageChargebackCloseoutSnapshot.finalInvoiceCount || 0 }} /
          paid {{ operationsHandoffPackageChargebackCloseoutSnapshot.paidInvoiceCount || 0 }} /
          scan-limit {{ operationsHandoffPackageChargebackCloseoutSnapshot.scanLimit || 0 }} /
          source-complete {{ operationsHandoffPackageChargebackCloseoutSnapshot.sourceComplete && !operationsHandoffPackageChargebackCloseoutSnapshot.sourceTruncated ? 'yes' : 'no' }} /
          truncation-blockers {{ operationsHandoffPackageChargebackCloseoutSnapshot.truncationBlockerCount || 0 }} /
          diff {{ operationsHandoffPackageChargebackCloseoutSnapshot.reconciliationDifferenceMinorUnits || 0 }} /
          no-raw-data {{ operationsHandoffPackageChargebackCloseoutSnapshot.noRawDataStored ? 'yes' : 'no' }}
        </small>
        <small
          v-if="operationsHandoffPackageEnterpriseAuthSmokeSnapshot.result"
          data-testid="readiness-handoff-package-enterprise-auth-snapshot-summary"
        >
          Enterprise auth snapshot:
          {{ operationsHandoffPackageEnterpriseAuthSmokeSnapshot.result }} /
          mode {{ operationsHandoffPackageEnterpriseAuthSmokeSnapshot.executionMode || '-' }} /
          pass {{ operationsHandoffPackageEnterpriseAuthSmokeSnapshot.passCount || 0 }} /
          fail {{ operationsHandoffPackageEnterpriseAuthSmokeSnapshot.failCount || 0 }} /
          blocked {{ operationsHandoffPackageEnterpriseAuthSmokeSnapshot.blockedCount || 0 }} /
          scope-out {{ operationsHandoffPackageEnterpriseAuthSmokeScopeOutSummary || '-' }}
        </small>
        <small
          v-if="operationsHandoffPackageEnterpriseAuthJitRollbackSnapshot.result"
          data-testid="readiness-handoff-package-enterprise-auth-jit-rollback-snapshot-summary"
        >
          Enterprise auth JIT rollback snapshot:
          {{ operationsHandoffPackageEnterpriseAuthJitRollbackSnapshot.result }} /
          failures {{ operationsHandoffPackageEnterpriseAuthJitRollbackSnapshot.failureCount || 0 }} /
          checks {{ operationsHandoffPackageEnterpriseAuthJitRollbackSnapshot.checkCount || 0 }} /
          smoke {{ operationsHandoffPackageEnterpriseAuthJitRollbackSmokeSnapshot.result || '-' }} /
          no-raw-claims {{ operationsHandoffPackageEnterpriseAuthJitRollbackConfirmations.noRawClaims ? 'yes' : 'no' }}
        </small>
        <small
          v-if="operationsHandoffPackageMonitoringThresholdSnapshot.result"
          data-testid="readiness-handoff-package-monitoring-threshold-snapshot-summary"
        >
          Monitoring threshold snapshot:
          {{ operationsHandoffPackageMonitoringThresholdSnapshot.result }} /
          alerts {{ operationsHandoffPackageMonitoringThresholdSnapshot.mappedAlertCount || 0 }} of {{ operationsHandoffPackageMonitoringThresholdSnapshot.requiredAlertCount || 0 }} /
          routes {{ operationsHandoffPackageMonitoringThresholdSnapshot.routeCount || 0 }} /
          failures {{ operationsHandoffPackageMonitoringThresholdSnapshot.failureCount || 0 }}
        </small>
        <small
          v-if="operationsHandoffPackageClusterNetworkAccessReviewSnapshot.result"
          data-testid="readiness-handoff-package-cluster-network-snapshot-summary"
        >
          Cluster network snapshot:
          {{ operationsHandoffPackageClusterNetworkAccessReviewSnapshot.result }} /
          pass {{ operationsHandoffPackageClusterNetworkAccessReviewSnapshot.passCount || 0 }} /
          failures {{ operationsHandoffPackageClusterNetworkAccessReviewSnapshot.failureCount || 0 }} of {{ operationsHandoffPackageClusterNetworkAccessReviewSnapshot.totalCount || 0 }} /
          controls {{ operationsHandoffPackageClusterNetworkAccessReviewStaticSummary || '-' }} /
          confirmations {{ operationsHandoffPackageClusterNetworkAccessReviewConfirmationSummary || '-' }}
        </small>
        <small
          v-if="operationsHandoffPackageHelmValuesHardeningSnapshot.result"
          data-testid="readiness-handoff-package-helm-values-snapshot-summary"
        >
          Helm hardening snapshot:
          {{ operationsHandoffPackageHelmValuesHardeningSnapshot.result }} /
          pass {{ operationsHandoffPackageHelmValuesHardeningSnapshot.passCount || 0 }} /
          failures {{ operationsHandoffPackageHelmValuesHardeningSnapshot.failureCount || 0 }} of {{ operationsHandoffPackageHelmValuesHardeningSnapshot.totalCount || 0 }} /
          static {{ operationsHandoffPackageHelmValuesHardeningStaticSummary || '-' }} /
          confirmations {{ operationsHandoffPackageHelmValuesHardeningConfirmationSummary || '-' }}
        </small>
      </div>
      <ol
        v-if="operationsHandoffPackageChecks.length > 0"
        class="readiness-evidence-plan-actions readiness-handoff-package-checks"
        data-testid="readiness-handoff-package-checks"
      >
        <li
          v-for="check in operationsHandoffPackageChecks"
          :key="check.id || check.name"
        >
          <span>
            <strong>{{ check.status || 'UNKNOWN' }} / {{ check.name || check.id }}</strong>
            <small>{{ check.detail || check.evidenceRef || 'detail unavailable' }}</small>
          </span>
        </li>
      </ol>
      <div
        v-if="operationsEvidenceHandoff.result"
        class="readiness-invocation-summary"
        data-testid="readiness-evidence-handoff-summary"
      >
        <strong>Handoff: {{ operationsEvidenceHandoff.result }}</strong>
        <small>
          Next {{ operationsEvidenceHandoffNextStep.code || 'none' }} /
          {{ operationsEvidenceHandoff.readyStageCount }} of {{ operationsEvidenceHandoff.stageCount }} stages ready /
          dispatch {{ operationsEvidenceHandoff.readyDispatchTemplateCount || 0 }} ready, {{ operationsEvidenceHandoff.blockedDispatchTemplateCount || 0 }} blocked /
          {{ operationsEvidenceHandoff.blockedActionCount }} blocked /
          {{ operationsEvidenceHandoff.missingWorkflowRunCount }} missing runs /
          {{ operationsEvidenceHandoff.missingRequiredArtifactCount }} missing artifacts /
          finalizer gaps {{ operationsEvidenceHandoff.finalizerGapCount || 0 }}
        </small>
        <small v-if="operationsEvidenceHandoffNextStep.reason">
          {{ operationsEvidenceHandoffNextStep.reason }}
        </small>
        <small
          v-if="operationsEvidenceHandoffCurrentBottleneck.code"
          data-testid="readiness-evidence-handoff-current-bottleneck"
        >
          Bottleneck {{ operationsEvidenceHandoffCurrentBottleneck.code }}<span v-if="operationsEvidenceHandoffCurrentBottleneck.title"> / {{ operationsEvidenceHandoffCurrentBottleneck.title }}</span>
        </small>
        <small
          v-if="operationsEvidenceHandoffReadinessSummary"
          data-testid="readiness-evidence-handoff-readiness-summary"
        >
          {{ operationsEvidenceHandoffReadinessSummary }}
        </small>
        <small
          v-if="operationsEvidenceHandoff.staleReportCount > 0"
          data-testid="readiness-evidence-handoff-stale"
        >
          Stale reports: {{ operationsEvidenceHandoff.staleReportCount }}
        </small>
        <small
          v-if="operationsEvidenceHandoffScopeSummary"
          data-testid="readiness-evidence-handoff-scope-summary"
        >
          {{ operationsEvidenceHandoffScopeSummary }}
        </small>
        <small
          v-if="operationsEvidenceHandoffRunIdQuerySummary"
          data-testid="readiness-evidence-handoff-run-id-query"
        >
          {{ operationsEvidenceHandoffRunIdQuerySummary }}
        </small>
        <small
          v-if="operationsEvidenceHandoffRequiredSecretsSummary"
          data-testid="readiness-evidence-handoff-required-secrets"
        >
          {{ operationsEvidenceHandoffRequiredSecretsSummary }}
        </small>
        <small
          v-if="operationsEvidenceHandoffInputFreeReviewSummary"
          data-testid="readiness-evidence-handoff-input-free-review"
        >
          {{ operationsEvidenceHandoffInputFreeReviewSummary }}
        </small>
        <small
          v-if="operationsEvidenceHandoffOperatorInputSummary"
          data-testid="readiness-evidence-handoff-operator-input-values"
        >
          {{ operationsEvidenceHandoffOperatorInputSummary }}
        </small>
        <small
          v-if="operationsEvidenceHandoffOperatorInputProfileSummary"
          data-testid="readiness-evidence-handoff-operator-input-profile"
        >
          {{ operationsEvidenceHandoffOperatorInputProfileSummary }}
        </small>
        <small
          v-if="operationsEvidenceHandoff.operatorInputValuesProfileCommand"
          data-testid="readiness-evidence-handoff-operator-input-profile-command"
        >
          Values profile command: {{ operationsEvidenceHandoff.operatorInputValuesProfileCommand }}
        </small>
        <small
          v-if="operationsEvidenceHandoff.operatorInputValuesCheckCommand"
          data-testid="readiness-evidence-handoff-operator-input-check-command"
        >
          Values check command: {{ operationsEvidenceHandoff.operatorInputValuesCheckCommand }}
        </small>
        <small
          v-if="operationsEvidenceHandoffNextStep.note"
          data-testid="readiness-evidence-handoff-next-note"
        >
          {{ operationsEvidenceHandoffNextStep.note }}
        </small>
        <small v-if="operationsEvidenceHandoffDispatchSummary">
          {{ operationsEvidenceHandoffDispatchSummary }}
        </small>
        <small
          v-if="operationsEvidenceHandoffSecurityFinalizerHintSummary"
          data-testid="readiness-evidence-handoff-security-finalizer-hints"
        >
          Security finalizer run-id hints: {{ operationsEvidenceHandoffSecurityFinalizerHintSummary }}
        </small>
        <div class="readiness-artifact-command-row">
          <button
            v-if="operationsEvidenceHandoffNextStep.command"
            data-testid="readiness-evidence-handoff-command-copy-button"
            type="button"
            class="ghost"
            title="Copy operations handoff next command"
            @click="copyReadinessRemediationCommand(operationsEvidenceHandoffNextStep.command)"
          >
            Next Command
          </button>
          <a
            v-for="url in operationsEvidenceHandoffNextStepDispatchUrls"
            :key="`handoff-next-dispatch-${url}`"
            data-testid="readiness-evidence-handoff-next-dispatch-link"
            class="readiness-dispatch-link ghost"
            :href="url"
            target="_blank"
            rel="noreferrer"
          >
            Open Dispatch
          </a>
        </div>
      </div>
      <ol
        v-if="operationsEvidenceHandoffInputFreeBlockedActions.length > 0"
        class="readiness-evidence-plan-actions readiness-evidence-handoff-input-free-actions"
        data-testid="readiness-evidence-handoff-input-free-actions"
      >
        <li
          v-for="action in operationsEvidenceHandoffInputFreeBlockedActions"
          :key="`handoff-input-free-${action.actionOrder}-${action.name || action.status}`"
        >
          <span>
            <strong>Input-free action {{ action.actionOrder || '?' }} - {{ action.name || 'blocked action' }}</strong>
            <small>{{ formatEvidenceHandoffInputFreeBlockedActionMeta(action) }}</small>
            <code v-if="action.reviewCommand">{{ action.reviewCommand }}</code>
          </span>
          <button
            v-if="action.reviewCommand"
            data-testid="readiness-evidence-handoff-input-free-review-command-copy-button"
            type="button"
            class="ghost"
            title="Copy input-free review command"
            @click="copyReadinessRemediationCommand(action.reviewCommand)"
          >
            Copy
          </button>
        </li>
      </ol>
      <ol
        v-if="operationsEvidenceHandoffOperatorInputNonReadyActions.length > 0"
        class="readiness-evidence-plan-actions readiness-evidence-handoff-operator-input-actions"
        data-testid="readiness-evidence-handoff-operator-input-actions"
      >
        <li
          v-for="action in operationsEvidenceHandoffOperatorInputNonReadyActions"
          :key="`handoff-operator-input-${action.actionOrder}-${action.workflow || action.actionName}`"
        >
          <span>
            <strong>Input action {{ action.actionOrder || '?' }} - {{ action.actionName || action.workflow || 'operator input' }}</strong>
            <small>{{ formatOperatorInputValueActionMeta(action) }}</small>
          </span>
        </li>
      </ol>
      <ol
        v-if="operationsEvidenceHandoffBrowserDispatchChecklist.length > 0"
        class="readiness-evidence-plan-actions readiness-evidence-handoff-browser-checklist"
        data-testid="readiness-evidence-handoff-browser-checklist"
      >
        <li
          v-for="item in operationsEvidenceHandoffBrowserDispatchChecklist"
          :key="`handoff-browser-${item.actionOrder}-${item.workflow || item.runIdParameter}`"
        >
          <span>
            <strong>Browser action {{ item.actionOrder || '?' }} - {{ item.workflow || item.name || 'workflow' }}</strong>
            <small>{{ formatEvidenceHandoffBrowserChecklistMeta(item) }}</small>
            <small v-if="item.securityFinalizerDependencyNote">{{ item.securityFinalizerDependencyNote }}</small>
            <code v-if="item.manualArtifactCollectionCommand">{{ item.manualArtifactCollectionCommand }}</code>
          </span>
          <a
            v-if="item.dispatchUrl"
            data-testid="readiness-evidence-handoff-browser-dispatch-link"
            class="readiness-dispatch-link ghost"
            :href="item.dispatchUrl"
            target="_blank"
            rel="noreferrer"
          >
            Open Dispatch
          </a>
          <a
            v-if="item.runsUrl"
            data-testid="readiness-evidence-handoff-browser-runs-link"
            class="readiness-dispatch-link ghost"
            :href="item.runsUrl"
            target="_blank"
            rel="noreferrer"
          >
            Open Runs
          </a>
          <button
            v-if="item.manualArtifactCollectionCommand"
            data-testid="readiness-evidence-handoff-browser-command-copy-button"
            type="button"
            class="ghost"
            title="Copy browser run-id artifact command"
            @click="copyReadinessRemediationCommand(item.manualArtifactCollectionCommand)"
          >
            Copy
          </button>
        </li>
      </ol>      <ol
        v-if="operationsEvidenceHandoffPostDispatchCommands.length > 0"
        class="readiness-evidence-plan-actions readiness-evidence-handoff-post-dispatch-commands"
        data-testid="readiness-evidence-handoff-post-dispatch-commands"
      >
        <li
          v-for="command in operationsEvidenceHandoffPostDispatchCommands"
          :key="`handoff-post-dispatch-${command.name || command.command}`"
        >
          <span>
            <strong>{{ command.name || 'Post-dispatch command' }}</strong>
            <small v-if="command.note">{{ command.note }}</small>
            <code v-if="command.command">{{ command.command }}</code>
          </span>
          <button
            v-if="command.command"
            data-testid="readiness-evidence-handoff-post-dispatch-command-copy-button"
            type="button"
            class="ghost"
            title="Copy post-dispatch command"
            @click="copyReadinessRemediationCommand(command.command)"
          >
            Copy
          </button>
        </li>
      </ol>
      <ol
        v-if="operationsEvidenceHandoffDispatchWorkflows.length > 0"
        class="readiness-evidence-plan-actions readiness-evidence-handoff-workflows"
        data-testid="readiness-evidence-handoff-workflows"
      >
        <li
          v-for="workflow in operationsEvidenceHandoffDispatchWorkflows"
          :key="`handoff-dispatch-${workflow.dispatchState}-${workflow.actionOrder}-${workflow.workflow || workflow.name}`"
        >
          <span>
            <strong>{{ workflow.dispatchState }} action {{ workflow.actionOrder || '?' }} - {{ workflow.workflow || workflow.name || 'workflow' }}</strong>
            <small>{{ formatEvidenceHandoffDispatchWorkflowMeta(workflow) }}</small>
          </span>
          <a
            v-if="workflow.dispatchUrl"
            data-testid="readiness-evidence-handoff-dispatch-link"
            class="readiness-dispatch-link ghost"
            :href="workflow.dispatchUrl"
            target="_blank"
            rel="noreferrer"
          >
            Open Dispatch
          </a>
        </li>
      </ol>
      <ol
        v-if="operationsEvidenceHandoffStages.length > 0"
        class="readiness-evidence-plan-actions readiness-evidence-handoff-stages"
        data-testid="readiness-evidence-handoff-stages"
      >
        <li
          v-for="stage in operationsEvidenceHandoffStages"
          :key="stage.name"
        >
          <span>
            <strong>{{ stage.name }} - {{ formatEvidenceHandoffStageState(stage) }}</strong>
            <small>{{ formatEvidenceHandoffStageMeta(stage) }}</small>
            <code v-if="stage.command">{{ stage.command }}</code>
          </span>
          <button
            v-if="stage.command"
            data-testid="readiness-evidence-handoff-stage-command-copy-button"
            type="button"
            class="ghost"
            title="Copy handoff stage command"
            @click="copyReadinessRemediationCommand(stage.command)"
          >
            Copy
          </button>
        </li>
      </ol>
      <div
        v-if="operationsReadinessConvergence.result"
        class="readiness-invocation-summary"
        data-testid="readiness-convergence-summary"
      >
        <strong>Convergence: {{ operationsReadinessConvergence.result }}</strong>
        <small>
          bottleneck {{ operationsReadinessConvergenceBottleneck.code || 'none' }} /
          readiness {{ operationsReadinessConvergence.readinessResult || 'unknown' }} /
          finalizer {{ operationsReadinessConvergence.finalizerResult || 'unknown' }} /
          k8s sync {{ operationsReadinessConvergence.kubernetesReportSyncResult || 'unknown' }} /
          finalizer failed {{ operationsReadinessConvergence.finalizerFailedCount || 0 }} /
          finalizer gaps {{ operationsReadinessConvergence.finalizerGapCount || 0 }} /
          {{ operationsReadinessConvergence.readyStageCount }} of {{ operationsReadinessConvergence.stageCount }} stages ready
          <template v-if="operationsReadinessConvergence.finalizerFailedCountValid === false">
            / finalizer count invalid {{ operationsReadinessConvergence.finalizerFailedCountRaw || 'missing' }}
          </template>
        </small>
        <small
          v-if="operationsReadinessConvergenceReadinessSummary"
          data-testid="readiness-convergence-readiness-summary"
        >
          {{ operationsReadinessConvergenceReadinessSummary }}
        </small>
        <small
          v-if="operationsReadinessConvergenceHandoffFreshness"
          data-testid="readiness-convergence-handoff-freshness"
        >
          {{ operationsReadinessConvergenceHandoffFreshness }}
        </small>
        <small
          v-if="operationsReadinessConvergenceRunIdQuerySummary"
          data-testid="readiness-convergence-run-id-query"
        >
          {{ operationsReadinessConvergenceRunIdQuerySummary }}
        </small>
        <small
          v-if="operationsReadinessConvergenceInputFreeReviewSummary"
          data-testid="readiness-convergence-input-free-review"
        >
          {{ operationsReadinessConvergenceInputFreeReviewSummary }}
        </small>
        <small
          v-if="operationsReadinessConvergenceRequiredSecretsSummary"
          data-testid="readiness-convergence-required-secrets"
        >
          {{ operationsReadinessConvergenceRequiredSecretsSummary }}
        </small>
        <small
          v-if="operationsReadinessConvergenceOperatorInputSummary"
          data-testid="readiness-convergence-operator-input-values"
        >
          {{ operationsReadinessConvergenceOperatorInputSummary }}
        </small>
        <small
          v-if="operationsReadinessConvergenceOperatorInputProfileSummary"
          data-testid="readiness-convergence-operator-input-profile"
        >
          {{ operationsReadinessConvergenceOperatorInputProfileSummary }}
        </small>
        <small v-if="operationsReadinessConvergence.kubernetesReportSyncConfigMapName">
          report sync {{ operationsReadinessConvergence.kubernetesReportSyncConfigMapName }} /
          {{ operationsReadinessConvergence.kubernetesReportSyncReady ? 'sync ready' : 'sync not-ready' }} /
          {{ operationsReadinessConvergence.kubernetesReportSyncStale ? 'sync stale' : 'sync fresh' }} /
          source {{ operationsReadinessConvergence.kubernetesReportSyncSourceReportResult || 'unknown' }}
          <template v-if="operationsReadinessConvergence.kubernetesReportSyncTimestamp">
            / sync timestamp {{ operationsReadinessConvergence.kubernetesReportSyncTimestamp }}
          </template>
          <template v-if="operationsReadinessConvergence.kubernetesReportSyncFailedCountValid === false">
            / sync count invalid {{ operationsReadinessConvergence.kubernetesReportSyncFailedCountRaw || 'missing' }}
          </template>
        </small>
        <small v-if="operationsReadinessConvergenceBottleneck.reason">
          {{ operationsReadinessConvergenceBottleneck.reason }}
        </small>
        <small v-if="operationsReadinessConvergenceBottleneck.note">
          {{ operationsReadinessConvergenceBottleneck.note }}
        </small>
        <small
          v-for="dependencyNote in operationsReadinessConvergenceDependencyNotes"
          :key="`convergence-dependency-${dependencyNote}`"
        >
          {{ dependencyNote }}
        </small>
        <small
          v-if="operationsReadinessConvergenceSecurityFinalizerHintSummary"
          data-testid="readiness-convergence-security-finalizer-hints"
        >
          Handoff security finalizer run-id hints: {{ operationsReadinessConvergenceSecurityFinalizerHintSummary }}
        </small>
        <small
          v-if="operationsReadinessConvergence.kubernetesReportSyncFreshnessReason"
          data-testid="readiness-convergence-sync-freshness"
        >
          {{ operationsReadinessConvergence.kubernetesReportSyncFreshnessReason }}
        </small>
        <small v-if="operationsReadinessConvergence.kubernetesReportSyncWorkflowNote">
          {{ operationsReadinessConvergence.kubernetesReportSyncWorkflowNote }}
        </small>
        <div class="readiness-artifact-command-row">
          <button
            v-if="operationsReadinessConvergenceBottleneck.command"
            data-testid="readiness-convergence-command-copy-button"
            type="button"
            class="ghost"
            title="Copy convergence bottleneck command"
            @click="copyReadinessRemediationCommand(operationsReadinessConvergenceBottleneck.command)"
          >
            Bottleneck Command
          </button>
          <a
            v-for="dispatchUrl in operationsReadinessConvergenceBottleneckDispatchUrls"
            :key="`bottleneck-${dispatchUrl}`"
            data-testid="readiness-convergence-bottleneck-dispatch-link"
            class="readiness-dispatch-link ghost"
            :href="dispatchUrl"
            target="_blank"
            rel="noreferrer"
          >
            Open Bottleneck Dispatch
          </a>
          <button
            v-if="operationsReadinessConvergence.kubernetesReportSyncWorkflowCommand"
            data-testid="readiness-convergence-workflow-command-copy-button"
            type="button"
            class="ghost"
            title="Copy convergence workflow command"
            @click="copyReadinessRemediationCommand(operationsReadinessConvergence.kubernetesReportSyncWorkflowCommand)"
          >
            Workflow Command
          </button>
        </div>
      </div>
      <ol
        v-if="operationsReadinessConvergenceOperatorInputNonReadyActions.length > 0"
        class="readiness-evidence-plan-actions readiness-convergence-operator-input-actions"
        data-testid="readiness-convergence-operator-input-actions"
      >
        <li
          v-for="action in operationsReadinessConvergenceOperatorInputNonReadyActions"
          :key="`convergence-operator-input-${action.actionOrder}-${action.workflow || action.actionName}`"
        >
          <span>
            <strong>Input action {{ action.actionOrder || '?' }} - {{ action.actionName || action.workflow || 'operator input' }}</strong>
            <small>{{ formatOperatorInputValueActionMeta(action) }}</small>
          </span>
        </li>
      </ol>
      <ol
        v-if="operationsReadinessConvergenceCommands.length > 0"
        class="readiness-evidence-plan-actions readiness-convergence-commands"
        data-testid="readiness-convergence-commands"
      >
        <li
          v-for="command in operationsReadinessConvergenceCommands"
          :key="`${command.order}-${command.name}`"
        >
          <span>
            <strong>{{ command.order }}. {{ command.name || 'Convergence command' }}</strong>
            <small>{{ command.reason || 'reason unavailable' }}</small>
            <small v-if="command.note">{{ command.note }}</small>
            <code v-if="command.command">{{ command.command }}</code>
          </span>
          <div
            v-if="command.command || convergenceCommandDispatchUrls(command).length > 0"
            class="readiness-artifact-command-row"
          >
            <button
              v-if="command.command"
              data-testid="readiness-convergence-command-list-copy-button"
              type="button"
              class="ghost"
              title="Copy convergence recommended command"
              @click="copyReadinessRemediationCommand(command.command)"
            >
              Copy
            </button>
            <a
              v-for="dispatchUrl in convergenceCommandDispatchUrls(command)"
              :key="dispatchUrl"
              data-testid="readiness-convergence-dispatch-link"
              class="readiness-dispatch-link ghost"
              :href="dispatchUrl"
              target="_blank"
              rel="noreferrer"
            >
              Open Dispatch
            </a>
          </div>
        </li>
      </ol>
      <div
        v-if="kubernetesOperationsReportSync.result"
        class="readiness-invocation-summary"
        data-testid="readiness-kubernetes-report-sync-summary"
      >
        <strong>K8s report sync: {{ kubernetesOperationsReportSync.result }}</strong>
        <small>
          namespace {{ kubernetesOperationsReportSync.namespace || 'unknown' }} /
          configmap {{ kubernetesOperationsReportSync.configMapName || 'unknown' }} /
          key {{ kubernetesOperationsReportSync.configMapKey || 'unknown' }} /
          source {{ kubernetesOperationsReportSync.sourceReportResult || 'unknown' }} /
          plan {{ kubernetesOperationsReportSync.publishDataFlowStoragePlanToConfigMap ? 'mounted' : 'optional' }} /
          runbook {{ kubernetesOperationsReportSync.publishDataFlowStorageTransitionRunbookToConfigMap ? (kubernetesOperationsReportSync.dataFlowStorageTransitionRunbookResult || 'mounted') : 'optional' }} /
          query budget {{ kubernetesOperationsReportSync.publishDataFlowQueryRetentionBudgetToConfigMap ? (kubernetesOperationsReportSync.dataFlowQueryRetentionBudgetResult || 'mounted') : 'optional' }} /
          checks {{ kubernetesOperationsReportSync.checkCount || 0 }} /
          failed {{ kubernetesOperationsReportSync.failedCount || 0 }}
        </small>
        <small
          v-if="kubernetesOperationsReportSync.dataFlowStorageTransitionRunbookConfigMapKey"
          data-testid="readiness-kubernetes-report-sync-runbook-summary"
        >
          runbook key {{ kubernetesOperationsReportSync.dataFlowStorageTransitionRunbookConfigMapKey }} /
          store {{ kubernetesOperationsReportSync.dataFlowStorageTransitionRunbookCandidateStore || 'unknown' }} /
          plan {{ kubernetesOperationsReportSync.dataFlowStorageTransitionRunbookStoragePlanResult || 'unknown' }} /
          failures {{ kubernetesOperationsReportSync.dataFlowStorageTransitionRunbookFailureCount || 0 }}/{{ kubernetesOperationsReportSync.dataFlowStorageTransitionRunbookCheckCount || 0 }}
        </small>
        <small
          v-if="kubernetesOperationsReportSync.dataFlowQueryRetentionBudgetConfigMapKey"
          data-testid="readiness-kubernetes-report-sync-query-retention-budget-summary"
        >
          query budget key {{ kubernetesOperationsReportSync.dataFlowQueryRetentionBudgetConfigMapKey }} /
          store {{ kubernetesOperationsReportSync.dataFlowQueryRetentionBudgetCandidateStore || 'unknown' }} /
          plan {{ kubernetesOperationsReportSync.dataFlowQueryRetentionBudgetStoragePlanResult || 'unknown' }} /
          p95 {{ kubernetesOperationsReportSync.dataFlowQueryRetentionBudgetObservedP95QueryLatencyMs || 0 }}/{{ kubernetesOperationsReportSync.dataFlowQueryRetentionBudgetTargetP95QueryLatencyMs || 0 }}ms /
          retention {{ kubernetesOperationsReportSync.dataFlowQueryRetentionBudgetRetentionBudgetSeconds || 0 }}s /
          failures {{ kubernetesOperationsReportSync.dataFlowQueryRetentionBudgetFailureCount || 0 }}/{{ kubernetesOperationsReportSync.dataFlowQueryRetentionBudgetCheckCount || 0 }}
        </small>
        <small v-if="kubernetesOperationsReportSync.sourceReportSha256">
          sha256 {{ kubernetesOperationsReportSync.sourceReportSha256 }}
        </small>
        <small v-if="kubernetesOperationsReportSync.safetyPolicy">
          {{ kubernetesOperationsReportSync.safetyPolicy }}
        </small>
        <div class="readiness-artifact-command-row">
          <button
            v-if="kubernetesOperationsReportSync.serverDryRunCommand"
            data-testid="readiness-kubernetes-report-sync-server-dry-run-copy-button"
            type="button"
            class="ghost"
            title="Copy Kubernetes report sync server dry-run command"
            @click="copyReadinessRemediationCommand(kubernetesOperationsReportSync.serverDryRunCommand)"
          >
            Server Dry-run
          </button>
          <button
            v-if="kubernetesOperationsReportSync.applyCommand"
            data-testid="readiness-kubernetes-report-sync-apply-copy-button"
            type="button"
            class="ghost"
            title="Copy Kubernetes report sync apply command"
            @click="copyReadinessRemediationCommand(kubernetesOperationsReportSync.applyCommand)"
          >
            Apply
          </button>
        </div>
      </div>
      <ol
        v-if="kubernetesOperationsReportSyncChecks.length > 0"
        class="readiness-evidence-plan-actions readiness-kubernetes-report-sync-checks"
        data-testid="readiness-kubernetes-report-sync-checks"
      >
        <li
          v-for="check in kubernetesOperationsReportSyncChecks"
          :key="check.name"
        >
          <span>
            <strong>{{ check.name || 'sync check' }} - {{ check.passed ? 'passed' : 'failed' }}</strong>
            <small>{{ formatKubernetesReportSyncCheckMeta(check) }}</small>
            <code v-if="check.command">{{ check.command }}</code>
          </span>
          <button
            v-if="check.command"
            data-testid="readiness-kubernetes-report-sync-check-command-copy-button"
            type="button"
            class="ghost"
            title="Copy Kubernetes report sync check command"
            @click="copyReadinessRemediationCommand(check.command)"
          >
            Copy
          </button>
        </li>
      </ol>
      <ol
        v-if="operationsEvidencePlanActions.length > 0"
        class="readiness-evidence-plan-actions"
        data-testid="readiness-evidence-plan-actions"
      >
        <li
          v-for="action in operationsEvidencePlanActions"
          :key="`${action.order}-${action.name}`"
        >
          <span>
            <strong>{{ action.order }}. {{ action.name }}</strong>
            <small>{{ formatEvidencePlanActionMeta(action) }}</small>
            <code v-if="evidencePlanActionCommand(action)">{{ evidencePlanActionCommand(action) }}</code>
          </span>
          <div
            v-if="evidencePlanActionCommand(action) || action.dispatchUrl"
            class="readiness-artifact-command-row"
          >
            <button
              v-if="evidencePlanActionCommand(action)"
              data-testid="readiness-evidence-plan-command-copy-button"
              type="button"
              class="ghost"
              title="Copy evidence plan command"
              @click="copyReadinessRemediationCommand(evidencePlanActionCommand(action))"
            >
              Copy
            </button>
            <a
              v-if="action.dispatchUrl"
              data-testid="readiness-evidence-plan-dispatch-link"
              class="readiness-dispatch-link ghost"
              :href="action.dispatchUrl"
              target="_blank"
              rel="noreferrer"
            >
              Open Dispatch
            </a>
          </div>
        </li>
      </ol>
      <div
        v-if="operationsEvidenceInvocation.result"
        class="readiness-invocation-summary"
        data-testid="readiness-evidence-invocation-summary"
      >
        <strong>Invocation: {{ operationsEvidenceInvocation.result }}</strong>
        <small>
          {{ operationsEvidenceInvocation.selectedActionCount }} selected /
          {{ operationsEvidenceInvocation.plannedCount }} planned /
          {{ operationsEvidenceInvocation.blockedCount }} blocked /
          {{ operationsEvidenceInvocation.failedCount }} failed
        </small>
        <small
          v-if="operationsEvidenceInvocationActionOrderSummary"
          data-testid="readiness-evidence-invocation-action-orders"
        >
          Actions {{ operationsEvidenceInvocationActionOrderSummary }}
        </small>
      </div>
      <ol
        v-if="operationsEvidenceInvocationActions.length > 0"
        class="readiness-evidence-plan-actions readiness-evidence-invocation-actions"
        data-testid="readiness-evidence-invocation-actions"
      >
        <li
          v-for="action in operationsEvidenceInvocationActions"
          :key="`${action.order}-${action.status}-${action.name}`"
        >
          <span>
            <strong>{{ action.order }}. {{ action.name }} - {{ action.status || 'planned' }}</strong>
            <small>{{ formatEvidenceInvocationActionMeta(action) }}</small>
            <small v-if="formatInvocationBlockReasons(action)">{{ formatInvocationBlockReasons(action) }}</small>
            <code v-if="action.command">{{ action.command }}</code>
          </span>
          <button
            v-if="action.command"
            data-testid="readiness-evidence-invocation-command-copy-button"
            type="button"
            class="ghost"
            title="Copy evidence invocation command"
            @click="copyReadinessRemediationCommand(action.command)"
          >
            Copy
          </button>
        </li>
      </ol>
      <div
        v-if="operationsInvocationUnblockPlan.result"
        class="readiness-invocation-summary"
        data-testid="readiness-invocation-unblock-summary"
      >
        <strong>Unblock plan: {{ operationsInvocationUnblockPlan.result }}</strong>
        <small>
          {{ operationsInvocationUnblockPlan.blockedCount }} blocked /
          {{ operationsInvocationUnblockPlan.requiredPlaceholderCount }} placeholders /
          {{ operationsInvocationUnblockPlan.ambiguousRepeatedPlaceholderCount }} ambiguous
        </small>
        <small>
          {{ operationsInvocationUnblockPlan.confirmationGroupCount || 0 }} confirmation groups /
          {{ operationsInvocationUnblockPlan.requiredInputGroupCount || 0 }} input groups
        </small>
        <small v-if="formatInvocationUnblockConfirmationMeta()">
          {{ formatInvocationUnblockConfirmationMeta() }}
        </small>
        <div class="readiness-artifact-command-row">
          <button
            v-if="operationsInvocationUnblockPlan.confirmedPlanCommand"
            data-testid="readiness-invocation-unblock-confirmed-command-copy-button"
            type="button"
            class="ghost"
            title="Copy confirmed invocation plan command"
            @click="copyReadinessRemediationCommand(operationsInvocationUnblockPlan.confirmedPlanCommand)"
          >
            Confirmed Plan
          </button>
          <button
            v-if="operationsInvocationUnblockPlan.blockedOnlyPlanCommand"
            data-testid="readiness-invocation-unblock-blocked-command-copy-button"
            type="button"
            class="ghost"
            title="Copy blocked-only invocation plan command"
            @click="copyReadinessRemediationCommand(operationsInvocationUnblockPlan.blockedOnlyPlanCommand)"
          >
            Blocked Only
          </button>
        </div>
      </div>
      <ol
        v-if="operationsInvocationUnblockGroupRows.length > 0"
        class="readiness-evidence-plan-actions readiness-invocation-unblock-actions"
        data-testid="readiness-invocation-unblock-groups"
      >
        <li
          v-for="group in operationsInvocationUnblockGroupRows"
          :key="group.key"
        >
          <span>
            <strong>{{ group.title }}</strong>
            <small>{{ group.meta }}</small>
          </span>
        </li>
      </ol>
      <ol
        v-if="operationsInvocationUnblockActions.length > 0"
        class="readiness-evidence-plan-actions readiness-invocation-unblock-actions"
        data-testid="readiness-invocation-unblock-actions"
      >
        <li
          v-for="action in operationsInvocationUnblockActions"
          :key="`${action.order}-${action.status}-${action.name}`"
        >
          <span>
            <strong>{{ action.order }}. {{ action.name }} - {{ action.status || 'action required' }}</strong>
            <small>{{ formatInvocationUnblockActionMeta(action) }}</small>
            <small v-if="formatInvocationUnblockInputs(action)">{{ formatInvocationUnblockInputs(action) }}</small>
            <code v-if="action.planCommand">{{ action.planCommand }}</code>
          </span>
          <button
            v-if="action.planCommand"
            data-testid="readiness-invocation-unblock-action-command-copy-button"
            type="button"
            class="ghost"
            title="Copy unblock action plan command"
            @click="copyReadinessRemediationCommand(action.planCommand)"
          >
            Copy
          </button>
        </li>
      </ol>
      <div
        v-if="operationsDispatchPreflight.result"
        class="readiness-invocation-summary"
        data-testid="readiness-dispatch-preflight-summary"
      >
        <strong>Dispatch preflight: {{ operationsDispatchPreflight.result }}</strong>
        <small>
          {{ operationsDispatchPreflight.selectedActionCount }} selected /
          {{ operationsDispatchPreflight.readyActionCount || 0 }} ready /
          {{ operationsDispatchPreflight.blockedActionCount || 0 }} blocked /
          {{ operationsDispatchPreflight.failedCheckCount }} failed /
          {{ operationsDispatchPreflight.missingInputCount }} missing inputs /
          {{ operationsDispatchPreflight.unsafeInputCount || 0 }} unsafe /
          {{ operationsDispatchPreflight.invalidInputCount || 0 }} invalid /
          {{ operationsDispatchPreflight.ambiguousInputCount || 0 }} ambiguous /
          {{ operationsDispatchPreflight.warningCheckCount }} warnings
        </small>
        <small
          v-if="operationsDispatchPreflightSourceSummary"
          data-testid="readiness-dispatch-preflight-source"
        >
          Source: {{ operationsDispatchPreflightSourceSummary }}
        </small>
        <small data-testid="readiness-dispatch-preflight-confirmations">
          Confirmations: kubeconfig {{ operationsDispatchPreflight.needsKubeconfigSecretConfirmation ? 'required' : 'not required' }} /
          operator approval {{ operationsDispatchPreflight.needsOperatorApprovalConfirmation ? 'required' : 'not required' }}
        </small>
        <small
          v-if="operationsDispatchPreflightSelectedOrderSummary"
          data-testid="readiness-dispatch-preflight-selected-orders"
        >
          Selected actions: {{ operationsDispatchPreflightSelectedOrderSummary }}
        </small>
        <small
          v-if="operationsDispatchPreflightReadyOrderSummary"
          data-testid="readiness-dispatch-preflight-ready-orders"
        >
          Ready actions: {{ operationsDispatchPreflightReadyOrderSummary }}
        </small>
        <small
          v-if="operationsDispatchPreflightBlockedOrderSummary"
          data-testid="readiness-dispatch-preflight-blocked-orders"
        >
          Blocked actions: {{ operationsDispatchPreflightBlockedOrderSummary }}
        </small>
        <small v-if="formatDispatchPreflightSecrets()">
          {{ formatDispatchPreflightSecrets() }}
        </small>
        <small
          v-if="operationsDispatchPreflightGitHubCliSummary"
          data-testid="readiness-dispatch-preflight-github-cli"
        >
          {{ operationsDispatchPreflightGitHubCliSummary }}
        </small>
        <small
          v-if="operationsDispatchPreflightGitRefSafetySummary"
          data-testid="readiness-dispatch-preflight-git-ref-safety"
        >
          Git ref safety: {{ operationsDispatchPreflightGitRefSafetySummary }}
        </small>
        <small
          v-if="operationsDispatchPreflightGitRefSafety.note"
          data-testid="readiness-dispatch-preflight-git-ref-note"
        >
          {{ operationsDispatchPreflightGitRefSafety.note }}
        </small>
        <div class="readiness-artifact-command-row">
          <button
            v-if="operationsDispatchPreflight.readyPlanCommand"
            data-testid="readiness-dispatch-preflight-plan-command-copy-button"
            type="button"
            class="ghost"
            title="Copy dispatch preflight plan command"
            @click="copyReadinessRemediationCommand(operationsDispatchPreflight.readyPlanCommand)"
          >
            Ready Plan
          </button>
          <button
            v-if="operationsDispatchPreflight.executeCommand"
            data-testid="readiness-dispatch-preflight-execute-command-copy-button"
            type="button"
            class="ghost"
            title="Copy dispatch preflight execute command"
            @click="copyReadinessRemediationCommand(operationsDispatchPreflight.executeCommand)"
          >
            Execute
          </button>
          <button
            v-if="operationsDispatchPreflight.apiExecuteCommand"
            data-testid="readiness-dispatch-preflight-api-execute-command-copy-button"
            type="button"
            class="ghost"
            title="Copy GitHub REST API dispatch command"
            @click="copyReadinessRemediationCommand(operationsDispatchPreflight.apiExecuteCommand)"
          >
            API Execute
          </button>
          <button
            v-if="operationsDispatchPreflightGitRefSafety.suggestedPushCommand"
            data-testid="readiness-dispatch-preflight-git-ref-push-command-copy-button"
            type="button"
            class="ghost"
            title="Copy suggested Git ref push command"
            @click="copyReadinessRemediationCommand(operationsDispatchPreflightGitRefSafety.suggestedPushCommand)"
          >
            Push Ref
          </button>
          <button
            v-if="operationsDispatchPreflight.readySubsetPlanCommand"
            data-testid="readiness-dispatch-preflight-ready-subset-plan-command-copy-button"
            type="button"
            class="ghost"
            title="Copy ready subset plan command"
            @click="copyReadinessRemediationCommand(operationsDispatchPreflight.readySubsetPlanCommand)"
          >
            Ready Subset Plan
          </button>
          <button
            v-if="operationsDispatchPreflight.readySubsetExecuteCommand"
            data-testid="readiness-dispatch-preflight-ready-subset-execute-command-copy-button"
            type="button"
            class="ghost"
            title="Copy ready subset execute command"
            @click="copyReadinessRemediationCommand(operationsDispatchPreflight.readySubsetExecuteCommand)"
          >
            Ready Subset Execute
          </button>
          <button
            v-if="operationsDispatchPreflight.readySubsetApiExecuteCommand"
            data-testid="readiness-dispatch-preflight-ready-subset-api-execute-command-copy-button"
            type="button"
            class="ghost"
            title="Copy ready subset GitHub REST API dispatch command"
            @click="copyReadinessRemediationCommand(operationsDispatchPreflight.readySubsetApiExecuteCommand)"
          >
            Ready Subset API
          </button>
        </div>
      </div>
      <ol
        v-if="operationsDispatchPreflightChecks.length > 0"
        class="readiness-evidence-plan-actions readiness-dispatch-preflight-checks"
        data-testid="readiness-dispatch-preflight-checks"
      >
        <li
          v-for="check in operationsDispatchPreflightChecks"
          :key="check.code"
        >
          <span>
            <strong>{{ check.code }} - {{ check.status || 'unknown' }}</strong>
            <small>{{ check.message || 'No detail' }}</small>
          </span>
        </li>
      </ol>
      <ol
        v-if="operationsDispatchPreflightInputs.length > 0"
        class="readiness-evidence-plan-actions readiness-dispatch-preflight-inputs"
        data-testid="readiness-dispatch-preflight-inputs"
      >
        <li
          v-for="input in operationsDispatchPreflightInputs"
          :key="`${input.actionOrder}-${input.parameter}-${input.placeholder}`"
        >
          <span>
            <strong>{{ input.parameter || input.placeholder }} - {{ input.supplied ? 'supplied' : 'missing' }}</strong>
            <small>{{ formatDispatchPreflightInputMeta(input) }}</small>
          </span>
        </li>
      </ol>
      <ol
        v-if="operationsDispatchPreflightInputTemplates.length > 0"
        class="readiness-evidence-plan-actions readiness-dispatch-preflight-input-templates"
        data-testid="readiness-dispatch-preflight-input-templates"
      >
        <li
          v-for="template in operationsDispatchPreflightInputTemplates"
          :key="`dispatch-template-${template.actionOrder}-${template.workflow || template.name}`"
        >
          <span>
            <strong>action {{ template.actionOrder || '?' }} - {{ template.name || template.workflow || 'Input template' }}</strong>
            <small>{{ formatDispatchPreflightTemplateMeta(template) }}</small>
          </span>
          <a
            v-if="template.dispatchUrl"
            data-testid="readiness-dispatch-preflight-template-dispatch-link"
            class="readiness-dispatch-link ghost"
            :href="template.dispatchUrl"
            target="_blank"
            rel="noreferrer"
          >
            Open Dispatch
          </a>
        </li>
      </ol>
      <ol
        v-if="operationsDispatchPreflightWorkflowFiles.length > 0"
        class="readiness-evidence-plan-actions readiness-dispatch-preflight-workflows"
        data-testid="readiness-dispatch-preflight-workflows"
      >
        <li
          v-for="workflow in operationsDispatchPreflightWorkflowFiles"
          :key="`${workflow.actionOrder}-${workflow.workflow}`"
        >
          <span>
            <strong>{{ workflow.workflow }} - {{ workflow.exists ? 'present' : 'missing' }}</strong>
            <small>{{ formatDispatchPreflightWorkflowMeta(workflow) }}</small>
          </span>
          <a
            v-if="workflow.dispatchUrl"
            data-testid="readiness-dispatch-preflight-workflow-dispatch-link"
            class="readiness-dispatch-link ghost"
            :href="workflow.dispatchUrl"
            target="_blank"
            rel="noreferrer"
          >
            Open Dispatch
          </a>
        </li>
      </ol>
      <div
        v-if="operationsWorkflowRunIdPlan.result"
        class="readiness-invocation-summary"
        data-testid="readiness-workflow-run-id-summary"
      >
        <strong>Workflow run ids: {{ operationsWorkflowRunIdPlan.result }}</strong>
        <small>
          {{ operationsWorkflowRunIdPlan.readyWorkflowCount }} ready /
          {{ operationsWorkflowRunIdPlan.workflowCount }} workflows /
          {{ operationsWorkflowRunIdPlan.missingWorkflowCount }} missing /
          {{ operationsWorkflowRunIdPlan.staleWorkflowCount || 0 }} stale
        </small>
        <small
          v-if="operationsWorkflowRunIdPlanSourceSummary"
          data-testid="readiness-workflow-run-id-source"
        >
          Source: {{ operationsWorkflowRunIdPlanSourceSummary }}
        </small>
        <small
          v-if="operationsWorkflowRunIdPlanTargetSummary"
          data-testid="readiness-workflow-run-id-target"
        >
          Target: {{ operationsWorkflowRunIdPlanTargetSummary }}
        </small>
        <small
          v-if="operationsWorkflowRunIdPlanActionOrderSummary"
          data-testid="readiness-workflow-run-id-action-orders"
        >
          Actions: {{ operationsWorkflowRunIdPlanActionOrderSummary }}
        </small>
        <small
          v-if="operationsWorkflowRunIdPlanJsonDirectorySummary"
          data-testid="readiness-workflow-run-id-json-directory"
        >
          Run-list JSON: {{ operationsWorkflowRunIdPlanJsonDirectorySummary }}
        </small>
        <small
          v-if="operationsWorkflowRunIdPlanSecurityFinalizerSummary"
          data-testid="readiness-workflow-run-id-security-finalizer"
        >
          {{ operationsWorkflowRunIdPlanSecurityFinalizerSummary }}
        </small>
        <small
          v-if="operationsWorkflowRunIdPlanSecurityFinalizerNote"
          data-testid="readiness-workflow-run-id-security-finalizer-note"
        >
          {{ operationsWorkflowRunIdPlanSecurityFinalizerNote }}
        </small>
        <small
          v-if="operationsWorkflowRunIdPlanSecurityFinalizerHintSummary"
          data-testid="readiness-workflow-run-id-security-finalizer-hints"
        >
          Run-id hints: {{ operationsWorkflowRunIdPlanSecurityFinalizerHintSummary }}
        </small>
        <div class="readiness-artifact-command-row">
          <button
            v-if="operationsWorkflowRunIdPlan.artifactCollectionPlanCommand"
            data-testid="readiness-workflow-run-id-artifact-plan-command-copy-button"
            type="button"
            class="ghost"
            title="Copy artifact collection plan command"
            @click="copyReadinessRemediationCommand(operationsWorkflowRunIdPlan.artifactCollectionPlanCommand)"
          >
            Artifact Plan
          </button>
          <button
            v-if="operationsWorkflowRunIdPlan.securityEvidenceFinalizerCommand"
            data-testid="readiness-workflow-run-id-security-command-copy-button"
            type="button"
            class="ghost"
            title="Copy security evidence finalizer command"
            @click="copyReadinessRemediationCommand(operationsWorkflowRunIdPlan.securityEvidenceFinalizerCommand)"
          >
            Security
          </button>
          <button
            v-if="operationsWorkflowRunIdPlan.runListJsonDirectoryCommand"
            data-testid="readiness-workflow-run-id-json-directory-command-copy-button"
            type="button"
            class="ghost"
            title="Copy saved run-list JSON plan command"
            @click="copyReadinessRemediationCommand(operationsWorkflowRunIdPlan.runListJsonDirectoryCommand)"
          >
            Run JSON
          </button>
          <button
            v-if="operationsWorkflowRunIdPlan.githubApiRunListCommand"
            data-testid="readiness-workflow-run-id-github-api-command-copy-button"
            type="button"
            class="ghost"
            title="Copy GitHub REST API run-id query command"
            @click="copyReadinessRemediationCommand(operationsWorkflowRunIdPlan.githubApiRunListCommand)"
          >
            GitHub API
          </button>
        </div>
      </div>
      <ol
        v-if="operationsWorkflowRunIdPlanWorkflows.length > 0"
        class="readiness-evidence-plan-actions readiness-workflow-run-id-actions"
        data-testid="readiness-workflow-run-id-actions"
      >
        <li
          v-for="workflow in operationsWorkflowRunIdPlanWorkflows"
          :key="workflow.workflow"
        >
          <span>
            <strong>{{ workflow.workflow }} - {{ workflow.readyForArtifactDownload ? 'ready' : 'query required' }}</strong>
            <small>{{ formatWorkflowRunIdMeta(workflow) }}</small>
            <small
              v-if="workflow.runListJsonPath"
              data-testid="readiness-workflow-run-id-json-path"
            >
              Run-list JSON: {{ workflow.runListJsonPath }}<span v-if="workflow.runListJsonExists"> / present</span>
            </small>
            <code v-if="workflow.queryCommand">{{ workflow.queryCommand }}</code>
          </span>
          <button
            v-if="workflow.queryCommand"
            data-testid="readiness-workflow-run-id-query-copy-button"
            type="button"
            class="ghost"
            title="Copy workflow run query command"
            @click="copyReadinessRemediationCommand(workflow.queryCommand)"
          >
            Copy
          </button>
          <a
            v-if="workflow.runsUrl"
            data-testid="readiness-workflow-run-id-runs-link"
            class="readiness-dispatch-link ghost"
            :href="workflow.runsUrl"
            target="_blank"
            rel="noreferrer"
          >
            Open Runs
          </a>
        </li>
      </ol>
      <div
        v-if="operationsArtifactCollectionPlan.result"
        class="readiness-invocation-summary"
        data-testid="readiness-artifact-collection-summary"
      >
        <strong>Artifact collection: {{ operationsArtifactCollectionPlan.result }}</strong>
        <small>
          {{ operationsArtifactCollectionPlan.readyArtifactCount }} ready /
          {{ operationsArtifactCollectionPlan.artifactCount }} artifacts /
          {{ operationsArtifactCollectionPlan.requiredArtifactCount || 0 }} required /
          {{ operationsArtifactCollectionPlan.missingRequiredArtifactCount }} missing required /
          security sources {{ operationsArtifactCollectionPlan.readySecuritySourceArtifactCount || 0 }} ready
          of {{ operationsArtifactCollectionPlan.securitySourceArtifactCount || 0 }} total
          ({{ operationsArtifactCollectionPlan.missingSecuritySourceArtifactCount || 0 }} missing)
        </small>
        <small
          v-if="operationsArtifactCollectionPlanSourceSummary"
          data-testid="readiness-artifact-collection-source"
        >
          Source: {{ operationsArtifactCollectionPlanSourceSummary }}
        </small>
        <small
          v-if="operationsArtifactCollectionPlanActionOrderSummary"
          data-testid="readiness-artifact-collection-action-orders"
        >
          Actions: {{ operationsArtifactCollectionPlanActionOrderSummary }}
        </small>
        <small
          v-if="operationsArtifactCollectionPlan.securityEvidenceFinalizerCommand"
          data-testid="readiness-artifact-collection-security-command"
        >
          Security finalizer {{ operationsArtifactCollectionPlan.securityEvidenceFinalizerReady ? 'ready' : 'waiting' }}:
          {{ operationsArtifactCollectionPlan.readySecuritySourceArtifactCount || 0 }} ready /
          {{ operationsArtifactCollectionPlan.securitySourceArtifactCount || 0 }} total /
          {{ operationsArtifactCollectionPlan.missingSecuritySourceArtifactCount || 0 }} missing
        </small>
        <small
          v-if="operationsArtifactCollectionPlan.securityEvidenceFinalizerMissingRunIdInputs?.length"
          data-testid="readiness-artifact-collection-security-missing-inputs"
        >
          Missing security finalizer inputs:
          {{ operationsArtifactCollectionPlan.securityEvidenceFinalizerMissingRunIdInputs.join(', ') }}
        </small>
        <ol
          v-if="operationsArtifactCollectionSecurityInputs.length > 0"
          class="readiness-evidence-plan-actions readiness-artifact-collection-actions"
          data-testid="readiness-artifact-collection-security-inputs"
        >
          <li
            v-for="input in operationsArtifactCollectionSecurityInputs"
            :key="input.name || input.runIdParameter"
          >
            <span>
              <strong>{{ input.name || input.runIdParameter }} - {{ input.ready ? 'ready' : 'needs run id' }}</strong>
              <small>{{ formatArtifactCollectionSecurityInputMeta(input) }}</small>
              <code v-if="input.artifactName">{{ input.artifactName }}</code>
            </span>
          </li>
        </ol>
        <div class="readiness-artifact-command-row">
          <button
            v-if="operationsArtifactCollectionPlan.securityEvidenceFinalizerCommand"
            data-testid="readiness-artifact-security-finalizer-command-copy-button"
            type="button"
            class="ghost"
            title="Copy security evidence finalizer command"
            @click="copyReadinessRemediationCommand(operationsArtifactCollectionPlan.securityEvidenceFinalizerCommand)"
          >
            Security
          </button>
          <button
            v-if="operationsArtifactCollectionPlan.operationsArtifactFinalizerCommand"
            data-testid="readiness-artifact-finalizer-command-copy-button"
            type="button"
            class="ghost"
            title="Copy operations artifact finalizer command"
            @click="copyReadinessRemediationCommand(operationsArtifactCollectionPlan.operationsArtifactFinalizerCommand)"
          >
            Finalizer
          </button>
          <button
            v-if="operationsArtifactCollectionPlan.localImportCommand"
            data-testid="readiness-artifact-local-import-command-copy-button"
            type="button"
            class="ghost"
            title="Copy local artifact import command"
            @click="copyReadinessRemediationCommand(operationsArtifactCollectionPlan.localImportCommand)"
          >
            Import
          </button>
        </div>
        <small
          v-if="operationsArtifactCollectionPlan.dataFlowStoragePlanInputNote"
          data-testid="readiness-artifact-data-flow-note"
        >
          {{ operationsArtifactCollectionPlan.dataFlowStoragePlanInputNote }}
        </small>
        <button
          v-if="operationsArtifactCollectionPlan.dataFlowStoragePlanInputNote"
          data-testid="readiness-artifact-data-flow-note-copy-button"
          type="button"
          class="ghost"
          title="Copy direct data-flow storage plan input note"
          @click="copyReadinessRemediationCommand(operationsArtifactCollectionPlan.dataFlowStoragePlanInputNote)"
        >
          Copy data-flow note
        </button>
        <small
          v-if="operationsArtifactCollectionPlan.dataFlowQueryRetentionBudgetInputNote"
          data-testid="readiness-artifact-data-flow-query-retention-budget-note"
        >
          {{ operationsArtifactCollectionPlan.dataFlowQueryRetentionBudgetInputNote }}
        </small>
        <button
          v-if="operationsArtifactCollectionPlan.dataFlowQueryRetentionBudgetInputNote"
          data-testid="readiness-artifact-data-flow-query-retention-budget-note-copy-button"
          type="button"
          class="ghost"
          title="Copy direct data-flow query/retention budget input note"
          @click="copyReadinessRemediationCommand(operationsArtifactCollectionPlan.dataFlowQueryRetentionBudgetInputNote)"
        >
          Copy query budget note
        </button>
        <small
          v-if="operationsArtifactCollectionPlan.dataFlowStorageTransitionRunbookInputNote"
          data-testid="readiness-artifact-data-flow-runbook-note"
        >
          {{ operationsArtifactCollectionPlan.dataFlowStorageTransitionRunbookInputNote }}
        </small>
        <button
          v-if="operationsArtifactCollectionPlan.dataFlowStorageTransitionRunbookInputNote"
          data-testid="readiness-artifact-data-flow-runbook-note-copy-button"
          type="button"
          class="ghost"
          title="Copy direct data-flow transition runbook input note"
          @click="copyReadinessRemediationCommand(operationsArtifactCollectionPlan.dataFlowStorageTransitionRunbookInputNote)"
        >
          Copy runbook note
        </button>
        <small
          v-if="operationsArtifactCollectionPlan.minioBucketCorsInputNote"
          data-testid="readiness-artifact-minio-cors-note"
        >
          {{ operationsArtifactCollectionPlan.minioBucketCorsInputNote }}
        </small>
        <button
          v-if="operationsArtifactCollectionPlan.minioBucketCorsInputNote"
          data-testid="readiness-artifact-minio-cors-note-copy-button"
          type="button"
          class="ghost"
          title="Copy optional MinIO bucket CORS input note"
          @click="copyReadinessRemediationCommand(operationsArtifactCollectionPlan.minioBucketCorsInputNote)"
        >
          Copy CORS note
        </button>
      </div>
      <ol
        v-if="operationsArtifactCollectionArtifacts.length > 0"
        class="readiness-evidence-plan-actions readiness-artifact-collection-actions"
        data-testid="readiness-artifact-collection-actions"
      >
        <li
          v-for="artifact in operationsArtifactCollectionArtifacts"
          :key="`${artifact.group}-${artifact.workflow}`"
        >
          <span>
            <strong>{{ artifact.group }} - {{ artifact.ready ? 'ready' : 'needs run id' }}</strong>
            <small>{{ formatArtifactCollectionMeta(artifact) }}</small>
            <code v-if="artifact.downloadCommand">{{ artifact.downloadCommand }}</code>
          </span>
          <button
            v-if="artifact.downloadCommand"
            data-testid="readiness-artifact-download-command-copy-button"
            type="button"
            class="ghost"
            title="Copy artifact download command"
            @click="copyReadinessRemediationCommand(artifact.downloadCommand)"
          >
            Copy
          </button>
        </li>
      </ol>
      <div
        v-if="operationsReadinessArtifactImport.result"
        class="readiness-invocation-summary"
        data-testid="readiness-artifact-import-summary"
      >
        <strong>Artifact import: {{ operationsReadinessArtifactImport.result }}</strong>
        <small>
          status {{ operationsReadinessArtifactImport.status || 'unknown' }} /
          {{ operationsReadinessArtifactImport.importedCount }} imported /
          {{ operationsReadinessArtifactImport.failedCount }} failed /
          {{ operationsReadinessArtifactImport.selectedGroupCount }} groups
        </small>
        <small
          v-if="operationsReadinessArtifactImport.outputDirectory"
          data-testid="readiness-artifact-import-output"
        >
          Output: {{ operationsReadinessArtifactImport.outputDirectory }}
        </small>
        <small v-if="operationsReadinessArtifactImport.secretPolicy">
          {{ operationsReadinessArtifactImport.secretPolicy }}
        </small>
      </div>
      <ol
        v-if="operationsReadinessArtifactImportEntries.length > 0"
        class="readiness-evidence-plan-actions readiness-artifact-import-entries"
        data-testid="readiness-artifact-import-entries"
      >
        <li
          v-for="entry in operationsReadinessArtifactImportEntries"
          :key="`${entry.group}-${entry.fileName}`"
        >
          <span>
            <strong>{{ entry.group }} - {{ entry.status || 'unknown' }}</strong>
            <small>{{ formatArtifactImportEntryMeta(entry) }}</small>
          </span>
        </li>
      </ol>
      <div
        v-if="operationsReadinessFinalize.result"
        class="readiness-invocation-summary"
        data-testid="readiness-finalizer-summary"
      >
        <strong>Operations finalizer: {{ operationsReadinessFinalize.result }}</strong>
        <small>
          status {{ operationsReadinessFinalize.status || 'unknown' }} /
          readiness {{ operationsReadinessFinalize.readinessResult || 'unknown' }} /
          failed {{ operationsReadinessFinalize.failedCount }} /
          gaps {{ operationsReadinessFinalizeGaps.length }}
        </small>
        <small
          v-if="operationsReadinessFinalizeContextSummary"
          data-testid="readiness-finalizer-context"
        >
          Context: {{ operationsReadinessFinalizeContextSummary }}
        </small>
        <small
          v-if="operationsReadinessFinalizeSelectedStepSummary"
          data-testid="readiness-finalizer-selected-steps"
        >
          Selected: {{ operationsReadinessFinalizeSelectedStepSummary }}
        </small>
        <small
          v-if="operationsReadinessFinalizePathSummary"
          data-testid="readiness-finalizer-paths"
        >
          Paths: {{ operationsReadinessFinalizePathSummary }}
        </small>
        <small v-if="operationsReadinessFinalize.secretPolicy">
          {{ operationsReadinessFinalize.secretPolicy }}
        </small>
      </div>
      <ol
        v-if="operationsReadinessFinalizeCommands.length > 0"
        class="readiness-evidence-plan-actions readiness-finalizer-commands"
        data-testid="readiness-finalizer-commands"
      >
        <li
          v-for="command in operationsReadinessFinalizeCommands"
          :key="`${command.name}-${command.script}`"
        >
          <span>
            <strong>{{ command.name || command.script }}</strong>
            <small>{{ formatReadinessFinalizeCommandMeta(command) }}</small>
            <code v-if="command.command">{{ command.command }}</code>
          </span>
          <button
            v-if="command.command"
            data-testid="readiness-finalizer-command-copy-button"
            type="button"
            class="ghost"
            title="Copy operations finalizer command"
            @click="copyReadinessRemediationCommand(command.command)"
          >
            Copy
          </button>
        </li>
      </ol>
      <ol
        v-if="operationsReadinessFinalizeSteps.length > 0"
        class="readiness-evidence-plan-actions readiness-finalizer-steps"
        data-testid="readiness-finalizer-steps"
      >
        <li
          v-for="step in operationsReadinessFinalizeSteps"
          :key="`${step.name}-${step.result}`"
        >
          <span>
            <strong>{{ step.name || step.script }} - {{ step.result || 'unknown' }}</strong>
            <small>{{ formatReadinessFinalizeStepMeta(step) }}</small>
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
