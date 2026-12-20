import { randomUUID } from 'node:crypto'
import { BYTES_PER_GIB, apiData, apiItems, sendCsv, sendJson, setCorsHeaders } from '../lib/http.mjs'
import { auditLog, state } from '../fixtures/initialState.mjs'
import {
  currentUser,
  enterpriseAuthClaimPreview,
  enterpriseAuthJitProvision,
  enterpriseAuthPlan,
  filteredMockUsers,
} from './authRoutes.mjs'
import { organizationUsageRows } from './adminBillingRoutes.mjs'
import {
  backupStatus,
  csvCell,
  shareAnalytics,
  usageSummary,
} from './dashboardRoutes.mjs'
import {
  findBucket,
  findStorageProfileRequest,
} from './bucketObjectRoutes.mjs'

export function storageExpansionSummary() {
  const requests = state.storageExpansionRequests
  const executions = state.storageExpansionExecutions
  const openRequests = requests.filter((request) => ['PLANNED', 'APPROVED'].includes(request.status))
  return {
    requestCount: requests.length,
    openRequestCount: openRequests.length,
    plannedRequestCount: requests.filter((request) => request.status === 'PLANNED').length,
    approvedRequestCount: requests.filter((request) => request.status === 'APPROVED').length,
    appliedRequestCount: requests.filter((request) => request.status === 'APPLIED').length,
    rejectedRequestCount: requests.filter((request) => request.status === 'REJECTED').length,
    totalRequestedCapacityBytes: requests.reduce((sum, request) => sum + Number(request.requestedCapacityBytes || 0), 0),
    openRequestedCapacityBytes: openRequests.reduce((sum, request) => sum + Number(request.requestedCapacityBytes || 0), 0),
    totalEstimatedUsableCapacityBytes: requests.reduce((sum, request) => sum + Number(request.estimatedUsableCapacityBytes || 0), 0),
    openEstimatedUsableCapacityBytes: openRequests.reduce((sum, request) => sum + Number(request.estimatedUsableCapacityBytes || 0), 0),
    executionCount: executions.length,
    successExecutionCount: executions.filter((execution) => execution.result === 'SUCCESS').length,
    failedExecutionCount: executions.filter((execution) => execution.result === 'FAILED').length,
    skippedExecutionCount: executions.filter((execution) => execution.result === 'SKIPPED').length,
    timedOutExecutionCount: executions.filter((execution) => execution.result === 'TIMED_OUT').length,
    recentExecutions: executions.slice(0, 5),
  }
}


export function findStorageExpansionRequest(id) {
  return state.storageExpansionRequests.find((request) => request.id === id)
}


export function storageExpansionRequestRecord(payload = {}, requestedBy = 'admin') {
  const id = state.storageExpansionRequestSequence++
  const now = new Date().toISOString()
  const serverCount = Math.max(4, Number(payload.serverCount || 4))
  const volumesPerServer = Math.max(1, Number(payload.volumesPerServer || 1))
  const requestedCapacityBytes = Math.max(BYTES_PER_GIB, Number(payload.requestedCapacityBytes || BYTES_PER_GIB))
  const volumeSizeBytes = Math.max(BYTES_PER_GIB, Math.ceil(requestedCapacityBytes / (serverCount * volumesPerServer)))
  const estimatedRawCapacityBytes = serverCount * volumesPerServer * volumeSizeBytes
  const estimatedUsableCapacityBytes = Math.floor(estimatedRawCapacityBytes * 0.75)
  return {
    id,
    poolName: `pool-${id}`,
    status: 'PLANNED',
    requestedCapacityBytes,
    estimatedRawCapacityBytes,
    estimatedUsableCapacityBytes,
    serverCount,
    volumesPerServer,
    volumeSizeBytes,
    reason: payload.reason || '',
    requestedBy,
    requestedAt: now,
    createdAt: now,
    updatedAt: now,
    approvedBy: '',
    approvedAt: '',
    appliedBy: '',
    appliedAt: '',
    appliedEvidence: '',
  }
}


export function storageExpansionManifest(requestRecord) {
  return {
    requestId: requestRecord.id,
    poolName: requestRecord.poolName,
    status: requestRecord.status,
    artifactSha256: `mock-${requestRecord.poolName}-manifest-sha256`,
    tenantPatchYaml: `apiVersion: minio.min.io/v2\nkind: Tenant\nmetadata:\n  name: osmu-minio\nspec:\n  pools:\n  - name: ${requestRecord.poolName}\n    servers: ${requestRecord.serverCount}\n    volumesPerServer: ${requestRecord.volumesPerServer}\n`,
    helmValuesPatchYaml: `tenant:\n  pools:\n    - name: ${requestRecord.poolName}\n      servers: ${requestRecord.serverCount}\n      volumesPerServer: ${requestRecord.volumesPerServer}\n`,
    warnings: [],
  }
}


export function storageExpansionExecutionPlan(requestRecord) {
  return {
    requestId: requestRecord.id,
    poolName: requestRecord.poolName,
    status: requestRecord.status,
    artifactSha256: `mock-${requestRecord.poolName}-dry-run-sha256`,
    evidenceTemplate: `mock dry-run evidence for ${requestRecord.poolName}`,
    preflightChecks: ['mock manifest generated', 'mock dry-run commands prepared'],
    suggestedCommands: [
      `kubectl -n osmu diff -f osmu-storage-expansion-${requestRecord.poolName}-bundle.yaml`,
      `helm upgrade osmu-minio ./infra/helm/osmu -f osmu-storage-expansion-${requestRecord.poolName}-bundle.yaml --dry-run`,
    ],
  }
}


export function updateStorageExpansionStatusRecord(requestRecord, status, appliedEvidence = '') {
  const now = new Date().toISOString()
  requestRecord.status = status
  requestRecord.updatedAt = now
  if (status === 'APPROVED') {
    requestRecord.approvedBy = 'admin'
    requestRecord.approvedAt = now
  }
  if (status === 'APPLIED') {
    requestRecord.appliedBy = 'admin'
    requestRecord.appliedAt = now
    requestRecord.appliedEvidence = appliedEvidence || `mock apply evidence for ${requestRecord.poolName}`
  }
  if (status === 'REJECTED') {
    requestRecord.rejectedBy = 'admin'
    requestRecord.rejectedAt = now
  }
  return requestRecord
}


export function storageLayoutCapabilities() {
  return [
    { code: 'JBOD', name: 'JBOD', description: 'Independent PVC volumes without redundancy.', minimumPvcCount: 1, requiresEvenPvcCount: false, faultTolerance: 'None', riskLevel: 'HIGH' },
    { code: 'RAID0', name: 'RAID 0-like', description: 'Performance-first striped PVC pool intent.', minimumPvcCount: 2, requiresEvenPvcCount: false, faultTolerance: 'None', riskLevel: 'HIGH' },
    { code: 'RAID1', name: 'RAID 1-like', description: 'Mirrored PVC pool intent.', minimumPvcCount: 2, requiresEvenPvcCount: true, faultTolerance: 'Mirror', riskLevel: 'LOW' },
    { code: 'RAID5', name: 'RAID 5-like', description: 'Single-parity PVC pool intent.', minimumPvcCount: 3, requiresEvenPvcCount: false, faultTolerance: '1 PVC', riskLevel: 'MEDIUM' },
    { code: 'RAID6', name: 'RAID 6-like', description: 'Double-parity PVC pool intent.', minimumPvcCount: 4, requiresEvenPvcCount: false, faultTolerance: '2 PVCs', riskLevel: 'LOW' },
    { code: 'RAID10', name: 'RAID 10-like', description: 'Striped mirror PVC pool intent.', minimumPvcCount: 4, requiresEvenPvcCount: true, faultTolerance: 'Mirror set', riskLevel: 'MEDIUM' },
  ]
}


export function storageLayoutPlanResponse(plan) {
  const pvcCount = plan.serverCount * plan.volumesPerServer
  const rawBytes = pvcCount * plan.volumeSizeGiB * BYTES_PER_GIB
  const usableRatios = {
    JBOD: 1,
    RAID0: 1,
    RAID1: 0.5,
    RAID5: (pvcCount - 1) / pvcCount,
    RAID6: (pvcCount - 2) / pvcCount,
    RAID10: 0.5,
  }
  return {
    ...plan,
    poolName: `storage-layout-${plan.id}`,
    pvcCount,
    estimatedRawCapacityBytes: rawBytes,
    estimatedUsableCapacityBytes: Math.floor(rawBytes * usableRatios[plan.layout.code]),
    simulationOnly: true,
    preflight: {
      result: 'SIMULATION_READY',
      ready: true,
      checks: [
        {
          code: 'LAYOUT_POLICY',
          result: 'PASS',
          detail: `${plan.layout.name} is a PVC storage intent, not a node-local RAID command.`,
        },
        {
          code: 'PVC_TOPOLOGY',
          result: 'PASS',
          detail: `${pvcCount} PVCs meet the requested topology.`,
        },
        {
          code: 'STORAGE_CLASS',
          result: 'UNVERIFIED',
          detail: `StorageClass ${plan.storageClassName} must be validated in the target cluster.`,
        },
        {
          code: 'MINIO_POOL',
          result: 'PLANNED',
          detail: `Pool storage-layout-${plan.id} remains a development plan.`,
        },
        {
          code: 'CLUSTER_MUTATION',
          result: 'SIMULATED',
          detail: 'Mock simulation never creates Kubernetes resources.',
        },
      ],
    },
  }
}


export function findStorageLayoutPlan(id) {
  return state.storageLayoutPlans.find((plan) => plan.id === id) || null
}


export function storageLayoutManifest(plan) {
  return `# Development simulation only.
apiVersion: osmu.example/v1alpha1
kind: StorageLayoutPlan
metadata:
  name: ${plan.poolName}
spec:
  layout: ${plan.layout.code}
  storageClassName: ${plan.storageClassName}
  pvcTopology:
    servers: ${plan.serverCount}
    volumesPerServer: ${plan.volumesPerServer}
    volumeSizeGiB: ${plan.volumeSizeGiB}
  minio:
    poolName: ${plan.poolName}
    clusterMutation: disabled
`
}


export function compatibleStorageLayout(profileCode, layoutCode) {
  const compatibility = {
    PERFORMANCE: ['JBOD', 'RAID0'],
    STANDARD: ['RAID5', 'RAID10'],
    DURABLE: ['RAID1', 'RAID6'],
  }
  return (compatibility[profileCode] || []).includes(layoutCode)
}


export function filteredAuditLogs(url) {
  const filters = {
    eventType: url.searchParams.get('eventType') || '',
    actorId: url.searchParams.get('actorId') || '',
    requestId: url.searchParams.get('requestId') || '',
    targetType: url.searchParams.get('targetType') || '',
    targetId: url.searchParams.get('targetId') || '',
    result: url.searchParams.get('result') || '',
  }
  return state.auditLogs.filter((entry) => Object.entries(filters).every(([key, value]) => {
    if (!value) return true
    return String(entry[key] || '').toUpperCase().includes(String(value).toUpperCase())
  }))
}


export function pagedAuditLogs(url) {
  const items = filteredAuditLogs(url)
  const limit = Math.max(1, Math.min(500, Number(url.searchParams.get('limit') || 50)))
  const cursor = Math.max(0, Number(url.searchParams.get('cursor') || 0))
  const page = items.slice(cursor, cursor + limit)
  const nextCursor = cursor + limit < items.length ? String(cursor + limit) : ''
  return { items: page, nextCursor }
}


export function auditLogsCsv(url) {
  const rows = filteredAuditLogs(url)
  const header = '"eventType","actorId","targetType","targetId","result","requestId","createdAt"'
  const lines = rows.map((entry) => [
    entry.eventType,
    entry.actorId,
    entry.targetType,
    entry.targetId,
    entry.result,
    entry.requestId,
    entry.createdAt,
  ].map((value) => `"${String(value || '').replaceAll('"', '""')}"`).join(','))
  return [header, ...lines].join('\n')
}

export function handleAdminOperationsRoute(request, response, path, jsonBody, url) {
  if (request.method === 'GET' && path === '/admin/usage') {
    sendJson(response, 200, apiData(usageSummary()))
    return true
  }
  if (request.method === 'GET' && path === '/admin/backup/status') {
    sendJson(response, 200, apiData(backupStatus()))
    return true
  }
  if (request.method === 'GET' && path === '/admin/audit-logs/export.csv') {
    sendCsv(response, 'osmu-audit.csv', auditLogsCsv(url))
    return true
  }
  if (request.method === 'GET' && path === '/admin/audit-logs') {
    sendJson(response, 200, pagedAuditLogs(url))
    return true
  }
  if (request.method === 'GET' && path === '/access-keys') {
    sendJson(response, 200, apiItems(state.accessKeys))
    return true
  }
  if (request.method === 'POST' && path === '/access-keys') {
    const key = {
      id: randomUUID(),
      name: jsonBody.name || 'mock-access-key',
      accessKey: `OSMU${randomUUID().slice(0, 8).toUpperCase()}`,
      secretKey: randomUUID().replaceAll('-', ''),
      status: 'ACTIVE',
      bucketScopes: jsonBody.bucketScopes || [],
      permissions: ['READ', 'WRITE'],
      createdAt: new Date().toISOString(),
      expiresAt: jsonBody.expiresAt || null,
      lastUsedAt: null,
    }
    state.accessKeys.unshift({ ...key, secretKey: undefined })
    sendJson(response, 200, apiData(key))
    return true
  }
  if (request.method === 'GET' && path === '/admin/users') {
    sendJson(response, 200, filteredMockUsers(url.searchParams))
    return true
  }
  if (request.method === 'POST' && path === '/admin/users') {
    const id = state.users.reduce((max, u) => Math.max(max, Number(u.id || 0)), 10) + 1
    const created = {
      id,
      loginId: jsonBody.loginId || `user-${id}`,
      email: jsonBody.email || `user-${id}@osmu.local`,
      name: jsonBody.name || `User ${id}`,
      role: String(jsonBody.role || 'USER').toUpperCase(),
      organizationId: Number(jsonBody.organizationId || 1),
      status: 'ACTIVE',
    }
    state.users.unshift(created)
    state.auditLogs.unshift(auditLog('USER_CREATE', 'USER', created.loginId))
    sendJson(response, 200, apiData(created))
    return true
  }
  if (request.method === 'GET' && path === '/admin/organizations') {
    sendJson(response, 200, apiItems([{ id: 1, name: 'Mock Organization', defaultQuotaBytes: 10 * BYTES_PER_GIB }]))
    return true
  }
  if (request.method === 'GET' && path === '/admin/organizations/usage') {
    sendJson(response, 200, apiItems(organizationUsageRows()))
    return true
  }
  if (request.method === 'GET' && path === '/admin/security/enterprise-auth-plan') {
    sendJson(response, 200, apiData(enterpriseAuthPlan()))
    return true
  }
  if (request.method === 'POST' && path === '/admin/security/enterprise-auth/claim-preview') {
    const preview = enterpriseAuthClaimPreview(jsonBody.claims || {})
    state.auditLogs.unshift(auditLog('OIDC_CLAIM_PREVIEW', 'OIDC_CLAIM', preview.email || preview.subject || 'unknown', 'SUCCESS'))
    sendJson(response, 200, apiData(preview))
    return true
  }
  if (request.method === 'POST' && path === '/admin/security/enterprise-auth/jit-provision') {
    const provision = enterpriseAuthJitProvision(jsonBody)
    state.auditLogs.unshift(auditLog('OIDC_JIT_PROVISION', 'USER', provision.user.loginId, 'SUCCESS'))
    sendJson(response, 200, apiData(provision))
    return true
  }
  if (request.method === 'GET' && path === '/admin/teams') {
    const organizationId = Number(url.searchParams.get('organizationId') || 0)
    const teams = organizationId
      ? state.teams.filter((team) => team.organizationId === organizationId)
      : state.teams
    sendJson(response, 200, apiItems(teams))
    return true
  }
  if (request.method === 'POST' && path === '/admin/teams') {
    const team = {
      id: state.teamSequence++,
      organizationId: Number(jsonBody.organizationId || 1),
      name: jsonBody.name || `Mock Team ${state.teamSequence}`,
      description: jsonBody.description || '',
      memberIds: Array.isArray(jsonBody.memberIds) ? jsonBody.memberIds.map(Number).filter(Boolean) : [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    state.teams.unshift(team)
    state.auditLogs.unshift(auditLog('TEAM_CREATE', 'TEAM', team.name, 'SUCCESS'))
    sendJson(response, 200, apiData(team))
    return true
  }
  const teamMembersMatch = /^\/admin\/teams\/(\d+)\/members$/.exec(path)
  if (teamMembersMatch && request.method === 'PUT') {
    const teamId = Number(teamMembersMatch[1])
    state.teams = state.teams.map((team) => team.id === teamId
      ? { ...team, memberIds: Array.isArray(jsonBody.memberIds) ? jsonBody.memberIds.map(Number).filter(Boolean) : [], updatedAt: new Date().toISOString() }
      : team)
    sendJson(response, 200, apiData(state.teams.find((team) => team.id === teamId)))
    return true
  }
  const teamDeleteMatch = /^\/admin\/teams\/(\d+)$/.exec(path)
  if (teamDeleteMatch && request.method === 'DELETE') {
    const teamId = Number(teamDeleteMatch[1])
    state.teams = state.teams.filter((team) => team.id !== teamId)
    response.writeHead(204)
    response.end()
    return true
  }
  if (request.method === 'GET' && path === '/admin/quota-policies') {
    sendJson(response, 200, apiItems([]))
    return true
  }
  if (request.method === 'GET' && path === '/admin/quota-policies/history') {
    sendJson(response, 200, apiItems([]))
    return true
  }
  if (request.method === 'GET' && path === '/admin/storage-expansion/requests') {
    sendJson(response, 200, apiItems(state.storageExpansionRequests))
    return true
  }
  if (request.method === 'POST' && path === '/admin/storage-expansion/requests') {
    const requestRecord = storageExpansionRequestRecord(jsonBody, currentUser(request).loginId)
    state.storageExpansionRequests.unshift(requestRecord)
    state.auditLogs.unshift(auditLog('STORAGE_EXPANSION_REQUEST_CREATE', 'STORAGE_EXPANSION_REQUEST', requestRecord.poolName))
    sendJson(response, 200, apiData(requestRecord))
    return true
  }
  const storageExpansionManifestMatch = /^\/admin\/storage-expansion\/requests\/(\d+)\/manifest$/.exec(path)
  if (storageExpansionManifestMatch && request.method === 'GET') {
    const requestRecord = findStorageExpansionRequest(Number(storageExpansionManifestMatch[1]))
    if (!requestRecord) {
      sendJson(response, 404, { error: { code: 'NOT_FOUND', message: 'Storage expansion request not found.' } })
      return true
    }
    sendJson(response, 200, apiData(storageExpansionManifest(requestRecord)))
    return true
  }
  const storageExpansionManifestArtifactMatch = /^\/admin\/storage-expansion\/requests\/(\d+)\/manifest\/([^/]+)$/.exec(path)
  if (storageExpansionManifestArtifactMatch && request.method === 'GET') {
    const requestRecord = findStorageExpansionRequest(Number(storageExpansionManifestArtifactMatch[1]))
    if (!requestRecord) {
      sendJson(response, 404, { error: { code: 'NOT_FOUND', message: 'Storage expansion request not found.' } })
      return true
    }
    const artifact = decodeURIComponent(storageExpansionManifestArtifactMatch[2])
    const manifest = storageExpansionManifest(requestRecord)
    const payload = artifact === 'tenant' ? manifest.tenantPatchYaml : artifact === 'helm' ? manifest.helmValuesPatchYaml : `${manifest.tenantPatchYaml}\n---\n${manifest.helmValuesPatchYaml}`
    setCorsHeaders(response)
    response.writeHead(200, {
      'Content-Type': 'application/x-yaml; charset=utf-8',
      'Content-Disposition': `attachment; filename="osmu-storage-expansion-${requestRecord.poolName}-${artifact}.yaml"`,
    })
    response.end(payload)
    return true
  }
  const storageExpansionExecutionPlanMatch = /^\/admin\/storage-expansion\/requests\/(\d+)\/execution-plan$/.exec(path)
  if (storageExpansionExecutionPlanMatch && request.method === 'POST') {
    const requestRecord = findStorageExpansionRequest(Number(storageExpansionExecutionPlanMatch[1]))
    if (!requestRecord) {
      sendJson(response, 404, { error: { code: 'NOT_FOUND', message: 'Storage expansion request not found.' } })
      return true
    }
    if (requestRecord.status !== 'APPROVED') {
      sendJson(response, 400, { error: { code: 'VALIDATION_ERROR', message: 'Storage expansion request must be APPROVED before dry-run planning.' } })
      return true
    }
    sendJson(response, 200, apiData(storageExpansionExecutionPlan(requestRecord)))
    return true
  }
  const storageExpansionStatusMatch = /^\/admin\/storage-expansion\/requests\/(\d+)\/status$/.exec(path)
  if (storageExpansionStatusMatch && request.method === 'PATCH') {
    const requestRecord = findStorageExpansionRequest(Number(storageExpansionStatusMatch[1]))
    if (!requestRecord) {
      sendJson(response, 404, { error: { code: 'NOT_FOUND', message: 'Storage expansion request not found.' } })
      return true
    }
    const status = String(jsonBody.status || '').trim().toUpperCase()
    if (!['APPROVED', 'REJECTED', 'APPLIED'].includes(status)) {
      sendJson(response, 400, { error: { code: 'VALIDATION_ERROR', message: 'Invalid storage expansion status.' } })
      return true
    }
    if (status === 'APPROVED' && requestRecord.status !== 'PLANNED') {
      sendJson(response, 400, { error: { code: 'VALIDATION_ERROR', message: 'Only PLANNED storage expansion requests can be approved.' } })
      return true
    }
    if (status === 'APPLIED' && requestRecord.status !== 'APPROVED') {
      sendJson(response, 400, { error: { code: 'VALIDATION_ERROR', message: 'Only APPROVED storage expansion requests can be applied.' } })
      return true
    }
    updateStorageExpansionStatusRecord(requestRecord, status, jsonBody.appliedEvidence || '')
    state.auditLogs.unshift(auditLog('STORAGE_EXPANSION_REQUEST_STATUS', 'STORAGE_EXPANSION_REQUEST', requestRecord.poolName))
    sendJson(response, 200, apiData(requestRecord))
    return true
  }
  const storageExpansionExecutionsMatch = /^\/admin\/storage-expansion\/requests\/(\d+)\/executions$/.exec(path)
  if (storageExpansionExecutionsMatch && request.method === 'GET') {
    const requestId = Number(storageExpansionExecutionsMatch[1])
    sendJson(response, 200, apiItems(state.storageExpansionExecutions.filter((execution) => execution.requestId === requestId)))
    return true
  }
  if (request.method === 'GET' && path === '/admin/storage-expansion/summary') {
    sendJson(response, 200, apiData(storageExpansionSummary()))
    return true
  }
  if (request.method === 'GET' && path === '/admin/storage-expansion/runner-preflight') {
    sendJson(response, 200, apiData({ status: 'MOCK', ready: false, enabledRunnerCount: 0, failedCheckCount: 0, checks: [] }))
    return true
  }
  if (request.method === 'GET' && path === '/admin/storage-layouts/capabilities') {
    if (currentUser(request).role !== 'ADMIN') {
      sendJson(response, 403, { error: { code: 'AUTHORIZATION_FAILED', message: 'Admin role is required.' } })
      return true
    }
    sendJson(response, 200, apiData(storageLayoutCapabilities()))
    return true
  }
  if (request.method === 'GET' && path === '/admin/storage-layouts/plans') {
    sendJson(response, 200, apiItems(state.storageLayoutPlans))
    return true
  }
  if (request.method === 'POST' && path === '/admin/storage-layouts/plans') {
    const layout = storageLayoutCapabilities().find((item) => item.code === String(jsonBody.layoutCode || '').toUpperCase())
    const serverCount = Number(jsonBody.serverCount || 4)
    const volumesPerServer = Number(jsonBody.volumesPerServer || 1)
    const pvcCount = serverCount * volumesPerServer
    if (!layout) {
      sendJson(response, 400, { error: { code: 'VALIDATION_ERROR', message: 'Invalid storage layout topology.' } })
      return true
    }
    if (pvcCount < layout.minimumPvcCount) {
      sendJson(response, 400, { error: { code: 'VALIDATION_ERROR', message: `${layout.code} requires at least ${layout.minimumPvcCount} PVCs.` } })
      return true
    }
    if (layout.requiresEvenPvcCount && pvcCount % 2 !== 0) {
      sendJson(response, 400, { error: { code: 'VALIDATION_ERROR', message: `${layout.code} requires an even PVC count.` } })
      return true
    }
    const now = new Date().toISOString()
    const id = state.storageLayoutPlanSequence++
    const plan = storageLayoutPlanResponse({
      id,
      layout,
      storageClassName: jsonBody.storageClassName || 'osmu-storage',
      serverCount,
      volumesPerServer,
      volumeSizeGiB: Number(jsonBody.volumeSizeGiB || 1024),
      status: 'PLANNED',
      reason: jsonBody.reason || '',
      createdBy: 'admin',
      approvedBy: null,
      approvedAt: null,
      simulatedBy: null,
      simulatedAt: null,
      adminNote: null,
      createdAt: now,
      updatedAt: now,
    })
    state.storageLayoutPlans.unshift(plan)
    sendJson(response, 200, apiData(plan))
    return true
  }
  const layoutStatusMatch = /^\/admin\/storage-layouts\/plans\/(\d+)\/status$/.exec(path)
  if (layoutStatusMatch && request.method === 'PATCH') {
    const plan = findStorageLayoutPlan(Number(layoutStatusMatch[1]))
    const status = String(jsonBody.status || '').toUpperCase()
    if (!plan || plan.status !== 'PLANNED' || !['APPROVED', 'REJECTED'].includes(status)) {
      sendJson(response, 400, { error: { code: 'VALIDATION_ERROR', message: 'Invalid storage layout status transition.' } })
      return true
    }
    if (status === 'APPROVED' && !plan.simulatedAt) {
      sendJson(response, 400, { error: { code: 'VALIDATION_ERROR', message: 'Storage layout plan must complete simulation before approval.' } })
      return true
    }
    const now = new Date().toISOString()
    Object.assign(plan, {
      status,
      approvedBy: status === 'APPROVED' ? 'admin' : null,
      approvedAt: status === 'APPROVED' ? now : null,
      adminNote: jsonBody.adminNote || '',
      updatedAt: now,
    })
    sendJson(response, 200, apiData(plan))
    return true
  }
  const layoutSimulateMatch = /^\/admin\/storage-layouts\/plans\/(\d+)\/simulate$/.exec(path)
  if (layoutSimulateMatch && request.method === 'POST') {
    const plan = findStorageLayoutPlan(Number(layoutSimulateMatch[1]))
    if (!plan || plan.status === 'REJECTED') {
      sendJson(response, 400, { error: { code: 'VALIDATION_ERROR', message: 'Storage layout plan cannot be simulated.' } })
      return true
    }
    plan.simulatedBy = 'admin'
    plan.simulatedAt = new Date().toISOString()
    plan.updatedAt = plan.simulatedAt
    sendJson(response, 200, apiData({
      plan,
      mode: 'DEVELOPMENT_SIMULATION',
      manifestPreview: storageLayoutManifest(plan),
      message: 'No Kubernetes resources were created.',
    }))
    return true
  }
  if (request.method === 'GET' && path === '/admin/storage-profile-requests') {
    const status = (url.searchParams.get('status') || '').trim().toUpperCase()
    let items = state.storageProfileRequests
    if (status === 'OPEN') {
      items = items.filter((item) => item.status === 'PENDING' || item.status === 'APPROVED')
    } else if (status && status !== 'ALL') {
      items = items.filter((item) => item.status === status)
    }
    sendJson(response, 200, apiItems(items))
    return true
  }
  const profileStatusMatch = /^\/admin\/storage-profile-requests\/(\d+)\/status$/.exec(path)
  if (profileStatusMatch && request.method === 'PATCH') {
    const requestRecord = findStorageProfileRequest(Number(profileStatusMatch[1]))
    if (!requestRecord) {
      sendJson(response, 404, { error: { code: 'NOT_FOUND', message: 'Storage profile request not found.' } })
      return true
    }
    const status = String(jsonBody.status || '').trim().toUpperCase()
    if (!['APPROVED', 'REJECTED'].includes(status) || requestRecord.status !== 'PENDING') {
      sendJson(response, 400, { error: { code: 'VALIDATION_ERROR', message: 'Invalid storage profile status transition.' } })
      return true
    }
    Object.assign(requestRecord, {
      status,
      approvedBy: 'admin',
      approvedAt: new Date().toISOString(),
      adminNote: jsonBody.adminNote || '',
      updatedAt: new Date().toISOString(),
    })
    state.auditLogs.unshift(auditLog('STORAGE_PROFILE_REQUEST_STATUS', 'STORAGE_PROFILE_REQUEST', String(requestRecord.id)))
    sendJson(response, 200, apiData(requestRecord))
    return true
  }
  const profileApplyMatch = /^\/admin\/storage-profile-requests\/(\d+)\/apply$/.exec(path)
  if (profileApplyMatch && request.method === 'POST') {
    const requestRecord = findStorageProfileRequest(Number(profileApplyMatch[1]))
    if (!requestRecord) {
      sendJson(response, 404, { error: { code: 'NOT_FOUND', message: 'Storage profile request not found.' } })
      return true
    }
    if (requestRecord.status !== 'APPROVED') {
      sendJson(response, 400, { error: { code: 'VALIDATION_ERROR', message: 'Storage profile request must be APPROVED before apply.' } })
      return true
    }
    const layoutPlan = findStorageLayoutPlan(Number(jsonBody.storageLayoutPlanId))
    if (!layoutPlan || layoutPlan.status !== 'APPROVED' || !layoutPlan.simulatedAt) {
      sendJson(response, 400, { error: { code: 'VALIDATION_ERROR', message: 'An approved, simulated storage layout plan is required.' } })
      return true
    }
    if (!compatibleStorageLayout(requestRecord.requestedProfile.code, layoutPlan.layout.code)) {
      sendJson(response, 400, { error: { code: 'VALIDATION_ERROR', message: 'Storage profile and layout are not compatible.' } })
      return true
    }
    const now = new Date().toISOString()
    state.storageProfileAssignments.set(requestRecord.bucketName, {
      bucketName: requestRecord.bucketName,
      profile: requestRecord.requestedProfile,
      storageLayoutPlanId: layoutPlan.id,
      storagePoolName: layoutPlan.poolName,
      storageLayoutCode: layoutPlan.layout.code,
      appliedBy: 'admin',
      appliedAt: now,
      updatedAt: now,
      defaultProfile: false,
    })
    Object.assign(requestRecord, {
      status: 'APPLIED',
      appliedBy: 'admin',
      appliedAt: now,
      storageLayoutPlanId: layoutPlan.id,
      storagePoolName: layoutPlan.poolName,
      storageLayoutCode: layoutPlan.layout.code,
      updatedAt: now,
    })
    state.auditLogs.unshift(auditLog('STORAGE_PROFILE_REQUEST_APPLY', 'STORAGE_PROFILE_REQUEST', String(requestRecord.id)))
    sendJson(response, 200, apiData(requestRecord))
    return true
  }
  if (request.method === 'GET' && path === '/admin/object-lifecycle/rules') {
    sendJson(response, 200, apiData([]))
    return true
  }
  if (request.method === 'GET' && path === '/admin/object-lifecycle/conflicts') {
    sendJson(response, 200, apiData({ ruleCount: 0, conflictCount: 0, conflicts: [] }))
    return true
  }
  if (request.method === 'GET' && path === '/admin/object-share-policy') {
    sendJson(response, 200, apiData({ requirePassword: false, requireIpAllowlist: false, maxExpiryHours: 168, maxDownloads: 100 }))
    return true
  }
  if (request.method === 'GET' && path === '/admin/object-share-analytics') {
    sendJson(response, 200, apiData(shareAnalytics()))
    return true
  }
  if (request.method === 'GET' && path === '/admin/object-retention/status') {
    sendJson(response, 200, apiData({ enabled: true, retentionDays: 30, batchSize: 100, purgedObjectCount: 0, failedObjectCount: 0, failedRunCount: 0 }))
    return true
  }
  sendJson(response, 200, apiData({ ok: true }))
}
