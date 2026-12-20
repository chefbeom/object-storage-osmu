import { buildQuery, download, request } from './client.js'

export function getObjectSharePolicy() {
  return request('/admin/object-share-policy')
}

export function saveObjectSharePolicy(payload) {
  return request('/admin/object-share-policy', {
    method: 'PUT',
    body: payload,
  })
}

export function getObjectShareAnalytics(limit = 10, filters = {}) {
  return request(`/admin/object-share-analytics${buildQuery({
    limit: String(limit),
    bucketName: filters.bucketName,
    status: filters.status,
  })}`)
}

export function getObjectRetentionStatus() {
  return request('/admin/object-retention/status')
}

export function getBackupStatus() {
  return request('/admin/backup/status')
}

export function getBackupRestoreDrillEvidence(filters = {}) {
  return request(`/admin/backup/restore-drill-evidence${buildQuery({
    result: filters.result,
    limit: filters.limit ? String(filters.limit) : '',
  })}`)
}

export function updateObjectRetentionPolicy(payload) {
  return request('/admin/object-retention/policy', {
    method: 'PUT',
    body: payload,
  })
}

export function runObjectRetentionPurge() {
  return request('/admin/object-retention/purge', {
    method: 'POST',
  })
}

export function getObjectLifecycleRules(filters = {}) {
  return request(`/admin/object-lifecycle/rules${buildQuery({
    status: filters.status || 'ALL',
    targetType: filters.targetType || 'ALL',
    cursor: filters.cursor,
    limit: filters.limit || 50,
  })}`)
}

export function getObjectLifecycleConflicts() {
  return request('/admin/object-lifecycle/conflicts')
}

export function getObjectLifecycleS3Xml() {
  return request('/admin/object-lifecycle/s3-xml')
}

export function importObjectLifecycleS3Xml(xml) {
  return request('/admin/object-lifecycle/s3-xml', {
    method: 'POST',
    body: { xml },
  })
}

export function saveObjectLifecycleRule(payload) {
  return request('/admin/object-lifecycle/rules', {
    method: 'POST',
    body: payload,
  })
}

export function deleteObjectLifecycleRule(ruleId) {
  return request(`/admin/object-lifecycle/rules/${encodeURIComponent(ruleId)}`, {
    method: 'DELETE',
  })
}

export function dryRunObjectLifecycleRule(ruleId, limit = 50) {
  return request(`/admin/object-lifecycle/rules/${encodeURIComponent(ruleId)}/dry-run${buildQuery({ limit })}`)
}

function auditLogFilterParams(filters = {}) {
  return {
    eventType: filters.eventType,
    actorId: filters.actorId,
    requestId: filters.requestId,
    targetType: filters.targetType,
    targetId: filters.targetId,
    result: filters.result,
    cursor: filters.cursor,
    from: filters.from,
    to: filters.to,
    limit: filters.limit,
  }
}

export function getAuditLogs(filters = {}) {
  return request(`/admin/audit-logs${buildQuery(auditLogFilterParams(filters))}`)
}

export function downloadAuditLogsCsv(filters = {}) {
  return download(`/admin/audit-logs/export.csv${buildQuery(auditLogFilterParams(filters))}`)
}

export function getUsers(filters = {}) {
  return request(`/admin/users${buildQuery({
    keyword: filters.keyword,
    status: filters.status,
    limit: filters.limit,
    cursor: filters.cursor,
  })}`)
}

export function getOrganizations() {
  return request('/admin/organizations')
}

export function getTeams(filters = {}) {
  return request(`/admin/teams${buildQuery({
    organizationId: filters.organizationId,
    limit: filters.limit,
    cursor: filters.cursor,
  })}`)
}

export function createTeam(payload) {
  return request('/admin/teams', {
    method: 'POST',
    body: payload,
  })
}

export function updateTeamMembers(teamId, memberIds) {
  return request(`/admin/teams/${encodeURIComponent(teamId)}/members`, {
    method: 'PUT',
    body: { memberIds },
  })
}

export function deleteTeam(teamId) {
  return request(`/admin/teams/${encodeURIComponent(teamId)}`, {
    method: 'DELETE',
  })
}

export function getOrganizationUsage() {
  return request('/admin/organizations/usage')
}

export function createOrganization(payload) {
  return request('/admin/organizations', {
    method: 'POST',
    body: payload,
  })
}

export function deleteOrganization(organizationId) {
  return request(`/admin/organizations/${encodeURIComponent(organizationId)}`, {
    method: 'DELETE',
  })
}

export function createUser(payload) {
  return request('/admin/users', {
    method: 'POST',
    body: payload,
  })
}

export function updateUserStatus(userId, status) {
  return request(`/admin/users/${encodeURIComponent(userId)}/status`, {
    method: 'PATCH',
    body: { status },
  })
}
