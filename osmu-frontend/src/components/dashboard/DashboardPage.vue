<template>
  <DashboardConfigPanel
    :dashboard-operations-open="dashboardOperationsOpen"
    :dashboard-edit-mode="dashboardEditMode"
    :dashboard-layout-pending="dashboardLayoutPending"
    :dashboard-layout-sync-label="dashboardLayoutSyncLabel"
    :visible-dashboard-widgets="visibleDashboardWidgets"
    :dashboard-loading="dashboardLoading"
    :dashboard-load-error="dashboardLoadError"
    :dashboard-widget-to-add="dashboardWidgetToAdd"
    :available-dashboard-widget-groups="availableDashboardWidgetGroups"
    :dashboard-widget-category-label="dashboardWidgetCategoryLabel"
    :category-test-id="categoryTestId"
    :dashboard-layout-preset-to-apply="dashboardLayoutPresetToApply"
    :dashboard-layout-presets="dashboardLayoutPresets"
    :can-delete-dashboard-layout-preset="canDeleteDashboardLayoutPreset"
    :can-export-dashboard-layout-preset="canExportDashboardLayoutPreset"
    :can-export-dashboard-layout-preset-bundle="canExportDashboardLayoutPresetBundle"
    :can-create-dashboard-layout-preset="canCreateDashboardLayoutPreset"
    :dashboard-layout-preset-form="dashboardLayoutPresetForm"
    :can-update-dashboard-layout-preset="canUpdateDashboardLayoutPreset"
    :can-import-dashboard-layout-preset="canImportDashboardLayoutPreset"
    :can-import-dashboard-layout-preset-bundle="canImportDashboardLayoutPresetBundle"
    :can-manage-dashboard-layout-defaults="canManageDashboardLayoutDefaults"
    :dashboard-layout-default-form="dashboardLayoutDefaultForm"
    :dashboard-layout-default-target-options="dashboardLayoutDefaultTargetOptions"
    :dashboard-layout-defaults="dashboardLayoutDefaults"
    :dashboard-widgets="dashboardWidgets"
    :dashboard-widget-drag-index="dashboardWidgetDragIndex"
    :dashboard-widget-drop-index="dashboardWidgetDropIndex"
    :dashboard-widget-title="dashboardWidgetTitle"
    :dashboard-widget-size-label="dashboardWidgetSizeLabel"
    :dashboard-widget-tone="dashboardWidgetTone"
    :dashboard-widget-tone-label="dashboardWidgetToneLabel"
    :dashboard-widget-refresh-interval-label="dashboardWidgetRefreshIntervalLabel"
    :dashboard-widget-access-label="dashboardWidgetAccessLabel"
    :dashboard-widget-section="dashboardWidgetSection"
    :dashboard-widget-sections="dashboardWidgetSections"
    :dashboard-widget-config-options="dashboardWidgetConfigOptions"
    :dashboard-widget-option-value="dashboardWidgetOptionValue"
    @toggle-dashboard-operations="dashboardOperationsOpen = !dashboardOperationsOpen"
    @open-dashboard-operations="dashboardOperationsOpen = true"
    @toggle-dashboard-edit-mode="toggleDashboardEditMode()"
    @reset-dashboard-widgets="resetDashboardWidgets()"
    @retry-dashboard-load="loadDashboard()"
    @update-widget-to-add="dashboardWs.dashboardWidgetToAdd.value = $event"
    @add-dashboard-widget="addDashboardWidget()"
    @add-dashboard-widget-by-id="addDashboardWidgetById($event)"
    @update-dashboard-layout-preset="dashboardWs.dashboardLayoutPresetToApply.value = $event"
    @apply-dashboard-layout-preset="handleApplyDashboardLayoutPreset()"
    @delete-dashboard-layout-preset="handleDeleteDashboardLayoutPreset()"
    @export-dashboard-layout-preset="handleExportDashboardLayoutPreset()"
    @export-dashboard-layout-preset-bundle="handleExportDashboardLayoutPresetBundle()"
    @update-dashboard-layout-preset-name="dashboardLayoutPresetForm.name = $event"
    @update-dashboard-layout-preset-description="dashboardLayoutPresetForm.description = $event"
    @create-dashboard-layout-preset="handleCreateDashboardLayoutPreset()"
    @update-custom-dashboard-layout-preset="handleUpdateDashboardLayoutPreset()"
    @import-dashboard-layout-preset="handleImportDashboardLayoutPreset($event)"
    @import-dashboard-layout-preset-bundle="handleImportDashboardLayoutPresetBundle($event)"
    @update-dashboard-layout-default-target-type="updateDashboardLayoutDefaultTargetType($event)"
    @update-dashboard-layout-default-target-id="dashboardLayoutDefaultForm.targetId = $event"
    @update-dashboard-layout-default-preset-id="dashboardLayoutDefaultForm.presetId = $event"
    @save-dashboard-layout-default="handleSaveDashboardLayoutDefault()"
    @delete-dashboard-layout-default="handleDeleteDashboardLayoutDefault($event)"
    @start-dashboard-widget-drag="(i, e) => startDashboardWidgetDrag(i, e)"
    @hover-dashboard-widget-drag="hoverDashboardWidgetDrag($event)"
    @drop-dashboard-widget="(i, e) => dropDashboardWidget(i, e)"
    @end-dashboard-widget-drag="endDashboardWidgetDrag()"
    @move-dashboard-widget="(i, d) => moveDashboardWidget(i, d)"
    @toggle-dashboard-widget-size="toggleDashboardWidgetSize($event)"
    @update-dashboard-widget-section="(id, s) => updateDashboardWidgetSection(id, s)"
    @update-dashboard-widget-option="(id, k, v) => updateDashboardWidgetOption(id, k, v)"
    @toggle-dashboard-widget="toggleDashboardWidget($event)"
    @remove-dashboard-widget="removeDashboardWidget($event)"
  />

  <DashboardVisualCharts
    v-if="!dashboardLoading"
    :usage-percent="usagePercent"
    :usage="usage"
    :data-flow-monitoring="dataFlowMonitoring"
    :format-bytes="formatBytes"
    :format-count="formatCount"
  />

  <DashboardWidgetGrid
    :dashboard-loading="dashboardLoading"
    :visible-dashboard-widget-sections="visibleDashboardWidgetSections"
    :dashboard-edit-mode="dashboardEditMode"
    :dashboard-layout-pending="dashboardLayoutPending"
    :dashboard-widget-section-label="dashboardWidgetSectionLabel"
    :dashboard-widget-tone="dashboardWidgetTone"
    :dashboard-widget-title="dashboardWidgetTitle"
    :usage-percent="usagePercent"
    :usage="usage"
    :selected-bucket="selectedBucket"
    :object-view-mode="objectViewMode"
    :health="health"
    :storage-backend-status="storageBackendStatus"
    :storage-backend-status-label="storageBackendStatusLabel"
    :runtime-readiness-label="runtimeReadinessLabel"
    :dashboard-readiness="dashboardReadiness"
    :backup-status="backupStatus"
    :upload-state="uploadState"
    :data-flow-traffic="dataFlowTraffic"
    :data-flow-traffic-label="dataFlowTrafficLabel"
    :data-flow-operation-label="dataFlowOperationLabel"
    :audit-logs="auditLogs"
    :audit-next-cursor="auditNextCursor"
    :object-share-analytics="objectShareAnalytics"
    :dashboard-quota="dashboardQuota"
    :access-key-summary="accessKeySummary"
    :users="users"
    :users-next-cursor="usersNextCursor"
    :organizations="organizations"
    :lifecycle-rule-conflicts="lifecycleRuleConflicts"
    :lifecycle-rules="lifecycleRules"
    :lifecycle-rules-next-cursor="lifecycleRulesNextCursor"
    :next-action-label="nextActionLabel"
    :retention-policy="retentionPolicy"
    :execution-log-retention="executionLogRetention"
    :storage-expansion-open-request-count="storageExpansionOpenRequestCount"
    :storage-expansion-request-count="storageExpansionRequestCount"
    :storage-expansion-execution-count="storageExpansionExecutionCount"
    :format-bytes="formatBytes"
    :format-count="formatCount"
    @toggle-dashboard-section="toggleDashboardSection($event)"
    @move-dashboard-widget-section="(id, d) => moveDashboardWidgetSection(id, d)"
  />

  <section v-if="dashboardOperationsOpen" class="ops-grid" data-testid="dashboard-operations-workspace">
    <article class="panel readiness-panel" data-testid="dashboard-readiness-panel">
      <div class="panel-head">
        <div>
          <p class="eyebrow">Demo Readiness</p>
          <h3>Demo/Deployment Readiness</h3>
        </div>
        <div class="panel-head-actions">
          <button
            v-if="isAdmin"
            data-testid="dashboard-readiness-refresh-button"
            type="button"
            class="ghost"
            @click="handleRefreshDashboardReadiness()"
          >
            Recheck
          </button>
          <span :class="['status-pill', statusClass(dashboardReadiness.status)]">{{ dashboardReadiness.status }}</span>
        </div>
      </div>
      <dl class="status-dl">
        <div>
          <dt>Runtime</dt>
          <dd>{{ dashboardReadiness.runtimeProfile }}</dd>
        </div>
        <div>
          <dt>Issues</dt>
          <dd>{{ dashboardReadiness.blockerCount }} blockers / {{ dashboardReadiness.warningCount }} warnings</dd>
        </div>
        <div>
          <dt>Last Check</dt>
          <dd>{{ formatDateTime(dashboardReadiness.generatedAt) || '-' }}</dd>
        </div>
      </dl>
      <section class="readiness-overview" data-testid="dashboard-readiness-overview">
        <div class="readiness-decision">
          <p class="eyebrow">Deployment decision</p>
          <strong>{{ dashboardReadiness.blockerCount > 0 ? 'Resolve blockers before deployment' : (dashboardReadiness.warningCount > 0 ? 'Deployment is possible after warning review' : 'Ready for deployment review') }}</strong>
          <small>{{ dashboardReadiness.blockerCount > 0 ? (operationsReadinessPrimaryMessage || 'Open the detailed diagnosis to review the next action.') : (dashboardReadiness.warningCount > 0 ? `${dashboardReadiness.warningCount} warnings need an impact review.` : 'The latest checks have no blockers or warnings.') }}</small>
        </div>
        <dl class="readiness-glance" aria-label="Readiness summary">
          <div>
            <dt>Operations</dt>
            <dd>{{ readinessPassedCount }} / {{ readinessTotalCount || '-' }}</dd>
            <small>checks passed</small>
          </div>
          <div>
            <dt>Blockers</dt>
            <dd>{{ dashboardReadiness.blockerCount }}</dd>
            <small>must resolve</small>
          </div>
          <div>
            <dt>Warnings</dt>
            <dd>{{ dashboardReadiness.warningCount }}</dd>
            <small>need review</small>
          </div>
        </dl>
        <div class="readiness-overview-actions">
          <button
            v-if="operationsReadinessItems.length > 0"
            type="button"
            class="ghost"
            @click="dashboardWs.readinessCategoryFilter.value = 'OPERATIONS'"
          >
            Operations items
          </button>
          <button
            data-testid="dashboard-readiness-details-toggle"
            type="button"
            class="ghost"
            :aria-expanded="readinessDetailsOpen"
            @click="readinessDetailsOpen = !readinessDetailsOpen"
          >
            {{ readinessDetailsOpen ? 'Close detailed diagnosis' : 'Open detailed diagnosis' }}
          </button>
        </div>
      </section>
      <div v-if="readinessDetailsOpen" class="readiness-detail-stack" data-testid="dashboard-readiness-details">
      <div v-if="operationsReadinessItems.length > 0" class="readiness-operations-summary" data-testid="readiness-operations-summary">
        <div>
          <strong>{{ operationsReadinessItems.length }} operations evidence gaps</strong>
          <small>{{ operationsReadinessPrimaryMessage }}</small>
          <small
            v-if="operationsReadinessSourceSummaryText"
            data-testid="readiness-source-summary"
          >
            Source readiness: {{ operationsReadinessSourceSummaryText }}
          </small>
          <small
            v-if="operationsReadinessPendingCategorySummaryText"
            data-testid="readiness-source-pending-categories"
          >
            Source pending categories: {{ operationsReadinessPendingCategorySummaryText }}
          </small>
          <small
            v-if="operationsReadinessPendingRemediationSummaryText"
            data-testid="readiness-source-pending-remediations"
          >
            Source remediation entries: {{ operationsReadinessPendingRemediationSummaryText }}
          </small>
          <small
            v-if="operationsEvidencePlanItem"
            data-testid="readiness-evidence-plan-summary"
          >
            Plan: {{ operationsEvidencePlanItem.message }}
          </small>
          <small
            v-if="operationsEvidencePlanSourceSummaryText"
            data-testid="readiness-evidence-plan-source-summary"
          >
            Source readiness: {{ operationsEvidencePlanSourceSummaryText }}
          </small>
          <small
            v-if="operationsEvidencePlanRemediationCoverageText"
            data-testid="readiness-evidence-plan-remediation-coverage"
          >
            Remediation coverage: {{ operationsEvidencePlanRemediationCoverageText }}
          </small>
          <small
            v-if="operationsEvidencePlanSummaryText"
            data-testid="readiness-evidence-plan-action-summary"
          >
            Action summary: {{ operationsEvidencePlanSummaryText }}
          </small>
          <small
            v-if="operationsEvidencePlanPendingCategorySummaryText"
            data-testid="readiness-evidence-plan-pending-categories"
          >
            Pending categories: {{ operationsEvidencePlanPendingCategorySummaryText }}
          </small>
          <small
            v-if="operationsEvidenceInvocationItem"
            data-testid="readiness-evidence-invocation-item-summary"
          >
            Invocation: {{ operationsEvidenceInvocationItem.message }}
          </small>
          <small
            v-if="operationsEvidenceInvocationSourceSummaryText"
            data-testid="readiness-evidence-invocation-source-summary"
          >
            Invocation source: {{ operationsEvidenceInvocationSourceSummaryText }}
          </small>
          <small
            v-if="operationsInvocationUnblockPlanItem"
            data-testid="readiness-invocation-unblock-item-summary"
          >
            Unblock: {{ operationsInvocationUnblockPlanItem.message }}
          </small>
          <small
            v-if="operationsInvocationUnblockSourceSummaryText"
            data-testid="readiness-invocation-unblock-source-summary"
          >
            Unblock source: {{ operationsInvocationUnblockSourceSummaryText }}
          </small>
          <small
            v-if="operationsDispatchPreflightItem"
            data-testid="readiness-dispatch-preflight-item-summary"
          >
            Preflight: {{ operationsDispatchPreflightItem.message }}
          </small>
          <small
            v-if="operationsWorkflowRunIdPlanItem"
            data-testid="readiness-workflow-run-id-item-summary"
          >
            Run IDs: {{ operationsWorkflowRunIdPlanItem.message }}
          </small>
          <small
            v-if="operationsArtifactCollectionPlanItem"
            data-testid="readiness-artifact-collection-item-summary"
          >
            Artifacts: {{ operationsArtifactCollectionPlanItem.message }}
          </small>
          <small
            v-if="operationsReadinessArtifactImportItem"
            data-testid="readiness-artifact-import-item-summary"
          >
            Import: {{ operationsReadinessArtifactImportItem.message }}
          </small>
          <small
            v-if="operationsReadinessFinalizeItem"
            data-testid="readiness-finalizer-item-summary"
          >
            Finalizer: {{ operationsReadinessFinalizeItem.message }}
          </small>
          <small
            v-if="operationsEvidenceHandoffItem"
            data-testid="readiness-evidence-handoff-item-summary"
          >
            Handoff: {{ operationsEvidenceHandoffItem.message }}
          </small>
          <small
            v-if="operationsHandoffPackageItem"
            data-testid="readiness-handoff-package-item-summary"
          >
            Package: {{ operationsHandoffPackageItem.message }}
          </small>
          <small
            v-if="dataFlowStoragePlanItem"
            data-testid="readiness-data-flow-storage-plan-item-summary"
          >
            Data-flow plan: {{ dataFlowStoragePlanItem.message }}
          </small>
          <small
            v-if="dataFlowQueryRetentionBudgetItem || dataFlowQueryRetentionBudget.result"
            data-testid="readiness-data-flow-query-retention-budget-item-summary"
          >
            Data-flow query budget: {{ dataFlowQueryRetentionBudgetItem?.message || dataFlowQueryRetentionBudget.result }} /
            p95 {{ dataFlowQueryRetentionBudget.observedP95QueryLatencyMs || 0 }}/{{ dataFlowQueryRetentionBudget.targetP95QueryLatencyMs || 0 }}ms /
            retention {{ dataFlowQueryRetentionBudgetObservedMaxSeconds }}/{{ dataFlowQueryRetentionBudget.retentionBudgetSeconds || 0 }}s
          </small>
          <small
            v-if="dataFlowStorageTransitionRunbook.result"
            data-testid="readiness-data-flow-storage-transition-runbook-item-summary"
          >
            Data-flow runbook: {{ dataFlowStorageTransitionRunbook.result }} /
            store {{ dataFlowStorageTransitionRunbook.candidateStore || 'unknown' }} /
            failures {{ dataFlowStorageTransitionRunbook.failureCount || 0 }}
          </small>
          <small
            v-if="storageBackendTelemetryEvidence.result"
            data-testid="readiness-storage-telemetry-item-summary"
          >
            Storage telemetry: {{ storageBackendTelemetryEvidence.result }} /
            pools {{ storageBackendTelemetryEvidence.poolCount || 0 }} /
            offline {{ storageBackendTelemetryEvidence.offlineServerCount || 0 }}
          </small>
          <small
            v-if="monitoringThresholdEvidence.result"
            data-testid="readiness-monitoring-threshold-evidence-item-summary"
          >
            Monitoring thresholds: {{ monitoringThresholdEvidence.result }} /
            alerts {{ monitoringThresholdEvidence.mappedAlertCount || 0 }}/{{ monitoringThresholdEvidence.requiredAlertCount || 0 }} /
            mapping {{ monitoringThresholdEvidence.thresholdMappingComplete ? 'complete' : 'incomplete' }} /
            failures {{ monitoringThresholdEvidence.failureCount || 0 }}
          </small>
          <small
            v-if="minioBucketCorsVerification.result"
            data-testid="readiness-minio-bucket-cors-item-summary"
          >
            Bucket CORS: {{ minioBucketCorsVerification.result }} /
            exposed {{ minioBucketCorsVerification.exposedHeaderCount || 0 }} /
            failures {{ minioBucketCorsVerification.failureCount || 0 }}
          </small>
          <small
            v-if="storageExpansionFinalize.result"
            data-testid="readiness-storage-expansion-finalize-item-summary"
          >
            Storage expansion: {{ storageExpansionFinalize.result }} /
            failures {{ storageExpansionFinalize.failedCount || 0 }}
          </small>
          <small
            v-if="kubernetesHaDrReadiness.result"
            data-testid="readiness-kubernetes-ha-dr-item-summary"
          >
            HA/DR: {{ kubernetesHaDrReadiness.result }} /
            failures {{ kubernetesHaDrReadiness.failureCount || 0 }}
          </small>
          <small
            v-if="kubernetesDrFinalize.result"
            data-testid="readiness-kubernetes-dr-finalize-item-summary"
          >
            Kubernetes DR: {{ kubernetesDrFinalize.result }} /
            gaps {{ kubernetesDrFinalize.gaps?.length || 0 }}
          </small>
          <small
            v-if="iamRbacEvidence.result"
            data-testid="readiness-iam-rbac-evidence-item-summary"
          >
            IAM/RBAC: {{ iamRbacEvidence.result }} /
            status {{ iamRbacEvidence.status || 'unknown' }} /
            failures {{ iamRbacEvidence.failedCount || 0 }}
          </small>
          <small
            v-if="securityEvidence.result || securityEvidence.imageSigning?.result || securityEvidence.containerSecurity?.result"
            data-testid="readiness-security-evidence-item-summary"
          >
            Security evidence: {{ securityEvidence.result || 'pending finalizer' }} /
            image {{ securityEvidence.imageSigning?.result || 'missing' }} /
            container {{ securityEvidence.containerSecurity?.result || 'missing' }}
          </small>
          <small
            v-if="secretRotationEvidence.result"
            data-testid="readiness-secret-rotation-evidence-item-summary"
          >
            Secret rotation: {{ secretRotationEvidence.result }} /
            core {{ secretRotationEvidence.coreRotatedCount || 0 }}/{{ secretRotationEvidence.coreRequiredCount || 0 }} /
            failures {{ secretRotationEvidence.failureCount || 0 }}
          </small>
          <small
            v-if="operationsReadinessConvergenceItem"
            data-testid="readiness-convergence-item-summary"
          >
            Convergence: {{ operationsReadinessConvergenceItem.message }}
          </small>
          <small
            v-if="kubernetesOperationsReportSyncItem"
            data-testid="readiness-kubernetes-report-sync-item-summary"
          >
            K8s sync: {{ kubernetesOperationsReportSyncItem.message }}
          </small>
        </div>
        <button
          data-testid="readiness-operations-filter-button"
          type="button"
          class="ghost"
          @click="dashboardWs.readinessCategoryFilter.value = 'OPERATIONS'"
        >
          Operations
        </button>
      </div>
      <ReadinessInfrastructurePanel />
      <ReadinessSecurityCommercialPanel />
      <ReadinessWorkflowPanel />
      <div class="readiness-filter-row">
        <label>
          Category
          <select
            data-testid="readiness-category-filter"
            :value="readinessCategoryFilter"
            @change="dashboardWs.readinessCategoryFilter.value = $event.target.value"
          >
            <option
              v-for="option in readinessCategoryOptions"
              :key="option.category"
              :value="option.category"
            >
              {{ option.category }} ({{ option.totalCount }})
            </option>
          </select>
        </label>
        <label>
          Severity
          <select
            data-testid="readiness-severity-filter"
            :value="readinessSeverityFilter"
            @change="dashboardWs.readinessSeverityFilter.value = $event.target.value"
          >
            <option
              v-for="option in readinessSeverityOptions"
              :key="option.severity"
              :value="option.severity"
            >
              {{ option.severity }} ({{ option.totalCount }})
            </option>
          </select>
        </label>
      </div>
      <ul class="task-list readiness-task-list">
        <li v-if="visibleReadinessItems.length === 0">{{ t('dashboard.readinessAllPassed') }}</li>
        <li
          v-for="item in visibleReadinessItems"
          :key="`${item.severity}-${item.code}-${item.message}`"
          :data-testid="`readiness-item-${item.code}`"
        >
          <span>
            <strong>
              <em class="readiness-category">{{ item.category || 'GENERAL' }}</em>
              {{ item.code }}
            </strong>
            <small>{{ item.message }}</small>
            <span
              v-if="hasReadinessRemediation(item)"
              class="readiness-remediation"
              data-testid="readiness-remediation"
            >
              <span v-if="item.remediationCommand" class="readiness-remediation-command">
                <code>{{ item.remediationCommand }}</code>
                <button
                  data-testid="readiness-remediation-copy-button"
                  type="button"
                  class="ghost"
                  title="Copy remediation command"
                  @click="copyReadinessRemediationCommand(item.remediationCommand)"
                >
                  Copy
                </button>
              </span>
              <small v-if="item.remediationWorkflow">Workflow: {{ item.remediationWorkflow }}</small>
              <span v-if="item.remediationWorkflowCommand" class="readiness-remediation-command">
                <code>{{ item.remediationWorkflowCommand }}</code>
                <button
                  data-testid="readiness-remediation-workflow-copy-button"
                  type="button"
                  class="ghost"
                  title="Copy workflow command"
                  @click="copyReadinessRemediationCommand(item.remediationWorkflowCommand)"
                >
                  Copy
                </button>
              </span>
              <small v-if="item.evidencePath">Evidence: {{ item.evidencePath }}</small>
              <small v-if="item.remediationNote">{{ item.remediationNote }}</small>
            </span>
          </span>
          <button type="button" class="ghost" @click="openReadinessTarget(item.targetPage, item.targetPanel)">
            {{ item.actionLabel || 'View' }}
          </button>
        </li>
      </ul>
      </div>
    </article>

    <article id="backup-status-panel" class="panel backup-panel" data-testid="backup-status-panel">
      <div class="panel-head">
        <div>
          <p class="eyebrow">Backup Readiness</p>
          <h3>Backup/Restore Readiness</h3>
        </div>
        <span :class="['status-pill', statusClass(backupStatus.status)]">{{ backupStatus.status }}</span>
      </div>
      <dl class="status-dl">
        <div>
          <dt>Metadata</dt>
          <dd>{{ backupStatus.metadataStore }}</dd>
        </div>
        <div>
          <dt>Object Store</dt>
          <dd>{{ backupStatus.objectStore }}</dd>
        </div>
        <div>
          <dt>RPO / RTO</dt>
          <dd>{{ backupStatus.rpoTarget }} / {{ backupStatus.rtoTarget }}</dd>
        </div>
      </dl>
      <div class="backup-evidence" data-testid="backup-restore-evidence">
        <span>Latest restore drill</span>
        <strong :class="['status-pill', statusClass(backupStatus.latestRestoreDrillEvidence?.result || (backupStatus.restoreDrillExecuted ? 'RECORDED' : 'MISSING'))]">
          {{ backupStatus.latestRestoreDrillEvidence?.result || (backupStatus.restoreDrillExecuted ? 'RECORDED' : 'NOT RECORDED') }}
        </strong>
        <small v-if="backupStatus.latestRestoreDrillEvidence">
          {{ backupStatus.latestRestoreDrillEvidence.environment || '-' }} /
          {{ formatDateTime(backupStatus.latestRestoreDrillEvidence.recordedAt) || '-' }}
        </small>
        <small v-else>No restore drill evidence recorded.</small>
      </div>
      <ul class="task-list">
        <li v-if="backupStatus.pendingGates.length === 0">Required gates passed</li>
        <li v-for="gate in backupStatus.pendingGates" :key="gate">{{ gate }}</li>
      </ul>
    </article>

    <DataFlowMonitoringPanel />

    <article class="panel">
      <div class="panel-head">
        <div>
          <p class="eyebrow">Selected Workspace</p>
          <h3>{{ selectedBucket || 'Select a bucket' }}</h3>
        </div>
        <span class="bucket-label">{{ bucketObjectsLabel }}</span>
      </div>
      <div class="focus-summary">
        <div>
          <span>Recommended next action</span>
          <strong>{{ nextActionLabel }}</strong>
        </div>
        <button type="button" class="ghost" :disabled="!selectedBucket" @click="loadSelectedBucketDetails()">
          Reload Selected Bucket
        </button>
      </div>
    </article>

    <article v-if="isAdmin" class="panel">
      <div class="panel-head">
        <div>
          <p class="eyebrow">Retention</p>
          <h3>Object Retention Policy</h3>
        </div>
        <span :class="['status-pill', retentionPolicy.enabled ? 'up' : 'mock']">
          {{ retentionPolicy.enabled ? 'ON' : 'OFF' }}
        </span>
      </div>
      <dl class="status-dl compact">
        <div>
          <dt>Retention Period</dt>
          <dd>{{ retentionPolicy.retentionDays || '-' }} days</dd>
        </div>
        <div>
          <dt>Purged/Failed</dt>
          <dd>{{ formatCount(retentionPolicy.purgedObjectCount) }} / {{ formatCount(retentionPolicy.failedObjectCount) }}</dd>
        </div>
      </dl>
      <button
        type="button"
        class="ghost"
        :disabled="!retentionPolicy.enabled || retentionPolicy.pending"
        @click="handleRunObjectRetentionPurge()"
      >
        {{ retentionPolicy.pending ? 'Running' : 'Run Purge' }}
      </button>
    </article>

    <article v-if="isAdmin" class="panel" data-testid="execution-log-retention-panel">
      <div class="panel-head">
        <div>
          <p class="eyebrow">Execution Log Retention</p>
          <h3>Storage Expansion Logs</h3>
        </div>
        <span :class="['status-pill', executionLogRetention.enabled ? 'up' : 'mock']">
          {{ executionLogRetention.enabled ? 'ON' : 'OFF' }}
        </span>
      </div>
      <dl class="status-dl compact">
        <div>
          <dt>Pending</dt>
          <dd data-testid="execution-log-retention-pending">{{ formatCount(executionLogRetention.pendingOutputCount) }}</dd>
        </div>
        <div>
          <dt>Redacted/Failed</dt>
          <dd>{{ formatCount(executionLogRetention.redactedOutputCount) }} / {{ formatCount(executionLogRetention.failedRunCount) }}</dd>
        </div>
      </dl>
      <button
        data-testid="execution-log-retention-run-button"
        type="button"
        class="ghost"
        :disabled="!executionLogRetention.enabled || executionLogRetention.pending"
        @click="handleRunStorageExpansionExecutionLogRetention()"
      >
        {{ executionLogRetention.pending ? 'Running' : 'Run retention' }}
      </button>
    </article>

    <article v-if="isAdmin" class="panel" data-testid="storage-expansion-dashboard-panel">
      <div class="panel-head">
        <div>
          <p class="eyebrow">Storage Expansion</p>
          <h3>Pool Expansion Status</h3>
        </div>
        <span :class="['status-pill', storageExpansionIssueExecutionCount > 0 ? 'down' : storageExpansionOpenRequestCount > 0 ? 'mock' : 'up']">
          {{ storageExpansionIssueExecutionCount > 0 ? 'CHECK' : storageExpansionOpenRequestCount > 0 ? 'OPEN' : 'CLEAR' }}
        </span>
      </div>
      <dl class="status-dl compact">
        <div>
          <dt>Open</dt>
          <dd data-testid="storage-expansion-dashboard-open">{{ formatCount(storageExpansionOpenRequestCount) }}</dd>
        </div>
        <div>
          <dt>Applied/Rejected</dt>
          <dd>{{ formatCount(storageExpansionStatusCount('APPLIED')) }} / {{ formatCount(storageExpansionStatusCount('REJECTED')) }}</dd>
        </div>
        <div>
          <dt>Executions</dt>
          <dd>{{ formatCount(storageExpansionExecutionCount) }}</dd>
        </div>
        <div>
          <dt>Failed/Timed out</dt>
          <dd data-testid="storage-expansion-dashboard-issues">{{ formatCount(storageExpansionIssueExecutionCount) }}</dd>
        </div>
        <div>
          <dt>Open Capacity</dt>
          <dd>{{ formatBytes(storageExpansionOpenCapacityBytes) }}</dd>
        </div>
      </dl>
      <ul class="compact-list" data-testid="storage-expansion-dashboard-list">
        <li v-if="latestStorageExpansionRequests.length === 0">
          <span>
            <strong>No expansion requests</strong>
            <small>ready for new capacity request</small>
          </span>
        </li>
        <li v-for="request in latestStorageExpansionRequests" :key="request.id">
          <span>
            <strong>{{ request.poolName || `request-${request.id}` }}</strong>
            <small>{{ formatBytes(Number(request.requestedCapacityBytes) || 0) }} / {{ request.serverCount || 0 }} servers</small>
          </span>
          <b>{{ request.status }}</b>
        </li>
      </ul>
      <ul class="compact-list" data-testid="storage-expansion-dashboard-executions">
        <li v-if="recentStorageExpansionExecutions.length === 0">
          <span>
            <strong>No execution history</strong>
            <small>dry-run/apply evidence not recorded yet</small>
          </span>
        </li>
        <li v-for="execution in recentStorageExpansionExecutions" :key="execution.id">
          <span>
            <strong>{{ execution.executionType }}</strong>
            <small>request #{{ execution.requestId }} / {{ formatDateTime(execution.createdAt) || '-' }}</small>
          </span>
          <b>{{ execution.result }}</b>
        </li>
      </ul>
    </article>

    <DashboardSharePanel
      v-if="isAdmin"
      :analytics="objectShareAnalytics"
      :format-date-time="formatDateTime"
    />
    <DashboardQuotaPanel
      v-if="isAdmin"
      :quota="dashboardQuota"
      :format-bytes="formatBytes"
      :quota-policy-percent="quotaPolicyPercent"
    />
    <DashboardActivityPanel
      v-if="isAdmin"
      :logs="auditLogs"
      :format-date-time="formatDateTime"
    />
  </section>
</template>


<script setup>
import { computed, inject, provide, ref } from 'vue'
import { DASHBOARD_READINESS_VIEW_KEY, DASHBOARD_WORKSPACE_KEY } from '../../composables/workspaceKeys.js'
import { dashboardWidgetSections } from '../../utils/dashboardDefaults.js'
import { formatBytes, formatCount, formatDateTime, quotaPolicyPercent, statusClass } from '../../utils/formatters.js'
import { createDashboardReadinessViewModel } from '../../utils/dashboardReadinessViewModel.js'
import ReadinessInfrastructurePanel from './readiness/ReadinessInfrastructurePanel.vue'
import ReadinessSecurityCommercialPanel from './readiness/ReadinessSecurityCommercialPanel.vue'
import ReadinessWorkflowPanel from './readiness/ReadinessWorkflowPanel.vue'
import DashboardActivityPanel from './DashboardActivityPanel.vue'
import DashboardConfigPanel from './DashboardConfigPanel.vue'
import DashboardQuotaPanel from './DashboardQuotaPanel.vue'
import DashboardSharePanel from './DashboardSharePanel.vue'
import DashboardVisualCharts from './DashboardVisualCharts.vue'
import DashboardWidgetGrid from './DashboardWidgetGrid.vue'
import DataFlowMonitoringPanel from './DataFlowMonitoringPanel.vue'
import { summarizeAccessKeys } from '../../utils/accessKeys.js'
import { useI18n } from '../../utils/i18n.js'

const { t } = useI18n()


const dashboardWs = inject(DASHBOARD_WORKSPACE_KEY)
const {
  health, usage, storageBackendStatus: rawStorageBackendStatus, backupStatus,
  dashboardReadiness, dataFlowRetention: rawDataFlowRetention, dataFlowStorageStatus: rawDataFlowStorageStatus, dashboardQuota,
  dataFlowFilter, dataFlowMonitoring, dashboardWidgets, dashboardSections,
  dashboardWidgetToAdd, dashboardEditMode, dashboardLayoutPresets, dashboardLayoutPresetToApply,
  dashboardLayoutPresetForm, dashboardLayoutDefaults, dashboardLayoutDefaultForm, dashboardWidgetDragIndex,
  dashboardWidgetDropIndex, readinessCategoryFilter, readinessSeverityFilter, visibleDashboardWidgets,
  dashboardLayoutSyncLabel, availableDashboardWidgetOptions, canDeleteDashboardLayoutPreset, canUpdateDashboardLayoutPreset,
  canExportDashboardLayoutPreset, dashboardLayoutDefaultTargetOptions, usagePercent, runtimeReadinessLabel,
  readinessCategoryOptions, readinessSeverityOptions, visibleReadinessItems, dashboardWidgetTitle,
  dashboardWidgetAccessLabel, dashboardWidgetSizeLabel, dashboardWidgetSection, dashboardWidgetSectionLabel,
  dashboardSectionCollapsed, dashboardWidgetTone, dashboardWidgetToneLabel, dashboardWidgetRefreshIntervalLabel,
  dashboardWidgetConfigOptions, dashboardWidgetOptionValue, addDashboardWidget, addDashboardWidgetById,
  toggleDashboardWidgetSize, updateDashboardWidgetSection, updateDashboardWidgetOption, toggleDashboardWidget,
  removeDashboardWidget, moveDashboardWidget, moveDashboardWidgetSection, toggleDashboardSection,
  startDashboardWidgetDrag, hoverDashboardWidgetDrag, dropDashboardWidget, endDashboardWidgetDrag,
  resetDashboardWidgets, toggleDashboardEditMode, handleApplyDashboardLayoutPreset, handleCreateDashboardLayoutPreset,
  handleUpdateDashboardLayoutPreset, handleDeleteDashboardLayoutPreset, handleExportDashboardLayoutPreset, handleImportDashboardLayoutPreset,
  handleExportDashboardLayoutPresetBundle, handleImportDashboardLayoutPresetBundle, updateDashboardLayoutDefaultTargetType, handleSaveDashboardLayoutDefault,
  handleDeleteDashboardLayoutDefault, openReadinessTarget, loadDataFlowMonitoring, loadDataFlowRetention,
  handleExportDataFlowCsv, handleExportDataFlowDailyRollupCsv, handleMaterializeDataFlowDailyRollup, handleLoadMaterializedDataFlowDailyRollup,
  handleExportMaterializedDataFlowDailyRollupCsv, handleLoadDataFlowMonthlyRollup, handleExportDataFlowMonthlyRollupCsv, handleMaterializeDataFlowMonthlyRollup,
  handleLoadMaterializedDataFlowMonthlyRollup, handleExportMaterializedDataFlowMonthlyRollupCsv, handleRunDataFlowRetention, updateDataFlowFilter,
  handleResetDataFlowFilter, isAdmin, loadSelectedBucketDetails, handleRunObjectRetentionPurge,
  handleRunStorageExpansionExecutionLogRetention, selectedBucket, objectViewMode, uploadState,
  nextActionLabel, auditLogs, auditNextCursor, objectShareAnalytics,
  accessKeys, users, usersNextCursor, organizations,
  lifecycleRules, lifecycleRulesNextCursor, lifecycleRuleConflicts, retentionPolicy,
  executionLogRetention, storageExpansionSummary, storageExpansionRequests, storageExpansionExecutions,
  bucketObjectsLabel, handleRefreshDashboardReadiness, dashboardLayoutPending, dashboardLoading,
  dashboardLoadError, loadDashboard, canCreateDashboardLayoutPreset, canImportDashboardLayoutPreset, canExportDashboardLayoutPresetBundle,
  canImportDashboardLayoutPresetBundle, canManageDashboardLayoutDefaults,
} = dashboardWs


const dashboardWidgetCategoryOrder = [
  'STORAGE',
  'OBJECTS',
  'OPERATIONS',
  'SECURITY',
  'GOVERNANCE',
  'AUDIT',
  'SHARING',
  'IDENTITY',
  'WORKSPACE',
  'CUSTOM',
]
const dashboardWidgetCategoryLabels = {
  STORAGE: 'Storage',
  OBJECTS: 'Objects',
  OPERATIONS: 'Operations',
  SECURITY: 'Security',
  GOVERNANCE: 'Governance',
  AUDIT: 'Audit',
  SHARING: 'Sharing',
  IDENTITY: 'Identity',
  WORKSPACE: 'Workspace',
  CUSTOM: 'Custom',
}

const availableDashboardWidgetGroups = computed(() => {
  const groups = new Map()
  for (const widget of availableDashboardWidgetOptions.value) {
    const category = String(widget.category || 'CUSTOM').toUpperCase()
    if (!groups.has(category)) {
      groups.set(category, { category, widgets: [] })
    }
    groups.get(category).widgets.push(widget)
  }
  return [...groups.values()]
    .map((group) => ({
      ...group,
      widgets: [...group.widgets].sort((left, right) => left.title.localeCompare(right.title)),
    }))
    .sort((left, right) => categoryRank(left.category) - categoryRank(right.category) || left.category.localeCompare(right.category))
})

const visibleDashboardWidgetSections = computed(() => {
  const knownSections = new Map(dashboardWidgetSections.map((section) => [section.id, section]))
  const savedSections = new Map(dashboardSections.value.map((section) => [section.id, section]))
  const groups = []
  for (const widget of visibleDashboardWidgets.value) {
    const sectionId = dashboardWidgetSection(widget)
    let group = groups.find((item) => item.id === sectionId)
    if (!group) {
      group = { ...(knownSections.get(sectionId) || { id: sectionId, label: dashboardWidgetSectionLabel(sectionId) }), widgets: [] }
      groups.push(group)
    }
    group.widgets.push(widget)
  }
  return groups.map((group, index) => ({
    ...group,
    index,
    collapsed: savedSections.get(group.id)?.collapsed === true || dashboardSectionCollapsed(group.id),
  }))
})

const accessKeySummary = computed(() => summarizeAccessKeys(accessKeys.value))
const dataFlowTraffic = computed(() => dataFlowMonitoring?.traffic || {})
const dataFlowOperations = computed(() => dataFlowMonitoring?.operations || {})
const dataFlowTopBuckets = computed(() => (
  Array.isArray(dataFlowMonitoring?.topBuckets) ? dataFlowMonitoring.topBuckets.slice(0, 5) : []
))
const dataFlowTrendPoints = computed(() => (
  Array.isArray(dataFlowMonitoring?.trendPoints) ? dataFlowMonitoring.trendPoints.slice(0, 8) : []
))
const dataFlowTrendMaxCount = computed(() => Math.max(
  1,
  ...dataFlowTrendPoints.value.map((point) => Number(point.totalCount || 0)),
))
const dataFlowDailyRollup = computed(() => dataFlowMonitoring?.dailyRollup || {})
const dataFlowDailyRollupPoints = computed(() => (
  Array.isArray(dataFlowDailyRollup.value.points) ? dataFlowDailyRollup.value.points.slice(0, 8) : []
))
const dataFlowMonthlyRollup = computed(() => dataFlowMonitoring?.monthlyRollup || {})
const dataFlowMonthlyRollupPoints = computed(() => (
  Array.isArray(dataFlowMonthlyRollup.value.points) ? dataFlowMonthlyRollup.value.points.slice(0, 8) : []
))
const dataFlowRecentEvents = computed(() => (
  Array.isArray(dataFlowMonitoring?.recentEvents) ? dataFlowMonitoring.recentEvents.slice(0, 5) : []
))
const dataFlowRetention = computed(() => rawDataFlowRetention || {})
const dataFlowEventRetention = computed(() => dataFlowRetention.value.eventRetention || {})
const dataFlowDailyRollupRetention = computed(() => dataFlowRetention.value.dailyRollupRetention || {})
const dataFlowMonthlyRollupRetention = computed(() => dataFlowRetention.value.monthlyRollupRetention || {})
const storageBackendStatus = computed(() => rawStorageBackendStatus || {})
const dataFlowStorageStatus = computed(() => rawDataFlowStorageStatus || {})
const dataFlowRetentionEventLabel = computed(() => dataFlowRetentionPolicyLabel(dataFlowEventRetention.value))
const dataFlowRetentionRollupLabel = computed(() => dataFlowRetentionPolicyLabel(dataFlowDailyRollupRetention.value))
const dataFlowRetentionMonthlyRollupLabel = computed(() => dataFlowRetentionPolicyLabel(dataFlowMonthlyRollupRetention.value))
const dataFlowRetentionDeletedLabel = computed(() => (
  `${formatCount(dataFlowEventRetention.value.deletedCount || 0)} events / ${formatCount(dataFlowDailyRollupRetention.value.deletedCount || 0)} daily / ${formatCount(dataFlowMonthlyRollupRetention.value.deletedCount || 0)} monthly`
))
const dataFlowRetentionFailureLabel = computed(() => (
  `${formatCount(dataFlowEventRetention.value.failedRunCount || 0)} events / ${formatCount(dataFlowDailyRollupRetention.value.failedRunCount || 0)} daily / ${formatCount(dataFlowMonthlyRollupRetention.value.failedRunCount || 0)} monthly`
))
const dataFlowStorageStatusLabel = computed(() => (
  `${dataFlowStorageStatus.value.readiness || 'unknown'} / ${dataFlowStorageStatus.value.metadataMode || '-'} / ${dataFlowStorageStatus.value.repositoryHealthy ? 'healthy' : 'unhealthy'}`
))
const storageBackendStatusLabel = computed(() => (
  `${storageBackendStatus.value.readiness || 'unknown'} / ${storageBackendCapacityLabel.value} / ${formatCount(storageBackendStatus.value.objectCount || 0)} objects`
))
const storageBackendCapacityLabel = computed(() => (
  storageBackendStatus.value.directStorageMetricsEnabled
    ? `${formatBytes(storageBackendStatus.value.usedBytes || 0)} used from direct metrics`
    : storageBackendStatus.value.capacitySource === 'storage_backend_telemetry_evidence'
      ? `${formatBytes(storageBackendStatus.value.usedBytes || 0)} used from telemetry evidence`
      : `${formatBytes(storageBackendStatus.value.usedBytes || 0)} metadata used`
))
const dataFlowStorageRowsLabel = computed(() => (
  `${formatCount(dataFlowStorageStatus.value.eventRowCount || 0)} events / ${formatCount(dataFlowStorageStatus.value.dailyRollupRowCount || 0)} daily / ${formatCount(dataFlowStorageStatus.value.monthlyRollupRowCount || 0)} monthly`
))
const dataFlowStorageWindowLabel = computed(() => (
  `${formatCount(dataFlowStorageStatus.value.summaryEventScanLimit || 0)} scan / ${dataFlowStorageStatus.value.dailyRollupWindowLimitDays || '-'}d / ${dataFlowStorageStatus.value.monthlyRollupWindowLimitMonths || '-'}mo / ${dataFlowStorageStatus.value.partitionedOrTimeSeriesStoreEnabled ? 'partitioned' : 'aggregate store'}`
))

function dataFlowRetentionPolicyLabel(policy = {}) {
  if (!policy.enabled) {
    return 'Off'
  }
  const days = Number(policy.retentionDays || 0)
  const batch = Number(policy.batchSize || 0)
  const jobState = policy.jobAvailable ? 'ready' : 'job missing'
  return `${days || '-'}d / ${formatCount(batch)} batch / ${jobState}`
}

function dataFlowTrendWidth(point) {
  const totalCount = Math.max(0, Number(point?.totalCount || 0))
  if (totalCount === 0) {
    return '4%'
  }
  return `${Math.max(4, Math.round((totalCount / dataFlowTrendMaxCount.value) * 100))}%`
}
const dataFlowTrafficLabel = computed(() => (
  `${formatBytes(dataFlowTraffic.value.uploadedBytes || 0)} up / ${formatBytes(dataFlowTraffic.value.downloadedBytes || 0)} down / ${formatBytes(dataFlowTraffic.value.copiedBytes || 0)} copy`
))
const dataFlowOperationLabel = computed(() => (
  `${formatCount(dataFlowOperations.value.uploadCount || 0)} uploads / ${formatCount(dataFlowOperations.value.downloadCount || 0)} downloads / ${formatCount(dataFlowOperations.value.copyCount || 0)} copies / ${formatCount(dataFlowOperations.value.failureCount || 0)} failed / ${formatCount(dataFlowOperations.value.cancelCount || 0)} cancelled`
))
const dataFlowStatusLabel = computed(() => (
  Number(dataFlowOperations.value.failureCount || 0) > 0 || Number(dataFlowOperations.value.cancelCount || 0) > 0 ? 'CHECK' : 'CLEAR'
))
const dataFlowStatusClass = computed(() => (
  dataFlowStatusLabel.value === 'CHECK' ? 'mock' : 'up'
))

const storageExpansionHasSummary = computed(() => (
  Number(storageExpansionSummary.requestCount || 0) > 0
  || Number(storageExpansionSummary.executionCount || 0) > 0
  || Boolean(storageExpansionSummary.latestRequest)
))

const storageExpansionRequestCount = computed(() => (
  storageExpansionHasSummary.value ? Number(storageExpansionSummary.requestCount || 0) : storageExpansionRequests.value.length
))

const storageExpansionOpenRequestCount = computed(() => (
  storageExpansionHasSummary.value
    ? Number(storageExpansionSummary.openRequestCount || 0)
    : storageExpansionRequests.value.filter((request) => (
      request.status === 'PLANNED' || request.status === 'APPROVED'
    )).length
))

const storageExpansionExecutionCount = computed(() => (
  storageExpansionHasSummary.value ? Number(storageExpansionSummary.executionCount || 0) : storageExpansionExecutions.value.length
))

const dashboardOperationsOpen = ref(false)
const readinessDetailsOpen = ref(false)
const readinessViewModel = createDashboardReadinessViewModel(() => dashboardReadiness)
provide(DASHBOARD_READINESS_VIEW_KEY, readinessViewModel)
const {
  readinessPassedCount, readinessTotalCount, operationsReadinessItems, operationsReadinessPrimaryMessage,
  operationsEvidencePlanItem, operationsEvidenceInvocationItem, operationsInvocationUnblockPlanItem, operationsDispatchPreflightItem,
  operationsWorkflowRunIdPlanItem, operationsArtifactCollectionPlanItem, operationsReadinessArtifactImportItem, operationsReadinessFinalizeItem,
  operationsEvidenceHandoffItem, operationsHandoffPackageItem, dataFlowStoragePlanItem, dataFlowQueryRetentionBudgetItem,
  operationsReadinessConvergenceItem, kubernetesOperationsReportSyncItem, operationsReadinessSourceSummaryText, operationsReadinessPendingCategorySummaryText,
  operationsReadinessPendingRemediationSummaryText, operationsEvidencePlanSourceSummaryText, operationsEvidencePlanRemediationCoverageText, operationsEvidencePlanSummaryText,
  operationsEvidencePlanPendingCategorySummaryText, operationsEvidenceInvocationSourceSummaryText, operationsInvocationUnblockSourceSummaryText, storageExpansionFinalize,
  kubernetesHaDrReadiness, kubernetesDrFinalize, iamRbacEvidence, securityEvidence,
  secretRotationEvidence, dataFlowQueryRetentionBudget, dataFlowQueryRetentionBudgetObservedMaxSeconds, dataFlowStorageTransitionRunbook,
  storageBackendTelemetryEvidence, monitoringThresholdEvidence, minioBucketCorsVerification, hasReadinessRemediation,
  copyReadinessRemediationCommand,
} = readinessViewModel
const storageExpansionIssueExecutionCount = computed(() => (
  Number(storageExpansionSummary.failedExecutionCount || 0)
  + Number(storageExpansionSummary.timedOutExecutionCount || 0)
))

const storageExpansionOpenCapacityBytes = computed(() => (
  storageExpansionHasSummary.value
    ? Number(storageExpansionSummary.openRequestedCapacityBytes || 0)
    : storageExpansionRequests.value
      .filter((request) => request.status === 'PLANNED' || request.status === 'APPROVED')
      .reduce((total, request) => total + Number(request.requestedCapacityBytes || 0), 0)
))

const latestStorageExpansionRequests = computed(() => {
  if (storageExpansionRequests.value.length > 0) return storageExpansionRequests.value.slice(0, 3)
  return storageExpansionSummary.latestRequest ? [storageExpansionSummary.latestRequest] : []
})

const recentStorageExpansionExecutions = computed(() => {
  if (Array.isArray(storageExpansionSummary.recentExecutions) && storageExpansionSummary.recentExecutions.length > 0) {
    return storageExpansionSummary.recentExecutions.slice(0, 5)
  }
  return storageExpansionExecutions.value.slice(0, 5)
})

function categoryRank(category) {
  const index = dashboardWidgetCategoryOrder.indexOf(category)
  return index === -1 ? dashboardWidgetCategoryOrder.length : index
}

function dashboardWidgetCategoryLabel(category) {
  return dashboardWidgetCategoryLabels[category] || category
}

function categoryTestId(category) {
  return String(category || 'custom').toLowerCase().replace(/[^a-z0-9-]+/g, '-')
}

function storageExpansionStatusCount(status) {
  if (storageExpansionHasSummary.value) {
    if (status === 'APPLIED') return Number(storageExpansionSummary.appliedRequestCount || 0)
    if (status === 'REJECTED') return Number(storageExpansionSummary.rejectedRequestCount || 0)
  }
  return storageExpansionRequests.value.filter((request) => request.status === status).length
}
</script>
