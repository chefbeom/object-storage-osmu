import { randomUUID } from 'node:crypto'
import { apiData, apiItems, sendJson } from '../lib/http.mjs'
import { auditLog, resetMockState, state } from '../fixtures/initialState.mjs'

export function authPayload(user) {
  const accessToken = `mock-access-${user.loginId}-${Date.now()}-${randomUUID()}`
  const refreshToken = `mock-refresh-${user.loginId}-${Date.now()}-${randomUUID()}`
  state.sessions.set(accessToken, user)
  state.sessions.set(refreshToken, user)
  return {
    accessToken,
    refreshToken,
    user,
  }
}


export function currentUser(request) {
  const token = bearerToken(request)
  if (token && state.sessions.has(token)) {
    return state.sessions.get(token)
  }
  return adminUser()
}


export function sessionFromRefreshToken(refreshToken) {
  if (refreshToken && state.sessions.has(refreshToken)) {
    return state.sessions.get(refreshToken)
  }
  return null
}


export function bearerToken(request) {
  const authorization = request?.headers?.authorization || ''
  const match = /^Bearer\s+(.+)$/i.exec(authorization)
  return match?.[1] || ''
}


export function userForLogin(loginId = 'admin') {
  const matched = state.users?.find((user) => user.loginId === loginId)
  if (matched) return matched
  const lower = String(loginId || '').toLowerCase()
  return (lower.includes('dev') || lower.includes('user')) ? developerUser() : adminUser()
}


export function adminUser() {
  return {
    id: 1,
    loginId: 'admin',
    email: 'admin@osmu.local',
    name: 'OSMU Admin',
    role: 'ADMIN',
    organizationId: 1,
    status: 'ACTIVE',
  }
}


export function developerUser() {
  return {
    id: 2,
    loginId: 'developer',
    email: 'developer@osmu.local',
    name: 'OSMU Developer',
    role: 'USER',
    organizationId: 1,
    status: 'ACTIVE',
  }
}


export function enterpriseAuthPlan() {
  return {
    status: 'LOCAL_ONLY',
    currentLoginMode: 'LOCAL_PASSWORD',
    activeLoginModes: ['LOCAL_PASSWORD'],
    plannedExternalModes: ['OIDC', 'LDAP'],
    externalProviderConfigured: false,
    oidc: { status: 'NOT_CONFIGURED', issuerUri: '', clientIdConfigured: false },
    ldap: { status: 'NOT_CONFIGURED', url: '', baseDn: '' },
    claimMapping: {
      subjectClaim: 'sub',
      emailClaim: 'email',
      nameClaim: 'name',
      roleClaim: 'osmu_roles',
      organizationClaim: 'osmu_org',
      teamClaim: 'osmu_teams',
      allowedDomains: [],
      jitProvisioningEnabled: false,
    },
    roleMappings: [
      { externalValue: 'osmu-admins', osmuRole: 'ADMIN', scopeRule: 'Global administration' },
      { externalValue: 'osmu-org-admins', osmuRole: 'ORG_ADMIN', scopeRule: 'Organization claim must match managed organization' },
      { externalValue: 'osmu-auditors', osmuRole: 'AUDITOR', scopeRule: 'Read-only audit and status routes' },
      { externalValue: '*', osmuRole: 'USER', scopeRule: 'Default role when no privileged mapping matches' },
    ],
    gates: [
      { key: 'provider-metadata', status: 'REVIEW', detail: 'Configure OIDC or LDAP provider before pilot login.' },
      { key: 'oidc-authorization-request', status: 'REVIEW', detail: 'Enable OIDC authorization-code start only after provider metadata and redirect URI are configured.' },
      { key: 'ldap-bind-search', status: 'REVIEW', detail: 'Enable LDAP bind/search only after directory smoke evidence is ready.' },
      { key: 'claim-mapping', status: 'SUCCESS', detail: 'Role, organization, and team claims are mapped.' },
      { key: 'login-cutover', status: 'REVIEW', detail: 'Local password login remains the only active login mode.' },
    ],
    nextImplementationSteps: [
      'Run OIDC callback smoke before replacing local-only login.',
      'Run LDAP bind/search smoke before replacing local-only login.',
    ],
    generatedAt: new Date().toISOString(),
  }
}


export function oidcAuthorizationRequest() {
  const stateValue = randomUUID()
  const nonce = randomUUID()
  const codeChallenge = randomUUID().replaceAll('-', '')
  const redirectUri = 'http://localhost:5173/auth/oidc/callback'
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: 'osmu-web',
    redirect_uri: redirectUri,
    scope: 'openid profile email',
    state: stateValue,
    nonce,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  })
  return {
    authorizationUrl: `https://idp.example.com/realms/osmu/protocol/openid-connect/auth?${params.toString()}`,
    state: stateValue,
    nonce,
    codeChallenge,
    codeChallengeMethod: 'S256',
    redirectUri,
    scopes: ['openid', 'profile', 'email'],
    expiresAt: new Date(Date.now() + 300000).toISOString(),
  }
}


export function enterpriseAuthClaimPreview(claims = {}) {
  const email = String(claims.email || '').trim().toLowerCase()
  const roleValues = Array.isArray(claims.osmu_roles) ? claims.osmu_roles : Array.isArray(claims.groups) ? claims.groups : []
  const mappedRoles = roleValues.includes('osmu-admins') ? ['ADMIN'] : roleValues.includes('osmu-org-admins') ? ['ORG_ADMIN'] : ['USER']
  const matchedAdmin = email === 'admin@example.com'
  return {
    status: matchedAdmin ? 'MATCHED_EXISTING_USER' : 'REQUIRES_ADMIN_APPROVAL',
    subject: String(claims.sub || ''),
    email,
    name: String(claims.name || ''),
    roleClaimValues: roleValues,
    mappedRoles,
    primaryRole: mappedRoles[0],
    organizationClaimValue: String(claims.osmu_org || claims.department || ''),
    teamClaimValues: Array.isArray(claims.osmu_teams) ? claims.osmu_teams : Array.isArray(claims.teams) ? claims.teams : [],
    allowedDomainMatched: !email || email.endsWith('@example.com'),
    existingUser: matchedAdmin ? { id: 1, loginId: 'admin', role: 'ADMIN', status: 'ACTIVE' } : null,
    jitProvisioningRequired: !matchedAdmin,
    adminApprovalRequired: !matchedAdmin,
    warnings: matchedAdmin ? [] : ['No ACTIVE local user matches this email; JIT provisioning would require admin approval.'],
    generatedAt: new Date().toISOString(),
    auditLogId: state.auditLogs.length + 1,
  }
}


export function enterpriseAuthJitProvision(payload = {}) {
  const preview = enterpriseAuthClaimPreview(payload.claims || {})
  const loginId = preview.existingUser?.loginId || (preview.email.split('@')[0] || 'oidc-user').replace(/[^a-z0-9._-]/gi, '.').toLowerCase()
  const approvedRole = String(payload.approvedRole || preview.primaryRole || 'USER').toUpperCase()
  return {
    status: preview.existingUser ? 'ALREADY_PROVISIONED' : 'PROVISIONED',
    user: {
      id: preview.existingUser?.id || state.userSequence++,
      loginId,
      email: preview.email,
      name: preview.name || loginId,
      role: approvedRole,
      status: 'ACTIVE',
      organizationId: payload.organizationId || null,
    },
    preview,
    approvedRole,
    organizationId: payload.organizationId || null,
    privilegedRoleApproved: Boolean(payload.approvePrivilegedRole),
    auditLogId: state.auditLogs.length + 1,
  }
}


export function filteredMockUsers(searchParams) {
  const keyword = (searchParams.get('keyword') || '').trim().toLowerCase()
  const status = (searchParams.get('status') || '').trim().toUpperCase()
  const requestedLimit = Number(searchParams.get('limit') || 200)
  const limit = Number.isFinite(requestedLimit) ? Math.min(200, Math.max(1, Math.floor(requestedLimit))) : 200
  const cursor = Number(searchParams.get('cursor') || 0)
  let users = [...(Array.isArray(state.users) && state.users.length > 0 ? state.users : [adminUser(), developerUser()])]
    .filter((user) => !keyword
      || user.loginId.toLowerCase().includes(keyword)
      || user.email.toLowerCase().includes(keyword)
      || user.name.toLowerCase().includes(keyword))
    .filter((user) => !status || user.status === status)
    .filter((user) => !cursor || user.id < cursor)
    .sort((left, right) => right.id - left.id)

  const page = users.slice(0, limit)
  const nextCursor = users.length > limit ? String(page[page.length - 1].id) : null
  return apiItems(page, nextCursor)
}


export function tryHandleAuthRoute(request, response, path, jsonBody, url, { systemStatus, refreshBucketUsage }) {
  if (request.method === 'POST' && path === '/mock/reset') {
    sendJson(response, 200, apiData(resetMockState(refreshBucketUsage)))
    return true
  }
  if (request.method === 'GET' && path === '/health') {
    sendJson(response, 200, apiData(systemStatus()))
    return true
  }
  if (request.method === 'GET' && path === '/storage/health') {
    sendJson(response, 200, apiData({ status: 'UP', engine: 'mock-memory' }))
    return true
  }
  if (request.method === 'GET' && path === '/database/health') {
    sendJson(response, 200, apiData({ status: 'UP', engine: 'mock-memory' }))
    return true
  }
  if (request.method === 'POST' && path === '/auth/login') {
    const loginId = jsonBody.loginId || 'admin'
    const user = userForLogin(loginId)
    state.auditLogs.unshift(auditLog('LOGIN_SUCCESS', 'AUTH', loginId, 'SUCCESS', user.loginId))
    sendJson(response, 200, apiData(authPayload(user)))
    return true
  }
  if (request.method === 'POST' && path === '/auth/ldap/login') {
    const loginId = jsonBody.loginId || 'admin'
    const user = userForLogin(loginId)
    state.auditLogs.unshift(auditLog('LOGIN_LDAP', 'AUTH', loginId, 'SUCCESS', user.loginId))
    sendJson(response, 200, apiData(authPayload(user)))
    return true
  }
  if (request.method === 'GET' && path === '/auth/oidc/authorize') {
    sendJson(response, 200, apiData(oidcAuthorizationRequest()))
    return true
  }
  if (request.method === 'GET' && path === '/auth/oidc/callback') {
    const code = url.searchParams.get('code') || ''
    const callbackState = url.searchParams.get('state') || ''
    if (!code || !callbackState) {
      sendJson(response, 400, { error: { code: 'VALIDATION_ERROR', message: 'OIDC code and state are required.' } })
      return true
    }
    sendJson(response, 200, apiData(authPayload(adminUser())))
    return true
  }
  if (request.method === 'POST' && path === '/auth/refresh') {
    const session = sessionFromRefreshToken(jsonBody.refreshToken) || userForLogin('admin')
    sendJson(response, 200, apiData(authPayload(session)))
    return true
  }
  if (request.method === 'POST' && path === '/auth/logout') {
    sendJson(response, 200, apiData({ loggedOut: true }))
    return true
  }
  if (request.method === 'GET' && path === '/users/me') {
    sendJson(response, 200, apiData(currentUser(request)))
    return true
  }
  if (request.method === 'GET' && path === '/developer/s3-client-config') {
    sendJson(response, 200, apiData({
      endpoint: 'http://localhost:8080/api/s3',
      region: 'us-east-1',
      signatureVersion: 'AWS4-HMAC-SHA256',
      service: 's3',
      pathStyleSupported: true,
      virtualHostedStyleEnabled: false,
      virtualHostedStyleDomainSuffixes: [],
    }))
    return true
  }
  return false
}
