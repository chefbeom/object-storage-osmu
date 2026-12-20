import { request } from './client.js'

export function getDashboardSummary() {
  return request('/admin/dashboard/summary')
}

export function getDashboardReadiness() {
  return request('/admin/dashboard/readiness')
}

export function getEnterpriseAuthPlan() {
  return request('/admin/security/enterprise-auth-plan')
}

export function previewEnterpriseAuthClaims(claims) {
  return request('/admin/security/enterprise-auth/claim-preview', {
    method: 'POST',
    body: { claims },
  })
}

export function provisionEnterpriseAuthUser(payload) {
  return request('/admin/security/enterprise-auth/jit-provision', {
    method: 'POST',
    body: payload,
  })
}

export function getDashboardLayout(scope = 'main') {
  return request(`/dashboard/layout?scope=${encodeURIComponent(scope)}`)
}

export function getDashboardLayoutPresets() {
  return request('/dashboard/layout/presets')
}

export function getDashboardWidgetCatalog() {
  return request('/dashboard/layout/widgets')
}

export function getDashboardLayoutDefaults() {
  return request('/dashboard/layout/defaults')
}

export function saveDashboardLayoutDefault(payload) {
  return request('/dashboard/layout/defaults', {
    method: 'PUT',
    body: payload,
  })
}

export function deleteDashboardLayoutDefault(targetType, targetId) {
  return request(`/dashboard/layout/defaults/${encodeURIComponent(targetType)}/${encodeURIComponent(targetId)}`, {
    method: 'DELETE',
  })
}

export function createDashboardLayoutPreset(payload) {
  return request('/dashboard/layout/presets', {
    method: 'POST',
    body: payload,
  })
}

export function updateDashboardLayoutPreset(presetId, payload) {
  return request(`/dashboard/layout/presets/${encodeURIComponent(presetId)}`, {
    method: 'PATCH',
    body: payload,
  })
}

export function exportDashboardLayoutPreset(presetId) {
  return request(`/dashboard/layout/presets/${encodeURIComponent(presetId)}/export`)
}

export function exportDashboardLayoutPresetBundle() {
  return request('/dashboard/layout/preset-bundle/export')
}

export function importDashboardLayoutPreset(payload) {
  return request('/dashboard/layout/presets/import', {
    method: 'POST',
    body: payload,
  })
}

export function importDashboardLayoutPresetBundle(payload) {
  return request('/dashboard/layout/preset-bundle/import', {
    method: 'POST',
    body: payload,
  })
}

export function saveDashboardLayout(widgets, scope = 'main', sections = [], schemaVersion = 'osmu.dashboard-layout.v1') {
  return request(`/dashboard/layout?scope=${encodeURIComponent(scope)}`, {
    method: 'PUT',
    body: { widgets, sections, schemaVersion },
  })
}

export function applyDashboardLayoutPreset(presetId, scope = 'main') {
  return request(`/dashboard/layout/presets/${encodeURIComponent(presetId)}?scope=${encodeURIComponent(scope)}`, {
    method: 'PUT',
  })
}

export function deleteDashboardLayoutPreset(presetId) {
  return request(`/dashboard/layout/presets/${encodeURIComponent(presetId)}`, {
    method: 'DELETE',
  })
}

export function deleteDashboardLayout(scope = 'main') {
  return request(`/dashboard/layout?scope=${encodeURIComponent(scope)}`, {
    method: 'DELETE',
  })
}
