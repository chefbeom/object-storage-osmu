import { BYTES_PER_GIB, apiData, sendCsv, sendJson } from '../lib/http.mjs'
import { auditLog, defaultBillingPricingPolicy, state } from '../fixtures/initialState.mjs'
import {
  csvCell,
  dataFlowDailyRollup,
  dataFlowFilters,
  filterDataFlowEvents,
  materializedDataFlowDailyRollup,
  parseDataFlowTime,
} from './dashboardRoutes.mjs'
import { refreshBucketUsage } from './bucketObjectRoutes.mjs'

export function chargebackPreview(url) {
  refreshBucketUsage()
  const rates = chargebackRates(url)
  const limit = normalizeChargebackEventLimit(Number(url.searchParams.get('eventScanLimit') || state.billingPricingPolicy.eventScanLimit || 10000))
  const events = filterDataFlowEvents(state.dataFlowEvents || [], {
    from: url.searchParams.get('from') || '',
    to: url.searchParams.get('to') || '',
  }).slice(0, limit)
  const organizations = organizationUsageRows().map((organization) => chargebackOrganization(organization, events, rates))
  return {
    currency: String(url.searchParams.get('currency') || state.billingPricingPolicy.currency || 'USD').trim().toUpperCase().slice(0, 12) || 'USD',
    from: url.searchParams.get('from') || null,
    to: url.searchParams.get('to') || null,
    rates,
    eventScanLimit: limit,
    scannedEventCount: events.length,
    organizationCount: organizations.length,
    bucketCount: organizations.reduce((sum, organization) => sum + organization.bucketCount, 0),
    usedBytes: organizations.reduce((sum, organization) => sum + organization.usedBytes, 0),
    ingressBytes: organizations.reduce((sum, organization) => sum + organization.ingressBytes, 0),
    egressBytes: organizations.reduce((sum, organization) => sum + organization.egressBytes, 0),
    internalBytes: organizations.reduce((sum, organization) => sum + organization.internalBytes, 0),
    billableOperationCount: organizations.reduce((sum, organization) => sum + organization.billableOperationCount, 0),
    failedOperationCount: organizations.reduce((sum, organization) => sum + organization.failedOperationCount, 0),
    cancelledOperationCount: organizations.reduce((sum, organization) => sum + organization.cancelledOperationCount, 0),
    estimatedTotalCost: money(organizations.reduce((sum, organization) => sum + organization.estimatedTotalCost, 0)),
    organizations,
    generatedAt: new Date().toISOString(),
  }
}


export function chargebackDailyRollup(url) {
  refreshBucketUsage()
  const rates = chargebackRates(url)
  const materialized = String(url.searchParams.get('materialized') || 'false').toLowerCase() === 'true'
  const rollup = materialized ? materializedDataFlowDailyRollup(dataFlowFilters(url)) : dataFlowDailyRollup(dataFlowFilters(url))
  const usage = organizationUsageRows()[0]
  const dailyBuckets = new Map()
  for (const point of rollup.points || []) {
    const key = `${point.day}|${usage.id}`
    if (!dailyBuckets.has(key)) {
      dailyBuckets.set(key, {
        day: point.day,
        organizationId: usage.id,
        organizationName: usage.name,
        bucketCount: usage.bucketCount,
        objectCount: usage.objectCount,
        usedBytes: usage.usedBytes,
        ingressBytes: 0,
        egressBytes: 0,
        internalBytes: 0,
        billableOperationCount: 0,
        failedOperationCount: 0,
        cancelledOperationCount: 0,
      })
    }
    const bucket = dailyBuckets.get(key)
    bucket.ingressBytes += Number(point.uploadedBytes || 0)
    bucket.egressBytes += Number(point.downloadedBytes || 0)
    bucket.internalBytes += Number(point.copiedBytes || 0)
    bucket.billableOperationCount += Number(point.successCount || 0)
    bucket.failedOperationCount += Number(point.failureCount || 0)
    bucket.cancelledOperationCount += Number(point.cancelCount || 0)
  }
  const points = [...dailyBuckets.values()]
    .map((point) => {
      const projectedStorageCost = costForBytes(rates.storageGbMonthRate, point.usedBytes)
      const ingressCost = costForBytes(rates.ingressGbRate, point.ingressBytes)
      const egressCost = costForBytes(rates.egressGbRate, point.egressBytes)
      const internalCost = costForBytes(rates.internalGbRate, point.internalBytes)
      const operationCost = costForOperations(rates.operationThousandRate, point.billableOperationCount)
      return {
        ...point,
        projectedStorageCost,
        ingressCost,
        egressCost,
        internalCost,
        operationCost,
        estimatedTotalCost: money(projectedStorageCost + ingressCost + egressCost + internalCost + operationCost),
      }
    })
    .sort((left, right) => (
      right.day.localeCompare(left.day)
      || right.estimatedTotalCost - left.estimatedTotalCost
      || left.organizationName.localeCompare(right.organizationName)
    ))
  return {
    mode: 'CHARGEBACK_DAILY_ROLLUP',
    rollupSource: materialized ? 'MATERIALIZED_DATA_FLOW_DAILY_ROLLUP' : 'DATA_FLOW_DAILY_ROLLUP',
    granularity: 'UTC_DAY',
    currency: String(url.searchParams.get('currency') || state.billingPricingPolicy.currency || 'USD').trim().toUpperCase().slice(0, 12) || 'USD',
    days: rollup.dayWindow,
    limit: rollup.pointLimit,
    inputPointCount: (rollup.points || []).length,
    pointCount: points.length,
    totalEstimatedCost: money(points.reduce((sum, point) => sum + point.estimatedTotalCost, 0)),
    points,
    generatedAt: new Date().toISOString(),
    note: 'ADMIN/ORG_ADMIN scoped chargeback trend from data-flow daily rollups; no raw object keys or provider responses are returned.',
    storageCostPolicy: 'Daily points apply the current organization bucket storage snapshot to each active rollup day. This is OSMU chargeback planning, not AWS billing parity.',
  }
}


export function chargebackAlerts(url) {
  const preview = chargebackPreview(url)
  const warningAmount = money(state.billingPricingPolicy.warningAmount)
  const criticalAmount = money(state.billingPricingPolicy.criticalAmount)
  const organizations = (preview.organizations || [])
    .map((organization) => chargebackAlertOrganization(organization, warningAmount, criticalAmount))
    .filter(Boolean)
  return {
    currency: preview.currency,
    warningAmount,
    criticalAmount,
    alertCount: organizations.length,
    warningCount: organizations.filter((organization) => organization.severity === 'WARNING').length,
    criticalCount: organizations.filter((organization) => organization.severity === 'CRITICAL').length,
    organizations,
    generatedAt: new Date().toISOString(),
  }
}


export function chargebackAlertOrganization(organization, warningAmount, criticalAmount) {
  const estimatedTotalCost = money(organization.estimatedTotalCost)
  const isCritical = criticalAmount > 0 && estimatedTotalCost >= criticalAmount
  const isWarning = warningAmount > 0 && estimatedTotalCost >= warningAmount
  if (!isCritical && !isWarning) return null
  return {
    organizationId: organization.organizationId,
    organizationName: organization.organizationName,
    severity: isCritical ? 'CRITICAL' : 'WARNING',
    estimatedTotalCost,
    warningAmount,
    criticalAmount,
  }
}


export function chargebackAlertNotificationPreview(url) {
  const alerts = chargebackAlerts(url)
  const channel = normalizeNotificationChannel(url.searchParams.get('notificationChannel'))
  const target = normalizeNotificationTarget(url.searchParams.get('notificationTarget'))
  const notifications = (alerts.organizations || []).map((alert) => {
    const subject = `[OSMU] ${alert.severity} chargeback alert for ${alert.organizationName}`
    const message = `${alert.organizationName} projected chargeback cost is ${alerts.currency} ${money(alert.estimatedTotalCost)} (warning ${money(alert.warningAmount)}, critical ${money(alert.criticalAmount)}).`
    return {
      organizationId: alert.organizationId,
      organizationName: alert.organizationName,
      severity: alert.severity,
      estimatedTotalCost: money(alert.estimatedTotalCost),
      warningAmount: money(alert.warningAmount),
      criticalAmount: money(alert.criticalAmount),
      subject,
      message,
      payload: {
        eventType: 'chargeback.threshold',
        channel,
        target,
        organizationId: alert.organizationId,
        organizationName: alert.organizationName,
        severity: alert.severity,
        currency: alerts.currency,
        estimatedTotalCost: money(alert.estimatedTotalCost),
        warningAmount: money(alert.warningAmount),
        criticalAmount: money(alert.criticalAmount),
      },
    }
  })
  return {
    mode: 'PREVIEW',
    channel,
    target,
    externalDeliveryEnabled: false,
    currency: alerts.currency,
    notificationCount: notifications.length,
    notifications,
    generatedAt: new Date().toISOString(),
    note: 'Preview only - no external notification was sent.',
  }
}


export function normalizeNotificationChannel(value) {
  return String(value || 'WEBHOOK').trim().toUpperCase().replace(/\s+/g, '_').slice(0, 32) || 'WEBHOOK'
}


export function normalizeNotificationTarget(value) {
  const target = String(value || '').trim()
  return target ? target.slice(0, 512) : 'UNCONFIGURED'
}


export function queueChargebackAlertNotifications(url) {
  const preview = chargebackAlertNotificationPreview(url)
  const now = new Date().toISOString()
  const reason = String(url.searchParams.get('reason') || 'Chargeback alert notification queued from admin billing panel.').trim().slice(0, 512)
  const deliveries = (preview.notifications || []).map((notification) => {
    const delivery = {
      id: state.chargebackNotificationDeliverySequence++,
      organizationId: notification.organizationId,
      organizationName: notification.organizationName,
      severity: notification.severity,
      estimatedTotalCost: notification.estimatedTotalCost,
      warningAmount: notification.warningAmount,
      criticalAmount: notification.criticalAmount,
      channel: preview.channel,
      target: preview.target,
      status: 'PENDING_DELIVERY_ADAPTER',
      attemptCount: 0,
      nextAttemptAt: now,
      subject: notification.subject,
      message: notification.message,
      payloadJson: JSON.stringify(notification.payload),
      requestedBy: 'admin',
      reason: reason || 'Chargeback alert notification queued from admin billing panel.',
      createdAt: now,
      updatedAt: now,
      lastError: '',
    }
    state.chargebackNotificationDeliveries.unshift(delivery)
    return delivery
  })
  return {
    mode: 'OUTBOX',
    status: 'PENDING_DELIVERY_ADAPTER',
    externalDeliveryEnabled: false,
    queuedCount: deliveries.length,
    deliveries,
    generatedAt: new Date().toISOString(),
    note: 'Recorded in delivery outbox; no external notification was sent because delivery adapters are not configured.',
  }
}


export function chargebackAlertNotificationOutbox(url) {
  const limit = clampNumber(Number(url.searchParams.get('limit') || 50), 1, 200)
  const deliveries = state.chargebackNotificationDeliveries.slice(0, limit)
  return {
    deliveryCount: deliveries.length,
    deliveries,
    generatedAt: new Date().toISOString(),
  }
}


export function recordChargebackNotificationAdapterResult(deliveryId, url) {
  const delivery = state.chargebackNotificationDeliveries.find((item) => item.id === deliveryId)
  const now = new Date().toISOString()
  if (!delivery) {
    return {
      mode: 'ADAPTER_RESULT',
      status: 'NOT_FOUND',
      externalDeliveryEnabled: false,
      delivery: null,
      recordedAt: now,
      note: 'Chargeback notification delivery not found.',
    }
  }
  const result = adapterResult(url)
  delivery.status = notificationAdapterStatus(result)
  delivery.attemptCount = Number(delivery.attemptCount || 0) + 1
  delivery.nextAttemptAt = adapterNextAttemptAt(result, url, now)
  delivery.updatedAt = now
  delivery.lastError = adapterLastError(
    result,
    url,
    'Notification adapter waiting for credential/configuration reference.',
    'Notification adapter retry scheduled.'
  )
  state.auditLogs.unshift(auditLog('CHARGEBACK_ALERT_NOTIFICATION_ADAPTER_RESULT_RECORD', 'CHARGEBACK_ALERT_NOTIFICATION_DELIVERY', String(deliveryId)))
  return {
    mode: 'ADAPTER_RESULT',
    status: delivery.status,
    externalDeliveryEnabled: false,
    delivery,
    recordedAt: now,
    note: adapterResultNote(result, 'notification'),
  }
}


export function sendChargebackNotificationAdapter(deliveryId) {
  const delivery = state.chargebackNotificationDeliveries.find((item) => item.id === deliveryId)
  const now = new Date().toISOString()
  if (!delivery) {
    return {
      mode: 'ADAPTER_RESULT',
      status: 'NOT_FOUND',
      externalDeliveryEnabled: false,
      delivery: null,
      recordedAt: now,
      note: 'Chargeback notification delivery not found.',
    }
  }
  delivery.status = 'DELIVERY_ADAPTER_SUCCEEDED'
  delivery.attemptCount = Number(delivery.attemptCount || 0) + 1
  delivery.nextAttemptAt = ''
  delivery.updatedAt = now
  delivery.lastError = ''
  state.auditLogs.unshift(auditLog('CHARGEBACK_ALERT_NOTIFICATION_ADAPTER_SEND', 'CHARGEBACK_ALERT_NOTIFICATION_DELIVERY', String(deliveryId)))
  return {
    mode: 'ADAPTER_RESULT',
    status: delivery.status,
    externalDeliveryEnabled: true,
    delivery,
    recordedAt: now,
    note: 'Notification delivery adapter delivered this outbox row.',
  }
}


export function chargebackAdapterRetryWorker(url, dryRun = true) {
  const now = new Date().toISOString()
  const limit = clampNumber(Number(url.searchParams.get('limit') || 50), 1, 200)
  const notificationLimit = Math.max(1, Math.floor(limit / 2))
  const paymentLimit = Math.max(1, limit - notificationLimit)
  const notifications = dueNotificationAdapterRetries(now).slice(0, notificationLimit)
  const handoffs = duePaymentAdapterRetries(now).slice(0, paymentLimit)
  const items = [
    ...notifications.map((delivery) => adapterRetryWorkerItem(
      'NOTIFICATION',
      delivery,
      'DELIVERY_ADAPTER_BLOCKED_CREDENTIAL',
      dryRun,
      'Notification adapter retry worker blocked because delivery adapter credentials/configuration are not configured.'
    )),
    ...handoffs.map((handoff) => adapterRetryWorkerItem(
      'PAYMENT_PROVIDER',
      handoff,
      'PAYMENT_PROVIDER_ADAPTER_BLOCKED_CREDENTIAL',
      dryRun,
      'Payment provider adapter retry worker blocked because payment adapter credentials/configuration are not configured.'
    )),
  ]
  if (!dryRun) {
    for (const delivery of notifications) {
      delivery.status = 'DELIVERY_ADAPTER_BLOCKED_CREDENTIAL'
      delivery.attemptCount = Number(delivery.attemptCount || 0) + 1
      delivery.nextAttemptAt = ''
      delivery.updatedAt = now
      delivery.lastError = 'Notification adapter retry worker blocked because delivery adapter credentials/configuration are not configured.'
    }
    for (const handoff of handoffs) {
      handoff.status = 'PAYMENT_PROVIDER_ADAPTER_BLOCKED_CREDENTIAL'
      handoff.attemptCount = Number(handoff.attemptCount || 0) + 1
      handoff.nextAttemptAt = ''
      handoff.updatedAt = now
      handoff.lastError = 'Payment provider adapter retry worker blocked because payment adapter credentials/configuration are not configured.'
    }
    if (items.length > 0) {
      state.auditLogs.unshift(auditLog('CHARGEBACK_ADAPTER_RETRY_WORKER_RUN', 'CHARGEBACK_ADAPTER_RETRY', 'due-outbox'))
    }
  }
  return {
    mode: 'ADAPTER_RETRY_WORKER',
    enabled: false,
    dryRun,
    externalAdaptersEnabled: false,
    scanLimit: limit,
    notificationCandidateCount: notifications.length,
    paymentCandidateCount: handoffs.length,
    updatedCount: dryRun ? 0 : items.length,
    items,
    generatedAt: now,
    note: dryRun
      ? 'Dry-run only; no external adapter calls or status updates were performed.'
      : 'Due adapter retry rows were blocked because external adapter credentials/configuration are not configured.',
  }
}


export function dueNotificationAdapterRetries(now) {
  return state.chargebackNotificationDeliveries
    .filter((delivery) => ['PENDING_DELIVERY_ADAPTER', 'DELIVERY_ADAPTER_RETRY_SCHEDULED'].includes(delivery.status))
    .filter((delivery) => isDueAt(delivery.nextAttemptAt, now))
}


export function duePaymentAdapterRetries(now) {
  return state.chargebackPaymentProviderHandoffs
    .filter((handoff) => ['PENDING_PAYMENT_PROVIDER_ADAPTER', 'PAYMENT_PROVIDER_ADAPTER_RETRY_SCHEDULED'].includes(handoff.status))
    .filter((handoff) => isDueAt(handoff.nextAttemptAt, now))
}


export function adapterRetryWorkerItem(itemType, record, toStatus, dryRun, note) {
  return {
    itemType,
    id: record.id,
    fromStatus: record.status,
    toStatus,
    attemptCount: dryRun ? Number(record.attemptCount || 0) : Number(record.attemptCount || 0) + 1,
    nextAttemptAt: dryRun ? record.nextAttemptAt || '' : '',
    note: dryRun ? `Due ${itemType.toLowerCase()} adapter retry candidate.` : note,
  }
}


export function isDueAt(value, now) {
  if (!value) {
    return true
  }
  return Date.parse(value) <= Date.parse(now)
}


export function createChargebackInvoiceDrafts(url) {
  const preview = chargebackPreview(url)
  const now = new Date().toISOString()
  const reason = String(url.searchParams.get('reason') || 'Chargeback invoice draft persisted from admin billing panel.').trim().slice(0, 512)
  const generatedDate = String(preview.generatedAt || now).slice(0, 10).replace(/-/g, '')
  const invoices = (preview.organizations || []).map((organization) => {
    const invoice = {
      id: state.chargebackInvoiceDraftSequence++,
      invoiceNumber: `OSMU-DRAFT-${generatedDate}-${organization.organizationId}`,
      status: 'DRAFT_REVIEW',
      finalInvoice: false,
      paymentRequest: false,
      organizationId: organization.organizationId,
      organizationName: organization.organizationName,
      currency: preview.currency,
      from: preview.from,
      to: preview.to,
      previewGeneratedAt: preview.generatedAt,
      eventScanLimit: preview.eventScanLimit,
      storageGbMonthRate: preview.rates?.storageGbMonthRate || 0,
      ingressGbRate: preview.rates?.ingressGbRate || 0,
      egressGbRate: preview.rates?.egressGbRate || 0,
      internalGbRate: preview.rates?.internalGbRate || 0,
      operationThousandRate: preview.rates?.operationThousandRate || 0,
      bucketCount: organization.bucketCount,
      objectCount: organization.objectCount,
      usedBytes: organization.usedBytes,
      storageCost: organization.projectedStorageCost,
      trafficCost: money(Number(organization.ingressCost || 0) + Number(organization.egressCost || 0) + Number(organization.internalCost || 0)),
      operationCost: organization.operationCost,
      estimatedTotalCost: organization.estimatedTotalCost,
      requestedBy: 'admin',
      approvedBy: '',
      reason: reason || 'Chargeback invoice draft persisted from admin billing panel.',
      approvalNote: '',
      createdAt: now,
      updatedAt: now,
      approvedAt: '',
      note: 'Internal review only - not a final legal invoice or payment request.',
    }
    state.chargebackInvoiceDrafts.unshift(invoice)
    return invoice
  })
  return {
    mode: 'DRAFT_REVIEW',
    status: 'DRAFT_REVIEW',
    finalInvoice: false,
    paymentRequest: false,
    persistedCount: invoices.length,
    invoices,
    generatedAt: new Date().toISOString(),
    note: 'Persisted for internal review only - not a final legal invoice or payment request.',
  }
}


export function chargebackInvoiceDrafts(url) {
  const limit = clampNumber(Number(url.searchParams.get('limit') || 50), 1, 200)
  const status = String(url.searchParams.get('status') || '').trim().toUpperCase()
  const invoices = (status
    ? state.chargebackInvoiceDrafts.filter((invoice) => invoice.status === status)
    : state.chargebackInvoiceDrafts).slice(0, limit)
  return {
    invoiceCount: invoices.length,
    invoices,
    generatedAt: new Date().toISOString(),
  }
}


export function approveChargebackInvoiceDraft(invoiceId, url) {
  const invoice = state.chargebackInvoiceDrafts.find((item) => item.id === invoiceId)
  if (!invoice) {
    return {
      status: 'NOT_FOUND',
      finalInvoice: false,
      paymentRequest: false,
      invoice: null,
      generatedAt: new Date().toISOString(),
      note: 'Chargeback invoice draft not found.',
    }
  }
  const now = new Date().toISOString()
  invoice.status = 'APPROVED_INTERNAL'
  invoice.approvedBy = 'admin'
  invoice.approvalNote = String(url.searchParams.get('approvalNote') || 'Internal chargeback invoice draft approved.').trim().slice(0, 512)
  invoice.approvedAt = now
  invoice.updatedAt = now
  return {
    status: 'APPROVED_INTERNAL',
    finalInvoice: false,
    paymentRequest: false,
    invoice,
    generatedAt: now,
    note: 'Approved internally for chargeback review only - not a final legal invoice or payment request.',
  }
}


export function finalizeChargebackInvoiceDraft(invoiceId, url) {
  const draft = state.chargebackInvoiceDrafts.find((item) => item.id === invoiceId)
  const now = new Date().toISOString()
  if (!draft || draft.status !== 'APPROVED_INTERNAL') {
    return {
      mode: 'FINAL_INVOICE',
      status: 'INVALID_DRAFT',
      paymentStatus: 'NOT_REQUESTED',
      finalInvoice: false,
      paymentRequest: false,
      invoice: null,
      generatedAt: now,
      note: 'Only APPROVED_INTERNAL invoice drafts can become final invoices.',
    }
  }
  const existing = state.chargebackFinalInvoices.find((invoice) => invoice.sourceDraftId === invoiceId)
  if (existing) {
    return {
      mode: 'FINAL_INVOICE',
      status: existing.status,
      paymentStatus: existing.paymentStatus,
      finalInvoice: true,
      paymentRequest: existing.paymentRequest,
      invoice: existing,
      generatedAt: now,
      note: 'Chargeback invoice draft already has a final invoice.',
    }
  }
  const finalInvoice = {
    ...draft,
    id: state.chargebackFinalInvoiceSequence++,
    sourceDraftId: draft.id,
    invoiceNumber: String(draft.invoiceNumber || '').startsWith('OSMU-DRAFT-')
      ? `OSMU-FINAL-${String(draft.invoiceNumber).slice('OSMU-DRAFT-'.length)}`
      : `OSMU-FINAL-${draft.invoiceNumber || draft.id}`,
    status: 'FINALIZED',
    paymentStatus: 'NOT_REQUESTED',
    finalInvoice: true,
    paymentRequest: false,
    finalizedBy: 'admin',
    paymentRequestedBy: '',
    paymentRecordedBy: '',
    finalizationNote: String(url.searchParams.get('finalizationNote') || 'Final chargeback invoice created from approved internal draft.').trim().slice(0, 512),
    paymentRequestNote: '',
    paymentReference: '',
    finalizedAt: now,
    paymentRequestedAt: '',
    paidAt: '',
    updatedAt: now,
    note: 'Final legal chargeback invoice created; payment request is not sent until explicitly requested.',
  }
  state.chargebackFinalInvoices.unshift(finalInvoice)
  return {
    mode: 'FINAL_INVOICE',
    status: 'FINALIZED',
    paymentStatus: 'NOT_REQUESTED',
    finalInvoice: true,
    paymentRequest: false,
    invoice: finalInvoice,
    generatedAt: now,
    note: 'Final invoice created from approved internal chargeback draft; no payment request has been sent.',
  }
}


export function chargebackFinalInvoices(url) {
  const limit = clampNumber(Number(url.searchParams.get('limit') || 50), 1, 200)
  const status = String(url.searchParams.get('status') || '').trim().toUpperCase()
  const invoices = (status
    ? state.chargebackFinalInvoices.filter((invoice) => invoice.status === status)
    : state.chargebackFinalInvoices).slice(0, limit)
  return {
    invoiceCount: invoices.length,
    invoices,
    generatedAt: new Date().toISOString(),
  }
}


export function requestChargebackInvoicePayment(invoiceId, url) {
  const invoice = state.chargebackFinalInvoices.find((item) => item.id === invoiceId)
  const now = new Date().toISOString()
  if (!invoice || invoice.status !== 'FINALIZED') {
    return {
      mode: 'PAYMENT_REQUEST',
      status: 'INVALID_INVOICE',
      paymentStatus: invoice?.paymentStatus || 'NOT_REQUESTED',
      finalInvoice: Boolean(invoice),
      paymentRequest: false,
      invoice: invoice || null,
      generatedAt: now,
      note: 'Only FINALIZED invoices can request payment.',
    }
  }
  invoice.status = 'PAYMENT_REQUESTED'
  invoice.paymentStatus = 'REQUESTED'
  invoice.paymentRequest = true
  invoice.paymentRequestedBy = 'admin'
  invoice.paymentRequestNote = String(url.searchParams.get('paymentRequestNote') || 'Manual chargeback payment workflow update.').trim().slice(0, 512)
  invoice.paymentRequestedAt = now
  invoice.updatedAt = now
  invoice.note = 'Final invoice payment request recorded for billing operations.'
  return {
    mode: 'PAYMENT_REQUEST',
    status: 'PAYMENT_REQUESTED',
    paymentStatus: 'REQUESTED',
    finalInvoice: true,
    paymentRequest: true,
    invoice,
    generatedAt: now,
    note: 'Payment request recorded for the final chargeback invoice.',
  }
}


export function recordChargebackInvoicePayment(invoiceId, url) {
  const invoice = state.chargebackFinalInvoices.find((item) => item.id === invoiceId)
  const now = new Date().toISOString()
  if (!invoice || invoice.status !== 'PAYMENT_REQUESTED') {
    return {
      mode: 'PAYMENT_RECORD',
      status: 'INVALID_INVOICE',
      paymentStatus: invoice?.paymentStatus || 'NOT_REQUESTED',
      finalInvoice: Boolean(invoice),
      paymentRequest: Boolean(invoice?.paymentRequest),
      invoice: invoice || null,
      generatedAt: now,
      note: 'Only PAYMENT_REQUESTED invoices can be marked paid.',
    }
  }
  invoice.status = 'PAID'
  invoice.paymentStatus = 'PAID'
  invoice.paymentRequest = true
  invoice.paymentRecordedBy = 'admin'
  invoice.paymentReference = String(url.searchParams.get('paymentReference') || `MANUAL-${now.slice(0, 10)}`).trim().slice(0, 512)
  invoice.paymentRequestNote = String(url.searchParams.get('paymentNote') || invoice.paymentRequestNote || 'Manual chargeback payment workflow update.').trim().slice(0, 512)
  invoice.paidAt = now
  invoice.updatedAt = now
  invoice.note = 'Final invoice payment recorded for billing operations.'
  return {
    mode: 'PAYMENT_RECORD',
    status: 'PAID',
    paymentStatus: 'PAID',
    finalInvoice: true,
    paymentRequest: true,
    invoice,
    generatedAt: now,
    note: 'Payment record attached to the final chargeback invoice.',
  }
}


export function chargebackPaymentProviderHandoffPreview(invoiceId, url) {
  const invoice = state.chargebackFinalInvoices.find((item) => item.id === invoiceId)
  const now = new Date().toISOString()
  if (!invoice || invoice.status !== 'PAYMENT_REQUESTED') {
    return {
      mode: 'PREVIEW',
      provider: paymentProvider(url),
      targetAccount: paymentTargetAccount(url),
      externalPaymentEnabled: false,
      invoice: invoice || null,
      payload: {},
      generatedAt: now,
      note: 'Only PAYMENT_REQUESTED invoices can be queued for payment provider handoff.',
    }
  }
  const provider = paymentProvider(url)
  const targetAccount = paymentTargetAccount(url)
  return {
    mode: 'PREVIEW',
    provider,
    targetAccount,
    externalPaymentEnabled: false,
    invoice,
    payload: chargebackPaymentProviderPayload(invoice, provider, targetAccount),
    generatedAt: now,
    note: 'Preview only - no external payment provider was called.',
  }
}


export function queueChargebackPaymentProviderHandoff(invoiceId, url) {
  const preview = chargebackPaymentProviderHandoffPreview(invoiceId, url)
  const now = new Date().toISOString()
  if (!preview.invoice || preview.invoice.status !== 'PAYMENT_REQUESTED') {
    return {
      mode: 'OUTBOX',
      status: 'INVALID_INVOICE',
      externalPaymentEnabled: false,
      handoff: null,
      generatedAt: now,
      note: preview.note,
    }
  }
  const handoff = {
    id: state.chargebackPaymentProviderHandoffSequence++,
    finalInvoiceId: preview.invoice.id,
    invoiceNumber: preview.invoice.invoiceNumber,
    organizationId: preview.invoice.organizationId,
    organizationName: preview.invoice.organizationName,
    currency: preview.invoice.currency,
    amount: Number(preview.invoice.estimatedTotalCost || 0),
    provider: preview.provider,
    targetAccount: preview.targetAccount,
    status: 'PENDING_PAYMENT_PROVIDER_ADAPTER',
    attemptCount: 0,
    nextAttemptAt: '',
    payloadJson: JSON.stringify(preview.payload),
    requestedBy: 'admin',
    reason: String(url.searchParams.get('reason') || 'Chargeback payment provider handoff queued from admin billing panel.').trim().slice(0, 512),
    createdAt: now,
    updatedAt: now,
    lastError: '',
  }
  state.chargebackPaymentProviderHandoffs.unshift(handoff)
  state.auditLogs.unshift(auditLog('CHARGEBACK_FINAL_INVOICE_PAYMENT_PROVIDER_HANDOFF_QUEUE', 'CHARGEBACK_FINAL_INVOICE', String(invoiceId)))
  return {
    mode: 'OUTBOX',
    status: 'PENDING_PAYMENT_PROVIDER_ADAPTER',
    externalPaymentEnabled: false,
    handoff,
    generatedAt: now,
    note: 'Recorded in payment provider handoff outbox; no external payment provider was called.',
  }
}


export function chargebackPaymentProviderHandoffs(url) {
  const limit = clampNumber(Number(url.searchParams.get('limit') || 50), 1, 200)
  const status = String(url.searchParams.get('status') || '').trim().toUpperCase()
  const handoffs = (status
    ? state.chargebackPaymentProviderHandoffs.filter((handoff) => handoff.status === status)
    : state.chargebackPaymentProviderHandoffs).slice(0, limit)
  return {
    handoffCount: handoffs.length,
    handoffs,
    generatedAt: new Date().toISOString(),
  }
}


export function recordChargebackPaymentProviderAdapterResult(handoffId, url) {
  const handoff = state.chargebackPaymentProviderHandoffs.find((item) => item.id === handoffId)
  const now = new Date().toISOString()
  if (!handoff) {
    return {
      mode: 'ADAPTER_RESULT',
      status: 'NOT_FOUND',
      externalPaymentEnabled: false,
      handoff: null,
      recordedAt: now,
      note: 'Chargeback payment provider handoff not found.',
    }
  }
  const result = adapterResult(url)
  handoff.status = paymentProviderAdapterStatus(result)
  handoff.attemptCount = Number(handoff.attemptCount || 0) + 1
  handoff.nextAttemptAt = adapterNextAttemptAt(result, url, now)
  handoff.updatedAt = now
  handoff.lastError = adapterLastError(
    result,
    url,
    'Payment provider adapter waiting for credential/configuration reference.',
    'Payment provider adapter retry scheduled.'
  )
  state.auditLogs.unshift(auditLog('CHARGEBACK_PAYMENT_PROVIDER_ADAPTER_RESULT_RECORD', 'CHARGEBACK_PAYMENT_PROVIDER_HANDOFF', String(handoffId)))
  return {
    mode: 'ADAPTER_RESULT',
    status: handoff.status,
    externalPaymentEnabled: false,
    handoff,
    recordedAt: now,
    note: adapterResultNote(result, 'payment provider'),
  }
}


export function sendChargebackPaymentProviderAdapter(handoffId) {
  const handoff = state.chargebackPaymentProviderHandoffs.find((item) => item.id === handoffId)
  const now = new Date().toISOString()
  if (!handoff) {
    return {
      mode: 'ADAPTER_RESULT',
      status: 'NOT_FOUND',
      externalPaymentEnabled: false,
      handoff: null,
      recordedAt: now,
      note: 'Chargeback payment provider handoff not found.',
    }
  }
  handoff.status = 'PAYMENT_PROVIDER_ADAPTER_SUCCEEDED'
  handoff.attemptCount = Number(handoff.attemptCount || 0) + 1
  handoff.nextAttemptAt = ''
  handoff.updatedAt = now
  handoff.lastError = ''
  state.auditLogs.unshift(auditLog('CHARGEBACK_PAYMENT_PROVIDER_ADAPTER_SEND', 'CHARGEBACK_PAYMENT_PROVIDER_HANDOFF', String(handoffId)))
  return {
    mode: 'ADAPTER_RESULT',
    status: handoff.status,
    externalPaymentEnabled: true,
    handoff,
    recordedAt: now,
    note: 'Payment provider adapter delivered this handoff row.',
  }
}


export function chargebackPaymentProviderAdapterReadiness() {
  const profiles = ['GENERIC', 'CARD', 'BANK', 'TAX', 'ERP'].map((profile) => {
    const sampleProvider = profile === 'GENERIC' ? 'MANUAL_AP' : `${profile}_PROVIDER`
    const nativeApiSupported = profile !== 'GENERIC'
    return {
      providerProfile: profile,
      sampleProvider,
      adapterMode: nativeApiSupported ? 'NATIVE_API_UNCONFIGURED' : 'UNCONFIGURED',
      status: nativeApiSupported ? 'NATIVE_API_CONFIGURATION_REQUIRED' : 'ACTION_REQUIRED',
      webhookProfileConfigured: false,
      nativeApiSupported,
      nativeApiReady: false,
      requiredConfiguration: paymentProviderAdapterRequirement(profile),
      note: nativeApiSupported
        ? `${profile} handoff can use the native API bridge after endpoint URL and auth-header value are configured.`
        : `${profile} handoff needs a configured webhook profile before external send.`,
    }
  })
  return {
    mode: 'PAYMENT_PROVIDER_ADAPTER_READINESS',
    status: 'ACTION_REQUIRED',
    nativeApiSupported: true,
    nativeApiReady: false,
    profileCount: profiles.length,
    webhookReadyProfileCount: 0,
    nativeApiReadyProfileCount: 0,
    profiles,
    generatedAt: new Date().toISOString(),
    scopePolicy: 'Mock readiness checks configuration shape only and does not call provider APIs.',
    secretPolicy: 'Webhook/native endpoint URLs, secret/auth header values, signing secrets, provider credentials, raw provider responses, and customer payment data are never returned.',
    note: 'Configure generic/provider-specific webhook profiles or CARD/BANK/TAX/ERP native API bridge endpoint URL plus auth-header value before sending handoff rows.',
  }
}


export function chargebackPaymentProviderPayload(invoice, provider, targetAccount) {
  return {
    eventType: 'chargeback.payment_provider.handoff',
    finalInvoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    organizationId: invoice.organizationId,
    organizationName: invoice.organizationName,
    currency: invoice.currency,
    amount: Number(invoice.estimatedTotalCost || 0),
    paymentStatus: invoice.paymentStatus,
    provider,
    providerProfile: paymentProviderProfile(provider),
    targetAccount,
    externalPaymentEnabled: false,
  }
}


export function paymentProvider(url) {
  return String(url.searchParams.get('paymentProvider') || 'MANUAL_AP')
    .trim()
    .toUpperCase()
    .replaceAll(' ', '_')
    .slice(0, 64) || 'MANUAL_AP'
}


export function paymentProviderProfile(provider) {
  const normalized = String(provider || '').trim().toUpperCase().replaceAll('-', '_').replaceAll(' ', '_')
  if (normalized.startsWith('CARD')) {
    return 'CARD'
  }
  if (normalized.startsWith('BANK')) {
    return 'BANK'
  }
  if (normalized.startsWith('TAX')) {
    return 'TAX'
  }
  if (normalized.startsWith('ERP')) {
    return 'ERP'
  }
  return 'GENERIC'
}


export function paymentProviderAdapterRequirement(profile) {
  if (profile === 'CARD') {
    return 'Set osmu.billing.payment-provider.card.webhook-url, the generic payment-provider webhook, or osmu.billing.payment-provider.card.native-api-url plus osmu.billing.payment-provider.card.native-api-auth-header-value.'
  }
  if (profile === 'BANK') {
    return 'Set osmu.billing.payment-provider.bank.webhook-url, the generic payment-provider webhook, or osmu.billing.payment-provider.bank.native-api-url plus osmu.billing.payment-provider.bank.native-api-auth-header-value.'
  }
  if (profile === 'TAX') {
    return 'Set osmu.billing.payment-provider.tax.webhook-url, the generic payment-provider webhook, or osmu.billing.payment-provider.tax.native-api-url plus osmu.billing.payment-provider.tax.native-api-auth-header-value.'
  }
  if (profile === 'ERP') {
    return 'Set osmu.billing.payment-provider.erp.webhook-url, the generic payment-provider webhook, or osmu.billing.payment-provider.erp.native-api-url plus osmu.billing.payment-provider.erp.native-api-auth-header-value.'
  }
  return 'Set osmu.billing.payment-provider.webhook-url for generic/manual payment-provider handoff delivery.'
}


export function paymentTargetAccount(url) {
  return String(url.searchParams.get('paymentTargetAccount') || 'UNCONFIGURED').trim().slice(0, 512) || 'UNCONFIGURED'
}


export function adapterResult(url) {
  const result = String(url.searchParams.get('result') || 'BLOCKED_CREDENTIAL')
    .trim()
    .toUpperCase()
    .replaceAll('-', '_')
    .replaceAll(' ', '_')
  if (result === 'BLOCKED_SECRET' || result === 'SECRET_REQUIRED') {
    return 'BLOCKED_CREDENTIAL'
  }
  return ['SUCCESS', 'RETRY', 'BLOCKED_CREDENTIAL'].includes(result) ? result : 'BLOCKED_CREDENTIAL'
}


export function notificationAdapterStatus(result) {
  if (result === 'SUCCESS') {
    return 'DELIVERY_ADAPTER_SUCCEEDED'
  }
  if (result === 'RETRY') {
    return 'DELIVERY_ADAPTER_RETRY_SCHEDULED'
  }
  return 'DELIVERY_ADAPTER_BLOCKED_CREDENTIAL'
}


export function paymentProviderAdapterStatus(result) {
  if (result === 'SUCCESS') {
    return 'PAYMENT_PROVIDER_ADAPTER_SUCCEEDED'
  }
  if (result === 'RETRY') {
    return 'PAYMENT_PROVIDER_ADAPTER_RETRY_SCHEDULED'
  }
  return 'PAYMENT_PROVIDER_ADAPTER_BLOCKED_CREDENTIAL'
}


export function adapterNextAttemptAt(result, url, now) {
  if (result !== 'RETRY') {
    return ''
  }
  const retryDelayMinutes = clampNumber(Number(url.searchParams.get('retryDelayMinutes') || 60), 1, 1440)
  return new Date(Date.parse(now) + retryDelayMinutes * 60 * 1000).toISOString()
}


export function adapterLastError(result, url, blockedFallback, retryFallback) {
  if (result === 'SUCCESS') {
    return ''
  }
  return String(url.searchParams.get('lastError') || (result === 'RETRY' ? retryFallback : blockedFallback))
    .trim()
    .slice(0, 512)
}


export function adapterResultNote(result, adapterName) {
  if (result === 'SUCCESS') {
    return `Recorded ${adapterName} adapter success result; no external call was made by this API.`
  }
  if (result === 'RETRY') {
    return `Recorded retryable ${adapterName} adapter result and scheduled the next attempt.`
  }
  return `Recorded blocked ${adapterName} adapter result without storing credentials or raw provider responses.`
}


export function createBillingPricingPolicyProposal(payload = {}) {
  const now = new Date().toISOString()
  const proposedPolicy = saveBillingPricingPolicy(payload)
  const proposal = {
    id: state.billingPricingPolicyProposalSequence++,
    status: 'PENDING_APPROVAL',
    approvedPriceList: false,
    currency: proposedPolicy.currency,
    storageGbMonthRate: proposedPolicy.storageGbMonthRate,
    ingressGbRate: proposedPolicy.ingressGbRate,
    egressGbRate: proposedPolicy.egressGbRate,
    internalGbRate: proposedPolicy.internalGbRate,
    operationThousandRate: proposedPolicy.operationThousandRate,
    warningAmount: proposedPolicy.warningAmount,
    criticalAmount: proposedPolicy.criticalAmount,
    eventScanLimit: proposedPolicy.eventScanLimit,
    requestedBy: 'admin',
    approvedBy: '',
    reason: String(payload.reason || 'Billing pricing policy proposal').trim().slice(0, 512),
    approvalNote: '',
    commercialApprovedBy: '',
    commercialApprovalReference: '',
    commercialApprovalNote: '',
    createdAt: now,
    updatedAt: now,
    approvedAt: '',
    appliedAt: '',
    commercialApprovedAt: '',
    commercialEffectiveFrom: '',
  }
  state.billingPricingPolicyProposals.unshift(proposal)
  state.auditLogs.unshift(auditLog('BILLING_PRICING_POLICY_PROPOSAL_CREATE', 'BILLING_PRICING_POLICY_PROPOSAL', String(proposal.id)))
  return {
    status: 'PENDING_APPROVAL',
    approvedPriceList: false,
    proposal,
    generatedAt: now,
    note: 'Pricing policy proposal is waiting for internal approval and is not an approved external price list.',
  }
}


export function billingPricingPolicyProposals(url) {
  const limit = clampNumber(Number(url.searchParams.get('limit') || 50), 1, 200)
  const status = String(url.searchParams.get('status') || '').trim().toUpperCase()
  const proposals = (status
    ? state.billingPricingPolicyProposals.filter((proposal) => proposal.status === status)
    : state.billingPricingPolicyProposals).slice(0, limit)
  return {
    proposalCount: proposals.length,
    proposals,
    generatedAt: new Date().toISOString(),
  }
}


export function approveBillingPricingPolicyProposal(proposalId, url) {
  const proposal = state.billingPricingPolicyProposals.find((item) => item.id === proposalId)
  if (!proposal) {
    return {
      status: 'NOT_FOUND',
      approvedPriceList: false,
      proposal: null,
      appliedPolicy: state.billingPricingPolicy,
      generatedAt: new Date().toISOString(),
      note: 'Billing pricing policy proposal not found.',
    }
  }
  if (proposal.status !== 'PENDING_APPROVAL') {
    return {
      status: proposal.status,
      approvedPriceList: false,
      proposal,
      appliedPolicy: state.billingPricingPolicy,
      generatedAt: new Date().toISOString(),
      note: 'Only pending pricing policy proposals can be approved.',
    }
  }
  const now = new Date().toISOString()
  state.billingPricingPolicy = saveBillingPricingPolicy(proposal)
  proposal.status = 'APPROVED_APPLIED'
  proposal.approvedPriceList = false
  proposal.approvedBy = 'admin'
  proposal.approvalNote = String(url.searchParams.get('approvalNote') || 'Internal billing pricing policy proposal approved.').trim().slice(0, 512)
  proposal.approvedAt = now
  proposal.appliedAt = now
  proposal.updatedAt = now
  state.auditLogs.unshift(auditLog('BILLING_PRICING_POLICY_PROPOSAL_APPROVE', 'BILLING_PRICING_POLICY_PROPOSAL', String(proposal.id)))
  return {
    status: 'APPROVED_APPLIED',
    approvedPriceList: false,
    proposal,
    appliedPolicy: state.billingPricingPolicy,
    generatedAt: now,
    note: 'Pricing policy proposal was approved for internal chargeback calculation only; it is not a final legal price list.',
  }
}


export function approveBillingPricingPolicyProposalPriceList(proposalId, url) {
  const proposal = state.billingPricingPolicyProposals.find((item) => item.id === proposalId)
  if (!proposal) {
    return {
      status: 'NOT_FOUND',
      approvedPriceList: false,
      proposal: null,
      appliedPolicy: state.billingPricingPolicy,
      generatedAt: new Date().toISOString(),
      note: 'Billing pricing policy proposal not found.',
    }
  }
  if (proposal.status !== 'APPROVED_APPLIED') {
    return {
      status: proposal.status,
      approvedPriceList: Boolean(proposal.approvedPriceList),
      proposal,
      appliedPolicy: state.billingPricingPolicy,
      generatedAt: new Date().toISOString(),
      note: 'Only internally approved pricing policy proposals can become approved price lists.',
    }
  }
  const now = new Date().toISOString()
  const approvalReference = String(url.searchParams.get('approvalReference') || '').trim().slice(0, 128)
  const effectiveFrom = String(url.searchParams.get('effectiveFrom') || now).trim()
  proposal.status = 'PRICE_LIST_APPROVED'
  proposal.approvedPriceList = true
  proposal.commercialApprovedBy = 'admin'
  proposal.commercialApprovalReference = approvalReference
  proposal.commercialApprovalNote = String(url.searchParams.get('approvalNote') || '').trim().slice(0, 512)
  proposal.commercialApprovedAt = now
  proposal.commercialEffectiveFrom = effectiveFrom
  proposal.updatedAt = now
  state.auditLogs.unshift(auditLog('BILLING_PRICING_POLICY_PRICE_LIST_APPROVE', 'BILLING_PRICING_POLICY_PROPOSAL', String(proposal.id)))
  return {
    status: 'PRICE_LIST_APPROVED',
    approvedPriceList: true,
    proposal,
    appliedPolicy: state.billingPricingPolicy,
    generatedAt: now,
    note: 'Pricing policy proposal was recorded as an approved external commercial price list reference.',
  }
}


export function chargebackPreviewCsv(url) {
  const preview = chargebackPreview(url)
  const rates = preview.rates || {}
  const organizations = preview.organizations || []
  const totalRow = [
    'TOTAL',
    preview.currency,
    preview.from,
    preview.to,
    preview.generatedAt,
    preview.eventScanLimit,
    preview.scannedEventCount,
    preview.organizationCount,
    '',
    'TOTAL',
    preview.bucketCount,
    organizations.reduce((sum, organization) => sum + Number(organization.objectCount || 0), 0),
    preview.usedBytes,
    preview.ingressBytes,
    preview.egressBytes,
    preview.internalBytes,
    preview.billableOperationCount,
    preview.failedOperationCount,
    preview.cancelledOperationCount,
    rates.storageGbMonthRate,
    rates.ingressGbRate,
    rates.egressGbRate,
    rates.internalGbRate,
    rates.operationThousandRate,
    money(organizations.reduce((sum, organization) => sum + Number(organization.projectedStorageCost || 0), 0)),
    money(organizations.reduce((sum, organization) => sum + Number(organization.ingressCost || 0), 0)),
    money(organizations.reduce((sum, organization) => sum + Number(organization.egressCost || 0), 0)),
    money(organizations.reduce((sum, organization) => sum + Number(organization.internalCost || 0), 0)),
    money(organizations.reduce((sum, organization) => sum + Number(organization.operationCost || 0), 0)),
    preview.estimatedTotalCost,
  ]
  const rows = [
    ['rowType', 'currency', 'from', 'to', 'generatedAt', 'eventScanLimit', 'scannedEventCount', 'organizationCount', 'organizationId', 'organizationName', 'bucketCount', 'objectCount', 'usedBytes', 'ingressBytes', 'egressBytes', 'internalBytes', 'billableOperationCount', 'failedOperationCount', 'cancelledOperationCount', 'storageGbMonthRate', 'ingressGbRate', 'egressGbRate', 'internalGbRate', 'operationThousandRate', 'projectedStorageCost', 'ingressCost', 'egressCost', 'internalCost', 'operationCost', 'estimatedTotalCost'],
    totalRow,
    ...organizations.map((organization) => [
      'ORGANIZATION',
      preview.currency,
      preview.from,
      preview.to,
      preview.generatedAt,
      preview.eventScanLimit,
      preview.scannedEventCount,
      '',
      organization.organizationId,
      organization.organizationName,
      organization.bucketCount,
      organization.objectCount,
      organization.usedBytes,
      organization.ingressBytes,
      organization.egressBytes,
      organization.internalBytes,
      organization.billableOperationCount,
      organization.failedOperationCount,
      organization.cancelledOperationCount,
      rates.storageGbMonthRate,
      rates.ingressGbRate,
      rates.egressGbRate,
      rates.internalGbRate,
      rates.operationThousandRate,
      organization.projectedStorageCost,
      organization.ingressCost,
      organization.egressCost,
      organization.internalCost,
      organization.operationCost,
      organization.estimatedTotalCost,
    ]),
  ]
  return rows.map((row) => row.map(csvCell).join(',')).join('\n') + '\n'
}


export function chargebackDailyRollupCsv(url) {
  const rollup = chargebackDailyRollup(url)
  const points = rollup.points || []
  const rows = [
    ['rowType', 'currency', 'generatedAt', 'rollupSource', 'granularity', 'days', 'limit', 'inputPointCount', 'pointCount', 'day', 'organizationId', 'organizationName', 'bucketCount', 'objectCount', 'usedBytes', 'ingressBytes', 'egressBytes', 'internalBytes', 'billableOperationCount', 'failedOperationCount', 'cancelledOperationCount', 'projectedStorageCost', 'ingressCost', 'egressCost', 'internalCost', 'operationCost', 'estimatedTotalCost', 'note'],
    [
      'TOTAL',
      rollup.currency,
      rollup.generatedAt,
      rollup.rollupSource,
      rollup.granularity,
      rollup.days,
      rollup.limit,
      rollup.inputPointCount,
      rollup.pointCount,
      '',
      '',
      'TOTAL',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      rollup.totalEstimatedCost,
      'Aggregate daily chargeback trend only - not a final invoice or AWS billing parity report.',
    ],
    ...points.map((point) => [
      'DAILY_ORGANIZATION',
      rollup.currency,
      rollup.generatedAt,
      rollup.rollupSource,
      rollup.granularity,
      rollup.days,
      rollup.limit,
      rollup.inputPointCount,
      rollup.pointCount,
      point.day,
      point.organizationId,
      point.organizationName,
      point.bucketCount,
      point.objectCount,
      point.usedBytes,
      point.ingressBytes,
      point.egressBytes,
      point.internalBytes,
      point.billableOperationCount,
      point.failedOperationCount,
      point.cancelledOperationCount,
      point.projectedStorageCost,
      point.ingressCost,
      point.egressCost,
      point.internalCost,
      point.operationCost,
      point.estimatedTotalCost,
      rollup.storageCostPolicy,
    ]),
  ]
  return rows.map((row) => row.map(csvCell).join(',')).join('\n') + '\n'
}


export function chargebackInvoiceDraftCsv(url) {
  const preview = chargebackPreview(url)
  const generatedDate = String(preview.generatedAt || new Date().toISOString()).slice(0, 10).replace(/-/g, '')
  const rows = [
    ['rowType', 'invoiceNumber', 'invoiceStatus', 'currency', 'from', 'to', 'generatedAt', 'organizationId', 'organizationName', 'bucketCount', 'objectCount', 'usedBytes', 'storageCost', 'trafficCost', 'operationCost', 'estimatedTotalCost', 'note'],
    ...(preview.organizations || []).map((organization) => [
      'DRAFT_INVOICE',
      `OSMU-DRAFT-${generatedDate}-${organization.organizationId}`,
      'DRAFT',
      preview.currency,
      preview.from,
      preview.to,
      preview.generatedAt,
      organization.organizationId,
      organization.organizationName,
      organization.bucketCount,
      organization.objectCount,
      organization.usedBytes,
      organization.projectedStorageCost,
      money(Number(organization.ingressCost || 0) + Number(organization.egressCost || 0) + Number(organization.internalCost || 0)),
      organization.operationCost,
      organization.estimatedTotalCost,
      'Preview only - not a final invoice or approved commercial price list.',
    ]),
  ]
  return rows.map((row) => row.map(csvCell).join(',')).join('\n') + '\n'
}


export function chargebackRates(url) {
  return {
    storageGbMonthRate: parseChargebackRate(url.searchParams.get('storageGbMonthRate'), state.billingPricingPolicy.storageGbMonthRate),
    ingressGbRate: parseChargebackRate(url.searchParams.get('ingressGbRate'), state.billingPricingPolicy.ingressGbRate),
    egressGbRate: parseChargebackRate(url.searchParams.get('egressGbRate'), state.billingPricingPolicy.egressGbRate),
    internalGbRate: parseChargebackRate(url.searchParams.get('internalGbRate'), state.billingPricingPolicy.internalGbRate),
    operationThousandRate: parseChargebackRate(url.searchParams.get('operationThousandRate'), state.billingPricingPolicy.operationThousandRate),
  }
}


export function chargebackOrganization(organization, events, rates) {
  const counters = chargebackCounters(events)
  const projectedStorageCost = costForBytes(rates.storageGbMonthRate, organization.usedBytes)
  const ingressCost = costForBytes(rates.ingressGbRate, counters.ingressBytes)
  const egressCost = costForBytes(rates.egressGbRate, counters.egressBytes)
  const internalCost = costForBytes(rates.internalGbRate, counters.internalBytes)
  const operationCost = costForOperations(rates.operationThousandRate, counters.billableOperationCount)
  return {
    organizationId: organization.id,
    organizationName: organization.name,
    bucketCount: organization.bucketCount,
    objectCount: organization.objectCount,
    usedBytes: organization.usedBytes,
    ingressBytes: counters.ingressBytes,
    egressBytes: counters.egressBytes,
    internalBytes: counters.internalBytes,
    billableOperationCount: counters.billableOperationCount,
    failedOperationCount: counters.failedOperationCount,
    cancelledOperationCount: counters.cancelledOperationCount,
    projectedStorageCost,
    ingressCost,
    egressCost,
    internalCost,
    operationCost,
    estimatedTotalCost: money(projectedStorageCost + ingressCost + egressCost + internalCost + operationCost),
  }
}


export function chargebackCounters(events) {
  return events.reduce((counters, event) => {
    if (event.status === 'FAILED' || event.eventType === 'FAILURE') {
      counters.failedOperationCount += 1
      return counters
    }
    if (event.status === 'CANCELLED' || event.eventType === 'CANCEL') {
      counters.cancelledOperationCount += 1
      return counters
    }
    if (event.status !== 'SUCCESS') return counters
    counters.billableOperationCount += 1
    const bytes = Math.max(0, Number(event.sizeBytes || 0))
    if (event.direction === 'INGRESS') counters.ingressBytes += bytes
    if (event.direction === 'EGRESS') counters.egressBytes += bytes
    if (event.direction === 'INTERNAL') counters.internalBytes += bytes
    return counters
  }, {
    ingressBytes: 0,
    egressBytes: 0,
    internalBytes: 0,
    billableOperationCount: 0,
    failedOperationCount: 0,
    cancelledOperationCount: 0,
  })
}


export function saveBillingPricingPolicy(payload = {}) {
  const current = state.billingPricingPolicy || defaultBillingPricingPolicy()
  const warningAmount = parseChargebackRate(payload.warningAmount, current.warningAmount)
  const criticalAmount = parseChargebackRate(payload.criticalAmount, current.criticalAmount)
  if (criticalAmount > 0 && warningAmount > 0 && criticalAmount < warningAmount) {
    throw new Error('criticalAmount must be zero or greater than or equal to warningAmount.')
  }
  return {
    currency: String(payload.currency || current.currency || 'USD').trim().toUpperCase().slice(0, 12) || 'USD',
    storageGbMonthRate: parseChargebackRate(payload.storageGbMonthRate, current.storageGbMonthRate),
    ingressGbRate: parseChargebackRate(payload.ingressGbRate, current.ingressGbRate),
    egressGbRate: parseChargebackRate(payload.egressGbRate, current.egressGbRate),
    internalGbRate: parseChargebackRate(payload.internalGbRate, current.internalGbRate),
    operationThousandRate: parseChargebackRate(payload.operationThousandRate, current.operationThousandRate),
    warningAmount,
    criticalAmount,
    eventScanLimit: normalizeChargebackEventLimit(Number(payload.eventScanLimit || current.eventScanLimit || 10000)),
    updatedAt: new Date().toISOString(),
  }
}


export function parseChargebackRate(value, fallback = 0) {
  const number = Number(value ?? fallback)
  return Number.isFinite(number) && number > 0 ? money(number) : 0
}


export function normalizeChargebackEventLimit(limit) {
  if (!Number.isFinite(limit) || limit <= 0) return 10000
  return Math.min(50000, Math.floor(limit))
}


export function costForBytes(rate, bytes) {
  return money((Number(rate || 0) * Math.max(0, Number(bytes || 0))) / BYTES_PER_GIB)
}


export function costForOperations(rate, count) {
  return money((Number(rate || 0) * Math.max(0, Number(count || 0))) / 1000)
}


export function money(value) {
  return Math.round(Number(value || 0) * 1000000) / 1000000
}


export function clampNumber(value, min, max) {
  if (!Number.isFinite(value)) return min
  return Math.max(min, Math.min(max, value))
}


export function organizationUsageRows() {
  refreshBucketUsage()
  const usedBytes = state.buckets.reduce((sum, bucket) => sum + Number(bucket.usedBytes || 0), 0)
  return [{
    id: 1,
    name: 'Mock Organization',
    defaultQuotaBytes: 10 * BYTES_PER_GIB,
    bucketQuotaBytes: state.buckets.reduce((sum, bucket) => sum + Number(bucket.quotaBytes || 0), 0),
    bucketCount: state.buckets.length,
    objectCount: Array.from(state.objects.values()).reduce((sum, items) => sum + items.length, 0),
    usedBytes,
  }]
}


export function tryHandleAdminBillingRoute(request, response, path, jsonBody, url) {
  if (request.method === 'GET' && path === '/admin/billing/chargeback-preview') {
    sendJson(response, 200, apiData(chargebackPreview(url)))
    return true
  }
  if (request.method === 'GET' && path === '/admin/billing/chargeback-daily-rollup') {
    sendJson(response, 200, apiData(chargebackDailyRollup(url)))
    return true
  }
  if (request.method === 'GET' && path === '/admin/billing/chargeback-alerts') {
    sendJson(response, 200, apiData(chargebackAlerts(url)))
    return true
  }
  if (request.method === 'GET' && path === '/admin/billing/chargeback-alert-notifications/preview') {
    sendJson(response, 200, apiData(chargebackAlertNotificationPreview(url)))
    return true
  }
  if (request.method === 'POST' && path === '/admin/billing/chargeback-alert-notifications/outbox') {
    sendJson(response, 200, apiData(queueChargebackAlertNotifications(url)))
    return true
  }
  if (request.method === 'GET' && path === '/admin/billing/chargeback-alert-notifications/outbox') {
    sendJson(response, 200, apiData(chargebackAlertNotificationOutbox(url)))
    return true
  }
  if (request.method === 'GET' && path === '/admin/billing/chargeback-adapter-retry-worker/status') {
    sendJson(response, 200, apiData(chargebackAdapterRetryWorker(url, true)))
    return true
  }
  if (request.method === 'POST' && path === '/admin/billing/chargeback-adapter-retry-worker/run') {
    sendJson(response, 200, apiData(chargebackAdapterRetryWorker(url, String(url.searchParams.get('dryRun') ?? 'true') !== 'false')))
    return true
  }
  const chargebackNotificationAdapterSendMatch = path.match(/^\/admin\/billing\/chargeback-alert-notifications\/outbox\/(\d+)\/adapter-send$/)
  if (request.method === 'POST' && chargebackNotificationAdapterSendMatch) {
    sendJson(response, 200, apiData(sendChargebackNotificationAdapter(Number(chargebackNotificationAdapterSendMatch[1]))))
    return true
  }
  const chargebackNotificationAdapterResultMatch = path.match(/^\/admin\/billing\/chargeback-alert-notifications\/outbox\/(\d+)\/adapter-result$/)
  if (request.method === 'POST' && chargebackNotificationAdapterResultMatch) {
    sendJson(response, 200, apiData(recordChargebackNotificationAdapterResult(Number(chargebackNotificationAdapterResultMatch[1]), url)))
    return true
  }
  if (request.method === 'POST' && path === '/admin/billing/chargeback-invoice-drafts') {
    sendJson(response, 200, apiData(createChargebackInvoiceDrafts(url)))
    return true
  }
  if (request.method === 'GET' && path === '/admin/billing/chargeback-invoice-drafts') {
    sendJson(response, 200, apiData(chargebackInvoiceDrafts(url)))
    return true
  }
  const invoiceDraftApproveMatch = path.match(/^\/admin\/billing\/chargeback-invoice-drafts\/(\d+)\/approve$/)
  if (request.method === 'POST' && invoiceDraftApproveMatch) {
    sendJson(response, 200, apiData(approveChargebackInvoiceDraft(Number(invoiceDraftApproveMatch[1]), url)))
    return true
  }
  const invoiceDraftFinalizeMatch = path.match(/^\/admin\/billing\/chargeback-invoice-drafts\/(\d+)\/finalize$/)
  if (request.method === 'POST' && invoiceDraftFinalizeMatch) {
    sendJson(response, 200, apiData(finalizeChargebackInvoiceDraft(Number(invoiceDraftFinalizeMatch[1]), url)))
    return true
  }
  if (request.method === 'GET' && path === '/admin/billing/chargeback-invoices') {
    sendJson(response, 200, apiData(chargebackFinalInvoices(url)))
    return true
  }
  const finalInvoicePaymentRequestMatch = path.match(/^\/admin\/billing\/chargeback-invoices\/(\d+)\/payment-request$/)
  if (request.method === 'POST' && finalInvoicePaymentRequestMatch) {
    sendJson(response, 200, apiData(requestChargebackInvoicePayment(Number(finalInvoicePaymentRequestMatch[1]), url)))
    return true
  }
  const finalInvoicePaymentHandoffPreviewMatch = path.match(/^\/admin\/billing\/chargeback-invoices\/(\d+)\/payment-provider-handoff\/preview$/)
  if (request.method === 'GET' && finalInvoicePaymentHandoffPreviewMatch) {
    sendJson(response, 200, apiData(chargebackPaymentProviderHandoffPreview(Number(finalInvoicePaymentHandoffPreviewMatch[1]), url)))
    return true
  }
  const finalInvoicePaymentHandoffMatch = path.match(/^\/admin\/billing\/chargeback-invoices\/(\d+)\/payment-provider-handoff$/)
  if (request.method === 'POST' && finalInvoicePaymentHandoffMatch) {
    sendJson(response, 200, apiData(queueChargebackPaymentProviderHandoff(Number(finalInvoicePaymentHandoffMatch[1]), url)))
    return true
  }
  if (request.method === 'GET' && path === '/admin/billing/chargeback-payment-provider-handoffs') {
    sendJson(response, 200, apiData(chargebackPaymentProviderHandoffs(url)))
    return true
  }
  if (request.method === 'GET' && path === '/admin/billing/payment-provider-adapter-readiness') {
    sendJson(response, 200, apiData(chargebackPaymentProviderAdapterReadiness()))
    return true
  }
  const chargebackPaymentProviderAdapterResultMatch = path.match(/^\/admin\/billing\/chargeback-payment-provider-handoffs\/(\d+)\/adapter-result$/)
  if (request.method === 'POST' && chargebackPaymentProviderAdapterResultMatch) {
    sendJson(response, 200, apiData(recordChargebackPaymentProviderAdapterResult(Number(chargebackPaymentProviderAdapterResultMatch[1]), url)))
    return true
  }
  const chargebackPaymentProviderAdapterSendMatch = path.match(/^\/admin\/billing\/chargeback-payment-provider-handoffs\/(\d+)\/adapter-send$/)
  if (request.method === 'POST' && chargebackPaymentProviderAdapterSendMatch) {
    sendJson(response, 200, apiData(sendChargebackPaymentProviderAdapter(Number(chargebackPaymentProviderAdapterSendMatch[1]))))
    return true
  }
  const finalInvoicePaymentRecordMatch = path.match(/^\/admin\/billing\/chargeback-invoices\/(\d+)\/payment-record$/)
  if (request.method === 'POST' && finalInvoicePaymentRecordMatch) {
    sendJson(response, 200, apiData(recordChargebackInvoicePayment(Number(finalInvoicePaymentRecordMatch[1]), url)))
    return true
  }
  if (request.method === 'GET' && path === '/admin/billing/chargeback-preview/export.csv') {
    sendCsv(response, 'osmu-chargeback-preview.csv', chargebackPreviewCsv(url))
    return true
  }
  if (request.method === 'GET' && path === '/admin/billing/chargeback-daily-rollup/export.csv') {
    sendCsv(response, 'osmu-chargeback-daily-rollup.csv', chargebackDailyRollupCsv(url))
    return true
  }
  if (request.method === 'GET' && path === '/admin/billing/chargeback-invoice-draft/export.csv') {
    sendCsv(response, 'osmu-chargeback-invoice-draft.csv', chargebackInvoiceDraftCsv(url))
    return true
  }
  if (request.method === 'POST' && path === '/admin/billing/pricing-policy-proposals') {
    sendJson(response, 200, apiData(createBillingPricingPolicyProposal(jsonBody)))
    return true
  }
  if (request.method === 'GET' && path === '/admin/billing/pricing-policy-proposals') {
    sendJson(response, 200, apiData(billingPricingPolicyProposals(url)))
    return true
  }
  const pricingPolicyProposalApproveMatch = path.match(/^\/admin\/billing\/pricing-policy-proposals\/(\d+)\/approve$/)
  if (request.method === 'POST' && pricingPolicyProposalApproveMatch) {
    sendJson(response, 200, apiData(approveBillingPricingPolicyProposal(Number(pricingPolicyProposalApproveMatch[1]), url)))
    return true
  }
  const pricingPolicyProposalCommercialApproveMatch = path.match(/^\/admin\/billing\/pricing-policy-proposals\/(\d+)\/commercial-approval$/)
  if (request.method === 'POST' && pricingPolicyProposalCommercialApproveMatch) {
    sendJson(response, 200, apiData(approveBillingPricingPolicyProposalPriceList(Number(pricingPolicyProposalCommercialApproveMatch[1]), url)))
    return true
  }
  if (request.method === 'GET' && path === '/admin/billing/pricing-policy') {
    sendJson(response, 200, apiData(state.billingPricingPolicy))
    return true
  }
  if (request.method === 'PUT' && path === '/admin/billing/pricing-policy') {
    state.billingPricingPolicy = saveBillingPricingPolicy(jsonBody)
    state.auditLogs.unshift(auditLog('BILLING_PRICING_POLICY_SAVE', 'BILLING_PRICING_POLICY', 'global'))
    sendJson(response, 200, apiData(state.billingPricingPolicy))
    return true
  }
  return false
}
