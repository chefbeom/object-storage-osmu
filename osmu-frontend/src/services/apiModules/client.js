import { validateObjectTagInput, validateObjectTagMap } from '../../utils/tags.js'

const env = import.meta.env ?? {}
export const API_BASE_URL = env.VITE_API_BASE_URL ?? 'http://localhost:8080/api'
export const MULTIPART_UPLOAD_THRESHOLD_BYTES = normalizeByteSize(env.VITE_MULTIPART_UPLOAD_THRESHOLD_BYTES, 128 * 1024 * 1024, {
  min: 1,
  max: 5 * 1024 * 1024 * 1024,
})
export const MULTIPART_UPLOAD_PART_SIZE_BYTES = normalizeByteSize(env.VITE_MULTIPART_UPLOAD_PART_SIZE_BYTES, 64 * 1024 * 1024, {
  min: 1,
  max: 512 * 1024 * 1024,
})
export const MULTIPART_UPLOAD_CONCURRENCY = normalizeConcurrency(env.VITE_MULTIPART_UPLOAD_CONCURRENCY ?? 4)
export const MULTIPART_UPLOAD_PART_RETRIES = normalizeRetryCount(env.VITE_MULTIPART_UPLOAD_PART_RETRIES ?? 2)
export const MULTIPART_UPLOAD_RETRY_BASE_DELAY_MS = normalizeRetryDelay(env.VITE_MULTIPART_UPLOAD_RETRY_BASE_DELAY_MS ?? 500)
export const MULTIPART_UPLOAD_RETRY_JITTER_RATIO = normalizeRetryJitterRatio(env.VITE_MULTIPART_UPLOAD_RETRY_JITTER_RATIO ?? 0.25)

let accessToken = null
let refreshToken = null
let authStateListener = null
let sessionRefresher = null

export class ApiClientError extends Error {
  constructor(message, { code = null, requestId = null, status = null } = {}) {
    super(message)
    this.name = 'ApiClientError'
    this.code = code
    this.requestId = requestId
    this.status = status
  }
}

export function getAccessToken() {
  return accessToken
}

export function getRefreshToken() {
  return refreshToken
}

export function setSessionRefresher(refresher) {
  sessionRefresher = refresher
}

export function setAccessToken(token) {
  accessToken = token
  notifyAuthStateChange()
}

export function setRefreshToken(token) {
  refreshToken = token
  notifyAuthStateChange()
}

export function setAuthTokens(tokens) {
  accessToken = tokens?.accessToken ?? null
  refreshToken = tokens?.refreshToken ?? null
  notifyAuthStateChange()
}

export function clearAccessToken(reason = '') {
  accessToken = null
  notifyAuthStateChange(reason)
}

export function clearAuthTokens(reason = '') {
  accessToken = null
  refreshToken = null
  notifyAuthStateChange(reason)
}

export function setAuthStateListener(listener) {
  authStateListener = listener
}

function notifyAuthStateChange(reason = '') {
  authStateListener?.({ accessToken, refreshToken, reason })
}

export function appendQuery(query, name, value) {
  if (value === null || value === undefined || value === '') {
    return
  }
  query.set(name, String(value))
}

export function buildQuery(params = {}) {
  const query = new URLSearchParams()
  for (const [name, value] of Object.entries(params)) {
    appendQuery(query, name, value)
  }
  const encoded = query.toString()
  return encoded ? `?${encoded}` : ''
}

export function encodeObjectKey(key) {
  return key.split('/').map(encodeURIComponent).join('/')
}

export async function request(path, options = {}) {
  const headers = new Headers(options.headers ?? {})
  applyAuthorization(headers)
  let body = options.body

  if (body && !(body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(body)
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    body,
  })

  if (response.status === 401 && options.retry !== false && refreshToken && path !== '/auth/refresh') {
    const refreshed = await sessionRefresher?.().catch(() => null)
    if (refreshed) {
      return request(path, { ...options, retry: false })
    }
  }

  if (!response.ok) {
    const payload = await response.json().catch(() => null)
    throw apiError(response, payload)
  }

  if (response.status === 204) {
    return null
  }

  return response.json()
}

export async function textRequest(path, options = {}) {
  const headers = new Headers(options.headers ?? {})
  applyAuthorization(headers)

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  })

  if (response.status === 401 && options.retry !== false && refreshToken && path !== '/auth/refresh') {
    const refreshed = await sessionRefresher?.().catch(() => null)
    if (refreshed) {
      return textRequest(path, { ...options, retry: false })
    }
  }

  const text = await response.text()
  if (!response.ok) {
    throw apiError(response, parseJson(text) ?? parseS3ErrorXml(text))
  }

  return text
}

export async function download(path, options = {}) {
  const headers = new Headers()
  applyAuthorization(headers)

  const response = await fetch(`${API_BASE_URL}${path}`, { headers })

  if (response.status === 401 && options.retry !== false && refreshToken) {
    const refreshed = await sessionRefresher?.().catch(() => null)
    if (refreshed) {
      return download(path, { retry: false })
    }
  }

  if (!response.ok) {
    const payload = await response.json().catch(() => null)
    throw apiError(response, payload)
  }

  return response.blob()
}

export async function upload(path, body, onProgress, options = {}) {
  const response = await uploadOnce(path, body, onProgress, options.signal)

  if (response.status === 401 && options.retry !== false && refreshToken) {
    if (options.signal?.aborted) {
      throw new Error('Upload aborted')
    }
    const refreshed = await sessionRefresher?.().catch(() => null)
    if (refreshed) {
      return upload(path, body, onProgress, { ...options, retry: false })
    }
  }

  if (response.status < 200 || response.status >= 300) {
    const payload = parseJson(response.text)
    throw apiError(response, payload)
  }

  if (response.status === 204 || !response.text) {
    return null
  }

  return JSON.parse(response.text)
}

function uploadOnce(path, body, onProgress, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Upload aborted'))
      return
    }

    const xhr = new XMLHttpRequest()
    const abortUpload = () => xhr.abort()
    const cleanup = () => signal?.removeEventListener('abort', abortUpload)

    xhr.open('POST', `${API_BASE_URL}${path}`)
    if (accessToken) {
      xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`)
    }
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || !onProgress) {
        return
      }
      onProgress({
        loaded: event.loaded,
        total: event.total,
        percent: Math.round((event.loaded / event.total) * 100),
      })
    }
    xhr.onload = () => {
      cleanup()
      resolve({
        status: xhr.status,
        text: xhr.responseText,
        requestId: xhr.getResponseHeader('X-Request-Id'),
      })
    }
    xhr.onerror = () => {
      cleanup()
      reject(new Error('Network error'))
    }
    xhr.onabort = () => {
      cleanup()
      reject(new Error('Upload aborted'))
    }
    signal?.addEventListener('abort', abortUpload, { once: true })
    xhr.send(body)
  })
}

export function parseJson(text) {
  if (!text) {
    return null
  }
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

export function parseS3ErrorXml(text) {
  if (!text?.trim().startsWith('<')) {
    return null
  }
  const code = xmlElementText(text, 'Code')
  const message = xmlElementText(text, 'Message')
  const requestId = xmlElementText(text, 'RequestId')
  if (!code && !message && !requestId) {
    return null
  }
  return { error: { code, message, requestId } }
}

function xmlElementText(text, tagName) {
  const match = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)</${tagName}>`, 'i').exec(text)
  return match ? decodeXmlText(match[1].trim()) : null
}

function decodeXmlText(text) {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function applyAuthorization(headers) {
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }
}

export function apiError(response, payload = null) {
  const status = response.status
  const code = payload?.error?.code ?? null
  const requestId = payload?.error?.requestId ?? response.headers?.get?.('X-Request-Id') ?? response.requestId ?? null
  const message = payload?.error?.message ?? `HTTP ${status}`
  return new ApiClientError(message, { code, requestId, status })
}

export function authFailureReason(response) {
  return response.status === 401 || response.status === 403 ? 'session-expired' : 'session-invalid'
}

export function assertValidObjectTagInput(tags) {
  const error = validateObjectTagInput(tags)
  if (error) {
    throw new ApiClientError(error, { code: 'VALIDATION_ERROR', status: 400 })
  }
}

export function assertValidObjectTagPayload(payload) {
  const tags = payload?.tags
  const error = typeof tags === 'string'
    ? validateObjectTagInput(tags)
    : validateObjectTagMap(tags)
  if (error) {
    throw new ApiClientError(error, { code: 'VALIDATION_ERROR', status: 400 })
  }
}

export function normalizeRetryCount(value) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) {
    return 2
  }
  return Math.min(5, Math.max(0, Math.floor(parsed)))
}

export function normalizeRetryDelay(value) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) {
    return 500
  }
  return Math.min(5000, Math.max(100, Math.floor(parsed)))
}

export function normalizeRetryJitterRatio(value) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) {
    return 0.25
  }
  return Math.min(1, Math.max(0, parsed))
}

export function normalizeByteSize(value, fallback, { min, max }) {
  if (value === undefined || value === null || value === '') {
    return fallback
  }
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) {
    return fallback
  }
  return Math.min(max, Math.max(min, Math.floor(parsed)))
}

export function normalizeConcurrency(value) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) {
    return 4
  }
  return Math.min(8, Math.max(1, Math.floor(parsed)))
}
