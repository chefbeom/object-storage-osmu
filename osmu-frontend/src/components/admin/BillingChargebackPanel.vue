<template>
  <article v-if="canUseAdminTools" id="admin-billing-chargeback" class="panel billing-chargeback-panel" data-testid="billing-chargeback-panel">
    <div class="panel-head">
      <div>
        <p class="eyebrow">Billing</p>
        <h3>Chargeback Preview</h3>
      </div>
      <span class="bucket-label" data-testid="chargeback-scan-count">
        {{ formatCount(preview.scannedEventCount) }} events
      </span>
    </div>

    <form class="inline-form chargeback-form" data-testid="chargeback-filter-form" @submit.prevent="$emit('refresh-chargeback-preview')">
      <input
        data-testid="chargeback-filter-from"
        type="datetime-local"
        :value="chargebackOptions.from"
        @input="updateOption('from', $event.target.value)"
      />
      <input
        data-testid="chargeback-filter-to"
        type="datetime-local"
        :value="chargebackOptions.to"
        @input="updateOption('to', $event.target.value)"
      />
      <input
        data-testid="chargeback-currency-input"
        :value="chargebackOptions.currency"
        maxlength="12"
        placeholder="USD"
        @input="updateOption('currency', $event.target.value)"
      />
      <input
        data-testid="chargeback-storage-rate-input"
        min="0"
        step="0.000001"
        type="number"
        :value="chargebackOptions.storageGbMonthRate"
        placeholder="storage / GiB"
        @input="updateOption('storageGbMonthRate', $event.target.value)"
      />
      <input
        data-testid="chargeback-ingress-rate-input"
        min="0"
        step="0.000001"
        type="number"
        :value="chargebackOptions.ingressGbRate"
        placeholder="ingress / GiB"
        @input="updateOption('ingressGbRate', $event.target.value)"
      />
      <input
        data-testid="chargeback-egress-rate-input"
        min="0"
        step="0.000001"
        type="number"
        :value="chargebackOptions.egressGbRate"
        placeholder="egress / GiB"
        @input="updateOption('egressGbRate', $event.target.value)"
      />
      <input
        data-testid="chargeback-internal-rate-input"
        min="0"
        step="0.000001"
        type="number"
        :value="chargebackOptions.internalGbRate"
        placeholder="internal / GiB"
        @input="updateOption('internalGbRate', $event.target.value)"
      />
      <input
        data-testid="chargeback-operation-rate-input"
        min="0"
        step="0.000001"
        type="number"
        :value="chargebackOptions.operationThousandRate"
        placeholder="ops / 1K"
        @input="updateOption('operationThousandRate', $event.target.value)"
      />
      <input
        data-testid="chargeback-warning-threshold-input"
        min="0"
        step="0.000001"
        type="number"
        :value="chargebackOptions.warningAmount"
        placeholder="warning amount"
        @input="updateOption('warningAmount', $event.target.value)"
      />
      <input
        data-testid="chargeback-critical-threshold-input"
        min="0"
        step="0.000001"
        type="number"
        :value="chargebackOptions.criticalAmount"
        placeholder="critical amount"
        @input="updateOption('criticalAmount', $event.target.value)"
      />
      <input
        data-testid="chargeback-notification-channel-input"
        :value="chargebackOptions.notificationChannel"
        placeholder="notify channel"
        @input="updateOption('notificationChannel', $event.target.value)"
      />
      <input
        data-testid="chargeback-notification-target-input"
        :value="chargebackOptions.notificationTarget"
        placeholder="notify target"
        @input="updateOption('notificationTarget', $event.target.value)"
      />
      <input
        data-testid="chargeback-payment-provider-input"
        :value="chargebackOptions.paymentProvider"
        placeholder="payment provider"
        @input="updateOption('paymentProvider', $event.target.value)"
      />
      <input
        data-testid="chargeback-payment-target-input"
        :value="chargebackOptions.paymentTargetAccount"
        placeholder="payment target"
        @input="updateOption('paymentTargetAccount', $event.target.value)"
      />
      <input
        data-testid="chargeback-event-limit-input"
        min="1"
        max="50000"
        step="1"
        type="number"
        :value="chargebackOptions.eventScanLimit"
        placeholder="event limit"
        @input="updateOption('eventScanLimit', $event.target.value)"
      />
      <button data-testid="chargeback-refresh-button" type="submit">Refresh</button>
      <button data-testid="chargeback-reset-button" type="button" class="ghost" @click="$emit('reset-chargeback-options')">
        Reset
      </button>
      <button data-testid="chargeback-export-button" type="button" class="ghost" @click="$emit('export-chargeback-csv')">
        CSV
      </button>
      <button
        data-testid="chargeback-daily-rollup-export-button"
        type="button"
        class="ghost"
        @click="$emit('export-chargeback-daily-rollup-csv')"
      >
        Trend CSV
      </button>
      <button
        data-testid="chargeback-invoice-draft-export-button"
        type="button"
        class="ghost"
        @click="$emit('export-chargeback-invoice-draft-csv')"
      >
        Invoice draft
      </button>
      <button
        v-if="isAdmin"
        data-testid="chargeback-invoice-draft-save-button"
        type="button"
        class="ghost"
        @click="$emit('create-chargeback-invoice-drafts')"
      >
        Save draft
      </button>
      <button
        data-testid="chargeback-notification-queue-button"
        type="button"
        class="ghost"
        @click="$emit('queue-chargeback-alert-notifications')"
      >
        Queue notify
      </button>
      <button
        v-if="isAdmin"
        data-testid="chargeback-save-policy-button"
        type="button"
        class="ghost"
        @click="$emit('save-billing-pricing-policy')"
      >
        Save policy
      </button>
      <button
        v-if="isAdmin"
        data-testid="billing-pricing-policy-proposal-button"
        type="button"
        class="ghost"
        @click="$emit('create-billing-pricing-policy-proposal')"
      >
        Propose policy
      </button>
    </form>

    <div class="compact-metrics chargeback-metrics" data-testid="chargeback-metrics">
      <div>
        <span>Total preview</span>
        <b data-testid="chargeback-total-cost">{{ formatMoney(preview.estimatedTotalCost) }}</b>
      </div>
      <div>
        <span>Stored</span>
        <b data-testid="chargeback-total-used">{{ formatBytes(preview.usedBytes) }}</b>
      </div>
      <div>
        <span>Billable ops</span>
        <b data-testid="chargeback-total-operations">{{ formatCount(preview.billableOperationCount) }}</b>
      </div>
    </div>

    <ul class="compact-list chargeback-rate-list" data-testid="chargeback-rate-list">
      <li>
        <span class="list-main">
          <b>Traffic</b>
          <small>{{ formatBytes(preview.ingressBytes) }} in / {{ formatBytes(preview.egressBytes) }} out / {{ formatBytes(preview.internalBytes) }} internal</small>
        </span>
        <strong>{{ formatCount(preview.organizationCount) }} orgs</strong>
      </li>
      <li>
        <span class="list-main">
          <b>Rates</b>
          <small>storage {{ formatRate(rates.storageGbMonthRate) }} / ingress {{ formatRate(rates.ingressGbRate) }} / egress {{ formatRate(rates.egressGbRate) }} / internal {{ formatRate(rates.internalGbRate) }}</small>
        </span>
        <strong>{{ formatRate(rates.operationThousandRate) }} / 1K ops</strong>
      </li>
      <li>
        <span class="list-main">
          <b>Window</b>
          <small>{{ formatDateTime(preview.from) || '-' }} -> {{ formatDateTime(preview.to) || '-' }}</small>
        </span>
        <strong>{{ formatDateTime(preview.generatedAt) || '-' }}</strong>
      </li>
      <li>
        <span class="list-main">
          <b>Policy</b>
          <small>{{ formatDateTime(billingPricingPolicy.updatedAt) || '-' }} / warn {{ formatMoney(alerts.warningAmount, alerts.currency) }} / critical {{ formatMoney(alerts.criticalAmount, alerts.currency) }}</small>
        </span>
        <strong>{{ billingPricingPolicy.currency || preview.currency || chargebackOptions.currency }}</strong>
      </li>
    </ul>

    <div class="compact-metrics chargeback-daily-rollup-metrics" data-testid="chargeback-daily-rollup-metrics">
      <div>
        <span>Daily trend</span>
        <b data-testid="chargeback-daily-rollup-count">{{ formatCount(dailyRollup.pointCount) }}</b>
      </div>
      <div>
        <span>Trend total</span>
        <b data-testid="chargeback-daily-rollup-total">{{ formatMoney(dailyRollup.totalEstimatedCost, dailyRollup.currency) }}</b>
      </div>
      <div>
        <span>Source</span>
        <b data-testid="chargeback-daily-rollup-source">{{ dailyRollup.rollupSource || '-' }}</b>
      </div>
    </div>

    <ul class="compact-list chargeback-daily-rollup-list" data-testid="chargeback-daily-rollup-list">
      <li v-for="point in dailyRollupRows" :key="`${point.day}-${point.organizationId}`" data-testid="chargeback-daily-rollup-row">
        <span class="list-main">
          <b>{{ point.day }} / {{ point.organizationName }}</b>
          <small>{{ formatBytes(point.ingressBytes) }} in / {{ formatBytes(point.egressBytes) }} out / {{ formatBytes(point.internalBytes) }} internal</small>
          <small>storage {{ formatMoney(point.projectedStorageCost, dailyRollup.currency) }} / ops {{ formatCount(point.billableOperationCount) }}</small>
        </span>
        <strong>{{ formatMoney(point.estimatedTotalCost, dailyRollup.currency) }}</strong>
      </li>
      <li v-if="dailyRollupRows.length === 0" class="empty">No chargeback daily rollup points.</li>
    </ul>

    <div v-if="isAdmin" class="compact-metrics billing-pricing-policy-proposal-metrics" data-testid="billing-pricing-policy-proposal-metrics">
      <div>
        <span>Policy proposals</span>
        <b data-testid="billing-pricing-policy-proposal-count">{{ formatCount(pricingPolicyProposals.proposalCount) }}</b>
      </div>
      <div>
        <span>Status</span>
        <b data-testid="billing-pricing-policy-proposal-status">{{ pricingPolicyProposalRows[0]?.status || '-' }}</b>
      </div>
      <div>
        <span>Updated</span>
        <b data-testid="billing-pricing-policy-proposal-updated">{{ formatDateTime(pricingPolicyProposals.generatedAt) || '-' }}</b>
      </div>
    </div>

    <ul v-if="isAdmin" class="compact-list billing-pricing-policy-proposal-list" data-testid="billing-pricing-policy-proposal-list">
      <li v-for="proposal in pricingPolicyProposalRows" :key="proposal.id" data-testid="billing-pricing-policy-proposal-row">
        <span class="list-main">
          <b>{{ proposal.currency }} policy #{{ proposal.id }}</b>
          <small>
            storage {{ formatRate(proposal.storageGbMonthRate) }} / ingress {{ formatRate(proposal.ingressGbRate) }} / ops {{ formatRate(proposal.operationThousandRate) }} / warn {{ formatMoney(proposal.warningAmount, proposal.currency) }} / critical {{ formatMoney(proposal.criticalAmount, proposal.currency) }}
          </small>
          <small>{{ proposal.approvedPriceList ? 'Approved price list' : 'Internal calculation only' }} / {{ proposal.reason || '-' }}</small>
          <small v-if="proposal.commercialApprovalReference">
            {{ proposal.commercialApprovalReference }} / effective {{ formatDateTime(proposal.commercialEffectiveFrom) || '-' }}
          </small>
        </span>
        <button
          v-if="proposal.status === 'PENDING_APPROVAL'"
          data-testid="billing-pricing-policy-proposal-approve-button"
          type="button"
          class="ghost"
          @click="$emit('approve-billing-pricing-policy-proposal', proposal.id)"
        >
          Approve
        </button>
        <button
          v-else-if="proposal.status === 'APPROVED_APPLIED' && !proposal.approvedPriceList"
          data-testid="billing-pricing-policy-price-list-approve-button"
          type="button"
          class="ghost"
          @click="$emit('approve-billing-pricing-policy-proposal-price-list', proposal.id)"
        >
          Approve price list
        </button>
        <strong v-else :class="['status-pill', pricingPolicyProposalStatusClass(proposal.status)]">{{ proposal.status || '-' }}</strong>
      </li>
      <li v-if="pricingPolicyProposalRows.length === 0" class="empty">No billing pricing policy proposals.</li>
    </ul>

    <BillingAlertNotificationsSection
      :is-admin="isAdmin"
      :alerts="alerts"
      :alert-organizations="alertOrganizations"
      :notification-preview="notificationPreview"
      :notification-rows="notificationRows"
      :notification-outbox="notificationOutbox"
      :notification-outbox-rows="notificationOutboxRows"
      :adapter-retry-worker="adapterRetryWorker"
      :adapter-retry-worker-items="adapterRetryWorkerItems"
      :fallback-currency="preview.currency || chargebackOptions.currency || 'USD'"
      @send-chargeback-notification-adapter="$emit('send-chargeback-notification-adapter', $event)"
      @record-chargeback-notification-adapter-result="$emit('record-chargeback-notification-adapter-result', $event)"
      @refresh-chargeback-adapter-retry-worker="$emit('refresh-chargeback-adapter-retry-worker')"
      @run-chargeback-adapter-retry-worker="$emit('run-chargeback-adapter-retry-worker')"
    />

    <BillingInvoicesHandoffSection
      :is-admin="isAdmin"
      :invoice-drafts="invoiceDrafts"
      :invoice-draft-rows="invoiceDraftRows"
      :final-invoices="finalInvoices"
      :final-invoice-rows="finalInvoiceRows"
      :payment-handoffs="paymentHandoffs"
      :payment-handoff-rows="paymentHandoffRows"
      :payment-provider-adapter-readiness="paymentProviderAdapterReadiness"
      :payment-provider-adapter-profiles="paymentProviderAdapterProfiles"
      :chargeback-options="chargebackOptions"
      @approve-chargeback-invoice-draft="$emit('approve-chargeback-invoice-draft', $event)"
      @finalize-chargeback-invoice-draft="$emit('finalize-chargeback-invoice-draft', $event)"
      @request-chargeback-invoice-payment="$emit('request-chargeback-invoice-payment', $event)"
      @queue-chargeback-payment-provider-handoff="$emit('queue-chargeback-payment-provider-handoff', $event)"
      @record-chargeback-invoice-payment="$emit('record-chargeback-invoice-payment', $event)"
      @send-chargeback-payment-provider-adapter="$emit('send-chargeback-payment-provider-adapter', $event)"
      @record-chargeback-payment-provider-adapter-result="$emit('record-chargeback-payment-provider-adapter-result', $event)"
    />
    <div class="table-wrap chargeback-table-wrap">
      <table data-testid="chargeback-organization-table">
        <thead>
          <tr>
            <th>Organization</th>
            <th>Storage</th>
            <th>Traffic</th>
            <th>Ops</th>
            <th>Preview cost</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="organization in organizations" :key="organization.organizationId" data-testid="chargeback-organization-row">
            <td>
              <strong>{{ organization.organizationName }}</strong>
              <small>{{ formatCount(organization.bucketCount) }} buckets / {{ formatCount(organization.objectCount) }} objects</small>
            </td>
            <td>{{ formatBytes(organization.usedBytes) }}</td>
            <td>
              <span>{{ formatBytes(organization.ingressBytes) }} / {{ formatBytes(organization.egressBytes) }}</span>
              <small>{{ formatBytes(organization.internalBytes) }} internal</small>
            </td>
            <td>
              <span>{{ formatCount(organization.billableOperationCount) }}</span>
              <small>{{ formatCount(organization.failedOperationCount) }} failed / {{ formatCount(organization.cancelledOperationCount) }} cancelled</small>
            </td>
            <td>
              <strong>{{ formatMoney(organization.estimatedTotalCost) }}</strong>
              <small>{{ costBreakdown(organization) }}</small>
            </td>
          </tr>
          <tr v-if="organizations.length === 0">
            <td colspan="5" class="empty">No organization usage.</td>
          </tr>
        </tbody>
      </table>
    </div>
  </article>
</template>

<script setup>
import { computed } from 'vue'
import BillingAlertNotificationsSection from './billing/BillingAlertNotificationsSection.vue'
import BillingInvoicesHandoffSection from './billing/BillingInvoicesHandoffSection.vue'
import { formatBytes, formatDateTime } from '../../utils/formatters.js'
import {
  costBreakdown as buildCostBreakdown,
  formatChargebackCount as formatCount,
  formatChargebackMoney,
  formatChargebackRate as formatRate,
  pricingPolicyProposalStatusClass,
} from '../../utils/billingFormatters.js'

const props = defineProps({
  canUseAdminTools: { type: Boolean, required: true },
  isAdmin: { type: Boolean, required: true },
  chargebackOptions: { type: Object, required: true },
  chargebackPreview: { type: Object, required: true },
  chargebackDailyRollup: { type: Object, required: true },
  chargebackAlerts: { type: Object, required: true },
  chargebackAlertNotificationPreview: { type: Object, required: true },
  chargebackAlertNotificationOutbox: { type: Object, required: true },
  chargebackInvoiceDrafts: { type: Object, required: true },
  chargebackFinalInvoices: { type: Object, required: true },
  chargebackPaymentProviderHandoffs: { type: Object, required: true },
  chargebackPaymentProviderAdapterReadiness: { type: Object, required: true },
  chargebackAdapterRetryWorker: { type: Object, required: true },
  billingPricingPolicy: { type: Object, required: true },
  billingPricingPolicyProposals: { type: Object, required: true },
})

const emit = defineEmits([
  'update-chargeback-option',
  'refresh-chargeback-preview',
  'reset-chargeback-options',
  'save-billing-pricing-policy',
  'create-billing-pricing-policy-proposal',
  'approve-billing-pricing-policy-proposal',
  'approve-billing-pricing-policy-proposal-price-list',
  'queue-chargeback-alert-notifications',
  'export-chargeback-csv',
  'export-chargeback-daily-rollup-csv',
  'export-chargeback-invoice-draft-csv',
  'create-chargeback-invoice-drafts',
  'approve-chargeback-invoice-draft',
  'finalize-chargeback-invoice-draft',
  'request-chargeback-invoice-payment',
  'queue-chargeback-payment-provider-handoff',
  'send-chargeback-notification-adapter',
  'send-chargeback-payment-provider-adapter',
  'record-chargeback-notification-adapter-result',
  'record-chargeback-payment-provider-adapter-result',
  'refresh-chargeback-adapter-retry-worker',
  'run-chargeback-adapter-retry-worker',
  'record-chargeback-invoice-payment',
])

const preview = computed(() => props.chargebackPreview || {})
const dailyRollup = computed(() => props.chargebackDailyRollup || {})
const alerts = computed(() => props.chargebackAlerts || {})
const notificationPreview = computed(() => props.chargebackAlertNotificationPreview || {})
const notificationOutbox = computed(() => props.chargebackAlertNotificationOutbox || {})
const invoiceDrafts = computed(() => props.chargebackInvoiceDrafts || {})
const finalInvoices = computed(() => props.chargebackFinalInvoices || {})
const paymentHandoffs = computed(() => props.chargebackPaymentProviderHandoffs || {})
const paymentProviderAdapterReadiness = computed(() => props.chargebackPaymentProviderAdapterReadiness || {})
const adapterRetryWorker = computed(() => props.chargebackAdapterRetryWorker || {})
const pricingPolicyProposals = computed(() => props.billingPricingPolicyProposals || {})
const rates = computed(() => preview.value.rates || {})
const organizations = computed(() => Array.isArray(preview.value.organizations) ? preview.value.organizations : [])
const dailyRollupRows = computed(() => Array.isArray(dailyRollup.value.points) ? dailyRollup.value.points.slice(0, 6) : [])
const alertOrganizations = computed(() => Array.isArray(alerts.value.organizations) ? alerts.value.organizations : [])
const notificationRows = computed(() => Array.isArray(notificationPreview.value.notifications) ? notificationPreview.value.notifications : [])
const notificationOutboxRows = computed(() => Array.isArray(notificationOutbox.value.deliveries) ? notificationOutbox.value.deliveries : [])
const invoiceDraftRows = computed(() => Array.isArray(invoiceDrafts.value.invoices) ? invoiceDrafts.value.invoices : [])
const finalInvoiceRows = computed(() => Array.isArray(finalInvoices.value.invoices) ? finalInvoices.value.invoices : [])
const paymentHandoffRows = computed(() => Array.isArray(paymentHandoffs.value.handoffs) ? paymentHandoffs.value.handoffs : [])
const paymentProviderAdapterProfiles = computed(() => Array.isArray(paymentProviderAdapterReadiness.value.profiles) ? paymentProviderAdapterReadiness.value.profiles : [])
const adapterRetryWorkerItems = computed(() => Array.isArray(adapterRetryWorker.value.items) ? adapterRetryWorker.value.items : [])
const pricingPolicyProposalRows = computed(() => Array.isArray(pricingPolicyProposals.value.proposals) ? pricingPolicyProposals.value.proposals : [])

const updateOption = (field, value) => emit('update-chargeback-option', { field, value })

function formatMoney(value, currencyValue = '') {
  return formatChargebackMoney(value, currencyValue || preview.value.currency || props.chargebackOptions.currency || 'USD')
}

function costBreakdown(organization) {
  return buildCostBreakdown(organization, preview.value.currency || props.chargebackOptions.currency || 'USD')
}
</script>
