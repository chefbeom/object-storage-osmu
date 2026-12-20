<template>
    <article v-if="isAdmin" id="data-flow-monitoring-panel" class="panel data-flow-panel" data-testid="data-flow-monitoring-panel">
      <div class="panel-head">
        <div>
          <p class="eyebrow">Data Flow Monitoring</p>
          <h3>Data Flow Monitoring</h3>
        </div>
        <span :class="['status-pill', dataFlowStatusClass]">{{ dataFlowStatusLabel }}</span>
      </div>
      <form class="data-flow-filter-form" data-testid="data-flow-filter-form" @submit.prevent="loadDataFlowMonitoring()">
        <label>
          <span>From</span>
          <input
            data-testid="data-flow-filter-from"
            type="datetime-local"
            :value="dataFlowFilter.from"
            @input="updateDataFlowFilter('from', $event.target.value)"
          />
        </label>
        <label>
          <span>To</span>
          <input
            data-testid="data-flow-filter-to"
            type="datetime-local"
            :value="dataFlowFilter.to"
            @input="updateDataFlowFilter('to', $event.target.value)"
          />
        </label>
        <label>
          <span>Bucket</span>
          <input
            data-testid="data-flow-filter-bucket"
            type="text"
            :value="dataFlowFilter.bucketName"
            placeholder="bucket"
            @input="updateDataFlowFilter('bucketName', $event.target.value)"
          />
        </label>
        <label>
          <span>Actor</span>
          <input
            data-testid="data-flow-filter-actor"
            type="text"
            :value="dataFlowFilter.actorId"
            placeholder="loginId"
            @input="updateDataFlowFilter('actorId', $event.target.value)"
          />
        </label>
        <label>
          <span>Source</span>
          <select
            data-testid="data-flow-filter-source"
            :value="dataFlowFilter.source"
            @change="updateDataFlowFilter('source', $event.target.value)"
          >
            <option value="">All</option>
            <option value="rest">REST</option>
            <option value="s3">S3</option>
            <option value="s3-copy">S3 Copy</option>
          </select>
        </label>
        <label>
          <span>Operation</span>
          <select
            data-testid="data-flow-filter-operation"
            :value="dataFlowFilter.operation"
            @change="updateDataFlowFilter('operation', $event.target.value)"
          >
            <option value="">All</option>
            <option value="upload">Upload</option>
            <option value="download">Download</option>
            <option value="copy">Copy</option>
            <option value="list">List</option>
            <option value="delete">Delete</option>
          </select>
        </label>
        <label>
          <span>Status</span>
          <select
            data-testid="data-flow-filter-status"
            :value="dataFlowFilter.status"
            @change="updateDataFlowFilter('status', $event.target.value)"
          >
            <option value="">All</option>
            <option value="SUCCESS">Success</option>
            <option value="FAILED">Failed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </label>
        <label>
          <span>Limit</span>
          <input
            data-testid="data-flow-filter-limit"
            type="number"
            min="1"
            max="500"
            :value="dataFlowFilter.limit"
            @input="updateDataFlowFilter('limit', Number($event.target.value || 50))"
          />
        </label>
        <label>
          <span>Months</span>
          <input
            data-testid="data-flow-filter-months"
            type="number"
            min="1"
            max="60"
            :value="dataFlowFilter.months"
            @input="updateDataFlowFilter('months', Number($event.target.value || 12))"
          />
        </label>
        <label>
          <span>Monthly Source</span>
          <select
            data-testid="data-flow-filter-monthly-materialized"
            :value="dataFlowFilter.monthlyMaterialized ? 'true' : 'false'"
            @change="updateDataFlowFilter('monthlyMaterialized', $event.target.value === 'true')"
          >
            <option value="false">Live</option>
            <option value="true">Store</option>
          </select>
        </label>
        <div class="data-flow-filter-actions">
          <button data-testid="data-flow-refresh-button" type="submit" class="ghost">Refresh</button>
          <button data-testid="data-flow-export-button" type="button" class="ghost" @click="handleExportDataFlowCsv()">CSV</button>
          <button data-testid="data-flow-daily-rollup-export-button" type="button" class="ghost" @click="handleExportDataFlowDailyRollupCsv()">Rollup CSV</button>
          <button data-testid="data-flow-daily-rollup-materialize-button" type="button" class="ghost" @click="handleMaterializeDataFlowDailyRollup()">Refresh Store</button>
          <button data-testid="data-flow-daily-rollup-materialized-load-button" type="button" class="ghost" @click="handleLoadMaterializedDataFlowDailyRollup()">Load Store</button>
          <button data-testid="data-flow-daily-rollup-materialized-export-button" type="button" class="ghost" @click="handleExportMaterializedDataFlowDailyRollupCsv()">Store CSV</button>
          <button data-testid="data-flow-monthly-rollup-load-button" type="button" class="ghost" @click="handleLoadDataFlowMonthlyRollup()">Monthly</button>
          <button data-testid="data-flow-monthly-rollup-export-button" type="button" class="ghost" @click="handleExportDataFlowMonthlyRollupCsv()">Monthly CSV</button>
          <button data-testid="data-flow-monthly-rollup-materialize-button" type="button" class="ghost" @click="handleMaterializeDataFlowMonthlyRollup()">Monthly Store</button>
          <button data-testid="data-flow-monthly-rollup-materialized-load-button" type="button" class="ghost" @click="handleLoadMaterializedDataFlowMonthlyRollup()">Load Monthly Store</button>
          <button data-testid="data-flow-monthly-rollup-materialized-export-button" type="button" class="ghost" @click="handleExportMaterializedDataFlowMonthlyRollupCsv()">Monthly Store CSV</button>
          <button data-testid="data-flow-reset-button" type="button" class="ghost" @click="handleResetDataFlowFilter()">Reset</button>
        </div>
      </form>
      <dl class="status-dl compact data-flow-retention-strip" data-testid="data-flow-retention-panel">
        <div>
          <dt>Event Retention</dt>
          <dd data-testid="data-flow-retention-event-days">{{ dataFlowRetentionEventLabel }}</dd>
        </div>
        <div>
          <dt>Daily Rollup</dt>
          <dd data-testid="data-flow-retention-rollup-days">{{ dataFlowRetentionRollupLabel }}</dd>
        </div>
        <div>
          <dt>Monthly Rollup</dt>
          <dd data-testid="data-flow-retention-monthly-rollup-days">{{ dataFlowRetentionMonthlyRollupLabel }}</dd>
        </div>
        <div>
          <dt>Deleted</dt>
          <dd data-testid="data-flow-retention-deleted">{{ dataFlowRetentionDeletedLabel }}</dd>
        </div>
        <div>
          <dt>Failed Runs</dt>
          <dd data-testid="data-flow-retention-failed">{{ dataFlowRetentionFailureLabel }}</dd>
        </div>
        <div class="data-flow-retention-actions">
          <dt>Retention</dt>
          <dd>
            <button data-testid="data-flow-retention-refresh-button" type="button" class="ghost" @click="loadDataFlowRetention()">Refresh</button>
            <button data-testid="data-flow-retention-run-button" type="button" class="ghost" @click="handleRunDataFlowRetention()">Run</button>
          </dd>
        </div>
      </dl>
      <dl class="status-dl compact data-flow-storage-strip" data-testid="data-flow-storage-panel">
        <div>
          <dt>Storage</dt>
          <dd data-testid="data-flow-storage-status">{{ dataFlowStorageStatusLabel }}</dd>
        </div>
        <div>
          <dt>Rows</dt>
          <dd data-testid="data-flow-storage-rows">{{ dataFlowStorageRowsLabel }}</dd>
        </div>
        <div>
          <dt>Window</dt>
          <dd data-testid="data-flow-storage-window">{{ dataFlowStorageWindowLabel }}</dd>
        </div>
      </dl>
      <dl class="status-dl compact">
        <div>
          <dt>Total Traffic</dt>
          <dd data-testid="data-flow-total-bytes">{{ formatBytes(dataFlowTraffic.totalBytes || 0) }}</dd>
        </div>
        <div>
          <dt>Upload / Download / Copy</dt>
          <dd>{{ formatBytes(dataFlowTraffic.uploadedBytes || 0) }} / {{ formatBytes(dataFlowTraffic.downloadedBytes || 0) }} / {{ formatBytes(dataFlowTraffic.copiedBytes || 0) }}</dd>
        </div>
        <div>
          <dt>Operations</dt>
          <dd>{{ formatCount(dataFlowOperations.totalCount || 0) }}</dd>
        </div>
        <div>
          <dt>Failed / Cancelled</dt>
          <dd data-testid="data-flow-failed-cancelled">{{ formatCount(dataFlowOperations.failureCount || 0) }} / {{ formatCount(dataFlowOperations.cancelCount || 0) }}</dd>
        </div>
      </dl>
      <div class="data-flow-trend" data-testid="data-flow-trend-chart">
        <div v-if="dataFlowTrendPoints.length === 0" class="data-flow-trend-empty">
          <strong>No trend data yet</strong>
          <small>source and operation buckets will appear here</small>
        </div>
        <div
          v-for="point in dataFlowTrendPoints"
          :key="`${point.bucketStartAt}-${point.source}-${point.operation}`"
          class="data-flow-trend-row"
        >
          <span class="data-flow-trend-label">
            <strong>{{ point.operation || 'unknown' }}</strong>
            <small>{{ point.source || 'unknown' }} / {{ formatDateTime(point.bucketStartAt) || '-' }}</small>
          </span>
          <span class="data-flow-trend-meter" aria-hidden="true">
            <span :style="{ width: dataFlowTrendWidth(point) }"></span>
          </span>
          <b>{{ formatCount(point.totalCount || 0) }}</b>
          <small>{{ formatCount(point.failureCount || 0) }} fail / {{ formatCount(point.cancelCount || 0) }} cancel / {{ formatBytes(point.bytes || 0) }}</small>
        </div>
      </div>
      <ul class="compact-list" data-testid="data-flow-daily-rollup">
        <li v-if="dataFlowDailyRollupPoints.length === 0">
          <span>
            <strong>No daily rollup yet</strong>
            <small>daily bucket/source/operation aggregates will appear here</small>
          </span>
        </li>
        <li v-for="point in dataFlowDailyRollupPoints" :key="`${point.day}-${point.bucketName}-${point.source}-${point.operation}`" data-testid="data-flow-daily-rollup-row">
          <span>
            <strong>{{ point.day || '-' }} / {{ point.bucketName || 'unknown' }}</strong>
            <small>{{ point.source || 'unknown' }} / {{ point.operation || 'unknown' }} / {{ formatCount(point.successCount || 0) }} ok / {{ formatCount(point.failureCount || 0) }} fail / {{ formatCount(point.cancelCount || 0) }} cancel</small>
          </span>
          <b data-testid="data-flow-daily-rollup-bytes">{{ formatBytes(point.totalBytes || 0) }}</b>
        </li>
      </ul>
      <ul class="compact-list" data-testid="data-flow-monthly-rollup">
        <li v-if="dataFlowMonthlyRollupPoints.length === 0">
          <span>
            <strong>No monthly rollup yet</strong>
            <small>monthly bucket/source/operation aggregates will appear here</small>
          </span>
        </li>
        <li v-for="point in dataFlowMonthlyRollupPoints" :key="`${point.month}-${point.bucketName}-${point.source}-${point.operation}`" data-testid="data-flow-monthly-rollup-row">
          <span>
            <strong>{{ point.month || '-' }} / {{ point.bucketName || 'unknown' }}</strong>
            <small>{{ point.source || 'unknown' }} / {{ point.operation || 'unknown' }} / {{ formatCount(point.successCount || 0) }} ok / {{ formatCount(point.failureCount || 0) }} fail / {{ formatCount(point.cancelCount || 0) }} cancel</small>
          </span>
          <b data-testid="data-flow-monthly-rollup-bytes">{{ formatBytes(point.totalBytes || 0) }}</b>
        </li>
      </ul>
      <ul class="compact-list" data-testid="data-flow-top-buckets">
        <li v-if="dataFlowTopBuckets.length === 0">
          <span>
            <strong>No bucket traffic yet</strong>
            <small>uploads, downloads, and copies will appear here</small>
          </span>
        </li>
        <li v-for="bucket in dataFlowTopBuckets" :key="bucket.bucketName">
          <span>
            <strong>{{ bucket.bucketName }}</strong>
            <small>{{ formatBytes(bucket.totalBytes || 0) }} / {{ formatCount(bucket.uploadCount || 0) }} uploads / {{ formatCount(bucket.downloadCount || 0) }} downloads / {{ formatCount(bucket.copyCount || 0) }} copies / {{ formatCount(bucket.listCount || 0) }} lists</small>
          </span>
          <b>{{ formatDateTime(bucket.lastEventAt) || '-' }}</b>
        </li>
      </ul>
      <ul class="compact-list" data-testid="data-flow-recent-events">
        <li v-if="dataFlowRecentEvents.length === 0">
          <span>
            <strong>No recent data flow events</strong>
            <small>object upload, download, cancel, and failure events are monitored</small>
          </span>
        </li>
        <li v-for="event in dataFlowRecentEvents" :key="`${event.createdAt}-${event.eventType}-${event.bucketName}-${event.objectKey}`">
          <span>
            <strong>{{ event.eventType }} / {{ event.status }}</strong>
            <small>{{ event.bucketName }}{{ event.objectKey ? `/${event.objectKey}` : '' }} / {{ formatBytes(event.sizeBytes || 0) }} / {{ event.source || '-' }}</small>
          </span>
          <b>{{ formatDateTime(event.createdAt) || '-' }}</b>
        </li>
      </ul>
    </article>
</template>

<script setup>
import { computed, inject } from 'vue'
import { DASHBOARD_WORKSPACE_KEY } from '../../composables/workspaceKeys.js'
import { formatBytes, formatCount, formatDateTime, statusClass } from '../../utils/formatters.js'

const {
  isAdmin, dataFlowMonitoring, dataFlowRetention: rawDataFlowRetention,
  dataFlowStorageStatus: rawDataFlowStorageStatus, dataFlowFilter,
  loadDataFlowMonitoring, loadDataFlowRetention,
  handleExportDataFlowCsv, handleExportDataFlowDailyRollupCsv,
  handleMaterializeDataFlowDailyRollup, handleLoadMaterializedDataFlowDailyRollup,
  handleExportMaterializedDataFlowDailyRollupCsv, handleLoadDataFlowMonthlyRollup,
  handleExportDataFlowMonthlyRollupCsv, handleMaterializeDataFlowMonthlyRollup,
  handleLoadMaterializedDataFlowMonthlyRollup, handleExportMaterializedDataFlowMonthlyRollupCsv,
  handleRunDataFlowRetention, updateDataFlowFilter, handleResetDataFlowFilter,
} = inject(DASHBOARD_WORKSPACE_KEY)

const dataFlowTraffic = computed(() => dataFlowMonitoring?.traffic || {})
const dataFlowOperations = computed(() => dataFlowMonitoring?.operations || {})
const dataFlowTopBuckets = computed(() => Array.isArray(dataFlowMonitoring?.topBuckets) ? dataFlowMonitoring.topBuckets.slice(0, 5) : [])
const dataFlowTrendPoints = computed(() => Array.isArray(dataFlowMonitoring?.trendPoints) ? dataFlowMonitoring.trendPoints.slice(0, 8) : [])
const dataFlowTrendMaxCount = computed(() => Math.max(1, ...dataFlowTrendPoints.value.map((point) => Number(point.totalCount || 0))))
const dataFlowDailyRollup = computed(() => dataFlowMonitoring?.dailyRollup || {})
const dataFlowDailyRollupPoints = computed(() => Array.isArray(dataFlowDailyRollup.value.points) ? dataFlowDailyupPointsOrEmpty(dataFlowDailyRollup.value.points) : [])
const dataFlowMonthlyRollup = computed(() => dataFlowMonitoring?.monthlyRollup || {})
const dataFlowMonthlyRollupPoints = computed(() => Array.isArray(dataFlowMonthlyRollup.value.points) ? dataFlowMonthlyRollup.value.points.slice(0, 8) : [])
const dataFlowRecentEvents = computed(() => Array.isArray(dataFlowMonitoring?.recentEvents) ? dataFlowMonitoring.recentEvents.slice(0, 5) : [])
const dataFlowRetention = computed(() => rawDataFlowRetention || {})
const dataFlowEventRetention = computed(() => dataFlowRetention.value.eventRetention || {})
const dataFlowDailyRollupRetention = computed(() => dataFlowRetention.value.dailyRollupRetention || {})
const dataFlowMonthlyRollupRetention = computed(() => dataFlowRetention.value.monthlyRollupRetention || {})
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
const dataFlowStorageRowsLabel = computed(() => (
  `${formatCount(dataFlowStorageStatus.value.eventRowCount || 0)} events / ${formatCount(dataFlowStorageStatus.value.dailyRollupRowCount || 0)} daily / ${formatCount(dataFlowStorageStatus.value.monthlyRollupRowCount || 0)} monthly`
))
const dataFlowStorageWindowLabel = computed(() => (
  `${formatCount(dataFlowStorageStatus.value.summaryEventScanLimit || 0)} scan / ${dataFlowStorageStatus.value.dailyRollupWindowLimitDays || '-'}d / ${dataFlowStorageStatus.value.monthlyRollupWindowLimitMonths || '-'}mo / ${dataFlowStorageStatus.value.partitionedOrTimeSeriesStoreEnabled ? 'partitioned' : 'aggregate store'}`
))
const dataFlowStatusLabel = computed(() => (
  Number(dataFlowOperations.value.failureCount || 0) > 0 || Number(dataFlowOperations.value.cancelCount || 0) > 0 ? 'CHECK' : 'CLEAR'
))
const dataFlowStatusClass = computed(() => (dataFlowStatusLabel.value === 'CHECK' ? 'mock' : 'up'))

function dataFlowTrendWidth(point) {
  const totalCount = Math.max(0, Number(point?.totalCount || 0))
  if (totalCount === 0) {
    return '4%'
  }
  return `${Math.max(4, Math.round((totalCount / dataFlowTrendMaxCount.value) * 100))}%`
}

function dataFlowDailyupPointsOrEmpty(points) {
  return points.slice(0, 8)
}

function dataFlowRetentionPolicyLabel(policy = {}) {
  const state = policy.enabled === false ? 'disabled' : 'enabled'
  return `${state} / ${policy.retentionDays || 0}d / ${policy.intervalSeconds || 0}s`
}
</script>
