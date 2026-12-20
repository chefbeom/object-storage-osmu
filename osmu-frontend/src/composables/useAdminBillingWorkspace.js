import { reactive, ref } from 'vue'
import {
  approveBillingPricingPolicyProposal,
  approveBillingPricingPolicyProposalPriceList,
  approveChargebackInvoiceDraft,
  createBillingPricingPolicyProposal,
  createChargebackInvoiceDrafts,
  downloadChargebackDailyRollupCsv,
  downloadChargebackInvoiceDraftCsv,
  downloadChargebackPreviewCsv,
  finalizeChargebackInvoiceDraft,
  getBillingPricingPolicy,
  getBillingPricingPolicyProposals,
  getChargebackAdapterRetryWorkerStatus,
  getChargebackAlertNotificationOutbox,
  getChargebackAlertNotificationPreview,
  getChargebackAlerts,
  getChargebackDailyRollup,
  getChargebackFinalInvoices,
  getChargebackInvoiceDrafts,
  getChargebackPaymentProviderAdapterReadiness,
  getChargebackPaymentProviderHandoffs,
  getChargebackPreview,
  queueChargebackAlertNotifications,
  queueChargebackPaymentProviderHandoff,
  recordChargebackAlertNotificationAdapterResult,
  recordChargebackInvoicePayment,
  recordChargebackPaymentProviderHandoffAdapterResult,
  requestChargebackInvoicePayment,
  runChargebackAdapterRetryWorker,
  saveBillingPricingPolicy,
  sendChargebackAlertNotificationAdapter,
  sendChargebackPaymentProviderHandoffAdapter,
} from '../services/api.js'
import { chargebackRateFields, defaultChargebackOptions } from '../utils/dashboardDefaults.js'

export function useAdminBillingWorkspace(ctx) {
  const chargebackOptions = reactive({ ...defaultChargebackOptions })


  const chargebackPreview = ref(defaultChargebackPreview())

  const chargebackDailyRollup = ref(defaultChargebackDailyRollup())

  const chargebackAlerts = ref(defaultChargebackAlerts())

  const chargebackAlertNotificationPreview = ref(defaultChargebackAlertNotificationPreview())

  const chargebackAlertNotificationOutbox = ref(defaultChargebackAlertNotificationOutbox())

  const chargebackInvoiceDrafts = ref(defaultChargebackInvoiceDrafts())

  const chargebackFinalInvoices = ref(defaultChargebackFinalInvoices())

  const chargebackPaymentProviderHandoffs = ref(defaultChargebackPaymentProviderHandoffs())

  const chargebackPaymentProviderAdapterReadiness = ref(defaultChargebackPaymentProviderAdapterReadiness())

  const chargebackAdapterRetryWorker = ref(defaultChargebackAdapterRetryWorker())

  const billingPricingPolicy = ref(defaultBillingPricingPolicy())

  const billingPricingPolicyProposals = ref(defaultBillingPricingPolicyProposals())

  async function loadBillingPricingPolicy() {
    if (!ctx.shell.canUseAdminTools.value) {
      resetBillingPricingPolicy()
      return
    }
    const result = await ctx.shell.safeRequest(() => getBillingPricingPolicy(), null)
    if (result?.data) {
      applyBillingPricingPolicy(result.data)
    }
  }


  async function loadBillingPricingPolicyProposals() {
    if (!ctx.shell.isAdmin.value) {
      resetBillingPricingPolicyProposals()
      return
    }
    const result = await ctx.shell.safeRequest(() => getBillingPricingPolicyProposals({ limit: 25 }), null)
    if (result?.data) {
      applyBillingPricingPolicyProposals(result.data)
    }
  }


  async function loadChargebackPreview() {
    if (!ctx.shell.canUseAdminTools.value) {
      resetChargebackPreview()
      return
    }
    const result = await ctx.shell.safeRequest(() => getChargebackPreview(chargebackPreviewPayload()), null)
    if (result?.data) {
      applyChargebackPreview(result.data)
    }
  }


  async function loadChargebackDailyRollup() {
    if (!ctx.shell.canUseAdminTools.value) {
      resetChargebackDailyRollup()
      return
    }
    const result = await ctx.shell.safeRequest(() => getChargebackDailyRollup({
      ...chargebackPreviewPayload(),
      days: 30,
      limit: 200,
    }), null)
    if (result?.data) {
      applyChargebackDailyRollup(result.data)
    }
  }


  async function loadChargebackAlerts() {
    if (!ctx.shell.canUseAdminTools.value) {
      resetChargebackAlerts()
      return
    }
    const result = await ctx.shell.safeRequest(() => getChargebackAlerts(chargebackPreviewPayload()), null)
    if (result?.data) {
      applyChargebackAlerts(result.data)
    }
  }


  async function loadChargebackAlertNotificationPreview() {
    if (!ctx.shell.canUseAdminTools.value) {
      resetChargebackAlertNotificationPreview()
      return
    }
    const result = await ctx.shell.safeRequest(() => getChargebackAlertNotificationPreview(chargebackPreviewPayload()), null)
    if (result?.data) {
      applyChargebackAlertNotificationPreview(result.data)
    }
  }


  async function loadChargebackAlertNotificationOutbox() {
    if (!ctx.shell.canUseAdminTools.value) {
      resetChargebackAlertNotificationOutbox()
      return
    }
    const result = await ctx.shell.safeRequest(() => getChargebackAlertNotificationOutbox({ limit: 25 }), null)
    if (result?.data) {
      applyChargebackAlertNotificationOutbox(result.data)
    }
  }


  async function loadChargebackInvoiceDrafts() {
    if (!ctx.shell.isAdmin.value) {
      resetChargebackInvoiceDrafts()
      return
    }
    const result = await ctx.shell.safeRequest(() => getChargebackInvoiceDrafts({ limit: 25 }), null)
    if (result?.data) {
      applyChargebackInvoiceDrafts(result.data)
    }
  }


  async function loadChargebackFinalInvoices() {
    if (!ctx.shell.isAdmin.value) {
      resetChargebackFinalInvoices()
      return
    }
    const result = await ctx.shell.safeRequest(() => getChargebackFinalInvoices({ limit: 25 }), null)
    if (result?.data) {
      applyChargebackFinalInvoices(result.data)
    }
  }


  async function loadChargebackPaymentProviderHandoffs() {
    if (!ctx.shell.isAdmin.value) {
      resetChargebackPaymentProviderHandoffs()
      return
    }
    const result = await ctx.shell.safeRequest(() => getChargebackPaymentProviderHandoffs({ limit: 25 }), null)
    if (result?.data) {
      applyChargebackPaymentProviderHandoffs(result.data)
    }
  }


  async function loadChargebackPaymentProviderAdapterReadiness() {
    if (!ctx.shell.isAdmin.value) {
      resetChargebackPaymentProviderAdapterReadiness()
      return
    }
    const result = await ctx.shell.safeRequest(() => getChargebackPaymentProviderAdapterReadiness(), null)
    if (result?.data) {
      applyChargebackPaymentProviderAdapterReadiness(result.data)
    }
  }


  async function loadChargebackAdapterRetryWorker() {
    if (!ctx.shell.isAdmin.value) {
      resetChargebackAdapterRetryWorker()
      return
    }
    const result = await ctx.shell.safeRequest(() => getChargebackAdapterRetryWorkerStatus({ limit: 25 }), null)
    if (result?.data) {
      applyChargebackAdapterRetryWorker(result.data)
    }
  }


  async function loadChargebackPanel() {
    await Promise.all([
      loadChargebackPreview(),
      loadChargebackDailyRollup(),
      loadChargebackAlerts(),
      loadChargebackAlertNotificationPreview(),
      loadChargebackAlertNotificationOutbox(),
      loadChargebackInvoiceDrafts(),
      loadChargebackFinalInvoices(),
      loadChargebackPaymentProviderHandoffs(),
      loadChargebackPaymentProviderAdapterReadiness(),
      loadChargebackAdapterRetryWorker(),
      loadBillingPricingPolicyProposals(),
    ])
  }


  async function handleSaveBillingPricingPolicy() {
    if (!ctx.shell.isAdmin.value) return
    const result = await ctx.shell.runAction(() => saveBillingPricingPolicy(billingPricingPolicyPayload()))
    if (result?.data) {
      applyBillingPricingPolicy(result.data)
      await loadChargebackPanel()
      ctx.shell.setStatusMessage('Billing pricing policy saved.')
    }
  }


  async function handleCreateBillingPricingPolicyProposal() {
    if (!ctx.shell.isAdmin.value) return
    const result = await ctx.shell.runAction(() => createBillingPricingPolicyProposal({
      ...billingPricingPolicyPayload(),
      reason: 'Admin billing panel pricing policy proposal',
    }))
    if (result?.data) {
      applyBillingPricingPolicyProposals({
        proposalCount: 1,
        proposals: result.data.proposal ? [result.data.proposal] : [],
        generatedAt: result.data.generatedAt,
      })
      await loadBillingPricingPolicyProposals()
      ctx.shell.setStatusMessage('Billing pricing policy proposal created for internal approval.')
    }
  }


  async function handleApproveBillingPricingPolicyProposal(proposalId) {
    if (!ctx.shell.isAdmin.value || !proposalId) return
    const result = await ctx.shell.runAction(() => approveBillingPricingPolicyProposal(proposalId, {
      approvalNote: 'Approved from admin billing panel',
    }))
    if (result?.data) {
      if (result.data.appliedPolicy) {
        applyBillingPricingPolicy(result.data.appliedPolicy)
      }
      await loadBillingPricingPolicyProposals()
      await loadChargebackPanel()
      ctx.shell.setStatusMessage('Billing pricing policy proposal approved and applied internally.')
    }
  }


  async function handleApproveBillingPricingPolicyProposalPriceList(proposalId) {
    if (!ctx.shell.isAdmin.value || !proposalId) return
    const generatedAt = new Date()
    const result = await ctx.shell.runAction(() => approveBillingPricingPolicyProposalPriceList(proposalId, {
      approvalReference: `PRICE-LIST-${generatedAt.toISOString().slice(0, 10)}`,
      approvalNote: 'Commercial price list approval recorded from admin billing panel',
      effectiveFrom: generatedAt.toISOString(),
    }))
    if (result?.data) {
      await loadBillingPricingPolicyProposals()
      ctx.shell.setStatusMessage('Billing pricing policy proposal recorded as an approved price list.')
    }
  }


  async function handleQueueChargebackAlertNotifications() {
    const result = await ctx.shell.runAction(() => queueChargebackAlertNotifications({
      ...chargebackPreviewPayload(),
      reason: 'Admin billing panel notification queue',
    }))
    if (result?.data) {
      applyChargebackAlertNotificationOutbox({
        deliveryCount: result.data.queuedCount,
        deliveries: result.data.deliveries || [],
        generatedAt: result.data.generatedAt,
      })
      await loadChargebackAlertNotificationOutbox()
      ctx.shell.setStatusMessage('Chargeback notification outbox updated.')
    }
  }


  async function handleSendChargebackNotificationAdapter(payload = {}) {
    if (!ctx.shell.isAdmin.value || !payload.deliveryId) return
    const result = await ctx.shell.runAction(() => sendChargebackAlertNotificationAdapter(payload.deliveryId, {
      retryDelayMinutes: 60,
    }))
    if (result?.data) {
      await Promise.all([
        loadChargebackAlertNotificationOutbox(),
        loadChargebackAdapterRetryWorker(),
      ])
      ctx.shell.setStatusMessage('Chargeback notification adapter send recorded.')
    }
  }


  async function handleRecordChargebackNotificationAdapterResult(payload = {}) {
    if (!ctx.shell.isAdmin.value || !payload.deliveryId) return
    const retry = payload.result === 'RETRY'
    const result = await ctx.shell.runAction(() => recordChargebackAlertNotificationAdapterResult(payload.deliveryId, {
      result: payload.result || 'BLOCKED_CREDENTIAL',
      retryDelayMinutes: retry ? 60 : undefined,
      lastError: retry
        ? 'Notification adapter retry scheduled from admin billing panel.'
        : 'Notification adapter credential/configuration reference missing.',
    }))
    if (result?.data) {
      await loadChargebackAlertNotificationOutbox()
      ctx.shell.setStatusMessage('Chargeback notification adapter result recorded.')
    }
  }


  async function handleExportChargebackCsv() {
    const blob = await ctx.shell.runAction(() => downloadChargebackPreviewCsv(chargebackPreviewPayload()))
    if (blob) {
      ctx.shell.downloadBlob(blob, `osmu-chargeback-preview-${new Date().toISOString().slice(0, 10)}.csv`)
      ctx.shell.setStatusMessage('Chargeback CSV export complete.')
    }
  }


  async function handleExportChargebackDailyRollupCsv() {
    const blob = await ctx.shell.runAction(() => downloadChargebackDailyRollupCsv({
      ...chargebackPreviewPayload(),
      days: 30,
      limit: 200,
    }))
    if (blob) {
      ctx.shell.downloadBlob(blob, `osmu-chargeback-daily-rollup-${new Date().toISOString().slice(0, 10)}.csv`)
      ctx.shell.setStatusMessage('Chargeback daily rollup CSV export complete.')
    }
  }


  async function handleExportChargebackInvoiceDraftCsv() {
    const blob = await ctx.shell.runAction(() => downloadChargebackInvoiceDraftCsv(chargebackPreviewPayload()))
    if (blob) {
      ctx.shell.downloadBlob(blob, `osmu-chargeback-invoice-draft-${new Date().toISOString().slice(0, 10)}.csv`)
      ctx.shell.setStatusMessage('Chargeback invoice draft CSV export complete.')
    }
  }


  async function handleCreateChargebackInvoiceDrafts() {
    if (!ctx.shell.isAdmin.value) return
    const result = await ctx.shell.runAction(() => createChargebackInvoiceDrafts({
      ...chargebackPreviewPayload(),
      reason: 'Admin billing panel invoice draft persistence',
    }))
    if (result?.data) {
      applyChargebackInvoiceDrafts({
        invoiceCount: result.data.persistedCount,
        invoices: result.data.invoices || [],
        generatedAt: result.data.generatedAt,
      })
      await loadChargebackInvoiceDrafts()
      ctx.shell.setStatusMessage('Chargeback invoice draft records saved.')
    }
  }


  async function handleApproveChargebackInvoiceDraft(invoiceId) {
    if (!ctx.shell.isAdmin.value || !invoiceId) return
    const result = await ctx.shell.runAction(() => approveChargebackInvoiceDraft(invoiceId, {
      approvalNote: 'Approved from admin billing panel',
    }))
    if (result?.data) {
      await loadChargebackInvoiceDrafts()
      ctx.shell.setStatusMessage('Chargeback invoice draft approved internally.')
    }
  }


  async function handleFinalizeChargebackInvoiceDraft(invoiceId) {
    if (!ctx.shell.isAdmin.value || !invoiceId) return
    const result = await ctx.shell.runAction(() => finalizeChargebackInvoiceDraft(invoiceId, {
      finalizationNote: 'Finalized from admin billing panel',
    }))
    if (result?.data) {
      await loadChargebackFinalInvoices()
      ctx.shell.setStatusMessage('Chargeback final invoice created.')
    }
  }


  async function handleRequestChargebackInvoicePayment(invoiceId) {
    if (!ctx.shell.isAdmin.value || !invoiceId) return
    const result = await ctx.shell.runAction(() => requestChargebackInvoicePayment(invoiceId, {
      paymentRequestNote: 'Payment requested from admin billing panel',
    }))
    if (result?.data) {
      await loadChargebackFinalInvoices()
      ctx.shell.setStatusMessage('Chargeback payment request recorded.')
    }
  }


  async function handleQueueChargebackPaymentProviderHandoff(invoiceId) {
    if (!ctx.shell.isAdmin.value || !invoiceId) return
    const result = await ctx.shell.runAction(() => queueChargebackPaymentProviderHandoff(invoiceId, {
      paymentProvider: chargebackOptions.paymentProvider,
      paymentTargetAccount: chargebackOptions.paymentTargetAccount,
      reason: 'Admin billing panel payment provider handoff',
    }))
    if (result?.data) {
      applyChargebackPaymentProviderHandoffs({
        handoffCount: 1,
        handoffs: result.data.handoff ? [result.data.handoff] : [],
        generatedAt: result.data.generatedAt,
      })
      await loadChargebackPaymentProviderHandoffs()
      ctx.shell.setStatusMessage('Chargeback payment provider handoff queued.')
    }
  }


  async function handleSendChargebackPaymentProviderAdapter(payload = {}) {
    if (!ctx.shell.isAdmin.value || !payload.handoffId) return
    const result = await ctx.shell.runAction(() => sendChargebackPaymentProviderHandoffAdapter(payload.handoffId, {
      retryDelayMinutes: 60,
    }))
    if (result?.data) {
      await Promise.all([
        loadChargebackPaymentProviderHandoffs(),
        loadChargebackAdapterRetryWorker(),
      ])
      ctx.shell.setStatusMessage('Chargeback payment provider adapter send recorded.')
    }
  }


  async function handleRecordChargebackPaymentProviderAdapterResult(payload = {}) {
    if (!ctx.shell.isAdmin.value || !payload.handoffId) return
    const retry = payload.result === 'RETRY'
    const result = await ctx.shell.runAction(() => recordChargebackPaymentProviderHandoffAdapterResult(payload.handoffId, {
      result: payload.result || 'BLOCKED_CREDENTIAL',
      retryDelayMinutes: retry ? 60 : undefined,
      lastError: retry
        ? 'Payment provider adapter retry scheduled from admin billing panel.'
        : 'Payment provider adapter credential/configuration reference missing.',
    }))
    if (result?.data) {
      await loadChargebackPaymentProviderHandoffs()
      ctx.shell.setStatusMessage('Chargeback payment provider adapter result recorded.')
    }
  }


  async function handleRunChargebackAdapterRetryWorker() {
    if (!ctx.shell.isAdmin.value) return
    const result = await ctx.shell.runAction(() => runChargebackAdapterRetryWorker({ dryRun: false, limit: 25 }))
    if (result?.data) {
      applyChargebackAdapterRetryWorker(result.data)
      await Promise.all([
        loadChargebackAlertNotificationOutbox(),
        loadChargebackPaymentProviderHandoffs(),
      ])
      ctx.shell.setStatusMessage('Chargeback adapter retry worker completed.')
    }
  }


  async function handleRecordChargebackInvoicePayment(invoiceId) {
    if (!ctx.shell.isAdmin.value || !invoiceId) return
    const result = await ctx.shell.runAction(() => recordChargebackInvoicePayment(invoiceId, {
      paymentReference: `MANUAL-${new Date().toISOString().slice(0, 10)}`,
      paymentNote: 'Payment recorded from admin billing panel',
    }))
    if (result?.data) {
      await loadChargebackFinalInvoices()
      ctx.shell.setStatusMessage('Chargeback payment record saved.')
    }
  }


  function defaultBillingPricingPolicy() {
    return {
      currency: defaultChargebackOptions.currency,
      storageGbMonthRate: Number(defaultChargebackOptions.storageGbMonthRate),
      ingressGbRate: Number(defaultChargebackOptions.ingressGbRate),
      egressGbRate: Number(defaultChargebackOptions.egressGbRate),
      internalGbRate: Number(defaultChargebackOptions.internalGbRate),
      operationThousandRate: Number(defaultChargebackOptions.operationThousandRate),
      warningAmount: Number(defaultChargebackOptions.warningAmount),
      criticalAmount: Number(defaultChargebackOptions.criticalAmount),
      eventScanLimit: defaultChargebackOptions.eventScanLimit,
      updatedAt: '',
    }
  }


  function applyBillingPricingPolicy(data = {}, syncOptions = true) {
    const fallback = defaultBillingPricingPolicy()
    billingPricingPolicy.value = {
      ...fallback,
      ...data,
      storageGbMonthRate: Number(data.storageGbMonthRate ?? fallback.storageGbMonthRate),
      ingressGbRate: Number(data.ingressGbRate ?? fallback.ingressGbRate),
      egressGbRate: Number(data.egressGbRate ?? fallback.egressGbRate),
      internalGbRate: Number(data.internalGbRate ?? fallback.internalGbRate),
      operationThousandRate: Number(data.operationThousandRate ?? fallback.operationThousandRate),
      warningAmount: Number(data.warningAmount ?? fallback.warningAmount),
      criticalAmount: Number(data.criticalAmount ?? fallback.criticalAmount),
      eventScanLimit: Number(data.eventScanLimit || fallback.eventScanLimit),
    }
    if (syncOptions) {
      syncChargebackOptionsFromPolicy()
    }
  }


  function syncChargebackOptionsFromPolicy() {
    const policy = billingPricingPolicy.value || defaultBillingPricingPolicy()
    chargebackOptions.currency = policy.currency || defaultChargebackOptions.currency
    chargebackOptions.storageGbMonthRate = String(policy.storageGbMonthRate ?? defaultChargebackOptions.storageGbMonthRate)
    chargebackOptions.ingressGbRate = String(policy.ingressGbRate ?? defaultChargebackOptions.ingressGbRate)
    chargebackOptions.egressGbRate = String(policy.egressGbRate ?? defaultChargebackOptions.egressGbRate)
    chargebackOptions.internalGbRate = String(policy.internalGbRate ?? defaultChargebackOptions.internalGbRate)
    chargebackOptions.operationThousandRate = String(policy.operationThousandRate ?? defaultChargebackOptions.operationThousandRate)
    chargebackOptions.warningAmount = String(policy.warningAmount ?? defaultChargebackOptions.warningAmount)
    chargebackOptions.criticalAmount = String(policy.criticalAmount ?? defaultChargebackOptions.criticalAmount)
    chargebackOptions.notificationChannel = defaultChargebackOptions.notificationChannel
    chargebackOptions.notificationTarget = defaultChargebackOptions.notificationTarget
    chargebackOptions.paymentProvider = defaultChargebackOptions.paymentProvider
    chargebackOptions.paymentTargetAccount = defaultChargebackOptions.paymentTargetAccount
    chargebackOptions.eventScanLimit = Number(policy.eventScanLimit || defaultChargebackOptions.eventScanLimit)
  }


  function resetBillingPricingPolicy() {
    applyBillingPricingPolicy({})
  }


  function defaultBillingPricingPolicyProposals() {
    return {
      proposalCount: 0,
      proposals: [],
      generatedAt: '',
    }
  }


  function normalizeBillingPricingPolicyProposal(proposal = {}) {
    return {
      id: proposal.id,
      status: proposal.status || '',
      approvedPriceList: Boolean(proposal.approvedPriceList),
      currency: proposal.currency || defaultChargebackOptions.currency,
      storageGbMonthRate: Number(proposal.storageGbMonthRate || 0),
      ingressGbRate: Number(proposal.ingressGbRate || 0),
      egressGbRate: Number(proposal.egressGbRate || 0),
      internalGbRate: Number(proposal.internalGbRate || 0),
      operationThousandRate: Number(proposal.operationThousandRate || 0),
      warningAmount: Number(proposal.warningAmount || 0),
      criticalAmount: Number(proposal.criticalAmount || 0),
      eventScanLimit: Number(proposal.eventScanLimit || defaultChargebackOptions.eventScanLimit),
      requestedBy: proposal.requestedBy || '',
      approvedBy: proposal.approvedBy || '',
      reason: proposal.reason || '',
      approvalNote: proposal.approvalNote || '',
      commercialApprovedBy: proposal.commercialApprovedBy || '',
      commercialApprovalReference: proposal.commercialApprovalReference || '',
      commercialApprovalNote: proposal.commercialApprovalNote || '',
      createdAt: proposal.createdAt || '',
      updatedAt: proposal.updatedAt || '',
      approvedAt: proposal.approvedAt || '',
      appliedAt: proposal.appliedAt || '',
      commercialApprovedAt: proposal.commercialApprovedAt || '',
      commercialEffectiveFrom: proposal.commercialEffectiveFrom || '',
    }
  }


  function applyBillingPricingPolicyProposals(data = {}) {
    const proposals = Array.isArray(data.proposals)
      ? data.proposals.map((proposal) => normalizeBillingPricingPolicyProposal(proposal))
      : []
    billingPricingPolicyProposals.value = {
      proposalCount: Number(data.proposalCount ?? proposals.length),
      proposals,
      generatedAt: data.generatedAt || '',
    }
  }


  function resetBillingPricingPolicyProposals() {
    applyBillingPricingPolicyProposals({})
  }


  function defaultChargebackPreview() {
    return {
      currency: defaultChargebackOptions.currency,
      from: '',
      to: '',
      rates: {
        storageGbMonthRate: Number(defaultChargebackOptions.storageGbMonthRate),
        ingressGbRate: Number(defaultChargebackOptions.ingressGbRate),
        egressGbRate: Number(defaultChargebackOptions.egressGbRate),
        internalGbRate: Number(defaultChargebackOptions.internalGbRate),
        operationThousandRate: Number(defaultChargebackOptions.operationThousandRate),
      },
      eventScanLimit: defaultChargebackOptions.eventScanLimit,
      scannedEventCount: 0,
      organizationCount: 0,
      bucketCount: 0,
      usedBytes: 0,
      ingressBytes: 0,
      egressBytes: 0,
      internalBytes: 0,
      billableOperationCount: 0,
      failedOperationCount: 0,
      cancelledOperationCount: 0,
      estimatedTotalCost: 0,
      organizations: [],
      generatedAt: '',
    }
  }


  function applyChargebackPreview(data = {}) {
    const fallback = defaultChargebackPreview()
    chargebackPreview.value = {
      ...fallback,
      ...data,
      rates: {
        ...fallback.rates,
        ...(data.rates || {}),
      },
      organizations: Array.isArray(data.organizations) ? data.organizations : [],
    }
  }


  function resetChargebackPreview() {
    applyChargebackPreview({})
  }


  function defaultChargebackDailyRollup() {
    return {
      mode: 'CHARGEBACK_DAILY_ROLLUP',
      rollupSource: '',
      granularity: 'UTC_DAY',
      currency: defaultChargebackOptions.currency,
      days: 30,
      limit: 200,
      inputPointCount: 0,
      pointCount: 0,
      totalEstimatedCost: 0,
      points: [],
      generatedAt: '',
      note: '',
      storageCostPolicy: '',
    }
  }


  function normalizeChargebackDailyRollupPoint(point = {}) {
    return {
      day: point.day || '',
      organizationId: point.organizationId,
      organizationName: point.organizationName || '',
      bucketCount: Number(point.bucketCount || 0),
      objectCount: Number(point.objectCount || 0),
      usedBytes: Number(point.usedBytes || 0),
      ingressBytes: Number(point.ingressBytes || 0),
      egressBytes: Number(point.egressBytes || 0),
      internalBytes: Number(point.internalBytes || 0),
      billableOperationCount: Number(point.billableOperationCount || 0),
      failedOperationCount: Number(point.failedOperationCount || 0),
      cancelledOperationCount: Number(point.cancelledOperationCount || 0),
      projectedStorageCost: Number(point.projectedStorageCost || 0),
      ingressCost: Number(point.ingressCost || 0),
      egressCost: Number(point.egressCost || 0),
      internalCost: Number(point.internalCost || 0),
      operationCost: Number(point.operationCost || 0),
      estimatedTotalCost: Number(point.estimatedTotalCost || 0),
    }
  }


  function applyChargebackDailyRollup(data = {}) {
    const fallback = defaultChargebackDailyRollup()
    const points = Array.isArray(data.points)
      ? data.points.map((point) => normalizeChargebackDailyRollupPoint(point))
      : []
    chargebackDailyRollup.value = {
      ...fallback,
      ...data,
      days: Number(data.days || fallback.days),
      limit: Number(data.limit || fallback.limit),
      inputPointCount: Number(data.inputPointCount || 0),
      pointCount: Number(data.pointCount ?? points.length),
      totalEstimatedCost: Number(data.totalEstimatedCost || 0),
      points,
      generatedAt: data.generatedAt || '',
      note: data.note || '',
      storageCostPolicy: data.storageCostPolicy || '',
    }
  }


  function resetChargebackDailyRollup() {
    applyChargebackDailyRollup({})
  }


  function defaultChargebackAlerts() {
    return {
      currency: defaultChargebackOptions.currency,
      warningAmount: Number(defaultChargebackOptions.warningAmount),
      criticalAmount: Number(defaultChargebackOptions.criticalAmount),
      alertCount: 0,
      warningCount: 0,
      criticalCount: 0,
      organizations: [],
      generatedAt: '',
    }
  }


  function applyChargebackAlerts(data = {}) {
    const fallback = defaultChargebackAlerts()
    chargebackAlerts.value = {
      ...fallback,
      ...data,
      warningAmount: Number(data.warningAmount ?? fallback.warningAmount),
      criticalAmount: Number(data.criticalAmount ?? fallback.criticalAmount),
      alertCount: Number(data.alertCount || 0),
      warningCount: Number(data.warningCount || 0),
      criticalCount: Number(data.criticalCount || 0),
      organizations: Array.isArray(data.organizations) ? data.organizations : [],
    }
  }


  function resetChargebackAlerts() {
    applyChargebackAlerts({})
  }


  function defaultChargebackAlertNotificationPreview() {
    return {
      mode: 'PREVIEW',
      channel: defaultChargebackOptions.notificationChannel,
      target: 'UNCONFIGURED',
      externalDeliveryEnabled: false,
      currency: defaultChargebackOptions.currency,
      notificationCount: 0,
      notifications: [],
      generatedAt: '',
      note: '',
    }
  }


  function applyChargebackAlertNotificationPreview(data = {}) {
    const fallback = defaultChargebackAlertNotificationPreview()
    chargebackAlertNotificationPreview.value = {
      ...fallback,
      ...data,
      externalDeliveryEnabled: Boolean(data.externalDeliveryEnabled),
      notificationCount: Number(data.notificationCount || 0),
      notifications: Array.isArray(data.notifications) ? data.notifications : [],
    }
  }


  function resetChargebackAlertNotificationPreview() {
    applyChargebackAlertNotificationPreview({})
  }


  function defaultChargebackAlertNotificationOutbox() {
    return {
      deliveryCount: 0,
      deliveries: [],
      generatedAt: '',
    }
  }


  function normalizeChargebackAlertNotificationDelivery(delivery = {}) {
    return {
      id: delivery.id,
      organizationId: delivery.organizationId,
      organizationName: delivery.organizationName || '',
      severity: delivery.severity || '',
      estimatedTotalCost: Number(delivery.estimatedTotalCost || 0),
      warningAmount: Number(delivery.warningAmount || 0),
      criticalAmount: Number(delivery.criticalAmount || 0),
      channel: delivery.channel || '',
      target: delivery.target || '',
      status: delivery.status || '',
      attemptCount: Number(delivery.attemptCount || 0),
      nextAttemptAt: delivery.nextAttemptAt || '',
      subject: delivery.subject || '',
      message: delivery.message || '',
      payloadJson: delivery.payloadJson || '',
      requestedBy: delivery.requestedBy || '',
      reason: delivery.reason || '',
      createdAt: delivery.createdAt || '',
      updatedAt: delivery.updatedAt || '',
      lastError: delivery.lastError || '',
    }
  }


  function applyChargebackAlertNotificationOutbox(data = {}) {
    const deliveries = Array.isArray(data.deliveries)
      ? data.deliveries.map((delivery) => normalizeChargebackAlertNotificationDelivery(delivery))
      : []
    const fallback = defaultChargebackAlertNotificationOutbox()
    chargebackAlertNotificationOutbox.value = {
      ...fallback,
      ...data,
      deliveryCount: Number(data.deliveryCount ?? deliveries.length),
      deliveries,
    }
  }


  function resetChargebackAlertNotificationOutbox() {
    applyChargebackAlertNotificationOutbox({})
  }


  function defaultChargebackInvoiceDrafts() {
    return {
      invoiceCount: 0,
      invoices: [],
      generatedAt: '',
    }
  }


  function applyChargebackInvoiceDrafts(data = {}) {
    const fallback = defaultChargebackInvoiceDrafts()
    chargebackInvoiceDrafts.value = {
      ...fallback,
      ...data,
      invoiceCount: Number(data.invoiceCount || 0),
      invoices: Array.isArray(data.invoices) ? data.invoices : [],
    }
  }


  function resetChargebackInvoiceDrafts() {
    applyChargebackInvoiceDrafts({})
  }


  function defaultChargebackFinalInvoices() {
    return {
      invoiceCount: 0,
      invoices: [],
      generatedAt: '',
    }
  }


  function normalizeChargebackFinalInvoice(invoice = {}) {
    return {
      id: invoice.id,
      sourceDraftId: invoice.sourceDraftId,
      invoiceNumber: invoice.invoiceNumber || '',
      status: invoice.status || '',
      paymentStatus: invoice.paymentStatus || '',
      finalInvoice: Boolean(invoice.finalInvoice),
      paymentRequest: Boolean(invoice.paymentRequest),
      organizationId: invoice.organizationId,
      organizationName: invoice.organizationName || '',
      currency: invoice.currency || defaultChargebackOptions.currency,
      estimatedTotalCost: Number(invoice.estimatedTotalCost || 0),
      storageCost: Number(invoice.storageCost || 0),
      trafficCost: Number(invoice.trafficCost || 0),
      operationCost: Number(invoice.operationCost || 0),
      requestedBy: invoice.requestedBy || '',
      approvedBy: invoice.approvedBy || '',
      finalizedBy: invoice.finalizedBy || '',
      paymentRequestedBy: invoice.paymentRequestedBy || '',
      paymentRecordedBy: invoice.paymentRecordedBy || '',
      reason: invoice.reason || '',
      finalizationNote: invoice.finalizationNote || '',
      paymentRequestNote: invoice.paymentRequestNote || '',
      paymentReference: invoice.paymentReference || '',
      createdAt: invoice.createdAt || '',
      updatedAt: invoice.updatedAt || '',
      finalizedAt: invoice.finalizedAt || '',
      paymentRequestedAt: invoice.paymentRequestedAt || '',
      paidAt: invoice.paidAt || '',
      note: invoice.note || '',
    }
  }


  function applyChargebackFinalInvoices(data = {}) {
    const invoices = Array.isArray(data.invoices)
      ? data.invoices.map((invoice) => normalizeChargebackFinalInvoice(invoice))
      : []
    chargebackFinalInvoices.value = {
      invoiceCount: Number(data.invoiceCount ?? invoices.length),
      invoices,
      generatedAt: data.generatedAt || '',
    }
  }


  function resetChargebackFinalInvoices() {
    applyChargebackFinalInvoices({})
  }


  function defaultChargebackPaymentProviderHandoffs() {
    return {
      handoffCount: 0,
      handoffs: [],
      generatedAt: '',
    }
  }


  function normalizeChargebackPaymentProviderHandoff(handoff = {}) {
    return {
      id: handoff.id,
      finalInvoiceId: handoff.finalInvoiceId,
      invoiceNumber: handoff.invoiceNumber || '',
      organizationId: handoff.organizationId,
      organizationName: handoff.organizationName || '',
      currency: handoff.currency || defaultChargebackOptions.currency,
      amount: Number(handoff.amount || 0),
      provider: handoff.provider || '',
      targetAccount: handoff.targetAccount || '',
      status: handoff.status || '',
      attemptCount: Number(handoff.attemptCount || 0),
      nextAttemptAt: handoff.nextAttemptAt || '',
      payloadJson: handoff.payloadJson || '',
      requestedBy: handoff.requestedBy || '',
      reason: handoff.reason || '',
      createdAt: handoff.createdAt || '',
      updatedAt: handoff.updatedAt || '',
      lastError: handoff.lastError || '',
    }
  }


  function applyChargebackPaymentProviderHandoffs(data = {}) {
    const handoffs = Array.isArray(data.handoffs)
      ? data.handoffs.map((handoff) => normalizeChargebackPaymentProviderHandoff(handoff))
      : []
    chargebackPaymentProviderHandoffs.value = {
      handoffCount: Number(data.handoffCount ?? handoffs.length),
      handoffs,
      generatedAt: data.generatedAt || '',
    }
  }


  function resetChargebackPaymentProviderHandoffs() {
    applyChargebackPaymentProviderHandoffs({})
  }


  function defaultChargebackPaymentProviderAdapterReadiness() {
    return {
      mode: 'PAYMENT_PROVIDER_ADAPTER_READINESS',
      status: '',
      nativeApiSupported: false,
      nativeApiReady: false,
      profileCount: 0,
      webhookReadyProfileCount: 0,
      nativeApiReadyProfileCount: 0,
      profiles: [],
      generatedAt: '',
      scopePolicy: '',
      secretPolicy: '',
      note: '',
    }
  }


  function normalizeChargebackPaymentProviderAdapterProfile(profile = {}) {
    return {
      providerProfile: profile.providerProfile || '',
      sampleProvider: profile.sampleProvider || '',
      adapterMode: profile.adapterMode || '',
      status: profile.status || '',
      webhookProfileConfigured: Boolean(profile.webhookProfileConfigured),
      nativeApiSupported: Boolean(profile.nativeApiSupported),
      nativeApiReady: Boolean(profile.nativeApiReady),
      requiredConfiguration: profile.requiredConfiguration || '',
      note: profile.note || '',
    }
  }


  function applyChargebackPaymentProviderAdapterReadiness(data = {}) {
    const profiles = Array.isArray(data.profiles)
      ? data.profiles.map((profile) => normalizeChargebackPaymentProviderAdapterProfile(profile))
      : []
    const fallback = defaultChargebackPaymentProviderAdapterReadiness()
    chargebackPaymentProviderAdapterReadiness.value = {
      ...fallback,
      ...data,
      nativeApiSupported: Boolean(data.nativeApiSupported),
      nativeApiReady: Boolean(data.nativeApiReady),
      profileCount: Number(data.profileCount ?? profiles.length),
      webhookReadyProfileCount: Number(data.webhookReadyProfileCount || 0),
      nativeApiReadyProfileCount: Number(data.nativeApiReadyProfileCount || 0),
      profiles,
      generatedAt: data.generatedAt || '',
      scopePolicy: data.scopePolicy || '',
      secretPolicy: data.secretPolicy || '',
      note: data.note || '',
    }
  }


  function resetChargebackPaymentProviderAdapterReadiness() {
    applyChargebackPaymentProviderAdapterReadiness({})
  }


  function defaultChargebackAdapterRetryWorker() {
    return {
      mode: 'ADAPTER_RETRY_WORKER',
      enabled: false,
      dryRun: true,
      externalAdaptersEnabled: false,
      scanLimit: 50,
      notificationCandidateCount: 0,
      paymentCandidateCount: 0,
      updatedCount: 0,
      items: [],
      generatedAt: '',
      note: '',
    }
  }


  function normalizeChargebackAdapterRetryWorkerItem(item = {}) {
    return {
      itemType: item.itemType || '',
      id: item.id,
      fromStatus: item.fromStatus || '',
      toStatus: item.toStatus || '',
      attemptCount: Number(item.attemptCount || 0),
      nextAttemptAt: item.nextAttemptAt || '',
      note: item.note || '',
    }
  }


  function applyChargebackAdapterRetryWorker(data = {}) {
    const items = Array.isArray(data.items)
      ? data.items.map((item) => normalizeChargebackAdapterRetryWorkerItem(item))
      : []
    const fallback = defaultChargebackAdapterRetryWorker()
    chargebackAdapterRetryWorker.value = {
      ...fallback,
      ...data,
      enabled: Boolean(data.enabled),
      dryRun: data.dryRun !== false,
      externalAdaptersEnabled: Boolean(data.externalAdaptersEnabled),
      scanLimit: Number(data.scanLimit || fallback.scanLimit),
      notificationCandidateCount: Number(data.notificationCandidateCount || 0),
      paymentCandidateCount: Number(data.paymentCandidateCount || 0),
      updatedCount: Number(data.updatedCount || 0),
      items,
      generatedAt: data.generatedAt || '',
      note: data.note || '',
    }
  }


  function resetChargebackAdapterRetryWorker() {
    applyChargebackAdapterRetryWorker({})
  }


  function updateChargebackOption(event) {
    const field = event?.field
    if (!Object.prototype.hasOwnProperty.call(chargebackOptions, field)) return
    chargebackOptions[field] = field === 'eventScanLimit'
      ? normalizedChargebackNumber(event.value, defaultChargebackOptions.eventScanLimit)
      : event.value
  }


  function resetChargebackOptions() {
    syncChargebackOptionsFromPolicy()
  }


  async function handleResetChargebackOptions() {
    resetChargebackOptions()
    await loadChargebackPanel()
  }


  function chargebackPreviewPayload() {
    const payload = {
      from: ctx.shell.localDateTimeToIso(chargebackOptions.from),
      to: ctx.shell.localDateTimeToIso(chargebackOptions.to),
      currency: String(chargebackOptions.currency || '').trim(),
      eventScanLimit: normalizedChargebackNumber(chargebackOptions.eventScanLimit, defaultChargebackOptions.eventScanLimit),
      notificationChannel: String(chargebackOptions.notificationChannel || '').trim(),
      notificationTarget: String(chargebackOptions.notificationTarget || '').trim(),
    }
    for (const field of chargebackRateFields) {
      payload[field] = normalizedChargebackNumber(chargebackOptions[field], '')
    }
    return payload
  }


  function billingPricingPolicyPayload() {
    return {
      currency: String(chargebackOptions.currency || '').trim(),
      storageGbMonthRate: normalizedChargebackNumber(chargebackOptions.storageGbMonthRate, 0),
      ingressGbRate: normalizedChargebackNumber(chargebackOptions.ingressGbRate, 0),
      egressGbRate: normalizedChargebackNumber(chargebackOptions.egressGbRate, 0),
      internalGbRate: normalizedChargebackNumber(chargebackOptions.internalGbRate, 0),
      operationThousandRate: normalizedChargebackNumber(chargebackOptions.operationThousandRate, 0),
      warningAmount: normalizedChargebackNumber(chargebackOptions.warningAmount, 0),
      criticalAmount: normalizedChargebackNumber(chargebackOptions.criticalAmount, 0),
      eventScanLimit: normalizedChargebackNumber(chargebackOptions.eventScanLimit, defaultChargebackOptions.eventScanLimit),
      reason: 'Admin billing panel policy update',
    }
  }


  function normalizedChargebackNumber(value, fallback) {
    if (value === '' || value === null || value === undefined) return fallback
    const number = Number(value)
    return Number.isFinite(number) ? number : fallback
  }


  function resetBillingState() {
    resetBillingPricingPolicy()
    resetBillingPricingPolicyProposals()
    resetChargebackOptions()
    resetChargebackPreview()
    resetChargebackDailyRollup()
    resetChargebackAlerts()
    resetChargebackAlertNotificationPreview()
    resetChargebackAlertNotificationOutbox()
    resetChargebackInvoiceDrafts()
    resetChargebackFinalInvoices()
    resetChargebackPaymentProviderHandoffs()
    resetChargebackPaymentProviderAdapterReadiness()
    resetChargebackAdapterRetryWorker()
  }

  return {
    chargebackOptions,
    chargebackPreview,
    chargebackDailyRollup,
    chargebackAlerts,
    chargebackAlertNotificationPreview,
    chargebackAlertNotificationOutbox,
    chargebackInvoiceDrafts,
    chargebackFinalInvoices,
    chargebackPaymentProviderHandoffs,
    chargebackPaymentProviderAdapterReadiness,
    chargebackAdapterRetryWorker,
    billingPricingPolicy,
    billingPricingPolicyProposals,
    loadBillingPricingPolicy,
    loadBillingPricingPolicyProposals,
    loadChargebackPreview,
    loadChargebackDailyRollup,
    loadChargebackAlerts,
    loadChargebackAlertNotificationPreview,
    loadChargebackAlertNotificationOutbox,
    loadChargebackInvoiceDrafts,
    loadChargebackFinalInvoices,
    loadChargebackPaymentProviderHandoffs,
    loadChargebackPaymentProviderAdapterReadiness,
    loadChargebackAdapterRetryWorker,
    loadChargebackPanel,
    handleSaveBillingPricingPolicy,
    handleCreateBillingPricingPolicyProposal,
    handleApproveBillingPricingPolicyProposal,
    handleApproveBillingPricingPolicyProposalPriceList,
    handleQueueChargebackAlertNotifications,
    handleSendChargebackNotificationAdapter,
    handleRecordChargebackNotificationAdapterResult,
    handleExportChargebackCsv,
    handleExportChargebackDailyRollupCsv,
    handleExportChargebackInvoiceDraftCsv,
    handleCreateChargebackInvoiceDrafts,
    handleApproveChargebackInvoiceDraft,
    handleFinalizeChargebackInvoiceDraft,
    handleRequestChargebackInvoicePayment,
    handleQueueChargebackPaymentProviderHandoff,
    handleSendChargebackPaymentProviderAdapter,
    handleRecordChargebackPaymentProviderAdapterResult,
    handleRunChargebackAdapterRetryWorker,
    handleRecordChargebackInvoicePayment,
    applyBillingPricingPolicy,
    syncChargebackOptionsFromPolicy,
    resetBillingPricingPolicy,
    normalizeBillingPricingPolicyProposal,
    applyBillingPricingPolicyProposals,
    resetBillingPricingPolicyProposals,
    applyChargebackPreview,
    resetChargebackPreview,
    normalizeChargebackDailyRollupPoint,
    applyChargebackDailyRollup,
    resetChargebackDailyRollup,
    applyChargebackAlerts,
    resetChargebackAlerts,
    applyChargebackAlertNotificationPreview,
    resetChargebackAlertNotificationPreview,
    normalizeChargebackAlertNotificationDelivery,
    applyChargebackAlertNotificationOutbox,
    resetChargebackAlertNotificationOutbox,
    applyChargebackInvoiceDrafts,
    resetChargebackInvoiceDrafts,
    normalizeChargebackFinalInvoice,
    applyChargebackFinalInvoices,
    resetChargebackFinalInvoices,
    normalizeChargebackPaymentProviderHandoff,
    applyChargebackPaymentProviderHandoffs,
    resetChargebackPaymentProviderHandoffs,
    normalizeChargebackPaymentProviderAdapterProfile,
    applyChargebackPaymentProviderAdapterReadiness,
    resetChargebackPaymentProviderAdapterReadiness,
    normalizeChargebackAdapterRetryWorkerItem,
    applyChargebackAdapterRetryWorker,
    resetChargebackAdapterRetryWorker,
    updateChargebackOption,
    resetChargebackOptions,
    handleResetChargebackOptions,
    chargebackPreviewPayload,
    billingPricingPolicyPayload,
    normalizedChargebackNumber,
    resetBillingState,
  }
}
