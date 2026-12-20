<template>
      <div
        v-if="storageBackendTelemetryEvidence.result"
        class="readiness-invocation-summary"
        data-testid="readiness-storage-telemetry-summary"
      >
        <strong>Storage telemetry: {{ storageBackendTelemetryEvidence.result }}</strong>
        <small>
          {{ storageBackendTelemetryEvidence.environmentName || 'unknown env' }} /
          {{ storageBackendTelemetryEvidence.targetCluster || 'unknown cluster' }} /
          operator {{ storageBackendTelemetryEvidence.operatorName || 'unknown' }} /
          source {{ storageBackendTelemetryEvidence.sourceMode || 'unknown' }} /
          alias {{ storageBackendTelemetryEvidence.minioAlias || 'unknown' }} /
          pools {{ storageBackendTelemetryEvidence.poolCount || 0 }} /
          servers {{ storageBackendTelemetryEvidence.serverCount || 0 }} /
          online {{ storageBackendTelemetryEvidence.onlineServerCount || 0 }} /
          offline {{ storageBackendTelemetryEvidence.offlineServerCount || 0 }} /
          drives {{ storageBackendTelemetryEvidence.driveCount || 0 }} /
          used {{ formatBytes(storageBackendTelemetryEvidence.usedBytes || 0) }} /
          free {{ formatBytes(storageBackendTelemetryEvidence.freeBytes || 0) }} /
          total {{ formatBytes(storageBackendTelemetryEvidence.totalBytes || 0) }} /
          capacity {{ storageBackendTelemetryEvidence.capacityKnown ? 'known' : 'unknown' }}
        </small>
        <small v-if="storageBackendTelemetryEvidence.evidenceRef">
          evidence {{ storageBackendTelemetryEvidence.evidenceRef }}
        </small>
        <small v-if="storageBackendTelemetryEvidence.adminInfoJsonSha256">
          admin info sha256 {{ storageBackendTelemetryEvidence.adminInfoJsonSha256 }}
        </small>
        <small v-if="storageBackendTelemetryEvidence.scopePolicy">
          {{ storageBackendTelemetryEvidence.scopePolicy }}
        </small>
      </div>
      <div
        v-if="monitoringThresholdEvidence.result"
        class="readiness-invocation-summary"
        data-testid="readiness-monitoring-threshold-evidence-summary"
      >
        <strong>Monitoring thresholds: {{ monitoringThresholdEvidence.result }}</strong>
        <small>
          {{ monitoringThresholdEvidence.environmentName || 'unknown env' }} /
          {{ monitoringThresholdEvidence.targetCluster || 'unknown cluster' }} /
          {{ monitoringThresholdEvidence.operatorName || 'unknown operator' }} /
          alerts {{ monitoringThresholdEvidence.mappedAlertCount || 0 }} of {{ monitoringThresholdEvidence.requiredAlertCount || 0 }} /
          routes {{ monitoringThresholdEvidence.routeCount || 0 }} /
          panels {{ monitoringThresholdEvidence.grafanaPanelCount || 0 }} /
          tuning refs {{ monitoringThresholdEvidence.tuningEvidenceCount || 0 }} /
          mapping {{ monitoringThresholdEvidence.thresholdMappingComplete ? 'complete' : 'incomplete' }} /
          failures {{ monitoringThresholdEvidence.failureCount || 0 }} of {{ monitoringThresholdEvidence.checkCount || 0 }}
        </small>
        <small data-testid="readiness-monitoring-threshold-mapping-status">
          Mapping coverage:
          alerts {{ monitoringThresholdEvidence.alertTargetCoverageComplete ? 'complete' : 'incomplete' }} /
          routes {{ monitoringThresholdEvidence.routeCoverageComplete ? 'complete' : 'incomplete' }} /
          panels {{ monitoringThresholdEvidence.grafanaPanelCoverageComplete ? 'complete' : 'incomplete' }} /
          tuning {{ monitoringThresholdEvidence.tuningEvidenceCoverageComplete ? 'complete' : 'incomplete' }} /
          overall {{ monitoringThresholdEvidence.thresholdMappingComplete ? 'complete' : 'incomplete' }}
        </small>
        <small
          v-if="monitoringThresholdReviewWindowSummary"
          data-testid="readiness-monitoring-threshold-review-window"
        >
          Review window: {{ monitoringThresholdReviewWindowSummary }}
        </small>
        <small
          v-if="monitoringThresholdEvidence.thresholdTargetsPath"
          data-testid="readiness-monitoring-threshold-targets-path"
        >
          Targets: {{ monitoringThresholdEvidence.thresholdTargetsPath }}
        </small>
        <small
          v-if="monitoringThresholdRouteSummary"
          data-testid="readiness-monitoring-threshold-routes"
        >
          Routes: {{ monitoringThresholdRouteSummary }}
        </small>
        <small
          v-if="monitoringThresholdMissingAlertSummary"
          data-testid="readiness-monitoring-threshold-missing-alerts"
        >
          Missing alerts: {{ monitoringThresholdMissingAlertSummary }}
        </small>
        <small
          v-if="monitoringThresholdEvidenceRefSummary"
          data-testid="readiness-monitoring-threshold-evidence-refs"
        >
          Evidence refs: {{ monitoringThresholdEvidenceRefSummary }}
        </small>
        <small
          v-if="monitoringThresholdConfirmationSummary"
          data-testid="readiness-monitoring-threshold-confirmations"
        >
          Confirmations: {{ monitoringThresholdConfirmationSummary }}
        </small>
        <small v-if="monitoringThresholdEvidence.secretPolicy">
          {{ monitoringThresholdEvidence.secretPolicy }}
        </small>
      </div>
      <ol
        v-if="monitoringThresholdEvidenceChecks.length > 0"
        class="readiness-evidence-plan-actions readiness-monitoring-threshold-evidence-checks"
        data-testid="readiness-monitoring-threshold-evidence-checks"
      >
        <li
          v-for="check in monitoringThresholdEvidenceChecks"
          :key="check.id || check.name"
        >
          <span>
            <strong>{{ check.status || 'UNKNOWN' }} / {{ check.name || check.id }}</strong>
            <small>{{ check.detail || 'detail unavailable' }}</small>
          </span>
        </li>
      </ol>
      <div
        v-if="clusterNetworkAccessReviewEvidence.result"
        class="readiness-invocation-summary"
        data-testid="readiness-cluster-network-access-review-summary"
      >
        <strong>Cluster network access review: {{ clusterNetworkAccessReviewEvidence.result }}</strong>
        <small>
          {{ clusterNetworkAccessReviewEvidence.environmentName || 'unknown env' }} /
          {{ clusterNetworkAccessReviewEvidence.targetCluster || 'unknown cluster' }} /
          {{ clusterNetworkAccessReviewEvidence.operatorName || 'unknown operator' }} /
          pass {{ clusterNetworkAccessReviewEvidence.passCount || 0 }} /
          failures {{ clusterNetworkAccessReviewEvidence.failureCount || 0 }} of {{ clusterNetworkAccessReviewEvidence.totalCount || 0 }}
        </small>
        <small
          v-if="clusterNetworkAccessReviewWindowSummary"
          data-testid="readiness-cluster-network-access-review-window"
        >
          Review window: {{ clusterNetworkAccessReviewWindowSummary }}
        </small>
        <small
          v-if="clusterNetworkAccessReviewEvidenceRefSummary"
          data-testid="readiness-cluster-network-access-review-evidence-refs"
        >
          Evidence refs: {{ clusterNetworkAccessReviewEvidenceRefSummary }}
        </small>
        <small
          v-if="clusterNetworkAccessReviewStaticSummary"
          data-testid="readiness-cluster-network-access-review-static-snapshot"
        >
          Static controls: {{ clusterNetworkAccessReviewStaticSummary }}
        </small>
        <small
          v-if="clusterNetworkAccessReviewConfirmationSummary"
          data-testid="readiness-cluster-network-access-review-confirmations"
        >
          Confirmations: {{ clusterNetworkAccessReviewConfirmationSummary }}
        </small>
        <small v-if="clusterNetworkAccessReviewEvidence.scopePolicy">
          {{ clusterNetworkAccessReviewEvidence.scopePolicy }}
        </small>
        <small v-if="clusterNetworkAccessReviewEvidence.secretPolicy">
          {{ clusterNetworkAccessReviewEvidence.secretPolicy }}
        </small>
      </div>
      <ol
        v-if="clusterNetworkAccessReviewChecks.length > 0"
        class="readiness-evidence-plan-actions readiness-cluster-network-access-review-checks"
        data-testid="readiness-cluster-network-access-review-checks"
      >
        <li
          v-for="check in clusterNetworkAccessReviewChecks"
          :key="check.id || check.name"
        >
          <span>
            <strong>{{ check.status || 'UNKNOWN' }} / {{ check.name || check.id }}</strong>
            <small>{{ check.detail || 'detail unavailable' }}</small>
          </span>
        </li>
      </ol>
      <div
        v-if="helmValuesHardeningEvidence.result"
        class="readiness-invocation-summary"
        data-testid="readiness-helm-values-hardening-summary"
      >
        <strong>Helm values hardening: {{ helmValuesHardeningEvidence.result }}</strong>
        <small>
          {{ helmValuesHardeningEvidence.environmentName || 'unknown env' }} /
          {{ helmValuesHardeningEvidence.targetCluster || 'unknown cluster' }} /
          {{ helmValuesHardeningEvidence.operatorName || 'unknown operator' }} /
          pass {{ helmValuesHardeningEvidence.passCount || 0 }} /
          failures {{ helmValuesHardeningEvidence.failureCount || 0 }} of {{ helmValuesHardeningEvidence.totalCount || 0 }}
        </small>
        <small
          v-if="helmValuesHardeningWindowSummary"
          data-testid="readiness-helm-values-hardening-window"
        >
          Review window: {{ helmValuesHardeningWindowSummary }}
        </small>
        <small
          v-if="helmValuesHardeningEvidenceRefSummary"
          data-testid="readiness-helm-values-hardening-evidence-refs"
        >
          Evidence refs: {{ helmValuesHardeningEvidenceRefSummary }}
        </small>
        <small
          v-if="helmValuesHardeningStaticSummary"
          data-testid="readiness-helm-values-hardening-static-snapshot"
        >
          Static hardening: {{ helmValuesHardeningStaticSummary }}
        </small>
        <small
          v-if="helmValuesHardeningConfirmationSummary"
          data-testid="readiness-helm-values-hardening-confirmations"
        >
          Confirmations: {{ helmValuesHardeningConfirmationSummary }}
        </small>
        <small v-if="helmValuesHardeningEvidence.scopePolicy">
          {{ helmValuesHardeningEvidence.scopePolicy }}
        </small>
        <small v-if="helmValuesHardeningEvidence.secretPolicy">
          {{ helmValuesHardeningEvidence.secretPolicy }}
        </small>
      </div>
      <ol
        v-if="helmValuesHardeningChecks.length > 0"
        class="readiness-evidence-plan-actions readiness-helm-values-hardening-checks"
        data-testid="readiness-helm-values-hardening-checks"
      >
        <li
          v-for="check in helmValuesHardeningChecks"
          :key="check.id || check.name"
        >
          <span>
            <strong>{{ check.status || 'UNKNOWN' }} / {{ check.name || check.id }}</strong>
            <small>{{ check.detail || 'detail unavailable' }}</small>
          </span>
        </li>
      </ol>
      <div
        v-if="supportEscalationHandoffEvidence.result"
        class="readiness-invocation-summary"
        data-testid="readiness-support-escalation-handoff-summary"
      >
        <strong>Support escalation handoff: {{ supportEscalationHandoffEvidence.result }}</strong>
        <small>
          {{ supportEscalationHandoffEvidence.environmentName || 'unknown env' }} /
          {{ supportEscalationHandoffEvidence.targetCluster || 'unknown cluster' }} /
          {{ supportEscalationHandoffEvidence.operatorName || 'unknown operator' }} /
          pass {{ supportEscalationHandoffEvidence.passCount || 0 }} /
          failures {{ supportEscalationHandoffEvidence.failureCount || 0 }} of {{ supportEscalationHandoffEvidence.totalCount || 0 }}
        </small>
        <small
          v-if="supportEscalationHandoffReviewWindowSummary"
          data-testid="readiness-support-escalation-handoff-review-window"
        >
          Review window: {{ supportEscalationHandoffReviewWindowSummary }}
        </small>
        <small
          v-if="supportEscalationHandoffEvidenceRefSummary"
          data-testid="readiness-support-escalation-handoff-evidence-refs"
        >
          Evidence refs: {{ supportEscalationHandoffEvidenceRefSummary }}
        </small>
        <small
          v-if="supportEscalationHandoffDocumentSummary"
          data-testid="readiness-support-escalation-handoff-documents"
        >
          Document coverage: {{ supportEscalationHandoffDocumentSummary }}
        </small>
        <small
          v-if="supportEscalationHandoffConfirmationSummary"
          data-testid="readiness-support-escalation-handoff-confirmations"
        >
          Confirmations: {{ supportEscalationHandoffConfirmationSummary }}
        </small>
        <small v-if="supportEscalationHandoffEvidence.scopePolicy">
          {{ supportEscalationHandoffEvidence.scopePolicy }}
        </small>
        <small v-if="supportEscalationHandoffEvidence.secretPolicy">
          {{ supportEscalationHandoffEvidence.secretPolicy }}
        </small>
      </div>
      <ol
        v-if="supportEscalationHandoffChecks.length > 0"
        class="readiness-evidence-plan-actions readiness-support-escalation-handoff-checks"
        data-testid="readiness-support-escalation-handoff-checks"
      >
        <li
          v-for="check in supportEscalationHandoffChecks"
          :key="check.id || check.name"
        >
          <span>
            <strong>{{ check.status || 'UNKNOWN' }} / {{ check.name || check.id }}</strong>
            <small>{{ check.detail || 'detail unavailable' }}</small>
          </span>
        </li>
      </ol>
      <div
        v-if="minioBucketCorsVerification.result"
        class="readiness-invocation-summary"
        data-testid="readiness-minio-bucket-cors-summary"
      >
        <strong>MinIO bucket CORS: {{ minioBucketCorsVerification.result }}</strong>
        <small>
          bucket {{ minioBucketCorsVerification.bucketName || 'unknown' }} /
          alias {{ minioBucketCorsVerification.minioAlias || 'unknown' }} /
          mode {{ minioBucketCorsVerification.sourceMode || 'unknown' }} /
          rules {{ minioBucketCorsVerification.ruleCount || 0 }} /
          exposed headers {{ minioBucketCorsVerification.exposedHeaderCount || 0 }} /
          failures {{ minioBucketCorsVerification.failureCount || 0 }} /
          raw XML stored {{ minioBucketCorsVerification.rawCorsXmlStored ? 'yes' : 'no' }}
        </small>
        <small
          v-if="minioBucketCorsExposeSummary"
          data-testid="readiness-minio-bucket-cors-expose-headers"
        >
          Expose headers: {{ minioBucketCorsExposeSummary }}
        </small>
        <small
          v-if="minioBucketCorsAllowedHeadersSummary"
          data-testid="readiness-minio-bucket-cors-allowed-headers"
        >
          Allowed headers: {{ minioBucketCorsAllowedHeadersSummary }}
        </small>
        <small
          v-if="minioBucketCorsMaxAgeSummary"
          data-testid="readiness-minio-bucket-cors-max-age"
        >
          Max age seconds: {{ minioBucketCorsMaxAgeSummary }}
        </small>
        <small v-if="minioBucketCorsVerification.scopePolicy">
          {{ minioBucketCorsVerification.scopePolicy }}
        </small>
        <div
          v-if="minioBucketCorsOperatorCommands.length > 0"
          class="readiness-artifact-command-row"
          data-testid="readiness-minio-bucket-cors-operator-commands"
        >
          <button
            v-for="command in minioBucketCorsOperatorCommands"
            :key="command.name"
            type="button"
            class="ghost"
            :title="`Copy ${command.label}`"
            @click="copyReadinessRemediationCommand(command.command)"
          >
            {{ command.label }}
          </button>
        </div>
      </div>
      <ol
        v-if="minioBucketCorsChecks.length > 0"
        class="readiness-evidence-plan-actions readiness-minio-bucket-cors-checks"
        data-testid="readiness-minio-bucket-cors-checks"
      >
        <li
          v-for="check in minioBucketCorsChecks.slice(0, 4)"
          :key="check.id || check.name"
        >
          <span>
            <strong>{{ check.passed ? 'PASS' : 'FAIL' }} / {{ check.name || check.id }}</strong>
            <small>{{ check.detail || 'detail unavailable' }}</small>
          </span>
        </li>
      </ol>
      <div
        v-if="storageExpansionFinalize.result"
        class="readiness-invocation-summary"
        data-testid="readiness-storage-expansion-finalize-summary"
      >
        <strong>Storage expansion finalizer: {{ storageExpansionFinalize.result }}</strong>
        <small>
          {{ storageExpansionFinalize.namespace || 'unknown namespace' }} /
          tenant {{ storageExpansionFinalize.tenantName || 'unknown tenant' }} /
          service account {{ storageExpansionFinalize.serviceAccount || 'unknown service account' }} /
          failures {{ storageExpansionFinalize.failedCount || 0 }} /
          backend dry-run {{ storageExpansionFinalize.runBackendDryRunRunner ? 'selected' : 'missing' }} /
          apply {{ storageExpansionFinalize.runBackendApply ? 'selected' : 'missing' }} /
          confirm apply {{ storageExpansionFinalize.confirmApply ? 'yes' : 'no' }} /
          telemetry {{ storageExpansionFinalize.runStorageBackendTelemetry ? 'selected' : 'missing' }} /
          impersonate {{ storageExpansionFinalize.impersonateRunner ? 'yes' : 'no' }}
        </small>
        <small
          v-if="storageExpansionFinalizeWindowSummary"
          data-testid="readiness-storage-expansion-finalize-window"
        >
          Window: {{ storageExpansionFinalizeWindowSummary }}
        </small>
        <small v-if="storageExpansionFinalizeEvidenceSummary" data-testid="readiness-storage-expansion-finalize-evidence">
          Evidence: {{ storageExpansionFinalizeEvidenceSummary }}
        </small>
        <small v-if="storageExpansionFinalize.secretPolicy">
          {{ storageExpansionFinalize.secretPolicy }}
        </small>
      </div>
      <ol
        v-if="storageExpansionFinalizeSteps.length > 0"
        class="readiness-evidence-plan-actions readiness-storage-expansion-finalize-steps"
        data-testid="readiness-storage-expansion-finalize-steps"
      >
        <li
          v-for="step in storageExpansionFinalizeSteps"
          :key="step.name"
        >
          <span>
            <strong>{{ step.result || 'unknown' }} / {{ step.name }}</strong>
            <small>{{ step.notes || 'exit code ' + (step.exitCode || 0) }}</small>
          </span>
        </li>
      </ol>
      <ol
        v-if="storageExpansionFinalizeGaps.length > 0"
        class="readiness-evidence-plan-actions readiness-storage-expansion-finalize-gaps"
        data-testid="readiness-storage-expansion-finalize-gaps"
      >
        <li
          v-for="gap in storageExpansionFinalizeGaps"
          :key="gap"
        >
          <span>
            <strong>Gap</strong>
            <small>{{ gap }}</small>
          </span>
        </li>
      </ol>
      <div
        v-if="kubernetesHaDrReadiness.result"
        class="readiness-invocation-summary"
        data-testid="readiness-kubernetes-ha-dr-summary"
      >
        <strong>Kubernetes HA/DR readiness: {{ kubernetesHaDrReadiness.result }}</strong>
        <small>
          {{ kubernetesHaDrReadiness.namespace || 'unknown namespace' }} /
          failures {{ kubernetesHaDrReadiness.failureCount || 0 }} /
          checks {{ kubernetesHaDrChecks.length }}
        </small>
        <small
          v-if="kubernetesHaDrInputSummary"
          data-testid="readiness-kubernetes-ha-dr-inputs"
        >
          Inputs: {{ kubernetesHaDrInputSummary }}
        </small>
      </div>
      <ol
        v-if="kubernetesHaDrChecks.length > 0"
        class="readiness-evidence-plan-actions readiness-kubernetes-ha-dr-checks"
        data-testid="readiness-kubernetes-ha-dr-checks"
      >
        <li
          v-for="check in kubernetesHaDrChecks"
          :key="check.name"
        >
          <span>
            <strong>{{ check.passed ? 'PASS' : 'FAIL' }} / {{ check.name }}</strong>
            <small>{{ check.summary || 'detail unavailable' }}</small>
          </span>
        </li>
      </ol>
      <div
        v-if="kubernetesDrFinalize.result"
        class="readiness-invocation-summary"
        data-testid="readiness-kubernetes-dr-finalize-summary"
      >
        <strong>Kubernetes DR finalizer: {{ kubernetesDrFinalize.result }}</strong>
        <small>
          {{ kubernetesDrFinalize.sourceNamespace || 'unknown source' }} ->
          {{ kubernetesDrFinalize.restoreNamespace || 'unknown restore' }} /
          status {{ kubernetesDrFinalize.status || 'unknown' }} /
          backup {{ kubernetesDrFinalize.backupTimestamp || 'unset' }} /
          confirmed {{ kubernetesDrFinalize.confirmRestore ? 'yes' : 'no' }} /
          failed steps {{ kubernetesDrFinalize.failedStepCount || 0 }}
        </small>
        <small
          v-if="kubernetesDrFinalizeWindowSummary"
          data-testid="readiness-kubernetes-dr-finalize-window"
        >
          Window: {{ kubernetesDrFinalizeWindowSummary }}
        </small>
        <small
          data-testid="readiness-kubernetes-dr-finalize-options"
        >
          Options: {{ kubernetesDrFinalizeOptionSummary }}
        </small>
        <small
          v-if="kubernetesDrFinalizeCommandSummary"
          data-testid="readiness-kubernetes-dr-finalize-commands"
        >
          Commands: {{ kubernetesDrFinalizeCommandSummary }}
        </small>
        <small v-if="kubernetesDrFinalize.secretPolicy">
          {{ kubernetesDrFinalize.secretPolicy }}
        </small>
      </div>
      <ol
        v-if="kubernetesDrFinalizeSteps.length > 0"
        class="readiness-evidence-plan-actions readiness-kubernetes-dr-finalize-steps"
        data-testid="readiness-kubernetes-dr-finalize-steps"
      >
        <li
          v-for="step in kubernetesDrFinalizeSteps"
          :key="step.name"
        >
          <span>
            <strong>{{ step.result || 'unknown' }} / {{ step.name }}</strong>
            <small>{{ step.notes || 'exit code ' + (step.exitCode || 0) }}</small>
          </span>
        </li>
      </ol>
      <ol
        v-if="kubernetesDrFinalizeGaps.length > 0"
        class="readiness-evidence-plan-actions readiness-kubernetes-dr-finalize-gaps"
        data-testid="readiness-kubernetes-dr-finalize-gaps"
      >
        <li
          v-for="gap in kubernetesDrFinalizeGaps"
          :key="gap"
        >
          <span>
            <strong>Gap</strong>
            <small>{{ gap }}</small>
          </span>
        </li>
      </ol>
      <div
        v-if="dataFlowStoragePlan.result"
        class="readiness-invocation-summary"
        data-testid="readiness-data-flow-storage-plan-summary"
      >
        <strong>Data-flow storage plan: {{ dataFlowStoragePlan.result }}</strong>
        <small>
          {{ dataFlowStoragePlan.environmentName || 'unknown env' }} /
          {{ dataFlowStoragePlan.targetCluster || 'unknown cluster' }} /
          store {{ dataFlowStoragePlan.candidateStore || 'unknown' }} /
          peak {{ formatCount(dataFlowStoragePlan.expectedPeakEventsPerDay || 0) }}/day /
          query {{ dataFlowStoragePlan.expectedQueryWindowDays || 0 }}d /
          p95 <= {{ dataFlowStoragePlan.targetP95QueryLatencyMs || 0 }}ms /
          passed {{ dataFlowStoragePlan.passedCount || 0 }} of {{ dataFlowStoragePlan.checkCount || 0 }}
        </small>
        <small
          v-if="dataFlowStoragePlanCandidateDecision.decision || dataFlowStoragePlanCandidateDecision.evidenceModel"
          data-testid="readiness-data-flow-storage-plan-candidate-decision"
        >
          Candidate decision:
          {{ dataFlowStoragePlanCandidateDecision.decision || dataFlowStoragePlan.candidateStore || 'not selected' }} /
          model {{ dataFlowStoragePlanCandidateDecision.evidenceModel || '-' }} /
          MariaDB evidence {{ dataFlowStoragePlanCandidateDecision.requiresMariaDbQueryEvidence ? 'required' : 'not required' }} /
          target-store evidence {{ dataFlowStoragePlanCandidateDecision.requiresTargetStoreEvidence ? 'required' : 'not required' }} /
          query plan {{ dataFlowStoragePlanCandidateDecision.queryPlanEvidencePassed ? 'passed' : 'not passed' }} /
          target store {{ dataFlowStoragePlanCandidateDecision.targetStoreEvidenceConfirmed ? 'confirmed' : 'not confirmed' }}
        </small>
        <small
          v-if="dataFlowStoragePlanCandidateDecision.nextAction"
          data-testid="readiness-data-flow-storage-plan-candidate-next-action"
        >
          {{ dataFlowStoragePlanCandidateDecision.nextAction }}
        </small>
        <small
          v-if="dataFlowStoragePlanCandidateDecision.safeDataPolicy"
          data-testid="readiness-data-flow-storage-plan-candidate-safe-data-policy"
        >
          {{ dataFlowStoragePlanCandidateDecision.safeDataPolicy }}
        </small>
        <small
          v-if="dataFlowQueryPlanEvidence.provided || dataFlowQueryPlanEvidence.expectedFormatVersion"
          data-testid="readiness-data-flow-query-plan-evidence-summary"
        >
          Query plan evidence:
          {{ dataFlowQueryPlanEvidence.result || 'missing' }} /
          mode {{ dataFlowQueryPlanEvidence.mode || '-' }} /
          format {{ dataFlowQueryPlanEvidence.formatVersion || dataFlowQueryPlanEvidence.expectedFormatVersion || '-' }} /
          {{ dataFlowQueryPlanEvidence.parsed ? 'parsed' : 'not parsed' }} /
          source {{ dataFlowQueryPlanEvidence.path || 'not attached' }} /
          passed {{ dataFlowQueryPlanEvidence.passedCount || 0 }} of {{ dataFlowQueryPlanEvidence.checkCount || 0 }} /
          failed {{ dataFlowQueryPlanEvidence.failedCount || 0 }}
        </small>
        <small
          v-if="dataFlowQueryPlanEvidence.detail"
          data-testid="readiness-data-flow-query-plan-evidence-detail"
        >
          {{ dataFlowQueryPlanEvidence.detail }}
        </small>
        <small v-if="dataFlowStoragePlan.scopePolicy">
          {{ dataFlowStoragePlan.scopePolicy }}
        </small>
      </div>
      <ol
        v-if="dataFlowQueryPlanFailedChecks.length > 0"
        class="readiness-evidence-plan-actions readiness-data-flow-query-plan-failed-checks"
        data-testid="readiness-data-flow-query-plan-failed-checks"
      >
        <li
          v-for="check in dataFlowQueryPlanFailedChecks"
          :key="check.id || check.queryPath || check.table"
        >
          <span>
            <strong>{{ check.status || 'FAILED' }} / {{ check.id || check.table || 'query-plan-check' }}</strong>
            <small>{{ formatDataFlowQueryPlanFailedCheckMeta(check) }}</small>
            <small v-if="check.errorMessage">{{ check.errorMessage }}</small>
          </span>
        </li>
      </ol>
      <ol
        v-if="dataFlowStoragePlanChecks.length > 0"
        class="readiness-evidence-plan-actions readiness-data-flow-storage-plan-checks"
        data-testid="readiness-data-flow-storage-plan-checks"
      >
        <li
          v-for="check in dataFlowStoragePlanChecks"
          :key="check.id || check.title"
        >
          <span>
            <strong>{{ check.status || 'UNKNOWN' }} / {{ check.title || check.id }}</strong>
            <small>{{ check.detail || check.nextAction || 'detail unavailable' }}</small>
          </span>
        </li>
      </ol>
      <div
        v-if="dataFlowQueryRetentionBudget.result"
        class="readiness-invocation-summary"
        data-testid="readiness-data-flow-query-retention-budget-summary"
      >
        <strong>Data-flow query/retention budget: {{ dataFlowQueryRetentionBudget.result }}</strong>
        <small>
          {{ dataFlowQueryRetentionBudget.environmentName || 'unknown env' }} /
          {{ dataFlowQueryRetentionBudget.targetCluster || 'unknown cluster' }} /
          plan {{ dataFlowQueryRetentionBudget.storagePlanResult || '-' }} /
          store {{ dataFlowQueryRetentionBudget.candidateStore || '-' }} /
          p95 {{ dataFlowQueryRetentionBudget.observedP95QueryLatencyMs || 0 }}/{{ dataFlowQueryRetentionBudget.targetP95QueryLatencyMs || 0 }}ms /
          p99 {{ dataFlowQueryRetentionBudget.observedP99QueryLatencyMs || 0 }}ms /
          samples {{ formatCount(dataFlowQueryRetentionBudget.querySampleCount || 0) }} /
          window {{ dataFlowQueryRetentionBudget.observedQueryWindowDays || 0 }}d /
          failures {{ dataFlowQueryRetentionBudget.failureCount || 0 }} of {{ dataFlowQueryRetentionBudget.checkCount || 0 }}
        </small>
        <small>
          Retention max {{ dataFlowQueryRetentionBudgetObservedMaxSeconds }}s of {{ dataFlowQueryRetentionBudget.retentionBudgetSeconds || 0 }}s /
          deleted rows {{ formatCount(dataFlowQueryRetentionBudget.detailedRetentionDeletedRows || 0) }}/{{ formatCount(dataFlowQueryRetentionBudget.dailyRollupRetentionDeletedRows || 0) }}/{{ formatCount(dataFlowQueryRetentionBudget.monthlyRollupRetentionDeletedRows || 0) }} /
          latency {{ dataFlowQueryRetentionBudget.queryLatencyWithinBudget ? 'within budget' : 'over budget' }} /
          retention {{ dataFlowQueryRetentionBudget.retentionJobsWithinBudget ? 'within budget' : 'over budget' }}
        </small>
        <small
          v-if="dataFlowQueryRetentionBudgetConfirmationSummary"
          data-testid="readiness-data-flow-query-retention-budget-confirmations"
        >
          Confirmations: {{ dataFlowQueryRetentionBudgetConfirmationSummary }}
        </small>
        <small v-if="dataFlowQueryRetentionBudget.evidenceRef">
          evidence {{ dataFlowQueryRetentionBudget.evidenceRef }}
        </small>
        <small v-if="dataFlowQueryRetentionBudget.scopePolicy">
          {{ dataFlowQueryRetentionBudget.scopePolicy }}
        </small>
      </div>
      <ol
        v-if="dataFlowQueryRetentionBudgetChecks.length > 0"
        class="readiness-evidence-plan-actions readiness-data-flow-query-retention-budget-checks"
        data-testid="readiness-data-flow-query-retention-budget-checks"
      >
        <li
          v-for="check in dataFlowQueryRetentionBudgetChecks"
          :key="check.id || check.name"
        >
          <span>
            <strong>{{ check.status || 'UNKNOWN' }} / {{ check.name || check.id }}</strong>
            <small>{{ check.detail || 'detail unavailable' }}</small>
          </span>
        </li>
      </ol>
      <div
        v-if="dataFlowStorageTransitionRunbook.result"
        class="readiness-invocation-summary"
        data-testid="readiness-data-flow-storage-transition-runbook-summary"
      >
        <strong>Data-flow transition runbook: {{ dataFlowStorageTransitionRunbook.result }}</strong>
        <small>
          {{ dataFlowStorageTransitionRunbook.environmentName || 'unknown env' }} /
          {{ dataFlowStorageTransitionRunbook.targetCluster || 'unknown cluster' }} /
          {{ dataFlowStorageTransitionRunbook.operatorName || 'unknown operator' }} /
          plan {{ dataFlowStorageTransitionRunbook.storagePlanResult || '-' }} /
          store {{ dataFlowStorageTransitionRunbook.candidateStore || '-' }} /
          p95 <= {{ dataFlowStorageTransitionRunbook.targetP95QueryLatencyMs || 0 }}ms /
          failures {{ dataFlowStorageTransitionRunbook.failureCount || 0 }} of {{ dataFlowStorageTransitionRunbook.checkCount || 0 }}
        </small>
        <small
          v-if="dataFlowStorageTransitionRunbookConfirmationSummary"
          data-testid="readiness-data-flow-storage-transition-runbook-confirmations"
        >
          Confirmations: {{ dataFlowStorageTransitionRunbookConfirmationSummary }}
        </small>
        <small v-if="dataFlowStorageTransitionRunbook.evidenceRef">
          evidence {{ dataFlowStorageTransitionRunbook.evidenceRef }}
        </small>
        <small v-if="dataFlowStorageTransitionRunbook.scopePolicy">
          {{ dataFlowStorageTransitionRunbook.scopePolicy }}
        </small>
      </div>
      <ol
        v-if="dataFlowStorageTransitionRunbookChecks.length > 0"
        class="readiness-evidence-plan-actions readiness-data-flow-storage-transition-runbook-checks"
        data-testid="readiness-data-flow-storage-transition-runbook-checks"
      >
        <li
          v-for="check in dataFlowStorageTransitionRunbookChecks"
          :key="check.id || check.name"
        >
          <span>
            <strong>{{ check.status || 'UNKNOWN' }} / {{ check.name || check.id }}</strong>
            <small>{{ check.detail || 'detail unavailable' }}</small>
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
