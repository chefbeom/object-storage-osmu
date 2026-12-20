import { buildQuery, download, request } from './client.js'

function dataFlowFilterParams(filters = {}, extra = {}) {
  return {
    bucketName: filters.bucketName,
    actorId: filters.actorId,
    source: filters.source,
    operation: filters.operation,
    status: filters.status,
    from: filters.from,
    to: filters.to,
    ...extra,
    limit: filters.limit,
  }
}

export function getDataFlowMonitoring(filters = {}) {
  return request(`/admin/monitoring/data-flow${buildQuery(dataFlowFilterParams(filters))}`)
}

export function getDataFlowDailyRollup(filters = {}) {
  return request(`/admin/monitoring/data-flow/daily-rollup${buildQuery(dataFlowFilterParams(filters, { days: filters.days }))}`)
}

export function materializeDataFlowDailyRollup(filters = {}) {
  return request(`/admin/monitoring/data-flow/daily-rollup/materialize${buildQuery(dataFlowFilterParams(filters, { days: filters.days }))}`, {
    method: 'POST',
  })
}

export function getMaterializedDataFlowDailyRollup(filters = {}) {
  return request(`/admin/monitoring/data-flow/daily-rollup/materialized${buildQuery(dataFlowFilterParams(filters, { days: filters.days }))}`)
}

export function getDataFlowMonthlyRollup(filters = {}) {
  return request(`/admin/monitoring/data-flow/monthly-rollup${buildQuery(dataFlowFilterParams(filters, {
    months: filters.months,
    materialized: filters.materialized,
  }))}`)
}

export function materializeDataFlowMonthlyRollup(filters = {}) {
  return request(`/admin/monitoring/data-flow/monthly-rollup/materialize${buildQuery(dataFlowFilterParams(filters, { months: filters.months }))}`, {
    method: 'POST',
  })
}

export function getMaterializedDataFlowMonthlyRollup(filters = {}) {
  return request(`/admin/monitoring/data-flow/monthly-rollup/materialized${buildQuery(dataFlowFilterParams(filters, { months: filters.months }))}`)
}

export function getDataFlowStorageStatus() {
  return request('/admin/monitoring/data-flow/storage-status')
}

export function getDataFlowRetentionStatus() {
  return request('/admin/monitoring/data-flow/retention/status')
}

export function runDataFlowRetention(options = {}) {
  const query = buildQuery({
    includeEvents: options.includeEvents,
    includeDailyRollups: options.includeDailyRollups,
    includeMonthlyRollups: options.includeMonthlyRollups,
  })
  return request(`/admin/monitoring/data-flow/retention/run${query}`, { method: 'POST' })
}

export function downloadDataFlowMonitoringCsv(filters = {}) {
  return download(`/admin/monitoring/data-flow/export.csv${buildQuery(dataFlowFilterParams(filters))}`)
}

export function downloadDataFlowDailyRollupCsv(filters = {}) {
  return download(`/admin/monitoring/data-flow/daily-rollup/export.csv${buildQuery(dataFlowFilterParams(filters, { days: filters.days }))}`)
}

export function downloadMaterializedDataFlowDailyRollupCsv(filters = {}) {
  return download(`/admin/monitoring/data-flow/daily-rollup/materialized/export.csv${buildQuery(dataFlowFilterParams(filters, { days: filters.days }))}`)
}

export function downloadDataFlowMonthlyRollupCsv(filters = {}) {
  return download(`/admin/monitoring/data-flow/monthly-rollup/export.csv${buildQuery(dataFlowFilterParams(filters, {
    months: filters.months,
    materialized: filters.materialized,
  }))}`)
}

export function downloadMaterializedDataFlowMonthlyRollupCsv(filters = {}) {
  return download(`/admin/monitoring/data-flow/monthly-rollup/materialized/export.csv${buildQuery(dataFlowFilterParams(filters, { months: filters.months }))}`)
}
