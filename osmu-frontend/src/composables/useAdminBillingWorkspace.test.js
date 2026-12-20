import test from 'node:test'
import assert from 'node:assert/strict'
import { computed, ref } from 'vue'

import { useAdminBillingWorkspace } from './useAdminBillingWorkspace.js'

function createMockCtx() {
  const calls = []
  return {
    calls,
    shell: {
      isAdmin: computed(() => true),
      canUseAdminTools: computed(() => true),
      localDateTimeToIso: (val) => (val ? new Date(val).toISOString() : ''),
      downloadBlob: (blob, filename) => calls.push({ type: 'download', blob, filename }),
      setStatusMessage: (msg) => calls.push({ type: 'status', msg }),
      safeRequest: async (fn, fallback) => {
        try {
          return await fn()
        } catch {
          return fallback
        }
      },
      runAction: async (fn) => fn(),
    },
    adminOps: {
      organizations: ref([{ id: 1, name: 'core-org' }]),
    },
  }
}

test('useAdminBillingWorkspace updates options, builds numeric payloads, and resets cleanly', () => {
  const ctx = createMockCtx()
  const billing = useAdminBillingWorkspace(ctx)

  billing.updateChargebackOption({ field: 'currency', value: 'KRW' })
  billing.updateChargebackOption({ field: 'storageGbMonthRate', value: '0.035' })
  billing.updateChargebackOption({ field: 'eventScanLimit', value: 'not-a-number' })

  assert.equal(billing.chargebackOptions.currency, 'KRW')
  assert.equal(billing.chargebackOptions.storageGbMonthRate, '0.035')

  const previewPayload = billing.chargebackPreviewPayload()
  assert.equal(previewPayload.currency, 'KRW')
  assert.equal(previewPayload.storageGbMonthRate, 0.035)
  assert.equal(previewPayload.eventScanLimit, 10000)

  const policyPayload = billing.billingPricingPolicyPayload()
  assert.equal(policyPayload.currency, 'KRW')
  assert.equal(policyPayload.storageGbMonthRate, 0.035)
  assert.equal(policyPayload.reason, 'Admin billing panel policy update')

  billing.resetBillingState()
  assert.equal(billing.chargebackPreview.value.organizationCount, 0)
  assert.equal(billing.chargebackAlerts.value.alertCount, 0)
})
