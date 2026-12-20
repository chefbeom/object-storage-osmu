import { tagsToInput } from './tags.js'

export function formatBytes(value) {
  const bytes = Number(value || 0)
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB', 'PB']
  let size = bytes / 1024
  let unitIndex = 0
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024
    unitIndex += 1
  }
  return `${size.toFixed(size >= 10 ? 0 : 1)} ${units[unitIndex]}`
}

export function formatOptionalBytes(value) {
  if (value === null || value === undefined) return '-'
  return formatBytes(value)
}

export function formatCount(value) {
  const count = Number(value || 0)
  return Number.isInteger(count) ? String(count) : count.toFixed(1)
}

export function quotaPolicyPercent(policy) {
  const quotaBytes = Number(policy?.quotaBytes || 0)
  if (quotaBytes <= 0) return 0
  return Math.min(100, Math.round((Number(policy?.usedBytes || 0) / quotaBytes) * 100))
}

export function formatKeyScope(key) {
  if (key?.bucketScopes?.length) {
    return key.bucketScopes.map((scope) => `${scope.bucketName}: ${scope.permissions?.join('+')}`).join(', ')
  }
  return `${key?.allowedBuckets?.join(', ') || '-'} / ${key?.permissions?.join(', ') || '-'}`
}

export function formatObjectTags(tags) {
  if (!tags || Object.keys(tags).length === 0) return '-'
  return tagsToInput(tags)
}

export function formatChecksumMap(checksums) {
  if (!checksums || Object.keys(checksums).length === 0) return '-'
  return Object.entries(checksums).map(([name, value]) => `${name}: ${value}`).join(', ')
}

export function formatDateTime(value) {
  if (!value) return '-'
  return new Date(value).toLocaleString()
}

export function formatMultipartResumeStatus(session) {
  const updatedAt = formatDateTime(session?.updatedAt)
  if (session?.expired) return `Expired / ${updatedAt}`
  if (session?.expiresAt) return `Expires ${formatDateTime(session.expiresAt)} / ${updatedAt}`
  return updatedAt
}

export function metadataStatusLabel(status) {
  if (status === 'SYNCED') return '동기화됨'
  if (status === 'STALE') return '불일치'
  if (status === 'MISSING_IN_STORAGE') return '스토리지 없음'
  return status || '-'
}

export function metadataStatusClass(status) {
  if (status === 'SYNCED') return 'up'
  if (status === 'STALE') return 'mock'
  return 'down'
}

const UP_STATUSES = new Set([
  'UP', 'READY', 'HEALTHY', 'OK', 'ON', 'ACTIVE', 'COMPLETED', 'SUCCESS', 'RECORDED', 'APPROVED', 'APPLIED',
])
const MOCK_STATUSES = new Set([
  'MOCK', 'UNKNOWN', 'DEGRADED', 'PENDING', 'DRILL_PENDING', 'REVIEW', 'PARTIAL', 'MISSING',
])

export function statusClass(status) {
  const value = String(status || '').toUpperCase()
  if (UP_STATUSES.has(value)) return 'up'
  if (MOCK_STATUSES.has(value)) return 'mock'
  return 'down'
}
