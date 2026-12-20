<template>
    <div class="compact-metrics chargeback-alert-metrics" data-testid="chargeback-alert-metrics">
      <div>
        <span>Alerts</span>
        <b data-testid="chargeback-alert-count">{{ formatCount(alerts.alertCount) }}</b>
      </div>
      <div>
        <span>Warning</span>
        <b data-testid="chargeback-warning-count">{{ formatCount(alerts.warningCount) }}</b>
      </div>
      <div>
        <span>Critical</span>
        <b data-testid="chargeback-critical-count">{{ formatCount(alerts.criticalCount) }}</b>
      </div>
    </div>

    <ul class="compact-list chargeback-alert-list" data-testid="chargeback-alert-list">
      <li v-for="alert in alertOrganizations" :key="alert.organizationId" data-testid="chargeback-alert-row">
        <span class="list-main">
          <b>{{ alert.organizationName }}</b>
          <small>{{ formatMoney(alert.estimatedTotalCost, alerts.currency) }} / warn {{ formatMoney(alert.warningAmount, alerts.currency) }} / critical {{ formatMoney(alert.criticalAmount, alerts.currency) }}</small>
        </span>
        <strong :class="['status-pill', alert.severity === 'CRITICAL' ? 'down' : 'mock']">{{ alert.severity }}</strong>
      </li>
      <li v-if="alertOrganizations.length === 0" class="empty">No chargeback threshold alerts.</li>
    </ul>

    <div class="compact-metrics chargeback-notification-metrics" data-testid="chargeback-notification-metrics">
      <div>
        <span>Notify preview</span>
        <b data-testid="chargeback-notification-count">{{ formatCount(notificationPreview.notificationCount) }}</b>
      </div>
      <div>
        <span>Channel</span>
        <b data-testid="chargeback-notification-channel">{{ notificationPreview.channel || '-' }}</b>
      </div>
      <div>
        <span>Delivery</span>
        <b data-testid="chargeback-notification-mode">{{ notificationPreview.externalDeliveryEnabled ? 'Enabled' : 'Preview' }}</b>
      </div>
    </div>

    <ul class="compact-list chargeback-notification-list" data-testid="chargeback-notification-list">
      <li v-for="notification in notificationRows" :key="notification.organizationId" data-testid="chargeback-notification-row">
        <span class="list-main">
          <b>{{ notification.subject }}</b>
          <small>{{ notification.message }}</small>
        </span>
        <strong>{{ notification.payload?.target || notificationPreview.target || '-' }}</strong>
      </li>
      <li v-if="notificationRows.length === 0" class="empty">No chargeback notification payloads.</li>
    </ul>

    <div class="compact-metrics chargeback-notification-outbox-metrics" data-testid="chargeback-notification-outbox-metrics">
      <div>
        <span>Outbox</span>
        <b data-testid="chargeback-notification-outbox-count">{{ formatCount(notificationOutbox.deliveryCount) }}</b>
      </div>
      <div>
        <span>Status</span>
        <b data-testid="chargeback-notification-outbox-status">{{ notificationOutboxRows[0]?.status || '-' }}</b>
      </div>
      <div>
        <span>Updated</span>
        <b data-testid="chargeback-notification-outbox-updated">{{ formatDateTime(notificationOutbox.generatedAt) || '-' }}</b>
      </div>
    </div>

    <ul class="compact-list chargeback-notification-outbox-list" data-testid="chargeback-notification-outbox-list">
      <li v-for="delivery in notificationOutboxRows" :key="delivery.id" data-testid="chargeback-notification-outbox-row">
        <span class="list-main">
          <b>{{ delivery.organizationName }}</b>
          <small>{{ delivery.subject }} / {{ delivery.channel }} -> {{ delivery.target }}</small>
          <small>{{ adapterAttemptSummary(delivery) }}</small>
        </span>
        <span v-if="isAdmin && canSendNotificationAdapter(delivery.status)" class="key-actions">
          <button
            data-testid="chargeback-notification-adapter-send-button"
            type="button"
            class="ghost"
            @click="$emit('send-chargeback-notification-adapter', { deliveryId: delivery.id })"
          >
            Send
          </button>
          <button
            data-testid="chargeback-notification-adapter-block-button"
            type="button"
            class="ghost"
            @click="$emit('record-chargeback-notification-adapter-result', { deliveryId: delivery.id, result: 'BLOCKED_CREDENTIAL' })"
          >
            Block
          </button>
        </span>
        <button
          v-else-if="isAdmin && canRetryAdapter(delivery.status)"
          data-testid="chargeback-notification-adapter-retry-button"
          type="button"
          class="ghost"
          @click="$emit('record-chargeback-notification-adapter-result', { deliveryId: delivery.id, result: 'RETRY' })"
        >
          Retry
        </button>
        <strong v-else :class="['status-pill', adapterSucceeded(delivery.status) ? 'up' : 'mock']">{{ delivery.status }}</strong>
      </li>
      <li v-if="notificationOutboxRows.length === 0" class="empty">No chargeback notification outbox records.</li>
    </ul>

    <div v-if="isAdmin" class="compact-metrics chargeback-adapter-retry-worker-metrics" data-testid="chargeback-adapter-retry-worker-metrics">
      <div>
        <span>Notification due</span>
        <b data-testid="chargeback-adapter-retry-worker-notifications">{{ formatCount(adapterRetryWorker.notificationCandidateCount) }}</b>
      </div>
      <div>
        <span>Payment due</span>
        <b data-testid="chargeback-adapter-retry-worker-payments">{{ formatCount(adapterRetryWorker.paymentCandidateCount) }}</b>
      </div>
      <div>
        <span>Updated</span>
        <b data-testid="chargeback-adapter-retry-worker-updated">{{ formatCount(adapterRetryWorker.updatedCount) }}</b>
      </div>
    </div>

    <form v-if="isAdmin" class="inline-form chargeback-adapter-retry-worker-actions" @submit.prevent="$emit('refresh-chargeback-adapter-retry-worker')">
      <button data-testid="chargeback-adapter-retry-worker-refresh-button" type="submit" class="ghost">
        Refresh worker
      </button>
      <button
        data-testid="chargeback-adapter-retry-worker-run-button"
        type="button"
        class="ghost"
        @click="$emit('run-chargeback-adapter-retry-worker')"
      >
        Run due
      </button>
    </form>

    <ul v-if="isAdmin" class="compact-list chargeback-adapter-retry-worker-list" data-testid="chargeback-adapter-retry-worker-list">
      <li v-for="item in adapterRetryWorkerItems" :key="`${item.itemType}-${item.id}`" data-testid="chargeback-adapter-retry-worker-row">
        <span class="list-main">
          <b>{{ item.itemType }} #{{ item.id }}</b>
          <small>{{ item.fromStatus || '-' }} -> {{ item.toStatus || '-' }}</small>
          <small>{{ adapterWorkerSummary(item) }}</small>
        </span>
        <strong :class="['status-pill', item.toStatus?.endsWith('_BLOCKED_CREDENTIAL') ? 'mock' : 'up']">{{ item.toStatus || '-' }}</strong>
      </li>
      <li v-if="adapterRetryWorkerItems.length === 0" class="empty">No due adapter retry candidates.</li>
    </ul>
</template>

<script setup>
import { formatDateTime } from '../../../utils/formatters.js'
import {
  adapterAttemptSummary,
  adapterSucceeded,
  adapterWorkerSummary,
  canRetryAdapter,
  canSendNotificationAdapter,
  formatChargebackCount as formatCount,
  formatChargebackMoney,
} from '../../../utils/billingFormatters.js'

const props = defineProps({
  isAdmin: { type: Boolean, required: true },
  alerts: { type: Object, required: true },
  alertOrganizations: { type: Array, required: true },
  notificationPreview: { type: Object, required: true },
  notificationRows: { type: Array, required: true },
  notificationOutbox: { type: Object, required: true },
  notificationOutboxRows: { type: Array, required: true },
  adapterRetryWorker: { type: Object, required: true },
  adapterRetryWorkerItems: { type: Array, required: true },
  fallbackCurrency: { type: String, default: "USD" },
})

defineEmits([
  'send-chargeback-notification-adapter',
  'record-chargeback-notification-adapter-result',
  'refresh-chargeback-adapter-retry-worker',
  'run-chargeback-adapter-retry-worker',
])

function formatMoney(value, currencyValue = "") {
  return formatChargebackMoney(value, currencyValue || props.alerts.currency || props.fallbackCurrency)
}
</script>
