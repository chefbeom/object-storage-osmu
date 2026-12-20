import { BYTES_PER_GIB, apiData, sendCsv, sendJson } from '../lib/http.mjs'
import {
  BROWSER_READY_SUBSET_CONVERGENCE_NOTE,
  BROWSER_READY_SUBSET_NOTE,
  OPERATOR_INPUT_NON_READY_ACTIONS,
  SECURITY_FINALIZER_DEPENDENCY_NOTE,
  SECURITY_FINALIZER_RUN_ID_HINTS,
  auditLog,
  defaultLayout,
  defaultPresets,
  defaultWidgetCatalog,
  state,
} from '../fixtures/initialState.mjs'
import { objectsFor, refreshBucketUsage } from './bucketObjectRoutes.mjs'

export function handleDashboardLayout(request, response, path) {
  if (request.method === 'GET' && path === '/dashboard/layout/widgets') {
    sendJson(response, 200, apiData(defaultWidgetCatalog()))
    return
  }
  if (request.method === 'GET' && path === '/dashboard/layout/presets') {
    sendJson(response, 200, apiData(defaultPresets()))
    return
  }
  if (request.method === 'GET' && path === '/dashboard/layout/defaults') {
    sendJson(response, 200, apiData([]))
    return
  }
  if (request.method === 'GET' && path === '/dashboard/layout') {
    sendJson(response, 200, apiData(defaultLayout()))
    return
  }
  if (request.method === 'PUT' && path === '/dashboard/layout') {
    sendJson(response, 200, apiData({ ...defaultLayout(), source: 'USER' }))
    return
  }
  sendJson(response, 200, apiData({ ok: true }))
}


export function dashboardSummary() {
  return {
    usage: usageSummary(),
    system: systemStatus(),
    backup: backupStatus(),
    retention: { enabled: true, retentionDays: 30, batchSize: 100, purgedObjectCount: 0, failedObjectCount: 0, failedRunCount: 0 },
    shareAnalytics: shareAnalytics(),
    quota: {
      policyCount: 0,
      warningPolicyCount: 0,
      exhaustedPolicyCount: 0,
      totalQuotaBytes: state.buckets.reduce((sum, bucket) => sum + bucket.quotaBytes, 0),
      totalUsedBytes: state.buckets.reduce((sum, bucket) => sum + bucket.usedBytes, 0),
      totalRemainingBytes: state.buckets.reduce((sum, bucket) => sum + Math.max(0, bucket.quotaBytes - bucket.usedBytes), 0),
      topPolicies: [],
    },
    readiness: readinessSummary(),
    dataFlow: dataFlowSummary(),
    recentAuditLogs: state.auditLogs,
  }
}


export function dataFlowFilters(url) {
  return {
    bucketName: url.searchParams.get('bucketName') || '',
    actorId: url.searchParams.get('actorId') || '',
    source: url.searchParams.get('source') || '',
    operation: url.searchParams.get('operation') || '',
    status: url.searchParams.get('status') || '',
    from: url.searchParams.get('from') || '',
    to: url.searchParams.get('to') || '',
    days: url.searchParams.has('days') ? Number(url.searchParams.get('days')) : undefined,
    months: url.searchParams.has('months') ? Number(url.searchParams.get('months')) : undefined,
    limit: url.searchParams.has('limit') ? Number(url.searchParams.get('limit')) : undefined,
    materialized: url.searchParams.get('materialized') === 'true',
  }
}


export function dataFlowSummary(filters = {}) {
  const events = filterDataFlowEvents(state.dataFlowEvents || [], filters)
  const successUploads = events.filter((event) => event.eventType === 'UPLOAD' && event.status === 'SUCCESS')
  const successDownloads = events.filter((event) => event.eventType === 'DOWNLOAD' && event.status === 'SUCCESS')
  const successCopies = events.filter((event) => event.eventType === 'COPY' && event.status === 'SUCCESS')
  const uploadedBytes = successUploads.reduce((sum, event) => sum + Number(event.sizeBytes || 0), 0)
  const downloadedBytes = successDownloads.reduce((sum, event) => sum + Number(event.sizeBytes || 0), 0)
  const copiedBytes = successCopies.reduce((sum, event) => sum + Number(event.sizeBytes || 0), 0)
  const operationCount = (operation) => events.filter((event) => event.operation === operation && event.status === 'SUCCESS').length
  const bucketMetrics = new Map()
  for (const event of events) {
    if (!event.bucketName) continue
    if (!bucketMetrics.has(event.bucketName)) {
      bucketMetrics.set(event.bucketName, {
        bucketName: event.bucketName,
        uploadedBytes: 0,
        downloadedBytes: 0,
        copiedBytes: 0,
        totalBytes: 0,
        uploadCount: 0,
        downloadCount: 0,
        copyCount: 0,
        listCount: 0,
        deleteCount: 0,
        cancelCount: 0,
        failureCount: 0,
        lastEventAt: event.createdAt,
      })
    }
    const bucket = bucketMetrics.get(event.bucketName)
    if (event.eventType === 'UPLOAD' && event.status === 'SUCCESS') {
      bucket.uploadedBytes += Number(event.sizeBytes || 0)
      bucket.uploadCount += 1
    }
    if (event.eventType === 'DOWNLOAD' && event.status === 'SUCCESS') {
      bucket.downloadedBytes += Number(event.sizeBytes || 0)
      bucket.downloadCount += 1
    }
    if (event.eventType === 'COPY' && event.status === 'SUCCESS') {
      bucket.copiedBytes += Number(event.sizeBytes || 0)
      bucket.copyCount += 1
    }
    if (event.eventType === 'LIST' && event.status === 'SUCCESS') bucket.listCount += 1
    if (event.eventType === 'DELETE' && event.status === 'SUCCESS') bucket.deleteCount += 1
    if (event.eventType === 'CANCEL') bucket.cancelCount += 1
    if (event.eventType === 'FAILURE' || event.status === 'FAILED') bucket.failureCount += 1
    bucket.totalBytes = bucket.uploadedBytes + bucket.downloadedBytes + bucket.copiedBytes
    if (new Date(event.createdAt) > new Date(bucket.lastEventAt)) bucket.lastEventAt = event.createdAt
  }
  return {
    traffic: {
      uploadedBytes,
      downloadedBytes,
      copiedBytes,
      totalBytes: uploadedBytes + downloadedBytes + copiedBytes,
      ingressBytes: uploadedBytes,
      egressBytes: downloadedBytes,
      internalBytes: copiedBytes,
    },
    operations: {
      uploadCount: operationCount('upload'),
      downloadCount: operationCount('download'),
      copyCount: operationCount('copy'),
      listCount: operationCount('list'),
      deleteCount: operationCount('delete'),
      cancelCount: events.filter((event) => event.eventType === 'CANCEL').length,
      failureCount: events.filter((event) => event.eventType === 'FAILURE' || event.status === 'FAILED').length,
      totalCount: events.length,
    },
    topBuckets: [...bucketMetrics.values()].sort((left, right) => right.totalBytes - left.totalBytes).slice(0, 5),
    trendPoints: dataFlowTrend(events),
    dailyRollup: dataFlowDailyRollup({ days: 7, limit: 30 }),
    recentEvents: events.slice(0, normalizeDataFlowLimit(filters.limit)),
    generatedAt: new Date().toISOString(),
  }
}


export function dataFlowDailyRollup(filters = {}) {
  const days = Math.min(366, Math.max(1, Math.floor(Number(filters.days || 30))))
  const limit = Math.min(1000, Math.max(1, Math.floor(Number(filters.limit || 200))))
  const boundedFilters = { ...filters }
  if (!boundedFilters.from) {
    const from = new Date()
    from.setUTCHours(0, 0, 0, 0)
    from.setUTCDate(from.getUTCDate() - (days - 1))
    boundedFilters.from = from.toISOString()
  }
  const buckets = new Map()
  for (const event of filterDataFlowEvents(state.dataFlowEvents || [], boundedFilters)) {
    const parsed = Date.parse(event.createdAt)
    if (Number.isNaN(parsed)) continue
    const day = new Date(parsed).toISOString().slice(0, 10)
    const bucketName = event.bucketName || 'unknown'
    const source = String(event.source || 'unknown').toLowerCase()
    const operation = String(event.operation || 'unknown').toLowerCase()
    const key = `${day}|${bucketName}|${source}|${operation}`
    if (!buckets.has(key)) {
      buckets.set(key, {
        day,
        bucketName,
        source,
        operation,
        successCount: 0,
        failureCount: 0,
        cancelCount: 0,
        totalCount: 0,
        uploadedBytes: 0,
        downloadedBytes: 0,
        copiedBytes: 0,
        totalBytes: 0,
      })
    }
    const point = buckets.get(key)
    point.totalCount += 1
    if (event.status === 'SUCCESS') {
      point.successCount += 1
      if (event.eventType === 'UPLOAD') point.uploadedBytes += Math.max(0, Number(event.sizeBytes || 0))
      if (event.eventType === 'DOWNLOAD') point.downloadedBytes += Math.max(0, Number(event.sizeBytes || 0))
      if (event.eventType === 'COPY') point.copiedBytes += Math.max(0, Number(event.sizeBytes || 0))
    }
    if (event.eventType === 'FAILURE' || event.status === 'FAILED') point.failureCount += 1
    if (event.eventType === 'CANCEL' || event.status === 'CANCELLED') point.cancelCount += 1
    point.totalBytes = point.uploadedBytes + point.downloadedBytes + point.copiedBytes
  }
  const points = [...buckets.values()]
    .sort((left, right) => (
      right.day.localeCompare(left.day)
      || right.totalCount - left.totalCount
      || left.bucketName.localeCompare(right.bucketName)
      || left.source.localeCompare(right.source)
      || left.operation.localeCompare(right.operation)
    ))
    .slice(0, limit)
  return {
    mode: 'DATA_FLOW_DAILY_ROLLUP',
    granularity: 'UTC_DAY',
    dayWindow: days,
    pointLimit: limit,
    pointCount: points.length,
    points,
    generatedAt: new Date().toISOString(),
    scopePolicy: 'ADMIN-only data-flow analytics rollup. Query filters are identical to the detailed data-flow monitoring endpoint.',
    storagePolicy: 'Aggregates mock runtime data-flow events; MariaDB mode aggregates persisted data_flow_events.',
    note: 'This is an OSMU operations and chargeback planning rollup, not AWS billing parity.',
  }
}


export function materializeDataFlowDailyRollup(filters = {}) {
  const rollup = dataFlowDailyRollup(filters)
  const actorId = materializedDimension(filters.actorId)
  const status = materializedDimension(filters.status)
  const refreshedAt = new Date().toISOString()
  for (const point of rollup.points) {
    state.dataFlowDailyRollups = state.dataFlowDailyRollups.filter((record) => !(
      record.day === point.day
      && record.bucketName === point.bucketName
      && record.actorId === actorId
      && record.source === point.source
      && record.operation === point.operation
      && record.status === status
    ))
    state.dataFlowDailyRollups.push({ ...point, actorId, status, refreshedAt })
  }
  return {
    mode: 'DATA_FLOW_DAILY_ROLLUP_MATERIALIZATION',
    granularity: rollup.granularity,
    dayWindow: rollup.dayWindow,
    pointLimit: rollup.pointLimit,
    pointCount: rollup.pointCount,
    storedPointCount: state.dataFlowDailyRollups.length,
    points: rollup.points,
    generatedAt: new Date().toISOString(),
    scopePolicy: 'ADMIN-only data-flow rollup materialization. Query filters are identical to the daily rollup endpoint.',
    storagePolicy: 'Refreshes mock materialized daily rollup rows; MariaDB mode persists data_flow_daily_rollups.',
    note: 'Materialization stores aggregate rows only; object keys, raw event messages, and AWS billing parity fields are not stored.',
  }
}


export function materializedDataFlowDailyRollup(filters = {}) {
  const days = Math.min(366, Math.max(1, Math.floor(Number(filters.days || 30))))
  const limit = Math.min(1000, Math.max(1, Math.floor(Number(filters.limit || 200))))
  const actorId = materializedDimension(filters.actorId)
  const status = materializedDimension(filters.status)
  const fromDay = dataFlowFilterDay(filters.from)
  const toDay = dataFlowFilterDay(filters.to)
  const points = state.dataFlowDailyRollups
    .filter((point) => {
      if (filters.bucketName && point.bucketName !== filters.bucketName) return false
      if (point.actorId !== actorId) return false
      if (filters.source && String(point.source || '').toLowerCase() !== String(filters.source).toLowerCase()) return false
      if (filters.operation && String(point.operation || '').toLowerCase() !== String(filters.operation).toLowerCase()) return false
      if (point.status !== status) return false
      if (fromDay && point.day < fromDay) return false
      if (toDay && point.day > toDay) return false
      return true
    })
    .sort((left, right) => (
      right.day.localeCompare(left.day)
      || right.totalCount - left.totalCount
      || left.bucketName.localeCompare(right.bucketName)
      || left.source.localeCompare(right.source)
      || left.operation.localeCompare(right.operation)
    ))
    .slice(0, limit)
    .map(({ actorId: ignoredActorId, status: ignoredStatus, refreshedAt: ignoredRefreshedAt, ...point }) => point)
  return {
    mode: 'DATA_FLOW_DAILY_ROLLUP_MATERIALIZED',
    granularity: 'UTC_DAY',
    dayWindow: days,
    pointLimit: limit,
    pointCount: points.length,
    points,
    generatedAt: new Date().toISOString(),
    scopePolicy: 'ADMIN-only materialized data-flow analytics rollup. Query filters are identical to the daily rollup endpoint.',
    storagePolicy: 'Reads mock materialized daily rollup rows; MariaDB mode reads data_flow_daily_rollups.',
    note: 'This reads OSMU materialized operations analytics rows; it does not expose object keys, raw event messages, or AWS billing parity fields.',
  }
}


export function dataFlowMonthlyRollup(filters = {}) {
  const months = Math.min(60, Math.max(1, Math.floor(Number(filters.months || 12))))
  const limit = Math.min(1000, Math.max(1, Math.floor(Number(filters.limit || 200))))
  const boundedFilters = { ...filters }
  if (!boundedFilters.from) {
    const from = new Date()
    from.setUTCDate(1)
    from.setUTCHours(0, 0, 0, 0)
    from.setUTCMonth(from.getUTCMonth() - (months - 1))
    boundedFilters.from = from.toISOString()
  }
  const buckets = new Map()
  for (const event of filterDataFlowEvents(state.dataFlowEvents || [], boundedFilters)) {
    const parsed = Date.parse(event.createdAt)
    if (Number.isNaN(parsed)) continue
    const month = new Date(parsed).toISOString().slice(0, 7)
    const bucketName = event.bucketName || 'unknown'
    const source = String(event.source || 'unknown').toLowerCase()
    const operation = String(event.operation || 'unknown').toLowerCase()
    const key = `${month}|${bucketName}|${source}|${operation}`
    if (!buckets.has(key)) {
      buckets.set(key, emptyMonthlyRollupPoint(month, bucketName, source, operation))
    }
    recordEventIntoMonthlyPoint(buckets.get(key), event)
  }
  const points = sortedMonthlyRollupPoints([...buckets.values()], limit)
  return {
    mode: 'DATA_FLOW_MONTHLY_ROLLUP',
    rollupSource: 'DATA_FLOW_EVENTS',
    granularity: 'UTC_MONTH',
    monthWindow: months,
    pointLimit: limit,
    pointCount: points.length,
    points,
    generatedAt: new Date().toISOString(),
    scopePolicy: 'ADMIN-only long-term data-flow analytics rollup. Query filters are identical to the detailed data-flow monitoring endpoint.',
    storagePolicy: 'Aggregates mock runtime data-flow events into UTC months; MariaDB mode aggregates data_flow_events.',
    note: 'This is an OSMU operations analytics rollup, not AWS billing parity; object keys and raw event messages are not returned.',
  }
}


export function materializedDataFlowMonthlyRollup(filters = {}) {
  const months = Math.min(60, Math.max(1, Math.floor(Number(filters.months || 12))))
  const limit = Math.min(1000, Math.max(1, Math.floor(Number(filters.limit || 200))))
  const boundedFilters = { ...filters }
  if (!boundedFilters.from) {
    const from = new Date()
    from.setUTCDate(1)
    from.setUTCHours(0, 0, 0, 0)
    from.setUTCMonth(from.getUTCMonth() - (months - 1))
    boundedFilters.from = from.toISOString()
  }
  const actorId = materializedDimension(boundedFilters.actorId)
  const status = materializedDimension(boundedFilters.status)
  const fromDay = dataFlowFilterDay(boundedFilters.from)
  const toDay = dataFlowFilterDay(boundedFilters.to)
  const buckets = new Map()
  for (const point of state.dataFlowDailyRollups) {
    if (boundedFilters.bucketName && point.bucketName !== boundedFilters.bucketName) continue
    if (point.actorId !== actorId) continue
    if (boundedFilters.source && String(point.source || '').toLowerCase() !== String(boundedFilters.source).toLowerCase()) continue
    if (boundedFilters.operation && String(point.operation || '').toLowerCase() !== String(boundedFilters.operation).toLowerCase()) continue
    if (point.status !== status) continue
    if (fromDay && point.day < fromDay) continue
    if (toDay && point.day > toDay) continue
    const month = String(point.day || '').slice(0, 7)
    if (!month) continue
    const key = `${month}|${point.bucketName}|${point.source}|${point.operation}`
    if (!buckets.has(key)) {
      buckets.set(key, emptyMonthlyRollupPoint(month, point.bucketName, point.source, point.operation))
    }
    recordDailyPointIntoMonthlyPoint(buckets.get(key), point)
  }
  const points = sortedMonthlyRollupPoints([...buckets.values()], limit)
  return {
    mode: 'DATA_FLOW_MONTHLY_ROLLUP_MATERIALIZED',
    rollupSource: 'DATA_FLOW_DAILY_ROLLUP_MATERIALIZED',
    granularity: 'UTC_MONTH',
    monthWindow: months,
    pointLimit: limit,
    pointCount: points.length,
    points,
    generatedAt: new Date().toISOString(),
    scopePolicy: 'ADMIN-only long-term data-flow analytics rollup. Query filters are identical to the detailed data-flow monitoring endpoint.',
    storagePolicy: 'Aggregates mock materialized daily rollup rows into UTC months; MariaDB mode reads data_flow_daily_rollups.',
    note: 'This is an OSMU operations analytics rollup, not AWS billing parity; object keys and raw event messages are not returned.',
  }
}


export function materializeDataFlowMonthlyRollup(filters = {}) {
  const rollup = materializedDataFlowMonthlyRollup(filters)
  const actorId = materializedDimension(filters.actorId)
  const status = materializedDimension(filters.status)
  const refreshedAt = new Date().toISOString()
  for (const point of rollup.points) {
    state.dataFlowMonthlyRollups = state.dataFlowMonthlyRollups.filter((record) => !(
      record.month === point.month
      && record.bucketName === point.bucketName
      && record.actorId === actorId
      && record.source === point.source
      && record.operation === point.operation
      && record.status === status
    ))
    state.dataFlowMonthlyRollups.push({ ...point, actorId, status, refreshedAt })
  }
  return {
    mode: 'DATA_FLOW_MONTHLY_ROLLUP_MATERIALIZATION',
    rollupSource: 'DATA_FLOW_DAILY_ROLLUP_MATERIALIZED',
    granularity: 'UTC_MONTH',
    monthWindow: rollup.monthWindow,
    pointLimit: rollup.pointLimit,
    pointCount: rollup.pointCount,
    storedPointCount: rollup.points.length,
    points: rollup.points,
    generatedAt: new Date().toISOString(),
    scopePolicy: 'ADMIN-only monthly data-flow rollup materialization. Query filters are identical to the monthly rollup endpoint.',
    storagePolicy: 'Compacts mock materialized daily rollup rows into data_flow_monthly_rollups.',
    note: 'Monthly materialization stores aggregate rows only; object keys, raw event messages, and AWS billing parity fields are not stored.',
  }
}


export function storedDataFlowMonthlyRollup(filters = {}) {
  const months = Math.min(60, Math.max(1, Math.floor(Number(filters.months || 12))))
  const limit = Math.min(1000, Math.max(1, Math.floor(Number(filters.limit || 200))))
  const boundedFilters = { ...filters }
  if (!boundedFilters.from) {
    const from = new Date()
    from.setUTCDate(1)
    from.setUTCHours(0, 0, 0, 0)
    from.setUTCMonth(from.getUTCMonth() - (months - 1))
    boundedFilters.from = from.toISOString()
  }
  const actorId = materializedDimension(boundedFilters.actorId)
  const status = materializedDimension(boundedFilters.status)
  const fromMonth = dataFlowFilterMonth(boundedFilters.from)
  const toMonth = dataFlowFilterMonth(boundedFilters.to)
  const points = state.dataFlowMonthlyRollups
    .filter((point) => {
      if (boundedFilters.bucketName && point.bucketName !== boundedFilters.bucketName) return false
      if (point.actorId !== actorId) return false
      if (boundedFilters.source && String(point.source || '').toLowerCase() !== String(boundedFilters.source).toLowerCase()) return false
      if (boundedFilters.operation && String(point.operation || '').toLowerCase() !== String(boundedFilters.operation).toLowerCase()) return false
      if (point.status !== status) return false
      if (fromMonth && point.month < fromMonth) return false
      if (toMonth && point.month > toMonth) return false
      return true
    })
    .sort((left, right) => (
      right.month.localeCompare(left.month)
      || right.totalCount - left.totalCount
      || left.bucketName.localeCompare(right.bucketName)
      || left.source.localeCompare(right.source)
      || left.operation.localeCompare(right.operation)
    ))
    .slice(0, limit)
    .map(({ actorId: ignoredActorId, status: ignoredStatus, refreshedAt: ignoredRefreshedAt, ...point }) => point)
  return {
    mode: 'DATA_FLOW_MONTHLY_ROLLUP_STORED',
    rollupSource: 'DATA_FLOW_MONTHLY_ROLLUPS',
    granularity: 'UTC_MONTH',
    monthWindow: months,
    pointLimit: limit,
    pointCount: points.length,
    points,
    generatedAt: new Date().toISOString(),
    scopePolicy: 'ADMIN-only stored monthly data-flow analytics rollup. Query filters are identical to the monthly rollup endpoint.',
    storagePolicy: 'Reads mock data_flow_monthly_rollups rows; MariaDB mode reads the dedicated monthly aggregate table.',
    note: 'This reads OSMU stored monthly operations analytics rows; it does not expose object keys, raw event messages, or AWS billing parity fields.',
  }
}


export function dataFlowRetentionStatus(generatedAt = new Date().toISOString()) {
  return {
    mode: 'DATA_FLOW_RETENTION',
    eventRetention: dataFlowRetentionPolicyStatus(90, 1000, state.dataFlowRetentionMetrics.eventsDeleted, state.dataFlowRetentionMetrics.eventFailures),
    dailyRollupRetention: dataFlowRetentionPolicyStatus(1095, 1000, state.dataFlowRetentionMetrics.dailyRollupsDeleted, state.dataFlowRetentionMetrics.dailyRollupFailures),
    monthlyRollupRetention: dataFlowRetentionPolicyStatus(1825, 1000, state.dataFlowRetentionMetrics.monthlyRollupsDeleted, state.dataFlowRetentionMetrics.monthlyRollupFailures),
    generatedAt,
    note: 'OSMU data-flow retention status for detailed events, materialized daily rollups, and stored monthly rollups. This is operational analytics retention, not AWS billing parity.',
  }
}


export function dataFlowStorageStatus() {
  return {
    mode: 'DATA_FLOW_STORAGE_STATUS',
    metadataMode: 'in-memory',
    repositoryHealthy: true,
    eventRowCount: state.dataFlowEvents.length,
    dailyRollupRowCount: state.dataFlowDailyRollups.length,
    monthlyRollupRowCount: state.dataFlowMonthlyRollups.length,
    summaryEventScanLimit: 10000,
    dailyRollupWindowLimitDays: 366,
    monthlyRollupWindowLimitMonths: 60,
    aggregateStoreReady: true,
    partitionedOrTimeSeriesStoreEnabled: false,
    readiness: 'DEMO_ONLY',
    generatedAt: new Date().toISOString(),
    note: 'Mock data-flow storage status for detailed events, materialized daily rollups, and stored monthly rollups. Partitioned or external time-series storage is not enabled in this mock build.',
  }
}


export function dataFlowRetentionPolicyStatus(retentionDays, batchSize, deletedCount, failedRunCount) {
  return {
    enabled: true,
    jobAvailable: true,
    retentionDays,
    batchSize,
    deletedCount,
    failedRunCount,
  }
}


export function dataFlowRetentionRun(url) {
  const includeEvents = queryBoolean(url, 'includeEvents', true)
  const includeDailyRollups = queryBoolean(url, 'includeDailyRollups', true)
  const includeMonthlyRollups = queryBoolean(url, 'includeMonthlyRollups', true)
  if (!includeEvents && !includeDailyRollups && !includeMonthlyRollups) {
    return {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'At least one data-flow retention target must be selected.',
      },
    }
  }
  const deletedEventCount = includeEvents ? deleteExpiredDataFlowEvents(90, 1000) : 0
  const deletedDailyRollupCount = includeDailyRollups ? deleteExpiredDailyRollups(1095, 1000) : 0
  const deletedMonthlyRollupCount = includeMonthlyRollups ? deleteExpiredMonthlyRollups(1825, 1000) : 0
  state.dataFlowRetentionMetrics.eventsDeleted += deletedEventCount
  state.dataFlowRetentionMetrics.dailyRollupsDeleted += deletedDailyRollupCount
  state.dataFlowRetentionMetrics.monthlyRollupsDeleted += deletedMonthlyRollupCount
  state.auditLogs.unshift(auditLog('DATA_FLOW_RETENTION_RUN', 'DATA_FLOW_RETENTION', 'all-targets'))
  const generatedAt = new Date().toISOString()
  return {
    mode: 'DATA_FLOW_RETENTION',
    deletedEventCount,
    deletedDailyRollupCount,
    deletedMonthlyRollupCount,
    status: dataFlowRetentionStatus(generatedAt),
    generatedAt,
    note: 'Manual ADMIN data-flow retention run. Detailed event retention is shorter; materialized daily and monthly rollup retention is longer for aggregate analytics.',
  }
}


export function queryBoolean(url, name, defaultValue) {
  if (!url.searchParams.has(name)) return defaultValue
  return String(url.searchParams.get(name)).toLowerCase() === 'true'
}


export function deleteExpiredDataFlowEvents(retentionDays, batchSize) {
  const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000
  const candidates = state.dataFlowEvents
    .filter((event) => {
      const createdAt = Date.parse(event.createdAt)
      return !Number.isNaN(createdAt) && createdAt < cutoff
    })
    .sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))
    .slice(0, batchSize)
  const candidateSet = new Set(candidates)
  state.dataFlowEvents = state.dataFlowEvents.filter((event) => !candidateSet.has(event))
  return candidates.length
}


export function deleteExpiredDailyRollups(retentionDays, batchSize) {
  const cutoffDay = dataFlowRetentionCutoffDay(retentionDays)
  const candidates = state.dataFlowDailyRollups
    .filter((point) => String(point.day || '') < cutoffDay)
    .sort((left, right) => (
      String(left.day || '').localeCompare(String(right.day || ''))
      || String(left.bucketName || '').localeCompare(String(right.bucketName || ''))
      || String(left.actorId || '').localeCompare(String(right.actorId || ''))
      || String(left.source || '').localeCompare(String(right.source || ''))
      || String(left.operation || '').localeCompare(String(right.operation || ''))
      || String(left.status || '').localeCompare(String(right.status || ''))
    ))
    .slice(0, batchSize)
  const candidateSet = new Set(candidates)
  state.dataFlowDailyRollups = state.dataFlowDailyRollups.filter((point) => !candidateSet.has(point))
  return candidates.length
}


export function deleteExpiredMonthlyRollups(retentionDays, batchSize) {
  const cutoffMonth = dataFlowRetentionCutoffMonth(retentionDays)
  const candidates = state.dataFlowMonthlyRollups
    .filter((point) => String(point.month || '') < cutoffMonth)
    .sort((left, right) => (
      String(left.month || '').localeCompare(String(right.month || ''))
      || String(left.bucketName || '').localeCompare(String(right.bucketName || ''))
      || String(left.actorId || '').localeCompare(String(right.actorId || ''))
      || String(left.source || '').localeCompare(String(right.source || ''))
      || String(left.operation || '').localeCompare(String(right.operation || ''))
      || String(left.status || '').localeCompare(String(right.status || ''))
    ))
    .slice(0, batchSize)
  const candidateSet = new Set(candidates)
  state.dataFlowMonthlyRollups = state.dataFlowMonthlyRollups.filter((point) => !candidateSet.has(point))
  return candidates.length
}


export function dataFlowRetentionCutoffDay(retentionDays) {
  const cutoff = new Date()
  cutoff.setUTCDate(cutoff.getUTCDate() - retentionDays)
  return cutoff.toISOString().slice(0, 10)
}


export function dataFlowRetentionCutoffMonth(retentionDays) {
  const cutoff = new Date()
  cutoff.setUTCDate(cutoff.getUTCDate() - retentionDays)
  cutoff.setUTCDate(1)
  return cutoff.toISOString().slice(0, 7)
}


export function emptyMonthlyRollupPoint(month, bucketName, source, operation) {
  return {
    month,
    bucketName,
    source,
    operation,
    successCount: 0,
    failureCount: 0,
    cancelCount: 0,
    totalCount: 0,
    uploadedBytes: 0,
    downloadedBytes: 0,
    copiedBytes: 0,
    totalBytes: 0,
  }
}


export function recordEventIntoMonthlyPoint(point, event) {
  point.totalCount += 1
  if (event.status === 'SUCCESS') {
    point.successCount += 1
    if (event.eventType === 'UPLOAD') point.uploadedBytes += Math.max(0, Number(event.sizeBytes || 0))
    if (event.eventType === 'DOWNLOAD') point.downloadedBytes += Math.max(0, Number(event.sizeBytes || 0))
    if (event.eventType === 'COPY') point.copiedBytes += Math.max(0, Number(event.sizeBytes || 0))
  }
  if (event.eventType === 'FAILURE' || event.status === 'FAILED') point.failureCount += 1
  if (event.eventType === 'CANCEL' || event.status === 'CANCELLED') point.cancelCount += 1
  point.totalBytes = point.uploadedBytes + point.downloadedBytes + point.copiedBytes
}


export function recordDailyPointIntoMonthlyPoint(target, point) {
  target.successCount += Number(point.successCount || 0)
  target.failureCount += Number(point.failureCount || 0)
  target.cancelCount += Number(point.cancelCount || 0)
  target.totalCount += Number(point.totalCount || 0)
  target.uploadedBytes += Number(point.uploadedBytes || 0)
  target.downloadedBytes += Number(point.downloadedBytes || 0)
  target.copiedBytes += Number(point.copiedBytes || 0)
  target.totalBytes = target.uploadedBytes + target.downloadedBytes + target.copiedBytes
}


export function sortedMonthlyRollupPoints(points, limit) {
  return points
    .sort((left, right) => (
      right.month.localeCompare(left.month)
      || right.totalCount - left.totalCount
      || left.bucketName.localeCompare(right.bucketName)
      || left.source.localeCompare(right.source)
      || left.operation.localeCompare(right.operation)
    ))
    .slice(0, limit)
}


export function materializedDimension(value) {
  return value ? String(value) : ''
}


export function dataFlowFilterDay(value) {
  if (!value) return ''
  const timestamp = Date.parse(value)
  return Number.isNaN(timestamp) ? '' : new Date(timestamp).toISOString().slice(0, 10)
}


export function dataFlowFilterMonth(value) {
  if (!value) return ''
  const timestamp = Date.parse(value)
  return Number.isNaN(timestamp) ? '' : new Date(timestamp).toISOString().slice(0, 7)
}


export function dataFlowTrend(events) {
  const trendBuckets = new Map()
  for (const event of events) {
    const createdAt = Date.parse(event.createdAt)
    if (Number.isNaN(createdAt)) continue
    const bucketStartAt = new Date(Math.floor(createdAt / 3600000) * 3600000).toISOString()
    const source = String(event.source || 'unknown').toLowerCase()
    const operation = String(event.operation || 'unknown').toLowerCase()
    const key = `${bucketStartAt}|${source}|${operation}`
    if (!trendBuckets.has(key)) {
      trendBuckets.set(key, {
        bucketStartAt,
        source,
        operation,
        successCount: 0,
        failureCount: 0,
        cancelCount: 0,
        totalCount: 0,
        bytes: 0,
      })
    }
    const bucket = trendBuckets.get(key)
    bucket.totalCount += 1
    if (event.status === 'SUCCESS') {
      bucket.successCount += 1
      bucket.bytes += Math.max(0, Number(event.sizeBytes || 0))
    }
    if (event.eventType === 'CANCEL' || event.status === 'CANCELLED') bucket.cancelCount += 1
    if (event.eventType === 'FAILURE' || event.status === 'FAILED') bucket.failureCount += 1
  }
  return [...trendBuckets.values()]
    .sort((left, right) => (
      Date.parse(right.bucketStartAt) - Date.parse(left.bucketStartAt)
      || right.totalCount - left.totalCount
      || left.source.localeCompare(right.source)
      || left.operation.localeCompare(right.operation)
    ))
    .slice(0, 24)
}


export function dataFlowCsv(filters = {}) {
  const rows = [
    ['createdAt', 'eventType', 'operation', 'direction', 'bucketName', 'objectKey', 'actorId', 'status', 'sizeBytes', 'source', 'message'],
    ...filterDataFlowEvents(state.dataFlowEvents || [], filters)
      .slice(0, normalizeDataFlowLimit(filters.limit))
      .map((event) => [
        event.createdAt,
        event.eventType,
        event.operation,
        event.direction,
        event.bucketName,
        event.objectKey,
        event.actorId,
        event.status,
        event.sizeBytes,
        event.source,
        event.message,
      ]),
  ]
  return rows.map((row) => row.map(csvCell).join(',')).join('\n') + '\n'
}


export function dataFlowDailyRollupCsv(filters = {}) {
  return dataFlowDailyRollupPointsCsv(dataFlowDailyRollup(filters).points)
}


export function materializedDataFlowDailyRollupCsv(filters = {}) {
  return dataFlowDailyRollupPointsCsv(materializedDataFlowDailyRollup(filters).points)
}


export function dataFlowMonthlyRollupCsv(filters = {}) {
  const rollup = filters.materialized ? materializedDataFlowMonthlyRollup(filters) : dataFlowMonthlyRollup(filters)
  return dataFlowMonthlyRollupPointsCsv(rollup.points)
}


export function storedDataFlowMonthlyRollupCsv(filters = {}) {
  return dataFlowMonthlyRollupPointsCsv(storedDataFlowMonthlyRollup(filters).points)
}


export function dataFlowMonthlyRollupPointsCsv(points = []) {
  const rows = [
    ['month', 'bucketName', 'source', 'operation', 'successCount', 'failureCount', 'cancelCount', 'totalCount', 'uploadedBytes', 'downloadedBytes', 'copiedBytes', 'totalBytes'],
    ...points.map((point) => [
      point.month,
      point.bucketName,
      point.source,
      point.operation,
      point.successCount,
      point.failureCount,
      point.cancelCount,
      point.totalCount,
      point.uploadedBytes,
      point.downloadedBytes,
      point.copiedBytes,
      point.totalBytes,
    ]),
  ]
  return rows.map((row) => row.map(csvCell).join(',')).join('\n') + '\n'
}


export function dataFlowDailyRollupPointsCsv(points = []) {
  const rows = [
    ['day', 'bucketName', 'source', 'operation', 'successCount', 'failureCount', 'cancelCount', 'totalCount', 'uploadedBytes', 'downloadedBytes', 'copiedBytes', 'totalBytes'],
    ...points.map((point) => [
      point.day,
      point.bucketName,
      point.source,
      point.operation,
      point.successCount,
      point.failureCount,
      point.cancelCount,
      point.totalCount,
      point.uploadedBytes,
      point.downloadedBytes,
      point.copiedBytes,
      point.totalBytes,
    ]),
  ]
  return rows.map((row) => row.map(csvCell).join(',')).join('\n') + '\n'
}


export function csvCell(value) {
  return `"${String(value ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`
}


export function filterDataFlowEvents(events, filters) {
  const from = parseDataFlowTime(filters.from)
  const to = parseDataFlowTime(filters.to)
  return events.filter((event) => {
    if (filters.bucketName && event.bucketName !== filters.bucketName) return false
    if (filters.actorId && event.actorId !== filters.actorId) return false
    if (filters.source && String(event.source || '').toLowerCase() !== String(filters.source).toLowerCase()) return false
    if (filters.operation && String(event.operation || '').toLowerCase() !== String(filters.operation).toLowerCase()) return false
    if (filters.status && String(event.status || '').toUpperCase() !== String(filters.status).toUpperCase()) return false
    const createdAt = Date.parse(event.createdAt)
    if (from !== null && createdAt < from) return false
    if (to !== null && createdAt > to) return false
    return true
  })
}


export function parseDataFlowTime(value) {
  if (!value) return null
  const timestamp = Date.parse(value)
  return Number.isNaN(timestamp) ? null : timestamp
}


export function normalizeDataFlowLimit(limit) {
  if (!Number.isFinite(limit) || limit <= 0) return 50
  return Math.min(500, Math.floor(limit))
}


export function usageSummary() {
  refreshBucketUsage()
  const totalQuotaBytes = state.buckets.reduce((sum, bucket) => sum + bucket.quotaBytes, 0)
  const usedBytes = state.buckets.reduce((sum, bucket) => sum + bucket.usedBytes, 0)
  return {
    bucketCount: state.buckets.length,
    objectCount: Array.from(state.objects.values()).reduce((sum, items) => sum + items.length, 0),
    totalBytes: totalQuotaBytes,
    totalQuotaBytes,
    usedBytes,
    remainingBytes: Math.max(0, totalQuotaBytes - usedBytes),
  }
}


export function systemStatus() {
  return {
    status: 'UP',
    backend: 'UP',
    storage: 'MOCK',
    database: 'MOCK',
    accessKeyProvisioner: 'MOCK',
    metadataEngine: 'mock-memory',
    storageEngine: 'mock-memory',
  }
}


export function storageBackendStatus() {
  const usage = usageSummary()
  return {
    mode: 'mock-memory',
    metadataMode: 'mock-memory',
    storageHealthy: true,
    accessKeyProvisionerHealthy: true,
    bucketCount: usage.bucketCount,
    objectCount: usage.objectCount,
    usedBytes: usage.usedBytes,
    quotaBytes: usage.totalBytes,
    remainingBytes: Math.max(0, usage.totalBytes - usage.usedBytes),
    directMetricTotalBytes: 0,
    directMetricFreeBytes: 0,
    capacitySource: 'bucket_metadata_usage',
    directStorageMetricsEnabled: false,
    minioAdminMetricsEnabled: false,
    directStorageMetricsStatus: 'DISABLED',
    directStorageMetricsSource: 'disabled',
    directStorageMetricsDetail: 'Direct MinIO capacity metrics are disabled.',
    directStorageMetricNames: [],
    readiness: 'DEMO_ONLY',
    pendingGates: ['MinIO object storage mode is not enabled.'],
    generatedAt: new Date().toISOString(),
    note: 'Mock storage backend status uses bucket metadata usage and health probes until direct MinIO capacity metrics are ready.',
  }
}


export function backupStatus() {
  return {
    status: 'DRILL_PENDING',
    metadataStore: 'mock-memory',
    objectStore: 'mock-memory',
    databaseHealthy: true,
    storageHealthy: true,
    rpoTarget: '24h',
    rtoTarget: '4h',
    runbookAvailable: true,
    restoreDrillExecuted: false,
    lastRestoreDrillAt: '2026-06-15T10:30:00+09:00',
    latestRestoreDrillEvidence: {
      id: 1,
      environment: 'frontend-mock',
      operator: 'mock-admin',
      result: 'PARTIAL',
      recordedAt: '2026-06-15T10:30:00+09:00',
      statusImpact: 'REVIEW_REQUIRED',
      gaps: ['Run Kubernetes DR finalizer against a real cluster.'],
    },
    pendingGates: ['real MariaDB/MinIO backup drill required'],
  }
}


export function readinessSummary() {
  return {
    status: 'REVIEW',
    runtimeProfile: 'Frontend mock API demo',
    blockerCount: 0,
    warningCount: 10,
    blockers: [],
    warnings: [
      'Java backend tests pending',
      'Docker MariaDB/MinIO smoke pending',
      'Operations evidence plan action required',
      'Operations evidence invocation planned for action 6',
      'Operations dispatch preflight needs browser dispatch for action 6',
      'Operations workflow run id plan is waiting for container-security-ci.yml run id',
      'Operations artifact collection is waiting for container security evidence',
      'Operations evidence handoff action required',
      'Operations readiness convergence action required',
      'Data-flow storage plan target evidence pending',
    ],    severitySummaries: [
      { severity: 'WARNING', count: 10 },
    ],
    categorySummaries: [
      { category: 'RUNTIME', count: 1 },
      { category: 'STORAGE', count: 1 },
      { category: 'OPERATIONS', count: 8 },
    ],
    items: [
      { code: 'METADATA_ENGINE', category: 'RUNTIME', severity: 'WARNING', title: 'Mock metadata engine', message: 'Java/MariaDB gate is pending.', targetPage: 'dashboard', targetPanel: 'overview' },
      { code: 'OBJECT_STORAGE', category: 'STORAGE', severity: 'WARNING', title: 'Mock object store', message: 'Docker/MinIO gate is pending.', targetPage: 'storage', targetPanel: 'storage-buckets' },
      {
        code: 'OPERATIONS_EVIDENCE_PLAN',
        category: 'OPERATIONS',
        severity: 'WARNING',
        title: 'Evidence plan',
        message: 'Operations evidence plan is action-required: passed=82 pending=20, actions=20, selected ready subset is action 6.',
        targetPage: 'dashboard',
        targetPanel: 'dashboard-readiness-panel',
        evidencePath: '.osmu-run/latest-operations-evidence-plan.json',
        remediationCommand: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-evidence-plan.ps1',
        remediationNote: 'Mock readiness mirrors the current local evidence chain and keeps the action 6 browser dispatch path visible.',
      },
      {
        code: 'OPERATIONS_EVIDENCE_PLAN_INVOCATION',
        category: 'OPERATIONS',
        severity: 'WARNING',
        title: 'Evidence invocation',
        message: 'Operations evidence invocation is planned for selected action 6 with zero blocked actions.',
        targetPage: 'dashboard',
        targetPanel: 'dashboard-readiness-panel',
        evidencePath: '.osmu-run/latest-operations-evidence-plan-invocation.json',
        remediationCommand: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\invoke-operations-evidence-plan.ps1 -ActionOrder 6',
        remediationNote: 'Run plan-only first, review the generated workflow dispatch, then dispatch the GitHub workflow from the browser.',
      },
      {
        code: 'OPERATIONS_DISPATCH_PREFLIGHT',
        category: 'OPERATIONS',
        severity: 'WARNING',
        title: 'Dispatch preflight',
        message: 'Dispatch preflight is action-required only because GitHub CLI is unavailable; action 6 is ready for browser dispatch.',
        targetPage: 'dashboard',
        targetPanel: 'dashboard-readiness-panel',
        evidencePath: '.osmu-run/latest-operations-dispatch-preflight.json',
        remediationCommand: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\invoke-operations-evidence-plan.ps1 -ActionOrder 6',
        remediationWorkflow: '.github/workflows/container-security-ci.yml',
        remediationWorkflowCommand: 'gh workflow run container-security-ci.yml --repo chefbeom/object-storage-osmu --ref main',
        remediationNote: 'Browser dispatch URL: https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml',
      },
      {
        code: 'OPERATIONS_WORKFLOW_RUN_ID_PLAN',
        category: 'OPERATIONS',
        severity: 'WARNING',
        title: 'Workflow run id plan',
        message: 'Workflow run id plan is query-required: container-security-ci.yml run id is missing for action 6.',
        targetPage: 'dashboard',
        targetPanel: 'dashboard-readiness-panel',
        evidencePath: '.osmu-run/latest-operations-workflow-run-ids.json',
        remediationCommand: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-workflow-run-id-plan.ps1 -UseGitHubApi -GitHubRepository chefbeom/object-storage-osmu -Branch main -Limit 20 -ImageSigningVersion v0.1.0-rc.1',
        remediationNote: 'After container-security-ci.yml finishes, collect the run id before artifact collection.',
      },
      {
        code: 'OPERATIONS_ARTIFACT_COLLECTION_PLAN',
        category: 'OPERATIONS',
        severity: 'WARNING',
        title: 'Artifact collection',
        message: 'Artifact collection has no readiness artifacts yet and is waiting for the container security source artifact.',
        targetPage: 'dashboard',
        targetPanel: 'dashboard-readiness-panel',
        evidencePath: '.osmu-run/latest-operations-artifact-collection-plan.json',
        remediationCommand: 'gh workflow run security-evidence-finalizer-ci.yml -f image_signing_run_id=<image-signing-run-id> -f image_signing_artifact_name=osmu-image-signing-v0.1.0-rc.1-a0730b64636a22c38639b5f5c647f2e13792fc68 -f container_security_run_id=<container-security-run-id> -f container_security_artifact_name=osmu-container-security-a0730b64636a22c38639b5f5c647f2e13792fc68 -f fail_if_not_passed=true',
        remediationNote: 'Security evidence finalizer remains blocked until image signing and container security run ids are available.',
      },
      {
        code: 'OPERATIONS_EVIDENCE_HANDOFF',
        category: 'OPERATIONS',
        severity: 'WARNING',
        title: 'Evidence handoff',
        message: 'Operations evidence handoff is action-required: currentBottleneck=dispatch-ready-subset-browser, selected action=6.',
        targetPage: 'dashboard',
        targetPanel: 'dashboard-readiness-panel',
        evidencePath: '.osmu-run/latest-operations-evidence-handoff.json',
        remediationCommand: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\invoke-operations-evidence-plan.ps1 -ActionOrder 6',
        remediationNote: 'Open the container-security-ci.yml browser dispatch after reviewing the ready subset plan.',
      },      {
        code: 'OPERATIONS_READINESS_CONVERGENCE',
        category: 'OPERATIONS',
        severity: 'WARNING',
        title: 'Convergence',
        message: 'Operations readiness convergence is action-required: bottleneck=dispatch-ready-subset-browser, stages=2/8, missingWorkflowRuns=1, handoffStale=false, kubernetesReportSyncStale=false.',
        targetPage: 'dashboard',
        targetPanel: 'dashboard-readiness-panel',
        evidencePath: '.osmu-run/latest-operations-readiness-convergence.json',
        remediationCommand: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\invoke-operations-evidence-plan.ps1 -ActionOrder 6',
        remediationNote:
          'The ready subset is action 6. This mock report does not execute kubectl, gh, workflow dispatch, finalizer, or ConfigMap sync commands.',
      },
      {
        code: 'DATA_FLOW_STORAGE_PLAN',
        category: 'OPERATIONS',
        severity: 'WARNING',
        title: 'Data-flow storage plan',
        message: 'Data-flow storage plan is plan-ready-execute-required: store=MARIADB_PARTITION, pending=2/3.',
        targetPage: 'dashboard',
        targetPanel: 'dashboard-readiness-panel',
        evidencePath: '.osmu-run/latest-data-flow-storage-plan.json',
        remediationCommand: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-data-flow-storage-plan.ps1 -CandidateStore <store> -ExpectedPeakEventsPerDay <n> -ExpectedQueryWindowDays <days> -TargetP95QueryLatencyMs <p95-ms> -ConfirmNoObjectKeyInAggregates -ConfirmBackfillPlan -ConfirmRollbackPlan -ConfirmDashboardCutoverPlan -ConfirmRetentionJobBudget -ConfirmExplainEvidence -QueryPlanEvidenceJsonPath .\\.osmu-run\\latest-mariadb-query-plan-evidence.json -RequireQueryPlanEvidence',
        remediationNote: 'OSMU operations analytics only. This mock plan is not AWS billing parity and aggregate stores must not include object keys or raw event messages.',
      },
    ],
    operationsReadinessSummary: {
      result: 'pending',
      summary: 'passed=82 pending=20',
      reportPath: '.osmu-run/latest-operations-readiness.json',
      generatedAt: '2026-06-30T12:48:07.4142068+09:00',
      passedCount: 82,
      pendingCount: 20,
      totalCount: 102,
      checkCount: 102,
      pendingCategorySummary: 'chargeback-closeout=1, commercial-approval=1, commercial-integration=1, data-flow=3, enterprise-auth=2, ha-dr=2, monitoring=1, operations-handoff-package=1, security-hardening=6, storage-backend=1, storage-expansion=1',
      pendingCategoryCounts: [
        { category: 'chargeback-closeout', count: 1 },
        { category: 'commercial-approval', count: 1 },
        { category: 'commercial-integration', count: 1 },
        { category: 'data-flow', count: 3 },
        { category: 'enterprise-auth', count: 2 },
        { category: 'ha-dr', count: 2 },
        { category: 'monitoring', count: 1 },
        { category: 'operations-handoff-package', count: 1 },
        { category: 'security-hardening', count: 6 },
        { category: 'storage-backend', count: 1 },
        { category: 'storage-expansion', count: 1 },
      ],
      pendingRemediationCount: 20,
      pendingRemediations: [
        {
          name: 'Container scan/SBOM evidence',
          category: 'security-hardening',
          evidencePath: '.osmu-run/latest-container-security-evidence.json',
          requiredEvidence: 'container scan/SBOM result=passed from GitHub-hosted workflow',
          detail: 'report not found',
          command: 'Dispatch .github/workflows/container-security-ci.yml on the target commit',
          workflow: '.github/workflows/container-security-ci.yml',
          workflowCommand: 'gh workflow run container-security-ci.yml',
          note: 'Mock source readiness keeps action 6 visible as the next browser-dispatchable evidence run.',
        },
      ],
      decisionRule: 'Operations readiness remains pending until all target evidence checks pass and the final handoff package is generated from non-secret target evidence.',
    },
    operationsEvidencePlan: {
      result: 'action-required',
      sourceSummary: 'passed=82 pending=20',
      sourceReport: '.osmu-run/latest-operations-readiness.json',
      sourcePassedCount: 82,
      sourcePendingCount: 20,
      sourceTotalCount: 102,
      sourceCheckCount: 102,
      sourcePendingRemediationCount: 20,
      sourcePendingRemediationEntryCount: 20,
      sourcePendingRemediationActionCount: 20,
      sourcePendingRemediationMissingActionCount: 0,
      sourcePendingRemediationCoverageReady: true,
      pendingCount: 20,
      actionCount: 20,
      unplannedCount: 0,
      pendingCategorySummary: 'chargeback-closeout=1, commercial-approval=1, commercial-integration=1, data-flow=3, enterprise-auth=2, ha-dr=2, monitoring=1, operations-handoff-package=1, security-hardening=6, storage-backend=1, storage-expansion=1',
      pendingCategoryCounts: [
        { category: 'security-hardening', count: 6 },
        { category: 'data-flow', count: 3 },
        { category: 'enterprise-auth', count: 2 },
        { category: 'ha-dr', count: 2 },
      ],
      actionSummary: {
        totalActions: 20,
        kubernetesLiveActions: 3,
        securityCiActions: 6,
        operatorRemediationActions: 11,
        requiresOperatorApprovalCount: 17,
        requiresKubeconfigSecretCount: 3,
        actionsWithPlaceholdersCount: 16,
        unplannedCheckCount: 0,
      },
      actions: [
        {
          order: 6,
          name: 'Container scan/SBOM evidence',
          category: 'security-hardening',
          currentDetail: 'report not found',
          command: 'gh workflow run container-security-ci.yml',
          workflowCommand: 'gh workflow run container-security-ci.yml',
          recommendedCommand: 'gh workflow run container-security-ci.yml',
          workflow: '.github/workflows/container-security-ci.yml',
          dispatchUrl: 'https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml',
          requiresOperatorApproval: true,
          requiresKubeconfigSecret: false,
          reason: 'Container security scan and SBOM evidence is the ready subset currently blocking convergence.',
        },
      ],
    },
    operationsEvidenceInvocation: {
      result: 'planned',
      sourceSummary: 'passed=82 pending=20',
      sourcePlan: '.osmu-run/latest-operations-evidence-plan.json',
      sourcePassedCount: 82,
      sourcePendingCount: 20,
      sourceTotalCount: 102,
      sourceCheckCount: 102,
      commandMode: 'Workflow',
      executionMode: 'plan-only',
      selectedActionCount: 1,
      selectedActionOrders: [6],
      plannedCount: 1,
      blockedCount: 0,
      executedCount: 0,
      failedCount: 0,
      actions: [
        {
          order: 6,
          name: 'Container scan/SBOM evidence',
          status: 'planned',
          command: 'gh workflow run container-security-ci.yml',
          workflow: '.github/workflows/container-security-ci.yml',
          dispatchUrl: 'https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml',
          blockReasons: [],
        },
      ],
    },
    operationsInvocationUnblockPlan: {
      result: 'ready',
      sourceInvocationReport: '.osmu-run/latest-operations-evidence-plan-invocation.json',
      sourceResult: 'planned',
      sourceSummary: 'passed=82 pending=20',
      sourcePassedCount: 82,
      sourcePendingCount: 20,
      sourceTotalCount: 102,
      sourceCheckCount: 102,
      selectedActionCount: 1,
      plannedCount: 1,
      blockedCount: 0,
      failedCount: 0,
      needsKubeconfigSecretConfirmation: false,
      needsOperatorApprovalConfirmation: false,
      requiredPlaceholderCount: 0,
      ambiguousRepeatedPlaceholderCount: 0,
      confirmationGroupCount: 0,
      requiredInputGroupCount: 0,
      blockedActionOrders: [],
      plannedActionOrders: [6],
      confirmedPlanCommand: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\invoke-operations-evidence-plan.ps1 -ActionOrder 6',
      blockedOnlyPlanCommand: '',
      plannedOnlyCommand: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\invoke-operations-evidence-plan.ps1 -ActionOrder 6',
      decisionRule: 'Selected action 6 can proceed in plan-only/browser dispatch mode because no placeholder or confirmation blockers remain.',
      confirmationGroups: [],
      requiredInputGroups: [],
      actions: [],
    },
    operationsDispatchPreflight: {
      result: 'action-required',
      sourceUnblockPlan: '.osmu-run/latest-operations-invocation-unblock-plan.json',
      sourceResult: 'ready',
      sourcePassedCount: 82,
      sourcePendingCount: 20,
      sourceTotalCount: 102,
      sourceCheckCount: 102,
      selectedActionCount: 1,
      selectedActionOrders: [6],
      readyActionCount: 1,
      readyActionOrders: [6],
      blockedActionCount: 0,
      blockedActionOrders: [],
      needsKubeconfigSecretConfirmation: false,
      needsOperatorApprovalConfirmation: false,
      requiredInputCount: 0,
      missingInputCount: 0,
      ambiguousInputCount: 0,
      unsafeInputCount: 0,
      invalidInputCount: 0,
      failedCheckCount: 2,
      warningCheckCount: 0,
      requiredGitHubSecrets: [],
      githubCliPath: '',
      githubRepository: 'chefbeom/object-storage-osmu',
      githubRef: 'main',
      gitRefSafety: {
        checked: true,
        status: 'action-required',
        githubRef: 'main',
        currentBranch: 'main',
        commitSha: 'a0730b64636a22c38639b5f5c647f2e13792fc68',
        shortCommitSha: 'a0730b64',
        upstreamRef: 'origin/main',
        upstreamCommitSha: '572eb099aacdc3ed03929bf24c34e251e37885bd',
        aheadCount: 25,
        behindCount: 0,
        workingTreeDirty: true,
        githubRefMatchesCurrentBranch: true,
        githubRefLikelyContainsCommit: false,
        suggestedGitHubRef: 'codex/operations-readiness-a0730b64',
        note: 'Working tree has uncommitted changes; GitHub Actions will only run committed content from GitHubRef main, not local dirty files. Current branch main is also 25 commit(s) ahead of origin/main. Commit or intentionally exclude the changes, rerun preflight, then push a branch and dispatch that ref.',
      },
      workflowFiles: [
        {
          actionOrder: 6,
          workflow: 'container-security-ci.yml',
          path: '.github/workflows/container-security-ci.yml',
          exists: true,
          readyToDispatch: true,
          dispatchUrl: 'https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml',
        },
      ],
      checks: [
        {
          id: 'GITHUB_CLI_AVAILABLE',
          code: 'GITHUB_CLI_AVAILABLE',
          status: 'fail',
          severity: 'ERROR',
          message: 'GitHub CLI was not found on PATH.',
          detail: 'GitHub CLI was not found on PATH in the mock/demo environment.',
          remediation: 'Use the browser dispatch URL or install gh before using CLI dispatch.',
        },
        {
          id: 'GITHUB_REF_SYNC',
          code: 'GITHUB_REF_SYNC',
          status: 'fail',
          severity: 'ERROR',
          message: 'Working tree has uncommitted changes; GitHub Actions will only run committed content from GitHubRef main, not local dirty files. Current branch main is also 25 commit(s) ahead of origin/main. Commit or intentionally exclude the changes, rerun preflight, then push a branch and dispatch that ref.',
          detail: 'Commit or intentionally exclude local changes, then rerun preflight to get a push command for codex/operations-readiness-a0730b64.',
          remediation: 'Review git status, commit intended changes, then rerun dispatch preflight before push/dispatch.',
        },
      ],
      readyPlanCommand: '',
      executeCommand: '',
      apiExecuteCommand: '',
      readySubsetPlanCommand: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\invoke-operations-evidence-plan.ps1 -ActionOrder 6',
      readySubsetExecuteCommand: '',
      readySubsetApiExecuteCommand: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\invoke-operations-evidence-plan.ps1 -ActionOrder 6 -UseGitHubApi -GitHubRepository chefbeom/object-storage-osmu -GitHubRef main -Execute',
      requiredInputs: [],
      inputTemplates: [],
      decisionRule: 'Browser or GitHub REST API dispatch is available for ready action 6 after pushing a GitHub ref that contains commit a0730b64.',
    },
    operationsWorkflowRunIdPlan: {
      result: 'query-required',
      sourceInvocationReport: '.osmu-run/latest-operations-evidence-plan-invocation.json',
      invocationResult: 'planned',
      sourceSummary: 'passed=82 pending=20',
      sourcePassedCount: 82,
      sourcePendingCount: 20,
      sourceTotalCount: 102,
      sourceCheckCount: 102,
      selectedActionOrders: [6],
      branch: 'main',
      githubRepository: 'chefbeom/object-storage-osmu',
      queryMode: 'plan-only',
      runListJsonDirectory: '.\\.osmu-run\\workflow-run-lists',
      runListJsonDirectoryCommand: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-workflow-run-id-plan.ps1 -RunListJsonDirectory .\\.osmu-run\\workflow-run-lists',
      githubApiRunListCommand: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-workflow-run-id-plan.ps1 -UseGitHubApi -GitHubRepository chefbeom/object-storage-osmu -Branch main -Limit 20 -ImageSigningVersion v0.1.0-rc.1',
      githubApiBaseUrl: 'https://api.github.com',
      runListJsonFilePattern: '<workflow>.json',
      runListJsonHandoffNote: 'Save each workflow run-list JSON as .\\.osmu-run\\workflow-run-lists\\<workflow>.json. Each file may contain an array of runs or an object with a runs array.',
      browserWorkflowRunsUrls: ['https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml', 'https://github.com/chefbeom/object-storage-osmu/actions/workflows/image-publish-sign-ci.yml'],
      workflowRunIdInputs: [
        {
          workflow: 'container-security-ci.yml',
          group: 'container-security-source',
          actionOrders: [6],
          runIdParameter: 'ContainerSecurityRunId',
          recommendedRunId: '',
          artifactName: 'osmu-container-security-a0730b64636a22c38639b5f5c647f2e13792fc68',
          requiredForReadiness: false,
          readyForArtifactDownload: false,
          runsUrl: 'https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml',
          runListJsonPath: '.\\.osmu-run\\workflow-run-lists\\container-security-ci.yml.json',
          queryCommand: 'gh run list --workflow container-security-ci.yml --branch main --limit 20 --json databaseId,workflowName,status,conclusion,createdAt,headSha,url,displayTitle',
          gitHubApiQueryUrl: 'https://api.github.com/repos/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml/runs?branch=main&event=workflow_dispatch&per_page=20',
          sourceSelected: true,
          supplementalForSecurityFinalizer: false,
        },
      ],
      recommendedCommands: [
        {
          order: 1,
          name: 'Collect run ids from saved run-list JSON',
          command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-workflow-run-id-plan.ps1 -RunListJsonDirectory .\\.osmu-run\\workflow-run-lists',
          reason: 'Use after browser dispatch when GitHub CLI is unavailable locally.',
          note: 'Save each workflow run-list JSON as .\\.osmu-run\\workflow-run-lists\\<workflow>.json. Each file may contain an array of runs or an object with a runs array.',
          dispatchUrls: ['https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml', 'https://github.com/chefbeom/object-storage-osmu/actions/workflows/image-publish-sign-ci.yml'],
        },
        {
          order: 2,
          name: 'Collect workflow run ids with GitHub REST API',
          command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-workflow-run-id-plan.ps1 -UseGitHubApi -GitHubRepository chefbeom/object-storage-osmu -Branch main -Limit 20 -ImageSigningVersion v0.1.0-rc.1',
          reason: 'Use after browser dispatch when GitHub CLI is unavailable and the repository Actions API is readable.',
          note: 'Queries workflow_dispatch runs through the GitHub REST API, using GH_TOKEN or GITHUB_TOKEN if present, and never writes token values to the report.',
          dispatchUrls: ['https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml', 'https://github.com/chefbeom/object-storage-osmu/actions/workflows/image-publish-sign-ci.yml'],
        },
        {
          order: 3,
          name: 'Collect workflow run ids with GitHub CLI',
          command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-workflow-run-id-plan.ps1 -Execute',
          reason: 'Use after workflow dispatch when gh is installed and authenticated.',
          note: 'Regenerates this plan by querying workflow_dispatch runs directly.',
          dispatchUrls: [],
        },
        {
          order: 4,
          name: 'Write artifact collection plan with browser run ids',
          command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-artifact-collection-plan.ps1 -ContainerSecurityRunId <ContainerSecurityRunId> -ImageSigningRunId <ImageSigningRunId> -ImageSigningVersion v0.1.0-rc.1 -CommitSha a0730b64636a22c38639b5f5c647f2e13792fc68',
          reason: 'Use when a browser workflow run page shows the run id but gh/run-list JSON is unavailable.',
          note: `Replace each <RunIdParameter> placeholder with either the numeric GitHub Actions run id or the full workflow run URL; artifact collection normalizes /actions/runs/<id> before regenerating the same selected-action scope. ${SECURITY_FINALIZER_DEPENDENCY_NOTE}`,
          dispatchUrls: ['https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml', 'https://github.com/chefbeom/object-storage-osmu/actions/workflows/image-publish-sign-ci.yml'],
        },
        {
          order: 5,
          name: 'Write artifact collection plan',
          command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-artifact-collection-plan.ps1 -ImageSigningVersion v0.1.0-rc.1 -CommitSha a0730b64636a22c38639b5f5c647f2e13792fc68',
          reason: 'Use after recommended run ids are available.',
          note: 'Feeds run ids into the artifact collection/import chain.',
          dispatchUrls: [],
        },
        {
          order: 6,
          name: 'Run security evidence finalizer',
          command: 'gh workflow run security-evidence-finalizer-ci.yml -f image_signing_run_id=<image-signing-run-id> -f image_signing_artifact_name=osmu-image-signing-v0.1.0-rc.1-a0730b64636a22c38639b5f5c647f2e13792fc68 -f container_security_run_id=<container-security-run-id> -f container_security_artifact_name=osmu-container-security-a0730b64636a22c38639b5f5c647f2e13792fc68 -f fail_if_not_passed=true',
          reason: 'Use after image signing and container security run ids are collected.',
          note: 'Promotes signed-image and container scan/SBOM evidence into the security finalizer artifact. Missing run id inputs: ImageSigningRunId, ContainerSecurityRunId.',
          dispatchUrls: [],
        },
      ],
      limit: 20,
      workflowCount: 1,
      readyWorkflowCount: 0,
      missingWorkflowCount: 1,
      staleWorkflowCount: 0,
      imageSigningVersion: 'v0.1.0-rc.1',
      commitSha: 'a0730b64636a22c38639b5f5c647f2e13792fc68',
      artifactCollectionPlanCommand: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-artifact-collection-plan.ps1 -ImageSigningVersion v0.1.0-rc.1 -CommitSha a0730b64636a22c38639b5f5c647f2e13792fc68',
      manualArtifactCollectionPlanCommand: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-artifact-collection-plan.ps1 -ContainerSecurityRunId <ContainerSecurityRunId> -ImageSigningRunId <ImageSigningRunId> -ImageSigningVersion v0.1.0-rc.1 -CommitSha a0730b64636a22c38639b5f5c647f2e13792fc68',
      securityEvidenceFinalizerReady: false,
      securityEvidenceFinalizerRunIdInputs: ['ImageSigningRunId', 'ContainerSecurityRunId'],
      securityEvidenceFinalizerRunIdInputHints: [
        {
          workflow: 'image-publish-sign-ci.yml',
          group: 'image-signing-source',
          actionOrders: [],
          runIdParameter: 'ImageSigningRunId',
          recommendedRunId: '',
          artifactName: 'osmu-image-signing-v0.1.0-rc.1-a0730b64636a22c38639b5f5c647f2e13792fc68',
          requiredForReadiness: false,
          readyForArtifactDownload: false,
          runsUrl: 'https://github.com/chefbeom/object-storage-osmu/actions/workflows/image-publish-sign-ci.yml',
          runListJsonPath: '.\\.osmu-run\\workflow-run-lists\\image-publish-sign-ci.yml.json',
          queryCommand: 'gh run list --workflow image-publish-sign-ci.yml --branch main --limit 20 --json databaseId,workflowName,status,conclusion,createdAt,headSha,url,displayTitle',
          gitHubApiQueryUrl: 'https://api.github.com/repos/chefbeom/object-storage-osmu/actions/workflows/image-publish-sign-ci.yml/runs?branch=main&event=workflow_dispatch&per_page=20',
          sourceSelected: false,
          supplementalForSecurityFinalizer: true,
        },
        {
          workflow: 'container-security-ci.yml',
          group: 'container-security-source',
          actionOrders: [6],
          runIdParameter: 'ContainerSecurityRunId',
          recommendedRunId: '',
          artifactName: 'osmu-container-security-a0730b64636a22c38639b5f5c647f2e13792fc68',
          requiredForReadiness: false,
          readyForArtifactDownload: false,
          runsUrl: 'https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml',
          runListJsonPath: '.\\.osmu-run\\workflow-run-lists\\container-security-ci.yml.json',
          queryCommand: 'gh run list --workflow container-security-ci.yml --branch main --limit 20 --json databaseId,workflowName,status,conclusion,createdAt,headSha,url,displayTitle',
          gitHubApiQueryUrl: 'https://api.github.com/repos/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml/runs?branch=main&event=workflow_dispatch&per_page=20',
          sourceSelected: true,
          supplementalForSecurityFinalizer: false,
        },
      ],
      securityEvidenceFinalizerMissingRunIdInputs: ['ImageSigningRunId', 'ContainerSecurityRunId'],
      securityEvidenceFinalizerDependencyNote: SECURITY_FINALIZER_DEPENDENCY_NOTE,
      securityEvidenceFinalizerCommand: 'gh workflow run security-evidence-finalizer-ci.yml -f image_signing_run_id=<image-signing-run-id> -f image_signing_artifact_name=osmu-image-signing-v0.1.0-rc.1-a0730b64636a22c38639b5f5c647f2e13792fc68 -f container_security_run_id=<container-security-run-id> -f container_security_artifact_name=osmu-container-security-a0730b64636a22c38639b5f5c647f2e13792fc68 -f fail_if_not_passed=true',
      decisionRule: 'Query workflow runs after browser dispatch completes, then feed run ids into artifact collection.',
      workflows: [
        {
          actionOrder: 6,
          workflow: 'container-security-ci.yml',
          workflowFile: '.github/workflows/container-security-ci.yml',
          runId: '',
          runStatus: '',
          runConclusion: '',
          queryCommand: 'gh run list --workflow container-security-ci.yml --branch main --limit 20 --json databaseId,workflowName,status,conclusion,createdAt,headSha,url,displayTitle',
          gitHubApiQueryUrl: 'https://api.github.com/repos/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml/runs?branch=main&event=workflow_dispatch&per_page=20',
          runListJsonFile: 'container-security-ci.yml.json',
          runListJsonPath: '.\\.osmu-run\\workflow-run-lists\\container-security-ci.yml.json',
          runListJsonExists: false,
          runListJsonNote: 'Save a run-list JSON array or object with a runs array here when collecting run ids without GitHub CLI on this machine.',
          runsUrl: 'https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml',
          missing: true,
          stale: false,
        },
      ],
    },
    operationsArtifactCollectionPlan: {
      result: 'security-source-action-required',
      sourceInvocationReport: '.osmu-run/latest-operations-evidence-plan-invocation.json',
      invocationResult: 'planned',
      sourceSummary: 'passed=82 pending=20',
      sourcePassedCount: 82,
      sourcePendingCount: 20,
      sourceTotalCount: 102,
      sourceCheckCount: 102,
      selectedActionOrders: [6],
      invocationSummary: 'selected=1 planned=1 blocked=0 executed=0 failed=0',
      artifactCount: 1,
      requiredArtifactCount: 0,
      readyArtifactCount: 0,
      missingRequiredArtifactCount: 0,
      securitySourceArtifactCount: 1,
      readySecuritySourceArtifactCount: 0,
      missingSecuritySourceArtifactCount: 1,
      securityEvidenceFinalizerReady: false,
      securityEvidenceFinalizerInputs: [
        {
          name: 'ImageSigningRunId',
          runIdParameter: 'image_signing_run_id',
          workflow: 'image-publish-sign-ci.yml',
          artifactName: 'osmu-image-signing-v0.1.0-rc.1-a0730b64636a22c38639b5f5c647f2e13792fc68',
          artifactNameParameter: 'image_signing_artifact_name',
          runId: '<image-signing-run-id>',
          ready: false,
          sourceArtifactSelected: false,
          sourceArtifactReady: false,
          requiredForSecurityFinalizer: true,
          note: 'Source artifact for security-evidence-finalizer-ci.yml.',
        },
        {
          name: 'ContainerSecurityRunId',
          runIdParameter: 'container_security_run_id',
          workflow: 'container-security-ci.yml',
          artifactName: 'osmu-container-security-a0730b64636a22c38639b5f5c647f2e13792fc68',
          artifactNameParameter: 'container_security_artifact_name',
          runId: '<container-security-run-id>',
          ready: false,
          sourceArtifactSelected: true,
          sourceArtifactReady: false,
          requiredForSecurityFinalizer: true,
          note: 'Source artifact for security-evidence-finalizer-ci.yml.',
        },
      ],
      securityEvidenceFinalizerMissingRunIdInputs: ['ImageSigningRunId', 'ContainerSecurityRunId'],
      securityEvidenceFinalizerCommand: 'gh workflow run security-evidence-finalizer-ci.yml -f image_signing_run_id=<image-signing-run-id> -f image_signing_artifact_name=osmu-image-signing-v0.1.0-rc.1-a0730b64636a22c38639b5f5c647f2e13792fc68 -f container_security_run_id=<container-security-run-id> -f container_security_artifact_name=osmu-container-security-a0730b64636a22c38639b5f5c647f2e13792fc68 -f fail_if_not_passed=true',
      operationsArtifactFinalizerCommand: '',
      dataFlowStoragePlanInputNote: '',
      dataFlowQueryRetentionBudgetInputNote: '',
      dataFlowStorageTransitionRunbookInputNote: '',
      minioBucketCorsInputNote: '',
      localImportCommand: '',
      decisionRule: 'Security evidence finalizer is not ready until image signing and container security workflow run ids are collected.',
      artifacts: [
        {
          actionOrder: 6,
          workflow: 'container-security-ci.yml',
          artifactName: 'osmu-container-security-a0730b64636a22c38639b5f5c647f2e13792fc68',
          requiredForReadiness: false,
          ready: false,
          missing: true,
          downloadCommand: 'gh run download <container-security-run-id> -n osmu-container-security-a0730b64636a22c38639b5f5c647f2e13792fc68',
        },
      ],
    },
    operationsEvidenceHandoff: {
      result: 'action-required',
      generatedAt: '2026-06-30T12:48:10.6661472+09:00',
      nextStep: {
        code: 'dispatch-ready-subset-browser',
        title: 'Open browser dispatch for ready subset',
        command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\invoke-operations-evidence-plan.ps1 -ActionOrder 6',
        reason: 'The invocation is planned and dispatch preflight only failed because GitHub CLI is unavailable; ready web dispatch URL exists for action 6.',
        note: BROWSER_READY_SUBSET_NOTE,
        dispatchUrls: ['https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml'],
      },
      currentBottleneck: {
        code: 'dispatch-ready-subset-browser',
        title: 'Open browser dispatch for ready subset',
        command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\invoke-operations-evidence-plan.ps1 -ActionOrder 6',
        reason: 'The invocation is planned and dispatch preflight only failed because GitHub CLI is unavailable; ready web dispatch URL exists for action 6.',
        note: BROWSER_READY_SUBSET_NOTE,
        dispatchUrls: ['https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml'],
      },
      stageCount: 8,
      readyStageCount: 2,
      readinessSummary: 'passed=82 pending=20',
      readinessPassedCount: 82,
      readinessPendingCount: 20,
      readinessTotalCount: 102,
      readinessCheckCount: 102,
      dispatchPreflightResult: 'action-required',
      dispatchGithubRepository: 'chefbeom/object-storage-osmu',
      requiredGitHubSecretCount: 2,
      requiredGitHubSecrets: ['KUBECONFIG_B64', 'GITHUB_TOKEN'],
      requiredGitHubSecretSummaries: [
        {
          secretName: 'KUBECONFIG_B64',
          actionCount: 1,
          actionOrders: [1],
          inputFreeBlockedActionCount: 1,
          inputFreeBlockedActionOrders: [1],
        },
        {
          secretName: 'GITHUB_TOKEN',
          actionCount: 1,
          actionOrders: [5],
          inputFreeBlockedActionCount: 0,
          inputFreeBlockedActionOrders: [],
        },
      ],
      readyDispatchTemplateCount: 1,
      blockedDispatchTemplateCount: 0,
      readyDispatchActionOrders: [6],
      blockedDispatchActionOrders: [],
      invocationSelectedActionOrders: [6],
      dispatchPreflightSelectedActionOrders: [6],
      workflowRunIdPlanActionOrders: [6],
      artifactCollectionActionOrders: [6],
      dispatchPreflightScopeMismatch: false,
      workflowRunIdPlanStale: false,
      workflowRunIdPlanScopeMismatch: false,
      workflowRunIdPlanQueryMode: 'github-api',
      workflowRunIdPlanGithubApiTokenPresent: false,
      workflowRunIdPlanGithubApiUnauthenticated: true,
      workflowRunIdPlanQueryExecuted: true,
      workflowRunIdPlanQueryExecutedCount: 1,
      workflowRunIdPlanQueryWorkflowCount: 1,
      workflowRunIdPlanQuerySucceededCount: 1,
      workflowRunIdPlanQueryErrorCount: 0,
      workflowRunIdPlanCandidateCount: 0,
      inputFreeBlockedReviewReportExists: true,
      inputFreeBlockedReviewReportResult: 'blocked',
      inputFreeBlockedReviewReportGeneratedAt: '2026-06-30T12:48:09.0000000+09:00',
      inputFreeBlockedReviewReportSelectedActionCount: 1,
      inputFreeBlockedReviewReportPlannedCount: 0,
      inputFreeBlockedReviewReportBlockedCount: 1,
      inputFreeBlockedReviewReportFailedCount: 0,
      inputFreeBlockedReviewReportExecutedCount: 0,
      inputFreeBlockedReviewReportActionOrders: [6],
      inputFreeBlockedReviewReportStale: false,
      inputFreeBlockedReviewReportScopeMismatch: false,
      operatorInputValuesProfileReportPath: '.\\.osmu-run\\latest-operations-operator-input-values-profile.json',
      operatorInputValuesProfileExists: true,
      operatorInputValuesProfileResult: 'action-required',
      operatorInputValuesProfileGeneratedAt: '2026-06-30T12:50:00+09:00',
      operatorInputValuesProfileDefaultsUsed: false,
      operatorInputValuesProfileDefaultsSkipped: true,
      operatorInputValuesProfileDefaultsSkipReason: 'handoff package identity contains self-test marker',
      operatorInputValuesProfileDefaultValueCount: 0,
      operatorInputValuesProfileFilledValueCount: 0,
      operatorInputValuesProfileBlankValueCount: 4,
      operatorInputValuesCheckResult: 'action-required',
      operatorInputValuesCheckValueCount: 4,
      operatorInputValuesCheckReadyValueCount: 0,
      operatorInputValuesCheckMissingValueCount: 4,
      operatorInputValuesCheckUnsafeValueCount: 0,
      operatorInputValuesCheckInvalidValueCount: 0,
      operatorInputValuesCheckValueReadyActionCount: 0,
      operatorInputValuesCheckNonReadyActionCount: 1,
      operatorInputValuesCheckActionSummaryCount: 1,
      operatorInputValuesCheckNonReadyActionOrders: [7],
      operatorInputValuesCheckNonReadyActionSummaries: OPERATOR_INPUT_NON_READY_ACTIONS,
      artifactCollectionStale: false,
      artifactCollectionScopeMismatch: false,
      staleReportCount: 0,
      readyDispatchWorkflows: [
        {
          actionOrder: 6,
          workflow: 'container-security-ci.yml',
          dispatchUrl: 'https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml',
        },
      ],
      blockedDispatchWorkflows: [],
      browserDispatchChecklistCount: 1,
      browserDispatchChecklist: [
        {
          actionOrder: 6,
          name: 'Container scan/SBOM evidence',
          category: 'security-hardening',
          actionType: 'security-ci',
          workflow: 'container-security-ci.yml',
          dispatchUrl: 'https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml',
          runsUrl: 'https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml',
          runIdParameter: 'ContainerSecurityRunId',
          artifactName: 'osmu-container-security-a0730b64636a22c38639b5f5c647f2e13792fc68',
          runListJsonPath: '.\\.osmu-run\\workflow-run-lists\\container-security-ci.yml.json',
          runListJsonDirectoryCommand: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-workflow-run-id-plan.ps1 -RunListJsonDirectory .\\.osmu-run\\workflow-run-lists',
          manualArtifactCollectionCommand: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-artifact-collection-plan.ps1 -ContainerSecurityRunId <ContainerSecurityRunId> -ImageSigningVersion v0.1.0-rc.1 -CommitSha a0730b64636a22c38639b5f5c647f2e13792fc68',
          securityFinalizerRunIdInputs: ['ImageSigningRunId', 'ContainerSecurityRunId'],
          securityFinalizerMissingRunIdInputs: ['ImageSigningRunId', 'ContainerSecurityRunId'],
          securityFinalizerDependencyNote: SECURITY_FINALIZER_DEPENDENCY_NOTE,
          workflowInputNames: [],
          operatorChecklist: [],
          steps: [
            'Open the workflow dispatch URL and select branch main.',
            'No workflow inputs are required for this dispatch template.',
            'Run the workflow and open the workflow run page from the runs URL.',
            'Copy the numeric run id or full workflow run URL into ContainerSecurityRunId.',
            'Regenerate artifact collection with the manual run-id command.',
            SECURITY_FINALIZER_DEPENDENCY_NOTE,
          ],
        },
      ],
      securityEvidenceFinalizerRunIdInputHintCount: 2,
      securityEvidenceFinalizerRunIdInputHints: SECURITY_FINALIZER_RUN_ID_HINTS,
      blockedActionCount: 0,
      missingWorkflowRunCount: 1,
      missingRequiredArtifactCount: 0,
      failedImportCount: 0,
      finalizerFailedCount: 0,
      finalizerGapCount: 0,
      postDispatchCommands: [
        {
          name: 'Collect workflow run ids from saved run-list JSON',
          command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-workflow-run-id-plan.ps1 -RunListJsonDirectory <run-list-json-dir>',
          note: 'Use after browser dispatch when GitHub CLI is unavailable locally. Store gh run list JSON per workflow in the directory, then let the run-id plan derive artifact commands.',
        },
        {
          name: 'Collect workflow run ids with GitHub REST API',
          command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-workflow-run-id-plan.ps1 -UseGitHubApi -GitHubRepository chefbeom/object-storage-osmu -Branch main -Limit 20 -ImageSigningVersion v0.1.0-rc.1',
          note: 'Use after browser dispatch when GitHub CLI is unavailable and the repository Actions API is readable. Uses GH_TOKEN or GITHUB_TOKEN if present and never writes token values.',
        },
        {
          name: 'Collect workflow run ids with GitHub CLI',
          command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-workflow-run-id-plan.ps1 -Execute',
          note: 'Use after browser dispatch when gh is installed and authenticated.',
        },
        {
          name: 'Regenerate artifact collection plan with browser run ids',
          command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-artifact-collection-plan.ps1 -ContainerSecurityRunId <ContainerSecurityRunId> -ImageSigningVersion v0.1.0-rc.1 -CommitSha a0730b64636a22c38639b5f5c647f2e13792fc68',
          note: 'Use when the workflow run page URL is available but gh/run-list JSON is not. Replace any <RunIdParameter> placeholders with numeric GitHub Actions run ids or full workflow run URLs before running.',
        },
        {
          name: 'Regenerate artifact collection plan after run id collection',
          command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-artifact-collection-plan.ps1 -ImageSigningVersion v0.1.0-rc.1 -CommitSha a0730b64636a22c38639b5f5c647f2e13792fc68',
          note: 'Use after one of the run-id collection commands has produced recommended run ids so artifact names, download commands, and finalizer commands stay in the same selected-action scope.',
        },
      ],
      stages: [
        { name: 'operations-readiness', result: 'pending', ready: false, command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-readiness.ps1', note: 'Production/B2B readiness gate summary.' },
        { name: 'evidence-plan', result: 'action-required', ready: true, command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-evidence-plan.ps1', note: 'Ordered remediation plan.' },
        { name: 'evidence-invocation', result: 'planned', ready: true, command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\invoke-operations-evidence-plan.ps1', note: 'Guarded workflow/local command invocation report.' },
        { name: 'dispatch-preflight', result: 'action-required', ready: false, command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-dispatch-preflight.ps1 -CheckGitHubCli', note: 'GitHub CLI is unavailable; use browser dispatch for action 6.' },
        { name: 'workflow-run-ids', result: 'query-required', ready: false, command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-workflow-run-id-plan.ps1 -UseGitHubApi -GitHubRepository chefbeom/object-storage-osmu -Branch main -Limit 20 -ImageSigningVersion v0.1.0-rc.1', note: 'GitHub workflow run id handoff. Prefer the GitHub REST API command when gh is unavailable; it uses GH_TOKEN or GITHUB_TOKEN only if present and never writes token values. Browser workflow runs URL(s): container-security-ci.yml: https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml.' },
        { name: 'artifact-collection', result: 'security-source-action-required', ready: false, command: 'gh workflow run security-evidence-finalizer-ci.yml -f image_signing_run_id=<image-signing-run-id> -f image_signing_artifact_name=osmu-image-signing-v0.1.0-rc.1-a0730b64636a22c38639b5f5c647f2e13792fc68 -f container_security_run_id=<container-security-run-id> -f container_security_artifact_name=osmu-container-security-a0730b64636a22c38639b5f5c647f2e13792fc68 -f fail_if_not_passed=true', note: 'Artifact finalizer waits for security source run ids.' },
      ],
    },
    dataFlowStoragePlan: {
      result: 'plan-ready-execute-required',
      recordedAt: '2026-06-21T09:15:00Z',
      environmentName: 'frontend-mock',
      targetCluster: 'mock-analytics',
      operatorName: 'mock-admin',
      evidenceRef: 'mock-data-flow-sizing',
      candidateStore: 'MARIADB_PARTITION',
      expectedPeakEventsPerDay: 250000,
      expectedQueryWindowDays: 180,
      targetP95QueryLatencyMs: 500,
      eventRetentionDays: 90,
      dailyRollupRetentionDays: 730,
      monthlyRollupRetentionMonths: 36,
      checkCount: 3,
      passedCount: 1,
      pendingCount: 2,
      checks: [
        {
          id: 'aggregate_no_object_keys',
          title: 'Aggregate stores exclude object keys and raw event messages',
          status: 'passed',
          detail: 'Monthly/materialized aggregate scope stays bucket/source/operation/status/time only.',
          nextAction: '',
        },
        {
          id: 'explain_or_store_evidence',
          title: 'Query plan or target-store evidence exists',
          status: 'pending',
          detail: 'MariaDB partition path needs EXPLAIN evidence.',
          nextAction: 'Attach EXPLAIN evidence before enabling partitioned/time-series storage.',
        },
        {
          id: 'mariadb_query_plan_evidence',
          title: 'MariaDB query plan evidence passed',
          status: 'pending',
          detail: 'No MariaDB query plan evidence JSON supplied.',
          nextAction: 'Run scripts/write-mariadb-query-plan-evidence.ps1 with -Execute or -ExplainInputDir until result=passed, then rerun this storage plan.',
        },
      ],
      queryPlanEvidence: {
        provided: false,
        path: '',
        parsed: false,
        formatVersion: '',
        expectedFormatVersion: 'osmu.mariadb-query-plan-evidence.v1',
        validFormatVersion: false,
        result: '',
        mode: '',
        checkCount: 0,
        passedCount: 0,
        failedCount: 0,
        failedChecks: [],
        detail: 'No MariaDB query plan evidence JSON supplied.',
      },
      scopePolicy: 'OSMU operations analytics only. This mock plan is not AWS billing parity and aggregate stores must not include object keys or raw event messages.',
    },
    storageBackendTelemetryEvidence: {
      result: 'passed',
      generatedAt: '2026-06-21T08:03:05Z',
      environmentName: 'frontend-mock',
      targetCluster: 'mock-minio',
      operatorName: 'mock-admin',
      sourceMode: 'admin-info-json-path',
      minioAlias: 'osmu-minio',
      evidenceRef: 'mock-mc-admin-info',
      adminInfoJsonSha256: 'mocksha256',
      rawAdminInfoStored: false,
      poolCount: 1,
      serverCount: 2,
      onlineServerCount: 2,
      offlineServerCount: 0,
      driveCount: 4,
      totalBytes: 4398046511104,
      usedBytes: 927712935936,
      freeBytes: 3470333575168,
      capacityKnown: true,
      failureCount: 0,
      plannedCount: 0,
      decisionRule: 'Storage backend telemetry evidence passes when target MinIO pool/node summaries are present.',
      scopePolicy: 'This mock storage telemetry summary excludes raw admin output and credentials.',
    },
    operationsReadinessConvergence: {
      result: 'action-required',
      generatedAt: '2026-06-30T12:48:11.1058503+09:00',
      handoffReportPath: '.osmu-run/latest-operations-evidence-handoff.json',
      readinessReportPath: '.osmu-run/latest-operations-readiness.json',
      operationsReadinessFinalizeReportPath: '.osmu-run/latest-operations-readiness-finalize.json',
      handoffExists: true,
      handoffResult: 'action-required',
      readinessExists: true,
      readinessResult: 'pending',
      readinessSummary: 'passed=82 pending=20',
      readinessPassedCount: 82,
      readinessPendingCount: 20,
      readinessTotalCount: 102,
      readinessCheckCount: 102,
      finalizerExists: false,
      finalizerResult: '',
      finalizerReadinessResult: '',
      finalizerFailedCount: 0,
      finalizerGapCount: 0,
      stageCount: 8,
      readyStageCount: 2,
      blockedActionCount: 0,
      handoffRequiredGitHubSecretCount: 2,
      handoffRequiredGitHubSecrets: ['KUBECONFIG_B64', 'GITHUB_TOKEN'],
      handoffRequiredGitHubSecretSummaries: [
        {
          secretName: 'KUBECONFIG_B64',
          actionCount: 1,
          actionOrders: [1],
          inputFreeBlockedActionCount: 1,
          inputFreeBlockedActionOrders: [1],
        },
      ],
      handoffWorkflowRunIdPlanQueryMode: 'github-api',
      handoffWorkflowRunIdPlanGithubApiTokenPresent: false,
      handoffWorkflowRunIdPlanGithubApiUnauthenticated: true,
      handoffWorkflowRunIdPlanQueryExecuted: true,
      handoffWorkflowRunIdPlanQueryExecutedCount: 1,
      handoffWorkflowRunIdPlanQueryWorkflowCount: 1,
      handoffWorkflowRunIdPlanQuerySucceededCount: 1,
      handoffWorkflowRunIdPlanQueryErrorCount: 0,
      handoffWorkflowRunIdPlanCandidateCount: 0,
      handoffInputFreeBlockedReviewReportExists: true,
      handoffInputFreeBlockedReviewReportResult: 'blocked',
      handoffInputFreeBlockedReviewReportGeneratedAt: '2026-06-30T12:48:09.0000000+09:00',
      handoffInputFreeBlockedReviewReportSelectedActionCount: 1,
      handoffInputFreeBlockedReviewReportPlannedCount: 0,
      handoffInputFreeBlockedReviewReportBlockedCount: 1,
      handoffInputFreeBlockedReviewReportFailedCount: 0,
      handoffInputFreeBlockedReviewReportExecutedCount: 0,
      handoffInputFreeBlockedReviewReportActionOrders: [6],
      handoffInputFreeBlockedReviewReportStale: false,
      handoffInputFreeBlockedReviewReportScopeMismatch: false,
      handoffOperatorInputValuesProfileReportPath: '.\\.osmu-run\\latest-operations-operator-input-values-profile.json',
      handoffOperatorInputValuesProfileExists: true,
      handoffOperatorInputValuesProfileResult: 'action-required',
      handoffOperatorInputValuesProfileGeneratedAt: '2026-06-30T12:50:00+09:00',
      handoffOperatorInputValuesProfileDefaultsUsed: false,
      handoffOperatorInputValuesProfileDefaultsSkipped: true,
      handoffOperatorInputValuesProfileDefaultsSkipReason: 'handoff package identity contains self-test marker',
      handoffOperatorInputValuesProfileDefaultValueCount: 0,
      handoffOperatorInputValuesProfileFilledValueCount: 0,
      handoffOperatorInputValuesProfileBlankValueCount: 4,
      handoffOperatorInputValuesCheckResult: 'action-required',
      handoffOperatorInputValuesCheckValueCount: 4,
      handoffOperatorInputValuesCheckReadyValueCount: 0,
      handoffOperatorInputValuesCheckMissingValueCount: 4,
      handoffOperatorInputValuesCheckUnsafeValueCount: 0,
      handoffOperatorInputValuesCheckInvalidValueCount: 0,
      handoffOperatorInputValuesCheckValueReadyActionCount: 0,
      handoffOperatorInputValuesCheckNonReadyActionCount: 1,
      handoffOperatorInputValuesCheckActionSummaryCount: 1,
      handoffOperatorInputValuesCheckNonReadyActionOrders: [7],
      handoffOperatorInputValuesCheckNonReadyActionSummaries: OPERATOR_INPUT_NON_READY_ACTIONS,
      missingWorkflowRunCount: 1,
      missingRequiredArtifactCount: 0,
      failedImportCount: 0,
      currentBottleneck: {
        code: 'dispatch-ready-subset-browser',
        title: 'Open browser dispatch for ready subset',
        reason: 'The invocation is planned and dispatch preflight only failed because GitHub CLI is unavailable; ready web dispatch URL exists for action 6.',
        command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\invoke-operations-evidence-plan.ps1 -ActionOrder 6',
        note: BROWSER_READY_SUBSET_CONVERGENCE_NOTE,
        dispatchUrls: ['https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml'],
      },
      handoffBrowserDispatchDependencyNotes: [SECURITY_FINALIZER_DEPENDENCY_NOTE],
      handoffSecurityEvidenceFinalizerRunIdInputHintCount: 2,
      handoffSecurityEvidenceFinalizerRunIdInputHints: SECURITY_FINALIZER_RUN_ID_HINTS,

      handoffPostDispatchCommands: [
        {
          name: 'Collect workflow run ids from saved run-list JSON',
          command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-workflow-run-id-plan.ps1 -RunListJsonDirectory <run-list-json-dir>',
          note: 'Use after browser dispatch when GitHub CLI is unavailable locally. Store gh run list JSON per workflow in the directory, then let the run-id plan derive artifact commands.',
        },
        {
          name: 'Collect workflow run ids with GitHub REST API',
          command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-workflow-run-id-plan.ps1 -UseGitHubApi -GitHubRepository chefbeom/object-storage-osmu -Branch main -Limit 20 -ImageSigningVersion v0.1.0-rc.1',
          note: 'Use after browser dispatch when GitHub CLI is unavailable and the repository Actions API is readable. Uses GH_TOKEN or GITHUB_TOKEN if present and never writes token values.',
        },
        {
          name: 'Collect workflow run ids with GitHub CLI',
          command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-workflow-run-id-plan.ps1 -Execute',
          note: 'Use after browser dispatch when gh is installed and authenticated.',
        },
        {
          name: 'Regenerate artifact collection plan with browser run ids',
          command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-artifact-collection-plan.ps1 -ContainerSecurityRunId <ContainerSecurityRunId> -ImageSigningVersion v0.1.0-rc.1 -CommitSha a0730b64636a22c38639b5f5c647f2e13792fc68',
          note: 'Use when the workflow run page URL is available but gh/run-list JSON is not. Replace any <RunIdParameter> placeholders with numeric GitHub Actions run ids or full workflow run URLs before running.',
        },
        {
          name: 'Regenerate artifact collection plan after run id collection',
          command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-artifact-collection-plan.ps1 -ImageSigningVersion v0.1.0-rc.1 -CommitSha a0730b64636a22c38639b5f5c647f2e13792fc68',
          note: 'Use after one of the run-id collection commands has produced recommended run ids so artifact names, download commands, and finalizer commands stay in the same selected-action scope.',
        },
      ],
      recommendedCommands: [
        {
          order: 1,
          name: 'Open browser dispatch for ready subset',
          command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\invoke-operations-evidence-plan.ps1 -ActionOrder 6',
          reason: 'The invocation is planned and dispatch preflight only failed because GitHub CLI is unavailable; ready web dispatch URL exists for action 6.',
          note: BROWSER_READY_SUBSET_CONVERGENCE_NOTE,
          dispatchUrls: ['https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml'],
        },
        {
          order: 2,
          name: 'Review workflow-run-ids',
          command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\write-operations-workflow-run-id-plan.ps1 -UseGitHubApi -GitHubRepository chefbeom/object-storage-osmu -Branch main -Limit 20 -ImageSigningVersion v0.1.0-rc.1',
          reason: 'GitHub workflow run id handoff. Prefer the GitHub REST API command when gh is unavailable; browser workflow runs URL(s): container-security-ci.yml: https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml.',
          note: '',
        },
        {
          order: 3,
          name: 'Review artifact-collection',
          command: 'gh workflow run security-evidence-finalizer-ci.yml -f image_signing_run_id=<image-signing-run-id> -f image_signing_artifact_name=osmu-image-signing-v0.1.0-rc.1-a0730b64636a22c38639b5f5c647f2e13792fc68 -f container_security_run_id=<container-security-run-id> -f container_security_artifact_name=osmu-container-security-a0730b64636a22c38639b5f5c647f2e13792fc68 -f fail_if_not_passed=true',
          reason: 'Run the security evidence finalizer once source run ids and artifacts exist.',
          note: '',
        },
      ],
      handoffStale: false,
      handoffTimestamp: '2026-06-30T12:48:10.6661472+09:00',
      handoffTimestampSource: 'generatedAt',
      readinessTimestamp: '2026-06-30T12:48:07.4142068+09:00',
      readinessTimestampSource: 'generatedAt',
      kubernetesOperationsReportSyncReportPath: '.osmu-run/latest-kubernetes-operations-report-sync.json',
      kubernetesReportSyncExists: true,
      kubernetesReportSyncResult: 'planned',
      kubernetesReportSyncStale: false,
      kubernetesReportSyncTimestamp: '2026-06-16T09:33:30.1080022+09:00',
      kubernetesReportSyncTimestampSource: 'generatedAt',
      kubernetesReportSyncFreshnessReason: 'Kubernetes operations report sync evidence is older than the latest handoff/readiness/finalizer input.',
      kubernetesReportSyncFailedCount: 0,
      kubernetesReportSyncFailedCountValid: true,
      kubernetesReportSyncFailedCountRaw: '0',
      kubernetesReportSyncConfigMapName: 'osmu-operations-reports',
      kubernetesReportSyncConfigMapKey: 'latest-operations-readiness-convergence.json',
      kubernetesReportSyncSourceReportResult: 'action-required',
      kubernetesReportSyncWorkflowCommand: 'gh workflow run kubernetes-operations-report-sync-ci.yml -f namespace=osmu -f report_path=.osmu-run/latest-operations-readiness-convergence.json -f run_live=true -f apply=false -f data_flow_storage_plan_json_base64=<base64-latest-data-flow-storage-plan-json> -f data_flow_query_retention_budget_json_base64=<base64-latest-data-flow-query-retention-budget-json> -f data_flow_storage_transition_runbook_json_base64=<base64-latest-data-flow-storage-transition-runbook-json>',
      kubernetesReportSyncWorkflowNote: 'Latest plan-mode sync evidence is fresh against the convergence report; production readiness still requires applied target Kubernetes operations report sync evidence. Include optional data_flow_storage_plan_json_base64, data_flow_query_retention_budget_json_base64, and data_flow_storage_transition_runbook_json_base64 only for passed sanitized target data-flow evidence.',
      kubernetesReportSyncReady: false,
      decisionRule: 'Operations readiness convergence is ready only when handoff, readiness finalizer, workflow artifacts, and Kubernetes report sync are all current and ready.',
      safetyPolicy: 'This mock report does not execute kubectl, gh, workflow dispatch, finalizer, or ConfigMap sync commands; it only mirrors the current local evidence chain.',
    },    generatedAt: new Date().toISOString(),
  }
}


export function shareAnalytics() {
  return {
    activeLinks: 0,
    expiredLinks: 0,
    revokedLinks: 0,
    limitReachedLinks: 0,
    passwordProtectedLinks: 0,
    ipRestrictedLinks: 0,
    totalDownloads: 0,
    recentLinks: [],
  }
}


export function tryHandleDashboardRoute(request, response, path, url) {
  if (request.method === 'GET' && path === '/admin/dashboard/summary') {
    sendJson(response, 200, apiData(dashboardSummary()))
    return true
  }
  if (request.method === 'GET' && path === '/admin/dashboard/readiness') {
    sendJson(response, 200, apiData(readinessSummary()))
    return true
  }
  if (request.method === 'GET' && path === '/admin/storage/backend-status') {
    sendJson(response, 200, apiData(storageBackendStatus()))
    return true
  }
  if (request.method === 'GET' && path === '/admin/monitoring/data-flow') {
    sendJson(response, 200, apiData(dataFlowSummary(dataFlowFilters(url))))
    return true
  }
  if (request.method === 'GET' && path === '/admin/monitoring/data-flow/daily-rollup') {
    sendJson(response, 200, apiData(dataFlowDailyRollup(dataFlowFilters(url))))
    return true
  }
  if (request.method === 'POST' && path === '/admin/monitoring/data-flow/daily-rollup/materialize') {
    sendJson(response, 200, apiData(materializeDataFlowDailyRollup(dataFlowFilters(url))))
    return true
  }
  if (request.method === 'GET' && path === '/admin/monitoring/data-flow/daily-rollup/materialized') {
    sendJson(response, 200, apiData(materializedDataFlowDailyRollup(dataFlowFilters(url))))
    return true
  }
  if (request.method === 'GET' && path === '/admin/monitoring/data-flow/daily-rollup/materialized/export.csv') {
    sendCsv(response, 'osmu-data-flow-daily-rollup-materialized.csv', materializedDataFlowDailyRollupCsv(dataFlowFilters(url)))
    return true
  }
  if (request.method === 'GET' && path === '/admin/monitoring/data-flow/daily-rollup/export.csv') {
    sendCsv(response, 'osmu-data-flow-daily-rollup.csv', dataFlowDailyRollupCsv(dataFlowFilters(url)))
    return true
  }
  if (request.method === 'GET' && path === '/admin/monitoring/data-flow/monthly-rollup') {
    const filters = dataFlowFilters(url)
    sendJson(response, 200, apiData(filters.materialized ? materializedDataFlowMonthlyRollup(filters) : dataFlowMonthlyRollup(filters)))
    return true
  }
  if (request.method === 'POST' && path === '/admin/monitoring/data-flow/monthly-rollup/materialize') {
    sendJson(response, 200, apiData(materializeDataFlowMonthlyRollup(dataFlowFilters(url))))
    return true
  }
  if (request.method === 'GET' && path === '/admin/monitoring/data-flow/monthly-rollup/materialized') {
    sendJson(response, 200, apiData(storedDataFlowMonthlyRollup(dataFlowFilters(url))))
    return true
  }
  if (request.method === 'GET' && path === '/admin/monitoring/data-flow/monthly-rollup/materialized/export.csv') {
    sendCsv(response, 'osmu-data-flow-monthly-rollup-materialized.csv', storedDataFlowMonthlyRollupCsv(dataFlowFilters(url)))
    return true
  }
  if (request.method === 'GET' && path === '/admin/monitoring/data-flow/monthly-rollup/export.csv') {
    sendCsv(response, 'osmu-data-flow-monthly-rollup.csv', dataFlowMonthlyRollupCsv(dataFlowFilters(url)))
    return true
  }
  if (request.method === 'GET' && path === '/admin/monitoring/data-flow/storage-status') {
    sendJson(response, 200, apiData(dataFlowStorageStatus()))
    return true
  }
  if (request.method === 'GET' && path === '/admin/monitoring/data-flow/retention/status') {
    sendJson(response, 200, apiData(dataFlowRetentionStatus()))
    return true
  }
  if (request.method === 'POST' && path === '/admin/monitoring/data-flow/retention/run') {
    const run = dataFlowRetentionRun(url)
    if (run.error) {
      sendJson(response, 400, { error: run.error })
      return true
    }
    sendJson(response, 200, apiData(run))
    return true
  }
  if (request.method === 'GET' && path === '/admin/monitoring/data-flow/export.csv') {
    sendCsv(response, 'osmu-data-flow.csv', dataFlowCsv(dataFlowFilters(url)))
    return true
  }
  if (path.startsWith('/dashboard/layout')) {
    handleDashboardLayout(request, response, path)
    return true
  }
  return false
}
