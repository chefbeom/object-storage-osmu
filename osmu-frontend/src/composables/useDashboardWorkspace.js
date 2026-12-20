import { computed, reactive, ref } from 'vue'
import {
  applyDashboardLayoutPreset,
  createDashboardLayoutPreset,
  deleteDashboardLayout,
  deleteDashboardLayoutDefault,
  deleteDashboardLayoutPreset,
  downloadDataFlowDailyRollupCsv,
  downloadDataFlowMonitoringCsv,
  downloadDataFlowMonthlyRollupCsv,
  downloadMaterializedDataFlowDailyRollupCsv,
  downloadMaterializedDataFlowMonthlyRollupCsv,
  exportDashboardLayoutPreset,
  exportDashboardLayoutPresetBundle,
  getBackupStatus,
  getDashboardLayout,
  getDashboardLayoutDefaults,
  getDashboardLayoutPresets,
  getDashboardSummary,
  getDashboardWidgetCatalog,
  getDataFlowDailyRollup,
  getDataFlowMonitoring,
  getDataFlowMonthlyRollup,
  getDataFlowRetentionStatus,
  getDataFlowStorageStatus,
  getDatabaseHealth,
  getHealth,
  getMaterializedDataFlowDailyRollup,
  getMaterializedDataFlowMonthlyRollup,
  getStorageBackendStatus,
  getStorageHealth,
  getUsage,
  importDashboardLayoutPreset,
  importDashboardLayoutPresetBundle,
  materializeDataFlowDailyRollup,
  materializeDataFlowMonthlyRollup,
  runDataFlowRetention,
  saveDashboardLayout,
  saveDashboardLayoutDefault,
  updateDashboardLayoutPreset,
} from '../services/api.js'
import { formatCount } from '../utils/formatters.js'
import {
  DASHBOARD_LAYOUT_SCHEMA_VERSION,
  DASHBOARD_SECTION_STORAGE_KEY,
  defaultDashboardWidgetCatalog,
  DASHBOARD_WIDGET_STORAGE_KEY,
  createDefaultDashboardReadiness,
  dashboardLayoutDefaultRoleOptions,
  dashboardWidgetRefreshIntervalLabels,
  dashboardWidgetRefreshIntervalMs,
  dashboardWidgetRefreshIntervals,
  dashboardWidgetSections,
  dashboardWidgetSizeLabels,
  dashboardWidgetSizes,
  dashboardWidgetToneLabels,
  dashboardWidgetTones,
  defaultDashboardSections,
  defaultDashboardWidgetConfigOptions,
  defaultDashboardWidgets,
  defaultDataFlowDailyRollup,
  defaultDataFlowMonthlyRollup,
  defaultDataFlowRetention,
  defaultDataFlowStorageStatus,
  defaultStorageBackendStatus,
  navigationItems,
} from '../utils/dashboardDefaults.js'
import { useI18n } from '../utils/i18n.js'

export function useDashboardWorkspace(ctx) {
  const { t } = useI18n()
  const dashboardWidgetCatalog = ref([...defaultDashboardWidgetCatalog])


  const health = reactive({
    backend: 'DOWN',
    storage: 'DOWN',
    database: 'DOWN',
    accessKeyProvisioner: 'UNKNOWN',
    metadataEngine: '-',
    storageEngine: '-',
  })

  const usage = reactive({ totalQuotaBytes: 0, usedBytes: 0, remainingBytes: 0, bucketCount: 0, objectCount: 0 })

  const storageBackendStatus = reactive(defaultStorageBackendStatus())

  const backupStatus = reactive({
    status: 'UNKNOWN',
    metadataStore: '-',
    objectStore: '-',
    databaseHealthy: false,
    storageHealthy: false,
    rpoTarget: '-',
    rtoTarget: '-',
    runbookAvailable: false,
    restoreDrillExecuted: false,
    lastBackupAt: '',
    lastRestoreDrillAt: '',
    latestRestoreDrillEvidence: null,
    pendingGates: [],
  })

  const dashboardReadiness = reactive(createDefaultDashboardReadiness())

  const dashboardReadinessInitialState = JSON.stringify(dashboardReadiness)

  const dataFlowRetention = reactive(defaultDataFlowRetention())

  const dataFlowStorageStatus = reactive(defaultDataFlowStorageStatus())

  const dashboardQuota = reactive({
    policyCount: 0,
    warningPolicyCount: 0,
    exhaustedPolicyCount: 0,
    totalQuotaBytes: 0,
    totalUsedBytes: 0,
    totalRemainingBytes: 0,
    topPolicies: [],
  })

  const dataFlowFilter = reactive({ from: '', to: '', bucketName: '', actorId: '', source: '', operation: '', status: '', limit: 50, months: 12, monthlyMaterialized: false })

  const dataFlowMonitoring = reactive({
    traffic: {
      uploadedBytes: 0,
      downloadedBytes: 0,
      copiedBytes: 0,
      totalBytes: 0,
      ingressBytes: 0,
      egressBytes: 0,
      internalBytes: 0,
    },
    operations: {
      uploadCount: 0,
      downloadCount: 0,
      copyCount: 0,
      listCount: 0,
      deleteCount: 0,
      cancelCount: 0,
      failureCount: 0,
      totalCount: 0,
    },
    topBuckets: [],
    trendPoints: [],
    recentEvents: [],
    dailyRollup: defaultDataFlowDailyRollup(),
    monthlyRollup: defaultDataFlowMonthlyRollup(),
    generatedAt: '',
  })

  const dashboardLayoutSync = reactive({ source: 'LOCAL', updatedAt: '', pending: false })

  const dashboardLoadState = reactive({ loading: false, error: '' })

  const dashboardWidgets = ref(loadDashboardWidgets())

  const dashboardSections = ref(loadDashboardSections())

  const dashboardWidgetToAdd = ref('')

  const dashboardEditMode = ref(false)

  const dashboardLayoutPresets = ref([])

  const dashboardLayoutPresetToApply = ref('')

  const dashboardLayoutPresetForm = reactive({ name: '', description: '' })

  const dashboardLayoutDefaults = ref([])

  const dashboardLayoutDefaultForm = reactive({ targetType: 'ROLE', targetId: 'USER', presetId: '' })

  const dashboardWidgetDragIndex = ref(-1)

  const dashboardWidgetDropIndex = ref(-1)

  const readinessCategoryFilter = ref('ALL')

  const readinessSeverityFilter = ref('ALL')


  const statusItems = computed(() => [
    { label: 'Backend', value: health.backend },
    { label: 'Storage', value: health.storage },
    { label: 'Database', value: health.database },
  ])

  const dashboardWidgetCatalogForRole = computed(() => dashboardWidgetCatalogForCurrentRole())

  const visibleDashboardWidgets = computed(() => {
    const roleVisibleIds = new Set(dashboardWidgetCatalogForRole.value.map((item) => item.id))
    return dashboardWidgets.value.filter((widget) => widget.enabled && roleVisibleIds.has(widget.id))
  })

  const dashboardAutoRefreshIntervalMs = computed(() => {
    if (!ctx.shell.isLoggedIn.value || ctx.shell.activePage.value !== 'dashboard') return 0
    const intervals = visibleDashboardWidgets.value
      .map((widget) => dashboardWidgetRefreshIntervalMs[dashboardWidgetRefreshInterval(widget)] || 0)
      .filter((interval) => interval > 0)
    return intervals.length > 0 ? Math.min(...intervals) : 0
  })

  const dashboardLayoutSyncLabel = computed(() => {
    if (!ctx.shell.isLoggedIn.value) return '이 브라우저에 저장'
    if (dashboardLayoutSync.pending) return '서버 저장 중'
    if (dashboardLayoutSync.source === 'SAVED') return '서버 저장됨'
    if (dashboardLayoutSync.source === 'DEFAULT_PRESET') return '관리자 기본 preset'
    if (dashboardLayoutSync.source === 'DEFAULT') return '기본 구성'
    return '서버 동기화 대기'
  })

  const availableDashboardWidgetOptions = computed(() => {
    const selected = new Set(dashboardWidgets.value.map((widget) => widget.id))
    return dashboardWidgetCatalogForRole.value.filter((widget) => !selected.has(widget.id))
  })

  const selectedDashboardLayoutPreset = computed(() => dashboardLayoutPresets.value.find((preset) => preset.id === dashboardLayoutPresetToApply.value))

  const canDeleteDashboardLayoutPreset = computed(() => ctx.shell.isAdmin.value && Boolean(selectedDashboardLayoutPreset.value?.custom))

  const canUpdateDashboardLayoutPreset = computed(() => canDeleteDashboardLayoutPreset.value)

  const canExportDashboardLayoutPreset = computed(() => Boolean(selectedDashboardLayoutPreset.value))

  const dashboardLayoutDefaultTargetOptions = computed(() => {
    if (dashboardLayoutDefaultForm.targetType === 'ORGANIZATION') {
      return ctx.adminOps.organizations.value.map((organization) => ({ id: String(organization.id), label: `${organization.name} (#${organization.id})` }))
    }
    return dashboardLayoutDefaultRoleOptions
  })

  const usagePercent = computed(() => {
    if (!usage.totalQuotaBytes) return 0
    return Math.min(100, Math.round((Number(usage.usedBytes || 0) / Number(usage.totalQuotaBytes)) * 100))
  })

  const runtimeReadinessLabel = computed(() => {
    const metadataEngine = String(health.metadataEngine || '').toLowerCase()
    const storageEngine = String(health.storageEngine || '').toLowerCase()
    if (metadataEngine.includes('maria') && storageEngine.includes('minio')) {
      return 'MariaDB + MinIO'
    }
    if (metadataEngine.includes('memory') || storageEngine.includes('memory')) {
      return 'Local demo runtime'
    }
    return `${health.metadataEngine || '-'} + ${health.storageEngine || '-'}`
  })

  const readinessCategoryOptions = computed(() => [
    {
      category: 'ALL',
      totalCount: dashboardReadiness.items.length,
      blockerCount: dashboardReadiness.blockerCount,
      warningCount: dashboardReadiness.warningCount,
    },
    ...dashboardReadiness.categorySummaries,
  ])

  const readinessSeverityOptions = computed(() => [
    {
      severity: 'ALL',
      totalCount: dashboardReadiness.items.length,
    },
    ...dashboardReadiness.severitySummaries,
  ])

  const visibleReadinessItems = computed(() => {
    return dashboardReadiness.items.filter((item) => {
      const categoryMatches = readinessCategoryFilter.value === 'ALL'
        || (item.category || 'GENERAL') === readinessCategoryFilter.value
      const severityMatches = readinessSeverityFilter.value === 'ALL'
        || (item.severity || 'UNKNOWN') === readinessSeverityFilter.value
      return categoryMatches && severityMatches
    })
  })

  function loadDashboardWidgets() {
    if (typeof window === 'undefined') return [...defaultDashboardWidgets]
    try {
      const parsed = JSON.parse(window.localStorage.getItem(DASHBOARD_WIDGET_STORAGE_KEY) || '[]')
      return sanitizeDashboardWidgets(parsed)
    } catch {
      return [...defaultDashboardWidgets]
    }
  }


  function loadDashboardSections() {
    if (typeof window === 'undefined') return [...defaultDashboardSections]
    try {
      const parsed = JSON.parse(window.localStorage.getItem(DASHBOARD_SECTION_STORAGE_KEY) || '[]')
      return sanitizeDashboardSections(parsed)
    } catch {
      return [...defaultDashboardSections]
    }
  }


  function sanitizeDashboardWidgets(widgets, fallback = defaultDashboardWidgets) {
    const validIds = new Set(dashboardWidgetCatalogForCurrentRole().map((widget) => widget.id))
    const roleFallback = fallback.filter((widget) => validIds.has(widget.id))
    if (!Array.isArray(widgets)) return [...roleFallback]
    const seen = new Set()
    const sanitized = widgets
      .filter((widget) => widget?.id && validIds.has(widget.id) && !seen.has(widget.id) && seen.add(widget.id))
      .map((widget) => ({
        id: widget.id,
        enabled: widget.enabled !== false,
        size: normalizeDashboardWidgetSize(widget.size),
        section: normalizeDashboardWidgetSection(widget.section),
        options: sanitizeDashboardWidgetOptions(widget.options),
      }))
    return sanitized.length > 0 ? sanitized : [...roleFallback]
  }


  function dashboardWidgetCatalogForCurrentRole() {
    const role = ctx.shell.session.user?.role
    return dashboardWidgetCatalog.value.filter((widget) => dashboardWidgetAllowedRoles(widget).includes(role))
  }


  function sanitizeDashboardSections(sections, fallback = defaultDashboardSections) {
    const byId = new Map(fallback.map((section) => [section.id, { id: section.id, collapsed: section.collapsed === true }]))
    if (Array.isArray(sections)) {
      for (const section of sections) {
        const id = section?.id
        if (!dashboardWidgetSections.some((item) => item.id === id)) continue
        byId.set(id, { id, collapsed: section.collapsed === true })
      }
    }
    return dashboardWidgetSections
      .map((section) => byId.get(section.id))
      .filter(Boolean)
  }


  function sanitizeDashboardWidgetCatalog(items) {
    if (!Array.isArray(items)) return [...defaultDashboardWidgetCatalog]
    const seen = new Set()
    const sanitized = items
      .filter((item) => item?.id && !seen.has(item.id) && seen.add(item.id))
      .map((item) => ({
        id: String(item.id),
        title: String(item.title || item.id),
        description: String(item.description || ''),
        category: String(item.category || 'CUSTOM'),
        adminOnly: item.adminOnly === true,
        allowedRoles: Array.isArray(item.allowedRoles) ? item.allowedRoles.map(String) : dashboardWidgetAllowedRoles(item),
        accessMode: String(item.accessMode || dashboardWidgetAccessMode(item)),
        configOptions: Array.isArray(item.configOptions) ? item.configOptions : [],
      }))
    return sanitized.length > 0 ? sanitized : [...defaultDashboardWidgetCatalog]
  }


  function normalizeDashboardWidgetSize(size) {
    return dashboardWidgetSizes.includes(size) ? size : 'normal'
  }


  function normalizeDashboardWidgetSection(section) {
    return dashboardWidgetSections.some((item) => item.id === section) ? section : 'overview'
  }


  function sanitizeDashboardWidgetOptions(options) {
    const tone = options?.tone
    const refreshInterval = options?.refreshInterval || options?.refreshinterval
    return {
      tone: dashboardWidgetTones.includes(tone) ? tone : 'default',
      refreshInterval: dashboardWidgetRefreshIntervals.includes(refreshInterval) ? refreshInterval : 'manual',
    }
  }


  function persistLocalDashboardWidgets() {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(DASHBOARD_WIDGET_STORAGE_KEY, JSON.stringify(dashboardWidgets.value))
    window.localStorage.setItem(DASHBOARD_SECTION_STORAGE_KEY, JSON.stringify(dashboardSections.value))
  }


  function persistDashboardWidgets() {
    persistLocalDashboardWidgets()
    if (ctx.shell.isLoggedIn.value) {
      void saveDashboardLayoutRemote()
    }
  }


  function dashboardWidgetTitle(widgetId) {
    const fallback = dashboardWidgetCatalog.value.find((widget) => widget.id === widgetId)?.title ?? widgetId
    return t(`dashboard.widgets.${widgetId}`, fallback)
  }


  function dashboardWidgetCatalogItem(widgetOrId) {
    const id = typeof widgetOrId === 'string' ? widgetOrId : widgetOrId?.id
    return dashboardWidgetCatalog.value.find((widget) => widget.id === id)
  }


  function dashboardWidgetAllowedRoles(widgetOrId) {
    const item = typeof widgetOrId === 'string' ? dashboardWidgetCatalogItem(widgetOrId) : widgetOrId
    if (Array.isArray(item?.allowedRoles) && item.allowedRoles.length > 0) return item.allowedRoles
    return item?.adminOnly ? ['ADMIN'] : ['ADMIN', 'ORG_ADMIN', 'AUDITOR', 'USER']
  }


  function dashboardWidgetAccessMode(widgetOrId) {
    const item = typeof widgetOrId === 'string' ? dashboardWidgetCatalogItem(widgetOrId) : widgetOrId
    return item?.accessMode || (item?.adminOnly ? 'admin-only' : 'read-only')
  }


  function dashboardWidgetAccessLabel(widgetOrId) {
    const mode = dashboardWidgetAccessMode(widgetOrId)
    if (mode === 'admin-only') return 'ADMIN only'
    return 'Read-only'
  }


  function dashboardWidgetSizeLabel(size) {
    return dashboardWidgetSizeLabels[normalizeDashboardWidgetSize(size)]
  }


  function dashboardWidgetSection(widget) {
    return normalizeDashboardWidgetSection(widget?.section)
  }


  function dashboardWidgetSectionLabel(section) {
    const id = typeof section === 'string' ? section : dashboardWidgetSection(section)
    const fallback = dashboardWidgetSections.find((item) => item.id === id)?.label ?? id
    return t(`dashboard.sections.${id}`, fallback)
  }


  function dashboardSectionCollapsed(sectionId) {
    const id = normalizeDashboardWidgetSection(sectionId)
    return dashboardSections.value.find((section) => section.id === id)?.collapsed === true
  }


  function dashboardWidgetTone(widget) {
    return sanitizeDashboardWidgetOptions(widget?.options).tone
  }


  function dashboardWidgetToneLabel(widget) {
    return dashboardWidgetToneLabels[dashboardWidgetTone(widget)]
  }


  function dashboardWidgetRefreshInterval(widget) {
    return sanitizeDashboardWidgetOptions(widget?.options).refreshInterval
  }


  function dashboardWidgetRefreshIntervalLabel(widget) {
    return dashboardWidgetRefreshIntervalLabels[dashboardWidgetRefreshInterval(widget)]
  }


  function dashboardWidgetConfigOptions(widgetId) {
    const options = dashboardWidgetCatalog.value.find((widget) => widget.id === widgetId)?.configOptions
    return Array.isArray(options) && options.length > 0 ? options : defaultDashboardWidgetConfigOptions
  }


  function dashboardWidgetOptionValue(widget, optionKey) {
    const key = String(optionKey || '')
    if (key === 'tone') return dashboardWidgetTone(widget)
    if (key === 'refreshInterval') return dashboardWidgetRefreshInterval(widget)
    return widget?.options?.[key] ?? ''
  }


  function nextDashboardWidgetSize(size) {
    const currentIndex = dashboardWidgetSizes.indexOf(normalizeDashboardWidgetSize(size))
    return dashboardWidgetSizes[(currentIndex + 1) % dashboardWidgetSizes.length]
  }


  function addDashboardWidget() {
    if (!dashboardWidgetToAdd.value) return
    if (!dashboardWidgetCatalogForRole.value.some((widget) => widget.id === dashboardWidgetToAdd.value)) return
    if (dashboardWidgets.value.some((widget) => widget.id === dashboardWidgetToAdd.value)) return
    dashboardWidgets.value = [...dashboardWidgets.value, { id: dashboardWidgetToAdd.value, enabled: true, size: 'normal', section: 'overview', options: { tone: 'default', refreshInterval: 'manual' } }]
    dashboardWidgetToAdd.value = ''
    persistDashboardWidgets()
  }


  function addDashboardWidgetById(widgetId) {
    const id = String(widgetId || '')
    if (!dashboardWidgetCatalogForRole.value.some((widget) => widget.id === id)) return
    dashboardWidgetToAdd.value = id
    addDashboardWidget()
  }


  function toggleDashboardWidgetSize(widgetId) {
    dashboardWidgets.value = dashboardWidgets.value.map((widget) => (
      widget.id === widgetId ? { ...widget, size: nextDashboardWidgetSize(widget.size) } : widget
    ))
    persistDashboardWidgets()
  }


  function updateDashboardWidgetSection(widgetId, section) {
    const nextSection = normalizeDashboardWidgetSection(section)
    dashboardWidgets.value = dashboardWidgets.value.map((widget) => (
      widget.id === widgetId ? { ...widget, section: nextSection } : widget
    ))
    persistDashboardWidgets()
  }


  function updateDashboardWidgetOption(widgetId, optionKey, optionValue) {
    const rawKey = String(optionKey || '')
    const key = rawKey.toLowerCase() === 'refreshinterval' ? 'refreshInterval' : rawKey
    const value = String(optionValue || '')
    if (key === 'tone' && !dashboardWidgetTones.includes(value)) return
    if (key === 'refreshInterval' && !dashboardWidgetRefreshIntervals.includes(value)) return
    if (!['tone', 'refreshInterval'].includes(key)) return
    dashboardWidgets.value = dashboardWidgets.value.map((widget) => (
      widget.id === widgetId
        ? { ...widget, options: { ...sanitizeDashboardWidgetOptions(widget.options), [key]: value } }
        : widget
    ))
    persistDashboardWidgets()
  }


  function toggleDashboardWidget(widgetId) {
    dashboardWidgets.value = dashboardWidgets.value.map((widget) => (
      widget.id === widgetId ? { ...widget, enabled: !widget.enabled } : widget
    ))
    persistDashboardWidgets()
  }


  function removeDashboardWidget(widgetId) {
    dashboardWidgets.value = dashboardWidgets.value.filter((widget) => widget.id !== widgetId)
    persistDashboardWidgets()
  }


  function reorderDashboardWidget(fromIndex, toIndex) {
    if (fromIndex === toIndex) return false
    if (fromIndex < 0 || toIndex < 0) return false
    if (fromIndex >= dashboardWidgets.value.length || toIndex >= dashboardWidgets.value.length) return false
    const nextWidgets = [...dashboardWidgets.value]
    const [widget] = nextWidgets.splice(fromIndex, 1)
    nextWidgets.splice(toIndex, 0, widget)
    dashboardWidgets.value = nextWidgets
    persistDashboardWidgets()
    return true
  }


  function moveDashboardWidget(index, direction) {
    reorderDashboardWidget(index, index + direction)
  }


  function moveDashboardWidgetSection(sectionId, direction) {
    const targetSection = normalizeDashboardWidgetSection(sectionId)
    const sectionIds = []
    const grouped = new Map()
    for (const widget of dashboardWidgets.value) {
      const section = dashboardWidgetSection(widget)
      if (!grouped.has(section)) {
        grouped.set(section, [])
        sectionIds.push(section)
      }
      grouped.get(section).push(widget)
    }
    const fromIndex = sectionIds.indexOf(targetSection)
    const toIndex = fromIndex + direction
    if (fromIndex < 0 || toIndex < 0 || toIndex >= sectionIds.length) return
    const reorderedSectionIds = [...sectionIds]
    const [section] = reorderedSectionIds.splice(fromIndex, 1)
    reorderedSectionIds.splice(toIndex, 0, section)
    dashboardWidgets.value = reorderedSectionIds.flatMap((id) => grouped.get(id) || [])
    persistDashboardWidgets()
  }


  function toggleDashboardSection(sectionId) {
    const id = normalizeDashboardWidgetSection(sectionId)
    dashboardSections.value = sanitizeDashboardSections(dashboardSections.value).map((section) => (
      section.id === id ? { ...section, collapsed: !section.collapsed } : section
    ))
    persistDashboardWidgets()
  }


  function startDashboardWidgetDrag(index, event) {
    if (dashboardLayoutSync.pending) return
    dashboardWidgetDragIndex.value = index
    dashboardWidgetDropIndex.value = index
    if (event?.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move'
      event.dataTransfer.setData('text/plain', String(index))
    }
  }


  function hoverDashboardWidgetDrag(index) {
    if (dashboardWidgetDragIndex.value < 0) return
    dashboardWidgetDropIndex.value = index
  }


  function dropDashboardWidget(index, event) {
    const rawIndex = event?.dataTransfer?.getData('text/plain')
    const parsedIndex = rawIndex ? Number.parseInt(rawIndex, 10) : dashboardWidgetDragIndex.value
    if (Number.isInteger(parsedIndex)) {
      reorderDashboardWidget(parsedIndex, index)
    }
    endDashboardWidgetDrag()
  }


  function endDashboardWidgetDrag() {
    dashboardWidgetDragIndex.value = -1
    dashboardWidgetDropIndex.value = -1
  }


  function resetDashboardWidgets() {
    dashboardWidgets.value = [...defaultDashboardWidgets]
    dashboardSections.value = [...defaultDashboardSections]
    dashboardWidgetToAdd.value = ''
    persistLocalDashboardWidgets()
    if (ctx.shell.isLoggedIn.value) {
      void resetDashboardLayoutRemote()
    } else {
      dashboardLayoutSync.source = 'LOCAL'
      dashboardLayoutSync.updatedAt = ''
    }
  }


  function toggleDashboardEditMode() {
    dashboardEditMode.value = !dashboardEditMode.value
  }


  async function loadDashboardWidgetCatalog() {
    if (!ctx.shell.isLoggedIn.value) {
      dashboardWidgetCatalog.value = [...defaultDashboardWidgetCatalog]
      return
    }
    const result = await ctx.shell.safeRequest(() => getDashboardWidgetCatalog(), null)
    dashboardWidgetCatalog.value = sanitizeDashboardWidgetCatalog(result?.data)
    dashboardWidgets.value = sanitizeDashboardWidgets(dashboardWidgets.value)
  }


  async function loadDashboardLayout() {
    if (!ctx.shell.isLoggedIn.value) {
      dashboardLayoutSync.source = 'LOCAL'
      dashboardLayoutSync.updatedAt = ''
      return
    }
    const result = await ctx.shell.safeRequest(() => getDashboardLayout(), null)
    if (!result?.data) return
    const source = result.data.source || 'DEFAULT'
    dashboardWidgets.value = ['SAVED', 'DEFAULT_PRESET'].includes(source)
      ? sanitizeDashboardWidgets(result.data.widgets)
      : [...defaultDashboardWidgets]
    dashboardSections.value = sanitizeDashboardSections(result.data.sections)
    dashboardWidgetToAdd.value = ''
    dashboardLayoutSync.source = source
    dashboardLayoutSync.updatedAt = result.data.updatedAt || ''
    persistLocalDashboardWidgets()
  }


  async function loadDashboardLayoutPresets() {
    if (!ctx.shell.isLoggedIn.value) {
      dashboardLayoutPresets.value = []
      dashboardLayoutPresetToApply.value = ''
      return
    }
    const result = await ctx.shell.safeRequest(() => getDashboardLayoutPresets(), null)
    dashboardLayoutPresets.value = Array.isArray(result?.data) ? result.data : []
    if (!dashboardLayoutPresets.value.some((preset) => preset.id === dashboardLayoutPresetToApply.value)) {
      dashboardLayoutPresetToApply.value = dashboardLayoutPresets.value[0]?.id || ''
    }
    if (!dashboardLayoutDefaultForm.presetId && dashboardLayoutPresets.value.length > 0) {
      dashboardLayoutDefaultForm.presetId = dashboardLayoutPresets.value[0].id
    }
  }


  async function loadDashboardLayoutDefaults() {
    if (!ctx.shell.isAdmin.value) {
      dashboardLayoutDefaults.value = []
      return
    }
    const result = await ctx.shell.safeRequest(() => getDashboardLayoutDefaults(), { data: [] })
    dashboardLayoutDefaults.value = Array.isArray(result?.data) ? result.data : []
  }


  async function loadStorageBackendStatus() {
    if (!ctx.shell.canUseAuditTools.value) {
      resetStorageBackendStatus()
      return
    }
    const result = await ctx.shell.safeRequest(() => getStorageBackendStatus(), null)
    if (result?.data) {
      applyStorageBackendStatus(result.data)
    }
  }


  async function saveDashboardLayoutRemote() {
    dashboardLayoutSync.pending = true
    const result = await ctx.shell.safeRequest(() => saveDashboardLayout(dashboardWidgets.value, 'main', dashboardSections.value, DASHBOARD_LAYOUT_SCHEMA_VERSION), null)
    dashboardLayoutSync.pending = false
    if (result?.data) {
      dashboardLayoutSync.source = result.data.source || 'SAVED'
      dashboardLayoutSync.updatedAt = result.data.updatedAt || ''
    }
  }


  async function resetDashboardLayoutRemote() {
    dashboardLayoutSync.pending = true
    try {
      await deleteDashboardLayout()
      const result = await ctx.shell.safeRequest(() => getDashboardLayout(), null)
      const source = result?.data?.source || 'DEFAULT'
      dashboardWidgets.value = ['SAVED', 'DEFAULT_PRESET'].includes(source)
        ? sanitizeDashboardWidgets(result.data.widgets)
        : [...defaultDashboardWidgets]
      dashboardSections.value = sanitizeDashboardSections(result?.data?.sections)
      persistLocalDashboardWidgets()
      dashboardLayoutSync.source = source
      dashboardLayoutSync.updatedAt = result?.data?.updatedAt || ''
    } catch {
      dashboardLayoutSync.source = 'LOCAL'
    } finally {
      dashboardLayoutSync.pending = false
    }
  }


  async function handleApplyDashboardLayoutPreset() {
    if (!dashboardLayoutPresetToApply.value || dashboardLayoutSync.pending) return
    if (!ctx.shell.isLoggedIn.value) {
      const preset = dashboardLayoutPresets.value.find((item) => item.id === dashboardLayoutPresetToApply.value)
      if (!preset) return
      dashboardWidgets.value = sanitizeDashboardWidgets(preset.widgets)
      dashboardSections.value = sanitizeDashboardSections(preset.sections)
      persistLocalDashboardWidgets()
      dashboardLayoutSync.source = 'LOCAL'
      dashboardLayoutSync.updatedAt = ''
      return
    }
    dashboardLayoutSync.pending = true
    const result = await ctx.shell.safeRequest(() => applyDashboardLayoutPreset(dashboardLayoutPresetToApply.value), null)
    dashboardLayoutSync.pending = false
    if (!result?.data) return
    dashboardWidgets.value = sanitizeDashboardWidgets(result.data.widgets)
    dashboardSections.value = sanitizeDashboardSections(result.data.sections)
    dashboardLayoutSync.source = result.data.source || 'SAVED'
    dashboardLayoutSync.updatedAt = result.data.updatedAt || ''
    persistLocalDashboardWidgets()
    ctx.shell.setStatusMessage(`Dashboard preset 적용 완료: ${dashboardLayoutPresetToApply.value}`)
  }


  async function handleCreateDashboardLayoutPreset() {
    if (!ctx.shell.isAdmin.value) {
      ctx.shell.setErrorMessage('Dashboard preset 생성 권한이 없습니다.')
      return
    }
    const name = dashboardLayoutPresetForm.name.trim()
    if (!name) {
      ctx.shell.setErrorMessage('Dashboard preset 이름을 입력해야 합니다.')
      return
    }
    const result = await ctx.shell.runAction(() => createDashboardLayoutPreset({
      schemaVersion: DASHBOARD_LAYOUT_SCHEMA_VERSION,
      name,
      description: dashboardLayoutPresetForm.description,
      widgets: dashboardWidgets.value,
      sections: dashboardSections.value,
    }))
    if (!result?.data) return
    dashboardLayoutPresets.value = [
      ...dashboardLayoutPresets.value.filter((preset) => preset.id !== result.data.id),
      result.data,
    ]
    dashboardLayoutPresetToApply.value = result.data.id
    dashboardLayoutPresetForm.name = ''
    dashboardLayoutPresetForm.description = ''
    ctx.shell.setStatusMessage(`Dashboard preset 저장 완료: ${result.data.name}`)
  }


  async function handleUpdateDashboardLayoutPreset() {
    const preset = selectedDashboardLayoutPreset.value
    if (!preset?.custom) return
    const name = dashboardLayoutPresetForm.name.trim() || preset.name
    const result = await ctx.shell.runAction(() => updateDashboardLayoutPreset(preset.id, {
      schemaVersion: DASHBOARD_LAYOUT_SCHEMA_VERSION,
      name,
      description: dashboardLayoutPresetForm.description || preset.description || '',
      widgets: dashboardWidgets.value,
      sections: dashboardSections.value,
    }))
    if (!result?.data) return
    dashboardLayoutPresets.value = dashboardLayoutPresets.value.map((item) => (
      item.id === result.data.id ? result.data : item
    ))
    dashboardLayoutPresetToApply.value = result.data.id
    dashboardLayoutPresetForm.name = ''
    dashboardLayoutPresetForm.description = ''
    ctx.shell.setStatusMessage(`Dashboard preset 갱신 완료: ${result.data.name}`)
  }


  async function handleDeleteDashboardLayoutPreset() {
    const preset = selectedDashboardLayoutPreset.value
    if (!preset?.custom) return
    const result = await ctx.shell.runAction(() => ctx.shell.runCommand(() => deleteDashboardLayoutPreset(preset.id)))
    if (!result) return
    dashboardLayoutPresets.value = dashboardLayoutPresets.value.filter((item) => item.id !== preset.id)
    dashboardLayoutPresetToApply.value = dashboardLayoutPresets.value[0]?.id || ''
    ctx.shell.setStatusMessage(`Dashboard preset 삭제 완료: ${preset.name}`)
  }


  async function handleExportDashboardLayoutPreset() {
    const preset = selectedDashboardLayoutPreset.value
    if (!preset) return
    const result = await ctx.shell.runAction(() => exportDashboardLayoutPreset(preset.id))
    if (!result?.data) return
    const filename = `osmu-dashboard-preset-${preset.id}.json`
    ctx.shell.downloadBlob(new Blob([JSON.stringify(result.data, null, 2)], { type: 'application/json;charset=utf-8' }), filename)
    ctx.shell.setStatusMessage(`Dashboard preset 내보내기 완료: ${preset.name}`)
  }


  async function handleImportDashboardLayoutPreset(event) {
    const input = event?.target
    const file = input?.files?.[0]
    if (!file) return
    try {
      const payload = normalizeDashboardPresetImportPayload(JSON.parse(await file.text()))
      const result = await ctx.shell.runAction(() => importDashboardLayoutPreset(payload))
      if (!result?.data) return
      dashboardLayoutPresets.value = [
        ...dashboardLayoutPresets.value.filter((preset) => preset.id !== result.data.id),
        result.data,
      ]
      dashboardLayoutPresetToApply.value = result.data.id
      ctx.shell.setStatusMessage(`Dashboard preset 가져오기 완료: ${result.data.name}`)
    } catch (error) {
      ctx.shell.setErrorMessage(error?.message || 'Dashboard preset JSON을 읽을 수 없습니다.')
    } finally {
      if (input) input.value = ''
    }
  }


  async function handleExportDashboardLayoutPresetBundle() {
    const result = await ctx.shell.runAction(() => exportDashboardLayoutPresetBundle())
    if (!result?.data) return
    ctx.shell.downloadBlob(
      new Blob([JSON.stringify(result.data, null, 2)], { type: 'application/json;charset=utf-8' }),
      'osmu-dashboard-preset-bundle.json',
    )
    const count = Array.isArray(result.data.presets) ? result.data.presets.length : 0
    ctx.shell.setStatusMessage(`Dashboard preset bundle export complete: ${count} presets`)
  }


  async function handleImportDashboardLayoutPresetBundle(event) {
    const input = event?.target
    const file = input?.files?.[0]
    if (!file) return
    try {
      const payload = normalizeDashboardPresetBundleImportPayload(JSON.parse(await file.text()))
      const result = await ctx.shell.runAction(() => importDashboardLayoutPresetBundle(payload))
      const importedPresets = Array.isArray(result?.data?.presets) ? result.data.presets : []
      if (importedPresets.length === 0) return
      const importedIds = new Set(importedPresets.map((preset) => preset.id))
      dashboardLayoutPresets.value = [
        ...dashboardLayoutPresets.value.filter((preset) => !importedIds.has(preset.id)),
        ...importedPresets,
      ]
      dashboardLayoutPresetToApply.value = importedPresets[0].id
      ctx.shell.setStatusMessage(`Dashboard preset bundle import complete: ${result.data.importedCount ?? importedPresets.length} presets`)
    } catch (error) {
      ctx.shell.setErrorMessage(error?.message || 'Dashboard preset bundle JSON import failed.')
    } finally {
      if (input) input.value = ''
    }
  }


  function updateDashboardLayoutDefaultTargetType(targetType) {
    dashboardLayoutDefaultForm.targetType = targetType
    const firstTarget = targetType === 'ORGANIZATION'
      ? ctx.adminOps.organizations.value[0] && String(ctx.adminOps.organizations.value[0].id)
      : dashboardLayoutDefaultRoleOptions[0].id
    dashboardLayoutDefaultForm.targetId = firstTarget || ''
  }


  async function handleSaveDashboardLayoutDefault() {
    if (!ctx.shell.isAdmin.value) {
      ctx.shell.setErrorMessage('Dashboard 기본 preset 설정 권한이 없습니다.')
      return
    }
    if (!dashboardLayoutDefaultForm.targetId || !dashboardLayoutDefaultForm.presetId) {
      ctx.shell.setErrorMessage('기본 preset 대상과 preset을 선택해야 합니다.')
      return
    }
    const result = await ctx.shell.runAction(() => saveDashboardLayoutDefault({
      targetType: dashboardLayoutDefaultForm.targetType,
      targetId: dashboardLayoutDefaultForm.targetId,
      presetId: dashboardLayoutDefaultForm.presetId,
    }))
    if (!result?.data) return
    dashboardLayoutDefaults.value = [
      ...dashboardLayoutDefaults.value.filter((item) => (
        item.targetType !== result.data.targetType || item.targetId !== result.data.targetId
      )),
      result.data,
    ].sort(compareDashboardLayoutDefaults)
    ctx.shell.setStatusMessage(`Dashboard 기본 preset 저장 완료: ${result.data.targetType} ${result.data.targetId}`)
  }


  async function handleDeleteDashboardLayoutDefault(item) {
    const result = await ctx.shell.runAction(() => ctx.shell.runCommand(() => deleteDashboardLayoutDefault(item.targetType, item.targetId)))
    if (!result) return
    dashboardLayoutDefaults.value = dashboardLayoutDefaults.value.filter((entry) => (
      entry.targetType !== item.targetType || entry.targetId !== item.targetId
    ))
    ctx.shell.setStatusMessage(`Dashboard 기본 preset 해제 완료: ${item.targetType} ${item.targetId}`)
  }


  async function openReadinessTarget(targetPage, targetPanel = '') {
    const target = navigationItems.find((item) => item.page === targetPage)
    if (target && ctx.shell.canAccessNavigationItem(target)) {
      await ctx.shell.router.push(target.to)
      await nextTick()
      ctx.shell.focusPanel(targetPanel)
    }
  }


  async function loadHealth() {
    ctx.shell.clearError()
    try {
      const [backend, storage, database] = await Promise.all([getHealth(), getStorageHealth(), getDatabaseHealth()])
      health.backend = backend.data.status
      health.storage = storage.data.status
      health.database = database.data.status
    } catch (error) {
      health.backend = 'DOWN'
      ctx.shell.setError(error)
    }
  }


  async function loadDashboardSummary() {
    const result = await ctx.shell.safeRequest(() => getDashboardSummary(), null)
    if (!result?.data) {
      return false
    }
    if (result.data.usage) {
      Object.assign(usage, result.data.usage)
    }
    if (result.data.system) {
      applyHealthStatus(result.data.system)
    }
    if (result.data.backup) {
      applyBackupStatus(result.data.backup)
    }
    if (result.data.retention) {
      ctx.adminOps.applyRetentionStatus(result.data.retention)
    }
    if (result.data.shareAnalytics) {
      ctx.adminOps.applyObjectShareAnalytics(result.data.shareAnalytics)
    }
    if (result.data.quota) {
      applyDashboardQuotaSummary(result.data.quota)
    }
    if (result.data.readiness) {
      await ctx.shell.applyDashboardReadiness(result.data.readiness)
    }
    if (result.data.dataFlow) {
      applyDataFlowMonitoring(result.data.dataFlow)
    }
    if (Array.isArray(result.data.recentAuditLogs)) {
      ctx.adminOps.auditLogs.value = result.data.recentAuditLogs
      ctx.adminOps.auditNextCursor.value = ''
    } else if (Array.isArray(result.data.recentAuditLogs?.items)) {
      ctx.adminOps.auditLogs.value = result.data.recentAuditLogs.items
      ctx.adminOps.auditNextCursor.value = result.data.recentAuditLogs.nextCursor || ''
    }
    return true
  }


  async function loadDataFlowMonitoring() {
    const payload = dataFlowFilterPayload()
    const [snapshotResult, rollupResult, monthlyRollupResult] = await Promise.all([
      ctx.shell.safeRequest(() => getDataFlowMonitoring(payload), null),
      ctx.shell.safeRequest(() => getDataFlowDailyRollup(payload), null),
      ctx.shell.safeRequest(() => getDataFlowMonthlyRollup(payload), null),
    ])
    if (snapshotResult?.data) {
      applyDataFlowMonitoring(snapshotResult.data)
    }
    if (rollupResult?.data) {
      applyDataFlowDailyRollup(rollupResult.data)
    }
    if (monthlyRollupResult?.data) {
      applyDataFlowMonthlyRollup(monthlyRollupResult.data)
    }
  }


  async function loadDataFlowDailyRollup() {
    const result = await ctx.shell.safeRequest(() => getDataFlowDailyRollup(dataFlowFilterPayload()), null)
    if (result?.data) {
      applyDataFlowDailyRollup(result.data)
    }
  }


  async function loadDataFlowMonthlyRollup() {
    const result = await ctx.shell.safeRequest(() => getDataFlowMonthlyRollup(dataFlowFilterPayload()), null)
    if (result?.data) {
      applyDataFlowMonthlyRollup(result.data)
    }
  }


  async function loadDataFlowRetention() {
    if (!ctx.shell.isAdmin.value) {
      resetDataFlowRetention()
      return
    }
    const result = await ctx.shell.safeRequest(() => getDataFlowRetentionStatus(), null)
    if (result?.data) {
      applyDataFlowRetention(result.data)
    }
  }


  async function loadDataFlowStorageStatus() {
    if (!ctx.shell.isAdmin.value) {
      resetDataFlowStorageStatus()
      return
    }
    const result = await ctx.shell.safeRequest(() => getDataFlowStorageStatus(), null)
    if (result?.data) {
      applyDataFlowStorageStatus(result.data)
    }
  }


  async function handleExportDataFlowCsv() {
    const blob = await ctx.shell.runAction(() => downloadDataFlowMonitoringCsv(dataFlowFilterPayload()))
    if (blob) {
      ctx.shell.downloadBlob(blob, `osmu-data-flow-${new Date().toISOString().slice(0, 10)}.csv`)
      ctx.shell.setStatusMessage('Data flow CSV export complete.')
    }
  }


  async function handleExportDataFlowDailyRollupCsv() {
    const blob = await ctx.shell.runAction(() => downloadDataFlowDailyRollupCsv(dataFlowFilterPayload()))
    if (blob) {
      ctx.shell.downloadBlob(blob, `osmu-data-flow-daily-rollup-${new Date().toISOString().slice(0, 10)}.csv`)
      ctx.shell.setStatusMessage('Data flow daily rollup CSV export complete.')
    }
  }


  async function handleMaterializeDataFlowDailyRollup() {
    const result = await ctx.shell.runAction(() => materializeDataFlowDailyRollup(dataFlowFilterPayload()))
    if (result?.data) {
      applyDataFlowDailyRollup(result.data)
      ctx.shell.setStatusMessage(`Data flow daily rollup store refreshed: ${formatCount(result.data.storedPointCount || 0)} points.`)
    }
  }


  async function handleLoadMaterializedDataFlowDailyRollup() {
    const result = await ctx.shell.runAction(() => getMaterializedDataFlowDailyRollup(dataFlowFilterPayload()))
    if (result?.data) {
      applyDataFlowDailyRollup(result.data)
      ctx.shell.setStatusMessage(`Materialized data flow daily rollup loaded: ${formatCount(result.data.pointCount || 0)} points.`)
    }
  }


  async function handleExportMaterializedDataFlowDailyRollupCsv() {
    const blob = await ctx.shell.runAction(() => downloadMaterializedDataFlowDailyRollupCsv(dataFlowFilterPayload()))
    if (blob) {
      ctx.shell.downloadBlob(blob, `osmu-data-flow-daily-rollup-materialized-${new Date().toISOString().slice(0, 10)}.csv`)
      ctx.shell.setStatusMessage('Materialized data flow daily rollup CSV export complete.')
    }
  }


  async function handleLoadDataFlowMonthlyRollup() {
    const result = await ctx.shell.runAction(() => getDataFlowMonthlyRollup(dataFlowFilterPayload()))
    if (result?.data) {
      applyDataFlowMonthlyRollup(result.data)
      ctx.shell.setStatusMessage(`Data flow monthly rollup loaded: ${formatCount(result.data.pointCount || 0)} points.`)
    }
  }


  async function handleExportDataFlowMonthlyRollupCsv() {
    const blob = await ctx.shell.runAction(() => downloadDataFlowMonthlyRollupCsv(dataFlowFilterPayload()))
    if (blob) {
      ctx.shell.downloadBlob(blob, `osmu-data-flow-monthly-rollup-${new Date().toISOString().slice(0, 10)}.csv`)
      ctx.shell.setStatusMessage('Data flow monthly rollup CSV export complete.')
    }
  }


  async function handleMaterializeDataFlowMonthlyRollup() {
    const result = await ctx.shell.runAction(() => materializeDataFlowMonthlyRollup(dataFlowFilterPayload()))
    if (result?.data) {
      applyDataFlowMonthlyRollup(result.data)
      ctx.shell.setStatusMessage(`Data flow monthly rollup store refreshed: ${formatCount(result.data.storedPointCount || 0)} points.`)
    }
  }


  async function handleLoadMaterializedDataFlowMonthlyRollup() {
    const result = await ctx.shell.runAction(() => getMaterializedDataFlowMonthlyRollup(dataFlowFilterPayload()))
    if (result?.data) {
      applyDataFlowMonthlyRollup(result.data)
      ctx.shell.setStatusMessage(`Materialized data flow monthly rollup loaded: ${formatCount(result.data.pointCount || 0)} points.`)
    }
  }


  async function handleExportMaterializedDataFlowMonthlyRollupCsv() {
    const blob = await ctx.shell.runAction(() => downloadMaterializedDataFlowMonthlyRollupCsv(dataFlowFilterPayload()))
    if (blob) {
      ctx.shell.downloadBlob(blob, `osmu-data-flow-monthly-rollup-materialized-${new Date().toISOString().slice(0, 10)}.csv`)
      ctx.shell.setStatusMessage('Materialized data flow monthly rollup CSV export complete.')
    }
  }


  async function handleRunDataFlowRetention() {
    const result = await ctx.shell.runAction(() => runDataFlowRetention({ includeEvents: true, includeDailyRollups: true, includeMonthlyRollups: true }))
    if (result?.data) {
      if (result.data.status) {
        applyDataFlowRetention(result.data.status)
      } else {
        await loadDataFlowRetention()
      }
      ctx.shell.setStatusMessage(`Data flow retention completed: events ${formatCount(result.data.deletedEventCount || 0)}, daily rollups ${formatCount(result.data.deletedDailyRollupCount || 0)}, monthly rollups ${formatCount(result.data.deletedMonthlyRollupCount || 0)}.`)
    }
  }


  async function loadAdminUsage() {
    const result = await ctx.shell.safeRequest(() => getUsage(), null)
    if (result?.data) {
      Object.assign(usage, result.data)
    }
  }


  async function loadBackupStatus() {
    const result = await ctx.shell.safeRequest(() => getBackupStatus(), null)
    if (result?.data) {
      applyBackupStatus(result.data)
    }
  }


  function applyDashboardQuotaSummary(data) {
    Object.assign(dashboardQuota, {
      policyCount: data.policyCount ?? 0,
      warningPolicyCount: data.warningPolicyCount ?? 0,
      exhaustedPolicyCount: data.exhaustedPolicyCount ?? 0,
      totalQuotaBytes: data.totalQuotaBytes ?? 0,
      totalUsedBytes: data.totalUsedBytes ?? 0,
      totalRemainingBytes: data.totalRemainingBytes ?? 0,
      topPolicies: data.topPolicies ?? [],
    })
  }


  function resetDashboardQuotaSummary() {
    applyDashboardQuotaSummary({})
  }


  function applyDataFlowMonitoring(data = {}) {
    Object.assign(dataFlowMonitoring.traffic, {
      uploadedBytes: Number(data.traffic?.uploadedBytes || 0),
      downloadedBytes: Number(data.traffic?.downloadedBytes || 0),
      copiedBytes: Number(data.traffic?.copiedBytes || 0),
      totalBytes: Number(data.traffic?.totalBytes || 0),
      ingressBytes: Number(data.traffic?.ingressBytes || 0),
      egressBytes: Number(data.traffic?.egressBytes || 0),
      internalBytes: Number(data.traffic?.internalBytes || 0),
    })
    Object.assign(dataFlowMonitoring.operations, {
      uploadCount: Number(data.operations?.uploadCount || 0),
      downloadCount: Number(data.operations?.downloadCount || 0),
      copyCount: Number(data.operations?.copyCount || 0),
      listCount: Number(data.operations?.listCount || 0),
      deleteCount: Number(data.operations?.deleteCount || 0),
      cancelCount: Number(data.operations?.cancelCount || 0),
      failureCount: Number(data.operations?.failureCount || 0),
      totalCount: Number(data.operations?.totalCount || 0),
    })
    dataFlowMonitoring.topBuckets = Array.isArray(data.topBuckets) ? data.topBuckets : []
    dataFlowMonitoring.trendPoints = Array.isArray(data.trendPoints) ? data.trendPoints : []
    dataFlowMonitoring.recentEvents = Array.isArray(data.recentEvents) ? data.recentEvents : []
    dataFlowMonitoring.generatedAt = data.generatedAt || ''
  }



  function normalizeDataFlowDailyRollupPoint(point = {}) {
    return {
      day: point.day || '',
      bucketName: point.bucketName || '',
      source: point.source || '',
      operation: point.operation || '',
      successCount: Number(point.successCount || 0),
      failureCount: Number(point.failureCount || 0),
      cancelCount: Number(point.cancelCount || 0),
      totalCount: Number(point.totalCount || 0),
      uploadedBytes: Number(point.uploadedBytes || 0),
      downloadedBytes: Number(point.downloadedBytes || 0),
      copiedBytes: Number(point.copiedBytes || 0),
      totalBytes: Number(point.totalBytes || 0),
    }
  }


  function normalizeDataFlowMonthlyRollupPoint(point = {}) {
    return {
      month: point.month || '',
      bucketName: point.bucketName || '',
      source: point.source || '',
      operation: point.operation || '',
      successCount: Number(point.successCount || 0),
      failureCount: Number(point.failureCount || 0),
      cancelCount: Number(point.cancelCount || 0),
      totalCount: Number(point.totalCount || 0),
      uploadedBytes: Number(point.uploadedBytes || 0),
      downloadedBytes: Number(point.downloadedBytes || 0),
      copiedBytes: Number(point.copiedBytes || 0),
      totalBytes: Number(point.totalBytes || 0),
    }
  }


  function applyDataFlowDailyRollup(data = {}) {
    const points = Array.isArray(data.points)
      ? data.points.map((point) => normalizeDataFlowDailyRollupPoint(point))
      : []
    dataFlowMonitoring.dailyRollup = {
      ...defaultDataFlowDailyRollup(),
      ...data,
      dayWindow: Number(data.dayWindow || 30),
      pointLimit: Number(data.pointLimit || 0),
      pointCount: Number(data.pointCount ?? points.length),
      points,
      generatedAt: data.generatedAt || '',
      scopePolicy: data.scopePolicy || '',
      storagePolicy: data.storagePolicy || '',
      note: data.note || '',
    }
  }


  function applyDataFlowMonthlyRollup(data = {}) {
    const points = Array.isArray(data.points)
      ? data.points.map((point) => normalizeDataFlowMonthlyRollupPoint(point))
      : []
    dataFlowMonitoring.monthlyRollup = {
      ...defaultDataFlowMonthlyRollup(),
      ...data,
      monthWindow: Number(data.monthWindow || 12),
      pointLimit: Number(data.pointLimit || 0),
      pointCount: Number(data.pointCount ?? points.length),
      points,
      generatedAt: data.generatedAt || '',
      scopePolicy: data.scopePolicy || '',
      storagePolicy: data.storagePolicy || '',
      note: data.note || '',
    }
  }



  function normalizeDataFlowRetentionPolicy(policy = {}) {
    return {
      enabled: Boolean(policy.enabled),
      jobAvailable: Boolean(policy.jobAvailable),
      retentionDays: Number(policy.retentionDays || 0),
      batchSize: Number(policy.batchSize || 0),
      deletedCount: Number(policy.deletedCount || 0),
      failedRunCount: Number(policy.failedRunCount || 0),
    }
  }


  function applyDataFlowRetention(data = {}) {
    Object.assign(dataFlowRetention, {
      ...defaultDataFlowRetention(),
      mode: data.mode || 'DATA_FLOW_RETENTION',
      eventRetention: normalizeDataFlowRetentionPolicy(data.eventRetention),
      dailyRollupRetention: normalizeDataFlowRetentionPolicy(data.dailyRollupRetention),
      monthlyRollupRetention: normalizeDataFlowRetentionPolicy(data.monthlyRollupRetention),
      generatedAt: data.generatedAt || '',
      note: data.note || '',
    })
  }


  function applyDataFlowStorageStatus(data = {}) {
    Object.assign(dataFlowStorageStatus, {
      ...defaultDataFlowStorageStatus(),
      mode: data.mode || 'DATA_FLOW_STORAGE_STATUS',
      metadataMode: data.metadataMode || '',
      repositoryHealthy: Boolean(data.repositoryHealthy),
      eventRowCount: Number(data.eventRowCount || 0),
      dailyRollupRowCount: Number(data.dailyRollupRowCount || 0),
      monthlyRollupRowCount: Number(data.monthlyRollupRowCount || 0),
      summaryEventScanLimit: Number(data.summaryEventScanLimit || 0),
      dailyRollupWindowLimitDays: Number(data.dailyRollupWindowLimitDays || 0),
      monthlyRollupWindowLimitMonths: Number(data.monthlyRollupWindowLimitMonths || 0),
      aggregateStoreReady: Boolean(data.aggregateStoreReady),
      partitionedOrTimeSeriesStoreEnabled: Boolean(data.partitionedOrTimeSeriesStoreEnabled),
      readiness: data.readiness || '',
      generatedAt: data.generatedAt || '',
      note: data.note || '',
    })
  }


  function applyStorageBackendStatus(data = {}) {
    Object.assign(storageBackendStatus, {
      ...defaultStorageBackendStatus(),
      mode: data.mode || '',
      metadataMode: data.metadataMode || '',
      storageHealthy: Boolean(data.storageHealthy),
      accessKeyProvisionerHealthy: Boolean(data.accessKeyProvisionerHealthy),
      bucketCount: Number(data.bucketCount || 0),
      objectCount: Number(data.objectCount || 0),
      usedBytes: Number(data.usedBytes || 0),
      quotaBytes: Number(data.quotaBytes || 0),
      remainingBytes: Number(data.remainingBytes || 0),
      directMetricTotalBytes: Number(data.directMetricTotalBytes || 0),
      directMetricFreeBytes: Number(data.directMetricFreeBytes || 0),
      capacitySource: data.capacitySource || '',
      directStorageMetricsEnabled: Boolean(data.directStorageMetricsEnabled),
      minioAdminMetricsEnabled: Boolean(data.minioAdminMetricsEnabled),
      directStorageMetricsStatus: data.directStorageMetricsStatus || '',
      directStorageMetricsSource: data.directStorageMetricsSource || '',
      directStorageMetricsDetail: data.directStorageMetricsDetail || '',
      directStorageMetricNames: Array.isArray(data.directStorageMetricNames) ? data.directStorageMetricNames : [],
      readiness: data.readiness || '',
      pendingGates: Array.isArray(data.pendingGates) ? data.pendingGates : [],
      generatedAt: data.generatedAt || '',
      note: data.note || '',
    })
  }


  function resetDataFlowRetention() {
    applyDataFlowRetention({})
  }


  function resetDataFlowStorageStatus() {
    applyDataFlowStorageStatus({})
  }


  function resetStorageBackendStatus() {
    applyStorageBackendStatus({})
  }


  function resetDataFlowMonitoring() {
    applyDataFlowMonitoring({})
    applyDataFlowDailyRollup({})
    applyDataFlowMonthlyRollup({})
    resetDataFlowRetention()
    resetDataFlowStorageStatus()
  }


  function normalizeDashboardPresetImportPayload(payload) {
    if (payload?.data?.preset) {
      return payload.data
    }
    return payload
  }


  function normalizeDashboardPresetBundleImportPayload(payload) {
    if (payload?.data?.presets) {
      return payload.data
    }
    return payload
  }


  function compareDashboardLayoutDefaults(left, right) {
    return `${left.targetType}:${left.targetId}`.localeCompare(`${right.targetType}:${right.targetId}`)
  }


  function applyHealthStatus(data) {
    health.backend = data.backend || data.status || 'DOWN'
    health.storage = data.storage || 'DOWN'
    health.database = data.database || 'DOWN'
    health.accessKeyProvisioner = data.accessKeyProvisioner || 'UNKNOWN'
    health.metadataEngine = data.metadataEngine || '-'
    health.storageEngine = data.storageEngine || '-'
  }


  function applyBackupStatus(data) {
    backupStatus.status = data.status || 'UNKNOWN'
    backupStatus.metadataStore = data.metadataStore || '-'
    backupStatus.objectStore = data.objectStore || '-'
    backupStatus.databaseHealthy = Boolean(data.databaseHealthy)
    backupStatus.storageHealthy = Boolean(data.storageHealthy)
    backupStatus.rpoTarget = data.rpoTarget || '-'
    backupStatus.rtoTarget = data.rtoTarget || '-'
    backupStatus.runbookAvailable = Boolean(data.runbookAvailable)
    backupStatus.restoreDrillExecuted = Boolean(data.restoreDrillExecuted)
    backupStatus.lastBackupAt = data.lastBackupAt || ''
    backupStatus.lastRestoreDrillAt = data.lastRestoreDrillAt || ''
    backupStatus.latestRestoreDrillEvidence = data.latestRestoreDrillEvidence || null
    backupStatus.pendingGates = data.pendingGates || []
  }


  function resetBackupStatus() {
    applyBackupStatus({ status: 'UNKNOWN', pendingGates: [] })
  }


  function updateDataFlowFilter(field, value) {
    if (Object.prototype.hasOwnProperty.call(dataFlowFilter, field)) {
      dataFlowFilter[field] = value
    }
  }


  function handleResetDataFlowFilter() {
    dataFlowFilter.from = ''
    dataFlowFilter.to = ''
    dataFlowFilter.bucketName = ''
    dataFlowFilter.actorId = ''
    dataFlowFilter.source = ''
    dataFlowFilter.operation = ''
    dataFlowFilter.status = ''
    dataFlowFilter.limit = 50
    dataFlowFilter.months = 12
    dataFlowFilter.monthlyMaterialized = false
    loadDataFlowMonitoring()
  }


  function dataFlowFilterPayload() {
    return {
      bucketName: dataFlowFilter.bucketName.trim(),
      actorId: dataFlowFilter.actorId.trim(),
      source: dataFlowFilter.source,
      operation: dataFlowFilter.operation,
      status: dataFlowFilter.status,
      from: ctx.shell.localDateTimeToIso(dataFlowFilter.from),
      to: ctx.shell.localDateTimeToIso(dataFlowFilter.to),
      limit: dataFlowFilter.limit || 50,
      months: dataFlowFilter.months || 12,
      materialized: dataFlowFilter.monthlyMaterialized,
    }
  }


  function resetDashboardSessionState() {
    dashboardLayoutPresets.value = []
    dashboardLayoutPresetToApply.value = ''
    dashboardLayoutPresetForm.name = ''
    dashboardLayoutPresetForm.description = ''
    dashboardLayoutDefaults.value = []
    dashboardLayoutDefaultForm.targetType = 'ROLE'
    dashboardLayoutDefaultForm.targetId = 'USER'
    dashboardLayoutDefaultForm.presetId = ''
    dashboardLayoutSync.source = 'LOCAL'
    dashboardLayoutSync.updatedAt = ''
    dashboardLayoutSync.pending = false
    dashboardLoadState.loading = false
    dashboardLoadState.error = ''
    dashboardEditMode.value = false
    resetDashboardAdminState()
  }

  function resetDashboardAdminState() {
    resetBackupStatus()
    resetStorageBackendStatus()
    resetDashboardQuotaSummary()
    resetDataFlowMonitoring()
  }

  return {
    dashboardWidgetCatalog,
    health,
    usage,
    storageBackendStatus,
    backupStatus,
    dashboardReadiness,
    dashboardReadinessInitialState,
    dataFlowRetention,
    dataFlowStorageStatus,
    dashboardQuota,
    dataFlowFilter,
    dataFlowMonitoring,
    dashboardLayoutSync,
    dashboardLoadState,
    dashboardWidgets,
    dashboardSections,
    dashboardWidgetToAdd,
    dashboardEditMode,
    dashboardLayoutPresets,
    dashboardLayoutPresetToApply,
    dashboardLayoutPresetForm,
    dashboardLayoutDefaults,
    dashboardLayoutDefaultForm,
    dashboardWidgetDragIndex,
    dashboardWidgetDropIndex,
    readinessCategoryFilter,
    readinessSeverityFilter,
    statusItems,
    dashboardWidgetCatalogForRole,
    visibleDashboardWidgets,
    dashboardAutoRefreshIntervalMs,
    dashboardLayoutSyncLabel,
    availableDashboardWidgetOptions,
    selectedDashboardLayoutPreset,
    canDeleteDashboardLayoutPreset,
    canUpdateDashboardLayoutPreset,
    canExportDashboardLayoutPreset,
    dashboardLayoutDefaultTargetOptions,
    usagePercent,
    runtimeReadinessLabel,
    readinessCategoryOptions,
    readinessSeverityOptions,
    visibleReadinessItems,
    loadDashboardWidgets,
    loadDashboardSections,
    sanitizeDashboardWidgets,
    dashboardWidgetCatalogForCurrentRole,
    sanitizeDashboardSections,
    sanitizeDashboardWidgetCatalog,
    normalizeDashboardWidgetSize,
    normalizeDashboardWidgetSection,
    sanitizeDashboardWidgetOptions,
    persistLocalDashboardWidgets,
    persistDashboardWidgets,
    dashboardWidgetTitle,
    dashboardWidgetCatalogItem,
    dashboardWidgetAllowedRoles,
    dashboardWidgetAccessMode,
    dashboardWidgetAccessLabel,
    dashboardWidgetSizeLabel,
    dashboardWidgetSection,
    dashboardWidgetSectionLabel,
    dashboardSectionCollapsed,
    dashboardWidgetTone,
    dashboardWidgetToneLabel,
    dashboardWidgetRefreshInterval,
    dashboardWidgetRefreshIntervalLabel,
    dashboardWidgetConfigOptions,
    dashboardWidgetOptionValue,
    nextDashboardWidgetSize,
    addDashboardWidget,
    addDashboardWidgetById,
    toggleDashboardWidgetSize,
    updateDashboardWidgetSection,
    updateDashboardWidgetOption,
    toggleDashboardWidget,
    removeDashboardWidget,
    reorderDashboardWidget,
    moveDashboardWidget,
    moveDashboardWidgetSection,
    toggleDashboardSection,
    startDashboardWidgetDrag,
    hoverDashboardWidgetDrag,
    dropDashboardWidget,
    endDashboardWidgetDrag,
    resetDashboardWidgets,
    toggleDashboardEditMode,
    loadDashboardWidgetCatalog,
    loadDashboardLayout,
    loadDashboardLayoutPresets,
    loadDashboardLayoutDefaults,
    loadStorageBackendStatus,
    saveDashboardLayoutRemote,
    resetDashboardLayoutRemote,
    handleApplyDashboardLayoutPreset,
    handleCreateDashboardLayoutPreset,
    handleUpdateDashboardLayoutPreset,
    handleDeleteDashboardLayoutPreset,
    handleExportDashboardLayoutPreset,
    handleImportDashboardLayoutPreset,
    handleExportDashboardLayoutPresetBundle,
    handleImportDashboardLayoutPresetBundle,
    updateDashboardLayoutDefaultTargetType,
    handleSaveDashboardLayoutDefault,
    handleDeleteDashboardLayoutDefault,
    openReadinessTarget,
    loadHealth,
    loadDashboardSummary,
    loadDataFlowMonitoring,
    loadDataFlowDailyRollup,
    loadDataFlowMonthlyRollup,
    loadDataFlowRetention,
    loadDataFlowStorageStatus,
    handleExportDataFlowCsv,
    handleExportDataFlowDailyRollupCsv,
    handleMaterializeDataFlowDailyRollup,
    handleLoadMaterializedDataFlowDailyRollup,
    handleExportMaterializedDataFlowDailyRollupCsv,
    handleLoadDataFlowMonthlyRollup,
    handleExportDataFlowMonthlyRollupCsv,
    handleMaterializeDataFlowMonthlyRollup,
    handleLoadMaterializedDataFlowMonthlyRollup,
    handleExportMaterializedDataFlowMonthlyRollupCsv,
    handleRunDataFlowRetention,
    loadAdminUsage,
    loadBackupStatus,
    applyDashboardQuotaSummary,
    resetDashboardQuotaSummary,
    applyDataFlowMonitoring,
    normalizeDataFlowDailyRollupPoint,
    normalizeDataFlowMonthlyRollupPoint,
    applyDataFlowDailyRollup,
    applyDataFlowMonthlyRollup,
    normalizeDataFlowRetentionPolicy,
    applyDataFlowRetention,
    applyDataFlowStorageStatus,
    applyStorageBackendStatus,
    resetDataFlowRetention,
    resetDataFlowStorageStatus,
    resetStorageBackendStatus,
    resetDataFlowMonitoring,
    normalizeDashboardPresetImportPayload,
    normalizeDashboardPresetBundleImportPayload,
    compareDashboardLayoutDefaults,
    applyHealthStatus,
    applyBackupStatus,
    resetBackupStatus,
    updateDataFlowFilter,
    handleResetDataFlowFilter,
    dataFlowFilterPayload,
    resetDashboardSessionState,
    resetDashboardAdminState,
  }
}
