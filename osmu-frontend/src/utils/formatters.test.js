import test from 'node:test'
import assert from 'node:assert/strict'

import {
  formatBytes,
  formatChecksumMap,
  formatCount,
  formatDateTime,
  formatKeyScope,
  formatMultipartResumeStatus,
  formatObjectTags,
  formatOptionalBytes,
  metadataStatusClass,
  metadataStatusLabel,
  quotaPolicyPercent,
  statusClass,
} from './formatters.js'

test('formatBytes and formatOptionalBytes format byte sizes cleanly', () => {
  assert.equal(formatBytes(0), '0 B')
  assert.equal(formatBytes(512), '512 B')
  assert.equal(formatBytes(1024), '1.0 KB')
  assert.equal(formatBytes(15 * 1024 * 1024), '15 MB')
  assert.equal(formatOptionalBytes(null), '-')
  assert.equal(formatOptionalBytes(undefined), '-')
  assert.equal(formatOptionalBytes(2048), '2.0 KB')
})

test('formatCount, quotaPolicyPercent, and scope/tag/checksum formatters work consistently', () => {
  assert.equal(formatCount(5), '5')
  assert.equal(formatCount(5.25), '5.3')
  assert.equal(quotaPolicyPercent({ quotaBytes: 0, usedBytes: 100 }), 0)
  assert.equal(quotaPolicyPercent({ quotaBytes: 200, usedBytes: 300 }), 100)
  assert.equal(quotaPolicyPercent({ quotaBytes: 400, usedBytes: 100 }), 25)

  assert.equal(
    formatKeyScope({ bucketScopes: [{ bucketName: 'b1', permissions: ['READ', 'WRITE'] }] }),
    'b1: READ+WRITE',
  )
  assert.equal(formatKeyScope({ allowedBuckets: ['b1'], permissions: ['READ'] }), 'b1 / READ')
  assert.equal(formatObjectTags({}), '-')
  assert.equal(formatObjectTags({ env: 'prod', team: 'core' }), 'env=prod, team=core')
  assert.equal(formatChecksumMap({}), '-')
  assert.equal(formatChecksumMap({ sha256: 'abc', crc32: '123' }), 'sha256: abc, crc32: 123')
})

test('date, resume status, metadata status, and badge status classifiers map expected values', () => {
  assert.equal(formatDateTime(null), '-')
  assert.notEqual(formatDateTime('2026-06-01T00:00:00Z'), '-')
  assert.match(formatMultipartResumeStatus({ expired: true, updatedAt: '2026-06-01T00:00:00Z' }), /^Expired \/ /)
  assert.match(formatMultipartResumeStatus({ expiresAt: '2026-06-02T00:00:00Z', updatedAt: '2026-06-01T00:00:00Z' }), /^Expires /)

  assert.equal(metadataStatusLabel('SYNCED'), '동기화됨')
  assert.equal(metadataStatusLabel('STALE'), '불일치')
  assert.equal(metadataStatusLabel('MISSING_IN_STORAGE'), '스토리지 없음')
  assert.equal(metadataStatusClass('SYNCED'), 'up')
  assert.equal(metadataStatusClass('STALE'), 'mock')
  assert.equal(metadataStatusClass('MISSING_IN_STORAGE'), 'down')

  assert.equal(statusClass('ready'), 'up')
  assert.equal(statusClass('degraded'), 'mock')
  assert.equal(statusClass('failed'), 'down')
})
