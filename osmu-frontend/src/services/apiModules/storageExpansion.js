import { buildQuery, download, request, textRequest } from './client.js'

export function getUsage() {
  return request('/admin/usage')
}

export function getQuotaPolicies(filters = {}) {
  return request(`/admin/quota-policies${buildQuery({ cursor: filters.cursor, limit: filters.limit })}`)
}

export function getQuotaPolicyHistory(limit = 50) {
  return request(`/admin/quota-policies/history?limit=${encodeURIComponent(limit)}`)
}

export function saveQuotaPolicy(targetType, targetId, quotaBytes, reason = '') {
  const body = { quotaBytes }
  if (reason) {
    body.reason = reason
  }
  return request(`/admin/quota-policies/${encodeURIComponent(targetType)}/${encodeURIComponent(targetId)}`, {
    method: 'PUT',
    body,
  })
}

export function deleteQuotaPolicy(targetType, targetId, reason = '') {
  const query = reason ? `?reason=${encodeURIComponent(reason)}` : ''
  return request(`/admin/quota-policies/${encodeURIComponent(targetType)}/${encodeURIComponent(targetId)}${query}`, {
    method: 'DELETE',
  })
}

export function getStorageExpansionRequests(filters = {}) {
  return request(`/admin/storage-expansion/requests${buildQuery({
    status: filters.status || 'OPEN',
    cursor: filters.cursor,
    limit: filters.limit || 50,
  })}`)
}

export function getStorageLayoutCapabilities() {
  return request('/admin/storage-layouts/capabilities')
}

export function getStorageLayoutPlans(filters = {}) {
  return request(`/admin/storage-layouts/plans${buildQuery({
    status: filters.status || 'OPEN',
    cursor: filters.cursor,
    limit: filters.limit || 50,
  })}`)
}

export function createStorageLayoutPlan(payload) {
  return request('/admin/storage-layouts/plans', {
    method: 'POST',
    body: payload,
  })
}

export function updateStorageLayoutPlanStatus(planId, status, adminNote = '') {
  const body = { status }
  if (adminNote) {
    body.adminNote = adminNote
  }
  return request(`/admin/storage-layouts/plans/${encodeURIComponent(planId)}/status`, {
    method: 'PATCH',
    body,
  })
}

export function simulateStorageLayoutPlan(planId) {
  return request(`/admin/storage-layouts/plans/${encodeURIComponent(planId)}/simulate`, {
    method: 'POST',
  })
}

export function getAdminStorageProfileRequests(filters = {}) {
  return request(`/admin/storage-profile-requests${buildQuery({
    status: filters.status || 'OPEN',
    cursor: filters.cursor,
    limit: filters.limit || 50,
  })}`)
}

export function updateStorageProfileRequestStatus(requestId, status, adminNote = '') {
  const body = { status }
  if (adminNote) {
    body.adminNote = adminNote
  }
  return request(`/admin/storage-profile-requests/${encodeURIComponent(requestId)}/status`, {
    method: 'PATCH',
    body,
  })
}

export function applyStorageProfileRequest(requestId, storageLayoutPlanId) {
  return request(`/admin/storage-profile-requests/${encodeURIComponent(requestId)}/apply`, {
    method: 'POST',
    body: { storageLayoutPlanId },
  })
}

export function getStorageExpansionSummary() {
  return request('/admin/storage-expansion/summary')
}

export function getStorageExpansionRunnerPreflight() {
  return request('/admin/storage-expansion/runner-preflight')
}

export function createStorageExpansionRequest(payload) {
  return request('/admin/storage-expansion/requests', {
    method: 'POST',
    body: payload,
  })
}

export function getStorageExpansionRequestManifest(requestId) {
  return request(`/admin/storage-expansion/requests/${encodeURIComponent(requestId)}/manifest`)
}

export function downloadStorageExpansionManifestArtifact(requestId, artifact) {
  return textRequest(`/admin/storage-expansion/requests/${encodeURIComponent(requestId)}/manifest/${encodeURIComponent(artifact)}`)
}

export function createStorageExpansionExecutionPlan(requestId) {
  return request(`/admin/storage-expansion/requests/${encodeURIComponent(requestId)}/execution-plan`, {
    method: 'POST',
  })
}

export function createStorageExpansionGitOpsPlan(requestId) {
  return request(`/admin/storage-expansion/requests/${encodeURIComponent(requestId)}/gitops-plan`, {
    method: 'POST',
  })
}

export function downloadStorageExpansionGitOpsArtifactBundle(requestId) {
  return download(`/admin/storage-expansion/requests/${encodeURIComponent(requestId)}/gitops-artifacts/bundle`)
}

export function recordStorageExpansionDryRunExecution(requestId, payload) {
  return request(`/admin/storage-expansion/requests/${encodeURIComponent(requestId)}/dry-run-execution`, {
    method: 'POST',
    body: payload,
  })
}

export function runStorageExpansionDryRunExecution(requestId, payload) {
  return request(`/admin/storage-expansion/requests/${encodeURIComponent(requestId)}/dry-run-runner`, {
    method: 'POST',
    body: payload,
  })
}

export function runStorageExpansionApplyExecution(requestId, payload) {
  return request(`/admin/storage-expansion/requests/${encodeURIComponent(requestId)}/apply-runner`, {
    method: 'POST',
    body: payload,
  })
}

export function runStorageExpansionRollbackExecution(requestId, payload) {
  return request(`/admin/storage-expansion/requests/${encodeURIComponent(requestId)}/rollback-runner`, {
    method: 'POST',
    body: payload,
  })
}

export function runStorageExpansionGitOpsPrExecution(requestId) {
  return request(`/admin/storage-expansion/requests/${encodeURIComponent(requestId)}/gitops-pr-runner`, {
    method: 'POST',
  })
}

export function recordStorageExpansionGitOpsPrExecution(requestId, payload) {
  return request(`/admin/storage-expansion/requests/${encodeURIComponent(requestId)}/gitops-pr-execution`, {
    method: 'POST',
    body: payload,
  })
}

export function getStorageExpansionExecutions(requestId, filters = {}) {
  return request(`/admin/storage-expansion/requests/${encodeURIComponent(requestId)}/executions${buildQuery({
    cursor: filters.cursor,
    limit: filters.limit || 50,
  })}`)
}

export function createStorageExpansionExecutionRecord(requestId, payload) {
  return request(`/admin/storage-expansion/requests/${encodeURIComponent(requestId)}/executions`, {
    method: 'POST',
    body: payload,
  })
}

export function applyStorageExpansionExecutionRecord(requestId, executionId) {
  return request(`/admin/storage-expansion/requests/${encodeURIComponent(requestId)}/executions/${encodeURIComponent(executionId)}/apply`, {
    method: 'POST',
  })
}

export function updateStorageExpansionRequestStatus(requestId, status, appliedEvidence = '') {
  const body = { status }
  if (appliedEvidence) {
    body.appliedEvidence = appliedEvidence
  }
  return request(`/admin/storage-expansion/requests/${encodeURIComponent(requestId)}/status`, {
    method: 'PATCH',
    body,
  })
}

export function getStorageExpansionExecutionLogRetentionStatus() {
  return request('/admin/storage-expansion/execution-log-retention/status')
}

export function runStorageExpansionExecutionLogRetention() {
  return request('/admin/storage-expansion/execution-log-retention/run', {
    method: 'POST',
  })
}
