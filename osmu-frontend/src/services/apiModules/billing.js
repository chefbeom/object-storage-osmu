import { buildQuery, download, request } from './client.js'

function chargebackBaseParams(options = {}, extra = {}) {
  return {
    from: options.from,
    to: options.to,
    currency: options.currency,
    storageGbMonthRate: options.storageGbMonthRate,
    ingressGbRate: options.ingressGbRate,
    egressGbRate: options.egressGbRate,
    internalGbRate: options.internalGbRate,
    operationThousandRate: options.operationThousandRate,
    eventScanLimit: options.eventScanLimit,
    ...extra,
  }
}

export function getChargebackPreview(options = {}) {
  return request(`/admin/billing/chargeback-preview${buildQuery(chargebackBaseParams(options))}`)
}

export function getChargebackDailyRollup(options = {}) {
  return request(`/admin/billing/chargeback-daily-rollup${buildQuery(chargebackBaseParams(options, {
    days: options.days,
    limit: options.limit,
    materialized: options.materialized,
  }))}`)
}

export function downloadChargebackPreviewCsv(options = {}) {
  return download(`/admin/billing/chargeback-preview/export.csv${buildQuery(chargebackBaseParams(options))}`)
}

export function downloadChargebackDailyRollupCsv(options = {}) {
  return download(`/admin/billing/chargeback-daily-rollup/export.csv${buildQuery(chargebackBaseParams(options, {
    days: options.days,
    limit: options.limit,
    materialized: options.materialized,
  }))}`)
}

export function downloadChargebackInvoiceDraftCsv(options = {}) {
  return download(`/admin/billing/chargeback-invoice-draft/export.csv${buildQuery(chargebackBaseParams(options))}`)
}

export function getChargebackAlerts(options = {}) {
  return request(`/admin/billing/chargeback-alerts${buildQuery(chargebackBaseParams(options))}`)
}

export function getChargebackAlertNotificationPreview(options = {}) {
  return request(`/admin/billing/chargeback-alert-notifications/preview${buildQuery(chargebackBaseParams(options, {
    notificationChannel: options.notificationChannel,
    notificationTarget: options.notificationTarget,
  }))}`)
}

export function queueChargebackAlertNotifications(options = {}) {
  return request(`/admin/billing/chargeback-alert-notifications/outbox${buildQuery(chargebackBaseParams(options, {
    notificationChannel: options.notificationChannel,
    notificationTarget: options.notificationTarget,
    reason: options.reason,
  }))}`, { method: 'POST' })
}

export function getChargebackAlertNotificationOutbox(options = {}) {
  return request(`/admin/billing/chargeback-alert-notifications/outbox${buildQuery({ limit: options.limit })}`)
}

export function recordChargebackAlertNotificationAdapterResult(deliveryId, options = {}) {
  const query = buildQuery({
    result: options.result,
    retryDelayMinutes: options.retryDelayMinutes,
    lastError: options.lastError,
  })
  return request(`/admin/billing/chargeback-alert-notifications/outbox/${encodeURIComponent(deliveryId)}/adapter-result${query}`, {
    method: 'POST',
  })
}

export function sendChargebackAlertNotificationAdapter(deliveryId, options = {}) {
  const query = buildQuery({ retryDelayMinutes: options.retryDelayMinutes })
  return request(`/admin/billing/chargeback-alert-notifications/outbox/${encodeURIComponent(deliveryId)}/adapter-send${query}`, {
    method: 'POST',
  })
}

export function getChargebackAdapterRetryWorkerStatus(options = {}) {
  return request(`/admin/billing/chargeback-adapter-retry-worker/status${buildQuery({ limit: options.limit })}`)
}

export function runChargebackAdapterRetryWorker(options = {}) {
  return request(`/admin/billing/chargeback-adapter-retry-worker/run${buildQuery({ dryRun: options.dryRun, limit: options.limit })}`, {
    method: 'POST',
  })
}

export function createChargebackInvoiceDrafts(options = {}) {
  return request(`/admin/billing/chargeback-invoice-drafts${buildQuery(chargebackBaseParams(options, { reason: options.reason }))}`, {
    method: 'POST',
  })
}

export function getChargebackInvoiceDrafts(options = {}) {
  return request(`/admin/billing/chargeback-invoice-drafts${buildQuery({ status: options.status, limit: options.limit })}`)
}

export function approveChargebackInvoiceDraft(invoiceId, options = {}) {
  return request(`/admin/billing/chargeback-invoice-drafts/${encodeURIComponent(invoiceId)}/approve${buildQuery({ approvalNote: options.approvalNote })}`, {
    method: 'POST',
  })
}

export function finalizeChargebackInvoiceDraft(invoiceId, options = {}) {
  return request(`/admin/billing/chargeback-invoice-drafts/${encodeURIComponent(invoiceId)}/finalize${buildQuery({ finalizationNote: options.finalizationNote })}`, {
    method: 'POST',
  })
}

export function getChargebackFinalInvoices(options = {}) {
  return request(`/admin/billing/chargeback-invoices${buildQuery({ status: options.status, limit: options.limit })}`)
}

export function requestChargebackInvoicePayment(invoiceId, options = {}) {
  return request(`/admin/billing/chargeback-invoices/${encodeURIComponent(invoiceId)}/payment-request${buildQuery({ paymentRequestNote: options.paymentRequestNote })}`, {
    method: 'POST',
  })
}

export function getChargebackPaymentProviderHandoffPreview(invoiceId, options = {}) {
  const query = buildQuery({
    paymentProvider: options.paymentProvider,
    paymentTargetAccount: options.paymentTargetAccount,
  })
  return request(`/admin/billing/chargeback-invoices/${encodeURIComponent(invoiceId)}/payment-provider-handoff/preview${query}`)
}

export function queueChargebackPaymentProviderHandoff(invoiceId, options = {}) {
  const query = buildQuery({
    paymentProvider: options.paymentProvider,
    paymentTargetAccount: options.paymentTargetAccount,
    reason: options.reason,
  })
  return request(`/admin/billing/chargeback-invoices/${encodeURIComponent(invoiceId)}/payment-provider-handoff${query}`, {
    method: 'POST',
  })
}

export function getChargebackPaymentProviderHandoffs(options = {}) {
  return request(`/admin/billing/chargeback-payment-provider-handoffs${buildQuery({ status: options.status, limit: options.limit })}`)
}

export function getChargebackPaymentProviderAdapterReadiness() {
  return request('/admin/billing/payment-provider-adapter-readiness')
}

export function getChargebackCloseoutSummary(options = {}) {
  return request(`/admin/billing/chargeback-closeout-summary${buildQuery({
    billingPeriod: options.billingPeriod,
    from: options.from,
    to: options.to,
    limit: options.limit,
  })}`)
}

export function recordChargebackPaymentProviderHandoffAdapterResult(handoffId, options = {}) {
  const query = buildQuery({
    result: options.result,
    retryDelayMinutes: options.retryDelayMinutes,
    lastError: options.lastError,
  })
  return request(`/admin/billing/chargeback-payment-provider-handoffs/${encodeURIComponent(handoffId)}/adapter-result${query}`, {
    method: 'POST',
  })
}

export function sendChargebackPaymentProviderHandoffAdapter(handoffId, options = {}) {
  const query = buildQuery({ retryDelayMinutes: options.retryDelayMinutes })
  return request(`/admin/billing/chargeback-payment-provider-handoffs/${encodeURIComponent(handoffId)}/adapter-send${query}`, {
    method: 'POST',
  })
}

export function recordChargebackInvoicePayment(invoiceId, options = {}) {
  const query = buildQuery({
    paymentReference: options.paymentReference,
    paymentNote: options.paymentNote,
  })
  return request(`/admin/billing/chargeback-invoices/${encodeURIComponent(invoiceId)}/payment-record${query}`, {
    method: 'POST',
  })
}

export function createBillingPricingPolicyProposal(payload) {
  return request('/admin/billing/pricing-policy-proposals', {
    method: 'POST',
    body: payload,
  })
}

export function getBillingPricingPolicyProposals(options = {}) {
  return request(`/admin/billing/pricing-policy-proposals${buildQuery({ status: options.status, limit: options.limit })}`)
}

export function getBillingPricingPolicyCommercialApprovalSummary(options = {}) {
  return request(`/admin/billing/pricing-policy-proposals/commercial-approval-summary${buildQuery({ limit: options.limit })}`)
}

export function approveBillingPricingPolicyProposal(proposalId, options = {}) {
  return request(`/admin/billing/pricing-policy-proposals/${encodeURIComponent(proposalId)}/approve${buildQuery({ approvalNote: options.approvalNote })}`, {
    method: 'POST',
  })
}

export function approveBillingPricingPolicyProposalPriceList(proposalId, options = {}) {
  const query = buildQuery({
    approvalReference: options.approvalReference,
    approvalNote: options.approvalNote,
    effectiveFrom: options.effectiveFrom,
  })
  return request(`/admin/billing/pricing-policy-proposals/${encodeURIComponent(proposalId)}/commercial-approval${query}`, {
    method: 'POST',
  })
}

export function getBillingPricingPolicy() {
  return request('/admin/billing/pricing-policy')
}

export function saveBillingPricingPolicy(payload) {
  return request('/admin/billing/pricing-policy', {
    method: 'PUT',
    body: payload,
  })
}
