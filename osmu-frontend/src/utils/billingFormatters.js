import { formatDateTime } from './formatters.js'

export function formatChargebackCount(value) {
  return Number(value || 0).toLocaleString()
}

export function formatChargebackRate(value) {
  return Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 6 })
}

export function formatChargebackMoney(value, currencyValue = 'USD') {
  const amount = Number(value || 0)
  const currency = String(currencyValue || 'USD').toUpperCase()
  return `${currency} ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 6 })}`
}

export function nativeAdapterSummary(profile = {}) {
  if (profile.nativeApiReady) return 'Native API ready'
  if (profile.nativeApiSupported) return 'Native API configuration required'
  return 'Native API bridge unavailable'
}

export function costBreakdown(organization, currencyValue = 'USD') {
  return [
    `storage ${formatChargebackMoney(organization.projectedStorageCost, currencyValue)}`,
    `traffic ${formatChargebackMoney(Number(organization.ingressCost || 0) + Number(organization.egressCost || 0) + Number(organization.internalCost || 0), currencyValue)}`,
    `ops ${formatChargebackMoney(organization.operationCost, currencyValue)}`,
  ].join(' / ')
}

export function adapterSucceeded(status = '') {
  return String(status || '').endsWith('_SUCCEEDED')
}

export function canRetryAdapter(status = '') {
  return String(status || '').includes('_BLOCKED_CREDENTIAL')
}

export function canSendNotificationAdapter(status = '') {
  return ['PENDING_DELIVERY_ADAPTER', 'DELIVERY_ADAPTER_RETRY_SCHEDULED'].includes(String(status || ''))
}

export function canSendPaymentProviderAdapter(status = '') {
  return ['PENDING_PAYMENT_PROVIDER_ADAPTER', 'PAYMENT_PROVIDER_ADAPTER_RETRY_SCHEDULED'].includes(String(status || ''))
}

export function adapterAttemptSummary(record = {}) {
  const attempts = formatChargebackCount(record.attemptCount)
  const next = formatDateTime(record.nextAttemptAt)
  const error = record.lastError || record.reason || '-'
  return `attempts ${attempts} / next ${next || '-'} / ${error}`
}

export function adapterWorkerSummary(item = {}) {
  const attempts = formatChargebackCount(item.attemptCount)
  const next = formatDateTime(item.nextAttemptAt)
  return `attempts ${attempts} / next ${next || '-'} / ${item.note || '-'}`
}

export function pricingPolicyProposalStatusClass(status = '') {
  return ['APPROVED_APPLIED', 'PRICE_LIST_APPROVED'].includes(String(status || '').toUpperCase())
    ? 'up'
    : 'mock'
}
