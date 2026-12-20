<template>
    <div v-if="isAdmin" class="compact-metrics chargeback-invoice-draft-metrics" data-testid="chargeback-invoice-draft-metrics">
      <div>
        <span>Draft records</span>
        <b data-testid="chargeback-invoice-draft-count">{{ formatCount(invoiceDrafts.invoiceCount) }}</b>
      </div>
      <div>
        <span>Status</span>
        <b data-testid="chargeback-invoice-draft-status">{{ invoiceDraftRows[0]?.status || '-' }}</b>
      </div>
      <div>
        <span>Updated</span>
        <b data-testid="chargeback-invoice-draft-updated">{{ formatDateTime(invoiceDrafts.generatedAt) || '-' }}</b>
      </div>
    </div>

    <ul v-if="isAdmin" class="compact-list chargeback-invoice-draft-list" data-testid="chargeback-invoice-draft-list">
      <li v-for="invoice in invoiceDraftRows" :key="invoice.id" data-testid="chargeback-invoice-draft-row">
        <span class="list-main">
          <b>{{ invoice.invoiceNumber }}</b>
          <small>{{ invoice.organizationName }} / {{ formatMoney(invoice.estimatedTotalCost, invoice.currency) }} / {{ invoice.reason || '-' }}</small>
        </span>
        <button
          v-if="invoice.status === 'DRAFT_REVIEW'"
          data-testid="chargeback-invoice-draft-approve-button"
          type="button"
          class="ghost"
          @click="$emit('approve-chargeback-invoice-draft', invoice.id)"
        >
          Approve
        </button>
        <button
          v-else-if="invoice.status === 'APPROVED_INTERNAL'"
          data-testid="chargeback-invoice-draft-finalize-button"
          type="button"
          class="ghost"
          @click="$emit('finalize-chargeback-invoice-draft', invoice.id)"
        >
          Finalize
        </button>
        <strong v-else>{{ invoice.status }}</strong>
      </li>
      <li v-if="invoiceDraftRows.length === 0" class="empty">No chargeback invoice draft records.</li>
    </ul>

    <div v-if="isAdmin" class="compact-metrics chargeback-final-invoice-metrics" data-testid="chargeback-final-invoice-metrics">
      <div>
        <span>Final invoices</span>
        <b data-testid="chargeback-final-invoice-count">{{ formatCount(finalInvoices.invoiceCount) }}</b>
      </div>
      <div>
        <span>Status</span>
        <b data-testid="chargeback-final-invoice-status">{{ finalInvoiceRows[0]?.status || '-' }}</b>
      </div>
      <div>
        <span>Payment</span>
        <b data-testid="chargeback-final-invoice-payment-status">{{ finalInvoiceRows[0]?.paymentStatus || '-' }}</b>
      </div>
    </div>

    <ul v-if="isAdmin" class="compact-list chargeback-final-invoice-list" data-testid="chargeback-final-invoice-list">
      <li v-for="invoice in finalInvoiceRows" :key="invoice.id" data-testid="chargeback-final-invoice-row">
        <span class="list-main">
          <b>{{ invoice.invoiceNumber }}</b>
          <small>{{ invoice.organizationName }} / {{ formatMoney(invoice.estimatedTotalCost, invoice.currency) }} / {{ invoice.paymentStatus || '-' }}</small>
          <small>{{ invoice.paymentReference || invoice.finalizationNote || '-' }}</small>
        </span>
        <button
          v-if="invoice.status === 'FINALIZED'"
          data-testid="chargeback-final-invoice-payment-request-button"
          type="button"
          class="ghost"
          @click="$emit('request-chargeback-invoice-payment', invoice.id)"
        >
          Request payment
        </button>
        <button
          v-if="invoice.status === 'PAYMENT_REQUESTED'"
          data-testid="chargeback-payment-handoff-button"
          type="button"
          class="ghost"
          @click="$emit('queue-chargeback-payment-provider-handoff', invoice.id)"
        >
          Queue handoff
        </button>
        <button
          v-if="invoice.status === 'PAYMENT_REQUESTED'"
          data-testid="chargeback-final-invoice-payment-record-button"
          type="button"
          class="ghost"
          @click="$emit('record-chargeback-invoice-payment', invoice.id)"
        >
          Record paid
        </button>
        <strong v-if="invoice.status !== 'FINALIZED' && invoice.status !== 'PAYMENT_REQUESTED'" :class="['status-pill', invoice.status === 'PAID' ? 'up' : 'mock']">{{ invoice.status || '-' }}</strong>
      </li>
      <li v-if="finalInvoiceRows.length === 0" class="empty">No chargeback final invoice records.</li>
    </ul>

    <div v-if="isAdmin" class="compact-metrics chargeback-payment-handoff-metrics" data-testid="chargeback-payment-handoff-metrics">
      <div>
        <span>Payment handoffs</span>
        <b data-testid="chargeback-payment-handoff-count">{{ formatCount(paymentHandoffs.handoffCount) }}</b>
      </div>
      <div>
        <span>Status</span>
        <b data-testid="chargeback-payment-handoff-status">{{ paymentHandoffRows[0]?.status || '-' }}</b>
      </div>
      <div>
        <span>Provider</span>
        <b data-testid="chargeback-payment-handoff-provider">{{ paymentHandoffRows[0]?.provider || chargebackOptions.paymentProvider || '-' }}</b>
      </div>
    </div>

    <div v-if="isAdmin" class="compact-metrics chargeback-payment-adapter-readiness-metrics" data-testid="chargeback-payment-adapter-readiness-metrics">
      <div>
        <span>Adapter profiles</span>
        <b data-testid="chargeback-payment-adapter-profile-count">{{ formatCount(paymentProviderAdapterReadiness.profileCount) }}</b>
      </div>
      <div>
        <span>Webhook ready</span>
        <b data-testid="chargeback-payment-adapter-webhook-ready-count">{{ formatCount(paymentProviderAdapterReadiness.webhookReadyProfileCount) }}</b>
      </div>
      <div>
        <span>Native API</span>
        <b data-testid="chargeback-payment-adapter-native-status">{{ paymentProviderAdapterReadiness.nativeApiReady ? 'Ready' : 'Pending' }}</b>
        <small data-testid="chargeback-payment-adapter-native-ready-count">{{ formatCount(paymentProviderAdapterReadiness.nativeApiReadyProfileCount) }} ready</small>
      </div>
    </div>

    <ul v-if="isAdmin" class="compact-list chargeback-payment-adapter-readiness-list" data-testid="chargeback-payment-adapter-readiness-list">
      <li v-for="profile in paymentProviderAdapterProfiles" :key="profile.providerProfile" data-testid="chargeback-payment-adapter-readiness-row">
        <span class="list-main">
          <b>{{ profile.providerProfile }}</b>
          <small>{{ profile.adapterMode || '-' }} / {{ profile.sampleProvider || '-' }}</small>
          <small>{{ nativeAdapterSummary(profile) }}</small>
          <small>{{ profile.note || profile.requiredConfiguration || '-' }}</small>
        </span>
        <strong :class="['status-pill', profile.webhookProfileConfigured || profile.nativeApiReady ? 'up' : 'mock']">{{ profile.status || '-' }}</strong>
      </li>
      <li v-if="paymentProviderAdapterProfiles.length === 0" class="empty">No payment provider adapter readiness rows.</li>
    </ul>

    <ul v-if="isAdmin" class="compact-list chargeback-payment-handoff-list" data-testid="chargeback-payment-handoff-list">
      <li v-for="handoff in paymentHandoffRows" :key="handoff.id" data-testid="chargeback-payment-handoff-row">
        <span class="list-main">
          <b>{{ handoff.invoiceNumber }}</b>
          <small>{{ handoff.organizationName }} / {{ formatMoney(handoff.amount, handoff.currency) }} / {{ handoff.provider }} -> {{ handoff.targetAccount }}</small>
          <small>{{ adapterAttemptSummary(handoff) }}</small>
        </span>
        <span v-if="canSendPaymentProviderAdapter(handoff.status)" class="key-actions">
          <button
            data-testid="chargeback-payment-handoff-adapter-send-button"
            type="button"
            class="ghost"
            @click="$emit('send-chargeback-payment-provider-adapter', { handoffId: handoff.id })"
          >
            Send
          </button>
          <button
            data-testid="chargeback-payment-handoff-adapter-block-button"
            type="button"
            class="ghost"
            @click="$emit('record-chargeback-payment-provider-adapter-result', { handoffId: handoff.id, result: 'BLOCKED_CREDENTIAL' })"
          >
            Block
          </button>
        </span>
        <button
          v-else-if="canRetryAdapter(handoff.status)"
          data-testid="chargeback-payment-handoff-adapter-retry-button"
          type="button"
          class="ghost"
          @click="$emit('record-chargeback-payment-provider-adapter-result', { handoffId: handoff.id, result: 'RETRY' })"
        >
          Retry
        </button>
        <strong v-else :class="['status-pill', adapterSucceeded(handoff.status) ? 'up' : 'mock']">{{ handoff.status || '-' }}</strong>
      </li>
      <li v-if="paymentHandoffRows.length === 0" class="empty">No chargeback payment provider handoffs.</li>
    </ul>
</template>

<script setup>
import { formatDateTime } from '../../../utils/formatters.js'
import {
  adapterAttemptSummary,
  adapterSucceeded,
  canRetryAdapter,
  canSendPaymentProviderAdapter,
  formatChargebackCount as formatCount,
  formatChargebackMoney,
  nativeAdapterSummary,
} from '../../../utils/billingFormatters.js'

const props = defineProps({
  isAdmin: { type: Boolean, required: true },
  invoiceDrafts: { type: Object, required: true },
  invoiceDraftRows: { type: Array, required: true },
  finalInvoices: { type: Object, required: true },
  finalInvoiceRows: { type: Array, required: true },
  paymentHandoffs: { type: Object, required: true },
  paymentHandoffRows: { type: Array, required: true },
  paymentProviderAdapterReadiness: { type: Object, required: true },
  paymentProviderAdapterProfiles: { type: Array, required: true },
  chargebackOptions: { type: Object, required: true },
})

defineEmits([
  'approve-chargeback-invoice-draft',
  'finalize-chargeback-invoice-draft',
  'request-chargeback-invoice-payment',
  'queue-chargeback-payment-provider-handoff',
  'record-chargeback-invoice-payment',
  'send-chargeback-payment-provider-adapter',
  'record-chargeback-payment-provider-adapter-result',
])

function formatMoney(value, currencyValue = "") {
  return formatChargebackMoney(value, currencyValue || props.chargebackOptions.currency)
}
</script>
