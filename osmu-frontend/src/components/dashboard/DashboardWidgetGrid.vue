<template>
  <section
    v-if="!dashboardLoading && visibleDashboardWidgetSections.length === 0"
    class="empty-state-panel dashboard-empty-state"
    data-testid="dashboard-empty-state"
  >
    <div class="empty-state-body">
      <strong>{{ t('dashboard.emptyTitle') }}</strong>
      <small>{{ t('dashboard.emptyDesc') }}</small>
    </div>
  </section>

  <section v-else class="dashboard-widget-sections" data-testid="dashboard-widget-sections">
    <section
      v-for="section in visibleDashboardWidgetSections"
      :key="section.id"
      class="dashboard-widget-section"
      :data-testid="`dashboard-widget-section-${section.id}`"
    >
      <div class="dashboard-widget-section-head">
        <h3>{{ dashboardWidgetSectionLabel(section.id) }}</h3>
        <span v-if="dashboardEditMode" class="section-actions">
          <button
            data-testid="dashboard-widget-section-toggle-button"
            type="button"
            class="ghost"
            :disabled="dashboardLayoutPending"
            @click="$emit('toggle-dashboard-section', section.id)"
          >
            {{ section.collapsed ? t('dashboard.show') : t('dashboard.hide') }}
          </button>
          <button
            data-testid="dashboard-widget-section-move-up-button"
            type="button"
            class="ghost"
            :disabled="dashboardLayoutPending || section.index === 0"
            @click="$emit('move-dashboard-widget-section', section.id, -1)"
          >
            {{ t('dashboard.up') }}
          </button>
          <button
            data-testid="dashboard-widget-section-move-down-button"
            type="button"
            class="ghost"
            :disabled="dashboardLayoutPending || section.index === visibleDashboardWidgetSections.length - 1"
            @click="$emit('move-dashboard-widget-section', section.id, 1)"
          >
            {{ t('dashboard.down') }}
          </button>
        </span>
      </div>
      <p
        v-if="section.collapsed"
        class="dashboard-widget-section-collapsed"
        :data-testid="`dashboard-widget-section-collapsed-${section.id}`"
      >
        {{ t('dashboard.sectionHidden') }}
      </p>
      <div v-else class="metrics-grid dashboard-widget-grid" data-testid="metrics-grid">
        <article
          v-for="widget in section.widgets"
          :key="widget.id"
          :id="`dashboard-widget-${widget.id}`"
          :class="['metric', 'dashboard-widget', `widget-${widget.id}`, `dashboard-widget-${widget.size || 'normal'}`, `dashboard-widget-tone-${dashboardWidgetTone(widget)}`]"
          :data-testid="`dashboard-widget-${widget.id}`"
        >
          <span>{{ dashboardWidgetTitle(widget.id) }}</span>
          <template v-if="widget.id === 'capacity'">
            <strong>{{ usagePercent }}%</strong>
            <div class="widget-capacity-track" aria-hidden="true">
              <span
                class="widget-capacity-fill"
                :style="{ width: `${Math.min(100, Math.max(usage.usedBytes > 0 ? 3 : 0, usagePercent))}%` }"
              ></span>
            </div>
            <small>{{ formatBytes(usage.usedBytes) }} / {{ formatBytes(usage.totalQuotaBytes) }}</small>
          </template>
          <template v-else-if="widget.id === 'remaining'">
            <strong>{{ formatBytes(usage.remainingBytes) }}</strong>
            <small>Based on assigned quota</small>
          </template>
          <template v-else-if="widget.id === 'buckets'">
            <strong>{{ usage.bucketCount }}</strong>
            <small>{{ selectedBucket || 'No bucket selected' }}</small>
          </template>
          <template v-else-if="widget.id === 'objects'">
            <strong>{{ usage.objectCount }}</strong>
            <small>{{ objectViewMode === 'trash' ? 'Viewing trash' : 'Viewing active files' }}</small>
          </template>
          <template v-else-if="widget.id === 'health'">
            <strong>{{ health.backend }}</strong>
            <small>Storage {{ health.storage }} / DB {{ health.database }}</small>
            <small v-if="storageBackendStatus.mode" data-testid="dashboard-storage-backend-status">{{ storageBackendStatusLabel }}</small>
          </template>
          <template v-else-if="widget.id === 'runtime'">
            <strong>{{ runtimeReadinessLabel }}</strong>
            <small>{{ health.metadataEngine }} metadata / {{ health.storageEngine }} object / {{ health.accessKeyProvisioner }} keys</small>
          </template>
          <template v-else-if="widget.id === 'readiness'">
            <strong>{{ dashboardReadiness.status }}</strong>
            <small>{{ dashboardReadiness.blockerCount }} blockers / {{ dashboardReadiness.warningCount }} warnings</small>
          </template>
          <template v-else-if="widget.id === 'backup'">
            <strong>{{ backupStatus.status }}</strong>
            <small>{{ backupStatus.metadataStore }} / {{ backupStatus.objectStore }}</small>
          </template>
          <template v-else-if="widget.id === 'io'">
            <strong>{{ uploadState.active ? `${uploadState.percent}%` : formatBytes(dataFlowTraffic.totalBytes || uploadState.loadedBytes) }}</strong>
            <small>{{ uploadState.message || dataFlowTrafficLabel }}</small>
            <small data-testid="dashboard-data-flow-ops">{{ dataFlowOperationLabel }}</small>
          </template>
          <template v-else-if="widget.id === 'requests'">
            <strong>{{ auditLogs.length }}</strong>
            <small>{{ auditNextCursor ? 'More logs available' : 'Latest audit logs' }}</small>
          </template>
          <template v-else-if="widget.id === 'sharing'">
            <strong>{{ objectShareAnalytics.activeLinks }}</strong>
            <small>{{ objectShareAnalytics.totalLinks }} total / {{ objectShareAnalytics.totalDownloads }} downloads</small>
          </template>
          <template v-else-if="widget.id === 'quota'">
            <strong>{{ dashboardQuota.warningPolicyCount + dashboardQuota.exhaustedPolicyCount }}</strong>
            <small>{{ dashboardQuota.policyCount }} policies / {{ dashboardQuota.exhaustedPolicyCount }} exhausted</small>
          </template>
          <template v-else-if="widget.id === 'access-keys'">
            <strong>{{ accessKeySummary.activeCount }}</strong>
            <small data-testid="dashboard-access-key-total">{{ accessKeySummary.totalCount }} total / {{ health.accessKeyProvisioner }} provisioner</small>
            <small data-testid="dashboard-access-key-risk">{{ accessKeySummary.expiredCount }} expired / {{ accessKeySummary.expiringSoonCount }} expiring / {{ accessKeySummary.unusedCount }} unused</small>
          </template>
          <template v-else-if="widget.id === 'identity'">
            <strong>{{ users.length }}{{ usersNextCursor ? '+' : '' }} / {{ organizations.length }}</strong>
            <small>users / organizations</small>
          </template>
          <template v-else-if="widget.id === 'lifecycle'">
            <strong>{{ lifecycleRuleConflicts.conflictCount || 0 }}</strong>
            <small>{{ lifecycleRules.length }}{{ lifecycleRulesNextCursor ? '+' : '' }} rules / {{ lifecycleRuleConflicts.ruleCount || 0 }} checked</small>
          </template>
          <template v-else-if="widget.id === 'selected'">
            <strong>{{ selectedBucket || '-' }}</strong>
            <small>{{ nextActionLabel }}</small>
          </template>
          <template v-else-if="widget.id === 'retention'">
            <strong>{{ retentionPolicy.enabled ? 'ON' : 'OFF' }}</strong>
            <small>{{ retentionPolicy.retentionDays || '-' }} days retention</small>
          </template>
          <template v-else-if="widget.id === 'execution-retention'">
            <strong>{{ formatCount(executionLogRetention.pendingOutputCount) }}</strong>
            <small>{{ executionLogRetention.enabled ? `${executionLogRetention.retentionDays || '-'}d retention` : 'disabled' }}</small>
          </template>
          <template v-else-if="widget.id === 'storage-expansion'">
            <strong>{{ formatCount(storageExpansionOpenRequestCount) }}</strong>
            <small>{{ formatCount(storageExpansionRequestCount) }} requests / {{ formatCount(storageExpansionExecutionCount) }} executions</small>
          </template>
        </article>
      </div>
    </section>
  </section>
</template>

<script setup>
import { useI18n } from '../../utils/i18n.js'

const { t } = useI18n()

defineProps({
  dashboardLoading: { type: Boolean, required: true },
  visibleDashboardWidgetSections: { type: Array, required: true },
  dashboardEditMode: { type: Boolean, required: true },
  dashboardLayoutPending: { type: Boolean, required: true },
  dashboardWidgetSectionLabel: { type: Function, required: true },
  dashboardWidgetTone: { type: Function, required: true },
  dashboardWidgetTitle: { type: Function, required: true },
  usagePercent: { type: Number, required: true },
  usage: { type: Object, required: true },
  selectedBucket: { type: String, required: true },
  objectViewMode: { type: String, required: true },
  health: { type: Object, required: true },
  storageBackendStatus: { type: Object, required: true },
  storageBackendStatusLabel: { type: String, required: true },
  runtimeReadinessLabel: { type: String, required: true },
  dashboardReadiness: { type: Object, required: true },
  backupStatus: { type: Object, required: true },
  uploadState: { type: Object, required: true },
  dataFlowTraffic: { type: Object, required: true },
  dataFlowTrafficLabel: { type: String, required: true },
  dataFlowOperationLabel: { type: String, required: true },
  auditLogs: { type: Array, required: true },
  auditNextCursor: { type: String, required: true },
  objectShareAnalytics: { type: Object, required: true },
  dashboardQuota: { type: Object, required: true },
  accessKeySummary: { type: Object, required: true },
  users: { type: Array, required: true },
  usersNextCursor: { type: String, default: '' },
  organizations: { type: Array, required: true },
  lifecycleRuleConflicts: { type: Object, required: true },
  lifecycleRules: { type: Array, required: true },
  lifecycleRulesNextCursor: { type: String, default: '' },
  nextActionLabel: { type: String, required: true },
  retentionPolicy: { type: Object, required: true },
  executionLogRetention: { type: Object, required: true },
  storageExpansionOpenRequestCount: { type: Number, required: true },
  storageExpansionRequestCount: { type: Number, required: true },
  storageExpansionExecutionCount: { type: Number, required: true },
  formatBytes: { type: Function, required: true },
  formatCount: { type: Function, required: true },
})

defineEmits(['toggle-dashboard-section', 'move-dashboard-widget-section'])
</script>
