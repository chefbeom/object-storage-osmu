import {
  API_BASE_URL,
  authFailureReason,
  buildQuery,
  clearAuthTokens,
  getRefreshToken,
  request,
  setAuthTokens,
  setSessionRefresher,
} from './client.js'

export function getHealth() {
  return request('/health')
}

export function getStorageHealth() {
  return request('/storage/health')
}

export function getStorageBackendStatus() {
  return request('/admin/storage/backend-status')
}

export function getDatabaseHealth() {
  return request('/database/health')
}

export function login(loginId, password) {
  return request('/auth/login', {
    method: 'POST',
    body: { loginId, password },
  })
}

export function loginWithLdap(loginId, password) {
  return request('/auth/ldap/login', {
    method: 'POST',
    body: { loginId, password },
  })
}

export function getOidcAuthorizationRequest() {
  return request('/auth/oidc/authorize')
}

export function completeOidcCallback(code, state) {
  return request(`/auth/oidc/callback${buildQuery({ code, state })}`)
}

export async function refreshSession() {
  const refreshToken = getRefreshToken()
  if (!refreshToken) {
    return null
  }

  const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })

  if (!response.ok) {
    clearAuthTokens(authFailureReason(response))
    return null
  }

  const payload = await response.json()
  setAuthTokens(payload.data)
  return payload
}

setSessionRefresher(refreshSession)

export async function logout() {
  const refreshToken = getRefreshToken()
  try {
    return await request('/auth/logout', {
      method: 'POST',
      body: refreshToken ? { refreshToken } : {},
      retry: false,
    })
  } finally {
    clearAuthTokens('logout')
  }
}

export function getCurrentUser() {
  return request('/users/me')
}

export function getS3ClientConfig() {
  return request('/developer/s3-client-config')
}
