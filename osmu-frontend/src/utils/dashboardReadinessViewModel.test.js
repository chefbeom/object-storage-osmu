import test from 'node:test'
import assert from 'node:assert/strict'
import { ref } from 'vue'

import { createDashboardReadinessViewModel } from './dashboardReadinessViewModel.js'

test('createDashboardReadinessViewModel computes summary counts and filters operations items reactively', () => {
  const readiness = ref({
    operationsReadinessSummary: { passedCount: 7, totalCount: 10 },
    items: [
      { category: 'OPERATIONS', code: 'OPERATIONS_EVIDENCE_PLAN', message: 'Plan needs 2 checks' },
      { category: 'OPERATIONS', code: 'DATA_FLOW_STORAGE_PLAN', message: 'Partition plan ready' },
      { category: 'SECURITY', code: 'SECRET_ROTATION', message: 'Secrets clean' },
    ],
  })

  const vm = createDashboardReadinessViewModel(readiness)
  assert.equal(vm.readinessPassedCount.value, 7)
  assert.equal(vm.readinessTotalCount.value, 10)
  assert.equal(vm.operationsReadinessItems.value.length, 2)
  assert.equal(vm.operationsReadinessPrimaryMessage.value, 'Plan needs 2 checks')
  assert.equal(vm.operationsEvidencePlanItem.value?.code, 'OPERATIONS_EVIDENCE_PLAN')
  assert.equal(vm.dataFlowStoragePlanItem.value?.code, 'DATA_FLOW_STORAGE_PLAN')

  readiness.value = {
    operationsReadinessSummary: { passedCount: 10, totalCount: 10 },
    items: [],
  }
  assert.equal(vm.readinessPassedCount.value, 10)
  assert.equal(vm.operationsReadinessItems.value.length, 0)
  assert.equal(vm.operationsReadinessPrimaryMessage.value, 'Operations readiness evidence is ready.')
})

test('createDashboardReadinessViewModel formats evidence remediation helpers safely when empty', () => {
  const vm = createDashboardReadinessViewModel({})
  assert.equal(vm.hasReadinessRemediation({}), false)
  assert.equal(vm.hasReadinessRemediation({ remediationCommand: 'make check' }), true)
  assert.equal(vm.evidencePlanActionCommand({ command: 'echo ok' }), 'echo ok')
  assert.equal(vm.formatKubernetesReportSyncCheckMeta({ summary: 'healthy', exitCode: 0 }), 'healthy / exit 0')
})
