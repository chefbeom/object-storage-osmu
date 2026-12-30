<template>
  <main :class="['shell', { 'docs-shell': activePage === 'docs' }]">
    <AppSidebar
      :status-items="statusItems"
      :visible-primary-navigation-items="visiblePrimaryNavigationItems"
      :docs-navigation-item="docsNavigationItem"
      :active-page="activePage"
      :session-user="session.user"
      :status-class="statusClass"
    />

    <section :class="['workspace', { 'docs-workspace': activePage === 'docs' }]">
      <div class="global-topbar" role="region" aria-label="Console controls">
        <div class="topbar-breadcrumb">
          <span class="topbar-crumb-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18"/></svg>
          </span>
          <span class="topbar-crumb-root">OSMU</span>
          <span class="topbar-crumb-sep" aria-hidden="true">›</span>
          <span class="topbar-crumb-current">{{ activePageMeta.eyebrow }}</span>
        </div>

        <div class="topbar-actions">
          <div v-if="session.user" class="topbar-user-chip">
            <strong>{{ session.user.name || session.user.loginId }}</strong>
            <span>{{ session.user.role }}</span>
          </div>
          <button
            data-testid="theme-toggle-button"
            type="button"
            class="ghost theme-toggle"
            :title="isDark ? '라이트 모드로 전환' : '다크 모드로 전환'"
            :aria-label="isDark ? '라이트 모드로 전환' : '다크 모드로 전환'"
            @click="toggleTheme"
          >
            {{ isDark ? '☀ Light' : '☾ Dark' }}
          </button>
          <button
            data-testid="locale-toggle-button"
            type="button"
            class="ghost locale-toggle"
            :title="t('common.localeLabel')"
            :aria-label="t('common.localeLabel')"
            @click="toggleLocale"
          >
            {{ t('common.localeToggle') }}
          </button>
          <button data-testid="refresh-button" type="button" class="ghost" @click="refreshAll">{{ t('common.refresh') }}</button>
          <button data-testid="logout-button" v-if="isLoggedIn" type="button" class="danger" @click="handleLogout">
            {{ t('common.signOut') }}
          </button>
        </div>
      </div>

      <header id="overview" class="hero-panel">
        <div class="hero-copy">
          <p class="eyebrow">{{ activePageMeta.eyebrow }}</p>
          <h2>{{ activePageMeta.title }}</h2>
          <p>{{ activePageMeta.description }}</p>
        </div>
        <div v-if="selectedBucket" class="hero-context-badge">
          <span>Active Bucket</span>
          <strong>{{ selectedBucket }}</strong>
        </div>
      </header>

      <p v-if="errorMessage" class="alert" data-testid="error-alert">
        <span>{{ errorMessage }}</span>
        <small v-if="errorRequestId">Request ID {{ errorRequestId }}</small>
      </p>
      <section
        v-if="adminActionRemediation"
        class="admin-remediation-panel"
        data-testid="admin-action-remediation-panel"
        role="alert"
        aria-live="polite"
      >
        <div class="admin-remediation-copy">
          <p class="eyebrow">Admin remediation</p>
          <h3 data-testid="admin-action-remediation-title">{{ adminActionRemediation.title }}</h3>
          <p data-testid="admin-action-remediation-detail">{{ adminActionRemediation.detail }}</p>
          <small v-if="adminActionErrorLabel" data-testid="admin-action-remediation-code">{{ adminActionErrorLabel }}</small>
        </div>
        <ol data-testid="admin-action-remediation-steps">
          <li v-for="step in adminActionRemediation.steps" :key="step">{{ step }}</li>
        </ol>
        <button
          v-if="adminActionRemediation.action !== 'none'"
          data-testid="admin-action-remediation-primary"
          type="button"
          class="ghost"
          @click="handleAdminRemediationPrimary"
        >
          {{ adminActionRemediation.primaryAction }}
        </button>
      </section>
      <p v-if="isActionPending" class="busy-alert" data-testid="busy-alert" role="status" aria-live="polite">
        {{ t('common.busy') }}
      </p>
      <p v-if="statusMessage" class="success-alert" data-testid="status-alert" role="status" aria-live="polite">
        {{ statusMessage }}
      </p>

      <DashboardPage v-if="activePage === 'dashboard'" />

      <QuickStartPage
        v-if="activePage === 'quick-start'"
        :selected-bucket="selectedBucket"
        :latest-access-key="quickStartAccessKey"
        :new-secret-key="newSecretKey"
        :s3-client-config="s3ClientConfig"
        @create-bucket="handleQuickStartCreateBucket"
        @create-access-key="handleQuickStartCreateAccessKey"
        @open-objects="handleOpenQuickStartObjects"
      />

      <StoragePage
        v-if="activePage === 'storage'"
        :buckets="buckets"
        :bucket-rows="bucketRows"
        :bucket-form="bucketForm"
        :can-create-org-bucket="canCreateOrgBucket"
        :is-admin="isAdmin"
        :organizations="organizations"
        :is-logged-in="isLoggedIn"
        :selected-bucket="selectedBucket"
        :storage-profiles="storageProfiles"
        :bucket-storage-profile="bucketStorageProfile"
        :bucket-directory-tree="bucketDirectoryTree"
        :bucket-directory-tree-loading="bucketDirectoryTreeLoading"
        :storage-profile-form="storageProfileForm"
        :storage-profile-requests="storageProfileRequests"
        :storage-profile-next-cursor="storageProfileHistoryNextCursor"
        :storage-profile-requests-loading="storageProfileHistoryLoading"
        :format-date-time="formatDateTime"
        :status-class="statusClass"
        @create-bucket="handleCreateBucket"
        @select-bucket="selectBucket"
        @sync-bucket="handleSyncBucket"
        @delete-bucket="handleDeleteBucket"
        @create-storage-profile-request="handleCreateStorageProfileRequest"
        @refresh-bucket-storage-profile="loadStorageProfileDetails"
        @load-more-storage-profile-requests="handleLoadMoreStorageProfileRequests"
        @refresh-directory-tree="loadBucketDirectoryTree"
        @open-directory-in-objects="handleOpenDirectoryInObjects"
      />

      <ObjectPage v-if="activePage === 'objects'" @pause-upload="handlePauseUpload" />

      <DeveloperPage
        v-if="activePage === 'developer'"
        :access-key-form="accessKeyForm"
        :buckets="buckets"
        :is-logged-in="isLoggedIn"
        :new-secret-key="newSecretKey"
        :access-keys="accessKeys"
        :audit-logs="auditLogs"
        :selected-bucket="selectedBucket"
        :s3-client-config="s3ClientConfig"
        :format-key-scope="formatKeyScope"
        @create-access-key="handleCreateAccessKey"
        @add-access-key-scope="handleAddAccessKeyScope"
        @remove-access-key-scope="handleRemoveAccessKeyScope"
        @rotate-access-key="handleRotateAccessKey"
        @delete-access-key="handleDeleteAccessKey"
        @bulk-disable-access-keys="handleBulkDisableAccessKeys"
      />

      <AdminPage v-if="activePage === 'admin'" />

      <AuditPage
        v-if="activePage === 'audit'"
        :is-admin="isAdmin"
        :is-logged-in="isLoggedIn"
        :audit-filter="auditFilter"
        :audit-logs="auditLogs"
        :audit-next-cursor="auditNextCursor"
        @load-audit-logs="handleLoadAuditLogs"
        @export-audit-csv="handleExportAuditCsv"
        @reset-audit-filter="handleResetAuditFilter"
        @load-next-audit-logs="handleLoadNextAuditLogs"
      />

      <DevDocsPage v-if="activePage === 'docs'" />
    </section>

    <div
      v-if="confirmDialog.open"
      class="modal-backdrop"
      data-testid="confirm-backdrop"
      role="presentation"
      @click.self="closeConfirmDialog"
    >
      <section class="confirm-modal" data-testid="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="confirm-dialog-title">
        <div>
          <p class="eyebrow">Confirm</p>
          <h3 id="confirm-dialog-title">{{ confirmDialog.title }}</h3>
        </div>
        <p>{{ confirmDialog.message }}</p>
        <div class="modal-actions">
          <button data-testid="confirm-cancel-button" type="button" class="ghost" :disabled="confirmDialog.pending" @click="closeConfirmDialog">
            취소
          </button>
          <button data-testid="confirm-submit-button" type="button" class="danger" :disabled="confirmDialog.pending" @click="handleConfirmDialogAction">
            {{ confirmDialog.pending ? '처리 중' : confirmDialog.confirmLabel }}
          </button>
        </div>
      </section>
    </div>
  </main>
</template>

<script setup>
import { computed, defineAsyncComponent, nextTick, onMounted, onUnmounted, provide, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  getAccessKeys,
  getBuckets,
  getDashboardReadiness,
  getOrganizationUsage,
  getOrganizations,
  logout as logoutApi,
} from '@/services/api'
import { useAuthStore } from '@/stores/auth'
import { summarizeBuckets } from '@/utils/buckets'
import { createDefaultDashboardReadiness, navigationItems, pageMeta } from '@/utils/dashboardDefaults'
import { formatDateTime, formatKeyScope, statusClass } from '@/utils/formatters'
import { useI18n } from '@/utils/i18n'
import { useTheme } from '@/utils/theme'
import AppSidebar from '@/components/common/AppSidebar.vue'
import {
  ADMIN_WORKSPACE_KEY,
  DASHBOARD_WORKSPACE_KEY,
  OBJECT_WORKSPACE_KEY,
} from '@/composables/workspaceKeys'
import { useAdminBillingWorkspace } from '@/composables/useAdminBillingWorkspace'
import { useAdminOperationsWorkspace } from '@/composables/useAdminOperationsWorkspace'
import { useDashboardWorkspace } from '@/composables/useDashboardWorkspace'
import { useObjectWorkspace } from '@/composables/useObjectWorkspace'
import { useStorageWorkspace } from '@/composables/useStorageWorkspace'

const { t, toggleLocale } = useI18n()
const { isDark, toggleTheme } = useTheme()

const AdminPage = defineAsyncComponent(() => import('@/components/admin/AdminPage.vue'))
const AuditPage = defineAsyncComponent(() => import('@/components/audit/AuditPage.vue'))
const DashboardPage = defineAsyncComponent(() => import('@/components/dashboard/DashboardPage.vue'))
const DevDocsPage = defineAsyncComponent(() => import('@/components/docs/DevDocsPage.vue'))
const QuickStartPage = defineAsyncComponent(() => import('@/components/quickstart/QuickStartPage.vue'))
const DeveloperPage = defineAsyncComponent(() => import('@/components/developer/DeveloperPage.vue'))
const ObjectPage = defineAsyncComponent(() => import('@/components/objects/ObjectPage.vue'))
const StoragePage = defineAsyncComponent(() => import('@/components/storage/StoragePage.vue'))

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const session = auth.state
const isLoggedIn = auth.isLoggedIn
const isAdmin = auth.isAdmin
const isOrgAdmin = auth.isOrgAdmin
const isAuditor = auth.isAuditor
const canUseAdminTools = auth.canUseAdminTools
const canUseAuditTools = auth.canUseAuditTools

const confirmDialog = reactive({ open: false, title: '', message: '', confirmLabel: '확인', pending: false, action: null })
const errorMessage = ref('')
const errorRequestId = ref('')
const errorCode = ref('')
const errorStatus = ref(0)
const statusMessage = ref('')
const actionPendingCount = ref(0)
const isActionPending = computed(() => actionPendingCount.value > 0)

const activePage = computed(() => {
  const path = route.path === '/' ? '/dashboard' : route.path
  return navigationItems.find((item) => item.to === path)?.page ?? 'dashboard'
})

const activePageMeta = computed(() => {
  const page = activePage.value in pageMeta ? activePage.value : 'dashboard'
  const fallback = pageMeta[page]
  return {
    eyebrow: t(`pages.${page}.eyebrow`, fallback.eyebrow),
    title: t(`pages.${page}.title`, fallback.title),
    description: t(`pages.${page}.description`, fallback.description),
  }
})

const adminActionErrorLabel = computed(() => {
  if (!errorCode.value && !errorStatus.value) return ''
  if (errorCode.value && errorStatus.value) return `${errorCode.value} / HTTP ${errorStatus.value}`
  return errorCode.value || `HTTP ${errorStatus.value}`
})

const adminActionRemediation = computed(() => {
  if (activePage.value !== 'admin' || !errorMessage.value) return null
  const code = String(errorCode.value || '').toUpperCase()
  const status = Number(errorStatus.value || 0)

  if (status === 401 || code === 'AUTHENTICATION_REQUIRED') {
    return {
      title: '세션 확인 필요',
      detail: '관리자 세션이 만료되어 작업이 중단됐습니다.',
      primaryAction: '다시 로그인',
      action: 'login',
      steps: [
        '현재 입력값을 확인합니다.',
        '다시 로그인한 뒤 같은 관리자 작업을 재시도합니다.',
        '반복되면 Request ID로 인증/감사 로그를 조회합니다.',
      ],
    }
  }
  if (status === 403 || code === 'AUTHORIZATION_FAILED') {
    return {
      title: '권한 확인 필요',
      detail: '현재 role 또는 조직 scope로 이 관리자 작업을 실행할 수 없습니다.',
      primaryAction: '상태 새로고침',
      action: 'refresh',
      steps: [
        '관리자 role과 조직 scope를 확인합니다.',
        'AdminRbacPolicy allowlist와 bucket permission을 함께 점검합니다.',
        '권한 변경 후 최신 상태를 다시 불러옵니다.',
      ],
    }
  }
  if (status === 400 || code === 'VALIDATION_ERROR') {
    return {
      title: '입력값 확인 필요',
      detail: '요청값이 API contract나 현재 상태 전이 조건과 맞지 않습니다.',
      primaryAction: '입력값 수정',
      action: 'none',
      steps: [
        '필수 입력값과 숫자 범위를 확인합니다.',
        '대상 상태가 실행 가능한 단계인지 확인합니다.',
        'Request ID로 validation 실패 원인을 감사 로그와 대조합니다.',
      ],
    }
  }
  if (status === 404 || code === 'NOT_FOUND') {
    return {
      title: '대상 확인 필요',
      detail: '선택한 리소스가 삭제됐거나 현재 scope 밖에 있습니다.',
      primaryAction: '목록 새로고침',
      action: 'refresh',
      steps: [
        '관리자 목록을 다시 불러옵니다.',
        '선택한 bucket, 사용자, 조직, 요청 ID가 아직 존재하는지 확인합니다.',
        '조직 scope가 바뀐 경우 올바른 계정으로 다시 시도합니다.',
      ],
    }
  }
  if (status === 409 || code.includes('CONFLICT')) {
    return {
      title: '상태 충돌 확인 필요',
      detail: '다른 작업이 먼저 반영됐거나 현재 상태에서 실행할 수 없는 요청입니다.',
      primaryAction: '최신 상태 새로고침',
      action: 'refresh',
      steps: [
        '최신 상태를 다시 불러옵니다.',
        '승인, 적용, 비활성화 같은 선행 작업이 이미 끝났는지 확인합니다.',
        '같은 대상을 여러 탭에서 처리 중인지 점검합니다.',
      ],
    }
  }
  return {
    title: '관리자 작업 실패',
    detail: '요청이 완료되지 않았습니다. 상태를 다시 불러온 뒤 같은 작업을 재시도합니다.',
    primaryAction: '상태 새로고침',
    action: 'refresh',
    steps: [
      '최신 서버 상태를 확인합니다.',
      'Request ID로 backend 로그와 감사 로그를 찾습니다.',
      '반복 실패 시 입력값, 권한, 대상 상태를 함께 점검합니다.',
    ],
  }
})

let stopAuthSync = () => {}
let sessionRedirectPending = false
let dashboardAutoRefreshTimer = null
let dashboardAutoRefreshRunning = false
let dashboardReadinessNormalizerPromise = null
let dashboardReadinessApplyVersion = 0
const dashboardReadinessInitialState = JSON.stringify(createDefaultDashboardReadiness())

function canAccessNavigationItem(item) {
  if (!item.roles?.length) return true
  if (!isLoggedIn.value) {
    return item.roles.includes('USER') && !item.roles.includes('AUDITOR')
  }
  return item.roles.includes(session.user?.role)
}

const visibleNavigationItems = computed(() => navigationItems.filter(canAccessNavigationItem))
const visiblePrimaryNavigationItems = computed(() => visibleNavigationItems.value.filter((item) => item.page !== 'docs'))
const docsNavigationItem = computed(() => visibleNavigationItems.value.find((item) => item.page === 'docs') || null)

function focusPanel(panelId) {
  if (!panelId || typeof document === 'undefined') return
  const element = document.getElementById(panelId)
  if (!element) return
  if (!element.hasAttribute('tabindex')) {
    element.setAttribute('tabindex', '-1')
  }
  element.scrollIntoView({ behavior: 'smooth', block: 'start' })
  element.focus({ preventScroll: true })
}

function openConfirmDialog({ title, message, confirmLabel, action }) {
  Object.assign(confirmDialog, { open: true, title, message, confirmLabel: confirmLabel || '확인', pending: false, action })
}

function closeConfirmDialog() {
  if (confirmDialog.pending) return
  Object.assign(confirmDialog, { open: false, title: '', message: '', confirmLabel: '확인', pending: false, action: null })
}

async function handleConfirmDialogAction() {
  if (!confirmDialog.action) {
    closeConfirmDialog()
    return
  }
  confirmDialog.pending = true
  const shouldClose = await confirmDialog.action()
  confirmDialog.pending = false
  if (shouldClose !== false) {
    closeConfirmDialog()
  }
}

async function runAction(action) {
  clearError()
  clearStatusMessage()
  actionPendingCount.value += 1
  try {
    return await action()
  } catch (error) {
    setError(error)
    return null
  } finally {
    actionPendingCount.value = Math.max(0, actionPendingCount.value - 1)
  }
}

async function runCommand(command) {
  await command()
  return true
}

function setError(error) {
  errorMessage.value = error?.message || '요청 처리 중 오류가 발생했습니다.'
  errorRequestId.value = error?.requestId || ''
  errorCode.value = error?.code || ''
  errorStatus.value = Number(error?.status || 0)
  clearStatusMessage()
}

function setErrorMessage(message) {
  errorMessage.value = message
  errorRequestId.value = ''
  errorCode.value = ''
  errorStatus.value = 0
  clearStatusMessage()
}

function clearError() {
  errorMessage.value = ''
  errorRequestId.value = ''
  errorCode.value = ''
  errorStatus.value = 0
}

async function handleAdminRemediationPrimary() {
  const action = adminActionRemediation.value?.action
  if (action === 'login') {
    handleSessionExpired()
    return
  }
  if (action === 'refresh') {
    await refreshAll()
  }
}

function setStatusMessage(message) {
  clearError()
  statusMessage.value = message
}

function clearStatusMessage() {
  statusMessage.value = ''
}

async function safeRequest(action, fallback) {
  try {
    return await action()
  } catch {
    return fallback
  }
}

function localDateTimeToIso(value) {
  return value ? new Date(value).toISOString() : ''
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function loadDashboardReadinessNormalizer() {
  if (!dashboardReadinessNormalizerPromise) {
    dashboardReadinessNormalizerPromise = import('@/utils/dashboardReadiness')
  }
  return dashboardReadinessNormalizerPromise
}

async function applyDashboardReadiness(data) {
  const version = ++dashboardReadinessApplyVersion
  const { normalizeDashboardReadiness } = await loadDashboardReadinessNormalizer()
  if (version !== dashboardReadinessApplyVersion) {
    return
  }
  Object.assign(ctx.dashboard.dashboardReadiness, normalizeDashboardReadiness(data))
}

function resetDashboardReadiness() {
  dashboardReadinessApplyVersion += 1
  Object.assign(ctx.dashboard.dashboardReadiness, JSON.parse(dashboardReadinessInitialState))
}

async function handleRefreshDashboardReadiness() {
  await runAction(async () => {
    const result = await getDashboardReadiness()
    await applyDashboardReadiness(result.data)
    setStatusMessage('Demo/deployment readiness recalculated.')
  })
}

const ctx = {
  shell: {
    route,
    router,
    auth,
    session,
    isLoggedIn,
    isAdmin,
    isOrgAdmin,
    isAuditor,
    canUseAdminTools,
    canUseAuditTools,
    activePage,
    errorCode,
    errorStatus,
    canAccessNavigationItem,
    focusPanel,
    openConfirmDialog,
    closeConfirmDialog,
    handleConfirmDialogAction,
    runAction,
    runCommand,
    setError,
    setErrorMessage,
    clearError,
    setStatusMessage,
    clearStatusMessage,
    safeRequest,
    localDateTimeToIso,
    downloadBlob,
    loadDashboardReadinessNormalizer,
    applyDashboardReadiness,
    resetDashboardReadiness,
    get dashboardReadinessApplyVersion() {
      return dashboardReadinessApplyVersion
    },
    set dashboardReadinessApplyVersion(value) {
      dashboardReadinessApplyVersion = value
    },
    loadDashboard,
  },
  billing: null,
  storage: null,
  objects: null,
  adminOps: null,
  dashboard: null,
}

ctx.billing = useAdminBillingWorkspace(ctx)
ctx.storage = useStorageWorkspace(ctx)
ctx.objects = useObjectWorkspace(ctx)
ctx.adminOps = useAdminOperationsWorkspace(ctx)
ctx.dashboard = useDashboardWorkspace(ctx)

const {
  buckets,
  bucketForm,
  selectedBucket,
  bucketRows,
  bucketObjectsLabel,
  canCreateOrgBucket,
  storageProfiles,
  bucketStorageProfile,
  bucketDirectoryTree,
  bucketDirectoryTreeLoading,
  storageProfileForm,
  storageProfileRequests,
  storageProfileHistoryNextCursor,
  storageProfileHistoryLoading,
  selectBucket,
  loadSelectedBucketDetails,
  handleCreateBucket,
  handleQuickStartCreateBucket,
  handleOpenQuickStartObjects,
  handleDeleteBucket,
  handleSyncBucket,
  loadStorageProfiles,
  loadAdminStorageProfileRequests,
  loadStorageProfileDetails,
  loadBucketDirectoryTree,
  handleCreateStorageProfileRequest,
  handleLoadMoreStorageProfileRequests,
  resetStorageSessionState,
  resetStorageAdminState,
} = ctx.storage

async function handleOpenDirectoryInObjects(prefix = '') {
  ctx.objects.objectPrefix.value = prefix || ''
  ctx.objects.objectViewMode.value = 'active'
  await router.push('/objects')
  await ctx.objects.loadObjects()
}

const {
  objects,
  objectPrefixes,
  objectViewMode,
  uploadState,
  uploadController,
  nextActionLabel,
  refreshPendingMultipartUploads,
  loadObjects,
  handlePauseUpload,
  resetObjectSessionState,
} = ctx.objects

const {
  loadBillingPricingPolicy,
  loadChargebackPanel,
  resetBillingState,
} = ctx.billing

const {
  accessKeyForm,
  accessKeys,
  newSecretKey,
  quickStartAccessKey,
  s3ClientConfig,
  users,
  usersNextCursor,
  organizations,
  organizationUsages,
  auditFilter,
  auditLogs,
  auditNextCursor,
  objectShareAnalytics,
  lifecycleRules,
  lifecycleRulesNextCursor,
  lifecycleRuleConflicts,
  retentionPolicy,
  executionLogRetention,
  storageExpansionSummary,
  storageExpansionRequests,
  storageExpansionExecutions,
  loadS3ClientConfig,
  loadRetentionStatus,
  loadStorageExpansionExecutionLogRetentionStatus,
  loadUsers,
  loadTeams,
  syncTeamFormDefaults,
  syncAccessKeyBucketSelection,
  loadAdminUsage,
  loadQuotaPolicies,
  loadStorageLayouts,
  loadStorageExpansionRequests,
  loadStorageExpansionSummary,
  loadStorageExpansionRunnerPreflight,
  loadObjectSharePolicy,
  loadEnterpriseAuthPlan,
  refreshObjectShareAnalytics,
  refreshLifecycleRules,
  refreshLifecycleRuleConflicts,
  handleLoadAuditLogs,
  handleLoadNextAuditLogs,
  handleResetAuditFilter,
  handleExportAuditCsv,
  handleCreateAccessKey,
  handleQuickStartCreateAccessKey,
  handleAddAccessKeyScope,
  handleRemoveAccessKeyScope,
  handleRotateAccessKey,
  handleDeleteAccessKey,
  handleBulkDisableAccessKeys,
  handleRunObjectRetentionPurge,
  handleRunStorageExpansionExecutionLogRetention,
  resetAdminOperationsSessionState,
  resetAdminOperationsAdminState,
} = ctx.adminOps

const {
  health,
  usage,
  dashboardLoadState,
  statusItems,
  dashboardAutoRefreshIntervalMs,
  loadHealth,
  loadDashboardWidgetCatalog,
  loadDashboardLayout,
  loadDashboardLayoutPresets,
  loadDashboardLayoutDefaults,
  loadDashboardSummary,
  loadStorageBackendStatus,
  loadBackupStatus,
  loadDataFlowMonitoring,
  loadDataFlowDailyRollup,
  loadDataFlowRetention,
  loadDataFlowStorageStatus,
  resetDashboardSessionState,
  resetDashboardAdminState,
} = ctx.dashboard

provide(DASHBOARD_WORKSPACE_KEY, {
  ...ctx.dashboard,
  loadDashboard,
  isAdmin,
  isLoggedIn,
  dashboardLayoutPending: computed(() => ctx.dashboard.dashboardLayoutSync.pending),
  dashboardLoading: computed(() => ctx.dashboard.dashboardLoadState.loading),
  dashboardLoadError: computed(() => ctx.dashboard.dashboardLoadState.error),
  canCreateDashboardLayoutPreset: isAdmin,
  canImportDashboardLayoutPreset: isAdmin,
  canExportDashboardLayoutPresetBundle: isAdmin,
  canImportDashboardLayoutPresetBundle: isAdmin,
  canManageDashboardLayoutDefaults: isAdmin,
  loadSelectedBucketDetails,
  handleRunObjectRetentionPurge,
  handleRunStorageExpansionExecutionLogRetention,
  handleRefreshDashboardReadiness,
  selectedBucket,
  objectViewMode,
  uploadState,
  nextActionLabel,
  auditLogs,
  auditNextCursor,
  objectShareAnalytics,
  accessKeys,
  users,
  usersNextCursor,
  organizations,
  lifecycleRules,
  lifecycleRulesNextCursor,
  lifecycleRuleConflicts,
  retentionPolicy,
  executionLogRetention,
  storageExpansionSummary,
  storageExpansionRequests,
  storageExpansionExecutions,
  bucketObjectsLabel,
})

provide(OBJECT_WORKSPACE_KEY, {
  ...ctx.objects,
  selectedBucket,
})

provide(ADMIN_WORKSPACE_KEY, {
  ...ctx.adminOps,
  ...ctx.billing,
  buckets,
  selectedBucket,
  canShowBucketPermissions: ctx.storage.canShowBucketPermissions,
  bucketPermissionForm: ctx.storage.bucketPermissionForm,
  bucketPermissions: ctx.storage.bucketPermissions,
  canUseBucketLifecycle: ctx.storage.canUseBucketLifecycle,
  bucketLifecycleXml: ctx.storage.bucketLifecycleXml,
  canUseBucketTags: ctx.storage.canUseBucketTags,
  bucketTags: ctx.storage.bucketTags,
  handleGrantBucketPermissions: ctx.storage.handleGrantBucketPermissions,
  handleRevokeBucketPermission: ctx.storage.handleRevokeBucketPermission,
  loadBucketLifecycleXml: ctx.storage.loadBucketLifecycleXml,
  handlePutBucketLifecycleXml: ctx.storage.handlePutBucketLifecycleXml,
  handleDeleteBucketLifecycleXml: ctx.storage.handleDeleteBucketLifecycleXml,
  loadBucketTags: ctx.storage.loadBucketTags,
  handlePutBucketTags: ctx.storage.handlePutBucketTags,
  handleDeleteBucketTags: ctx.storage.handleDeleteBucketTags,
  adminStorageProfileRequests: ctx.storage.adminStorageProfileRequests,
  storageProfileRequests: ctx.storage.adminStorageProfileRequests,
  storageProfileStatusFilter: ctx.storage.storageProfileStatusFilter,
  storageProfileNextCursor: ctx.storage.storageProfileNextCursor,
  storageProfileRequestsLoading: ctx.storage.storageProfileRequestsLoading,
  storageProfileAdminNote: ctx.storage.storageProfileAdminNote,
  handleStorageProfileStatusFilter: ctx.storage.handleStorageProfileStatusFilter,
  handleLoadMoreAdminStorageProfileRequests: ctx.storage.handleLoadMoreAdminStorageProfileRequests,
  handleUpdateStorageProfileRequestStatus: ctx.storage.handleUpdateStorageProfileRequestStatus,
  handleApplyStorageProfileRequest: ctx.storage.handleApplyStorageProfileRequest,
  isLoggedIn,
  isAdmin,
  canUseAdminTools,
  session,
})

watch(dashboardAutoRefreshIntervalMs, (intervalMs) => {
  restartDashboardAutoRefresh(intervalMs)
}, { immediate: true })

watch(activePage, async (page, previousPage) => {
  if (!isLoggedIn.value || page === previousPage) return
  await loadDashboard({ page })
})

onMounted(async () => {
  stopAuthSync = auth.startAuthSync(handleSessionExpired)
  refreshPendingMultipartUploads()
  if (isLoggedIn.value || await auth.restoreSession()) {
    await loadDashboard()
    if (route.query.notice === 'admin-role-required') {
      setStatusMessage('Your account does not have admin access. Opened the developer console instead.')
    }
    return
  }
  await loadHealth()
})

onUnmounted(() => {
  uploadController.value?.abort()
  stopDashboardAutoRefresh()
  stopAuthSync()
})

async function refreshAll() {
  refreshPendingMultipartUploads()
  if (isLoggedIn.value) {
    await loadDashboard()
    return
  }
  await loadHealth()
}

function restartDashboardAutoRefresh(intervalMs = dashboardAutoRefreshIntervalMs.value) {
  stopDashboardAutoRefresh()
  if (!intervalMs || intervalMs <= 0 || typeof window === 'undefined') return
  dashboardAutoRefreshTimer = window.setInterval(() => {
    void refreshDashboardAutoData()
  }, intervalMs)
}

function stopDashboardAutoRefresh() {
  if (!dashboardAutoRefreshTimer || typeof window === 'undefined') return
  window.clearInterval(dashboardAutoRefreshTimer)
  dashboardAutoRefreshTimer = null
}

async function refreshDashboardAutoData() {
  if (dashboardAutoRefreshRunning || !isLoggedIn.value || activePage.value !== 'dashboard') return
  dashboardAutoRefreshRunning = true
  try {
    await loadDashboard({ background: true })
  } finally {
    dashboardAutoRefreshRunning = false
  }
}

async function loadDashboard(options = {}) {
  const background = options?.background === true
  const page = options?.page || activePage.value
  const isDashboardPage = page === 'dashboard'
  const isStoragePage = page === 'storage'
  const isObjectPage = page === 'objects'
  const isDeveloperPage = page === 'developer'
  const isAdminPage = page === 'admin'
  const isAuditPage = page === 'audit'
  const needsBuckets = !isAuditPage
  const needsAccessKeys = isDashboardPage || isDeveloperPage || isAdminPage
  if (!background) {
    clearError()
    dashboardLoadState.loading = true
    dashboardLoadState.error = ''
  }
  refreshPendingMultipartUploads()
  try {
    if (isDashboardPage) {
      await loadDashboardWidgetCatalog()
      await Promise.all([loadDashboardLayout(), loadDashboardLayoutPresets(), loadDashboardLayoutDefaults()])
    }
    const dashboardSummaryLoaded = canUseAuditTools.value && isDashboardPage
      ? await loadDashboardSummary()
      : false
    if (!dashboardSummaryLoaded) {
      await loadHealth()
    }
    if (isDashboardPage) {
      await loadStorageBackendStatus()
    }

    const [bucketResult, keyResult] = await Promise.all([
      needsBuckets ? safeRequest(() => getBuckets(), { items: [] }) : null,
      needsAccessKeys ? safeRequest(() => getAccessKeys(), { items: [] }) : null,
    ])

    if (bucketResult) {
      buckets.value = bucketResult.items || []
    }
    if (keyResult) {
      accessKeys.value = keyResult.items || []
      syncAccessKeyBucketSelection()
    }
    if (isStoragePage) {
      await loadStorageProfiles()
    } else if (isAdminPage) {
      await loadAdminStorageProfileRequests()
    }
    if (isDeveloperPage) {
      await loadS3ClientConfig()
    }
    if (bucketResult && !dashboardSummaryLoaded) {
      Object.assign(usage, summarizeBuckets(buckets.value))
    }

    if (!selectedBucket.value && buckets.value.length > 0) {
      selectedBucket.value = buckets.value[0].name
    }

    if (canUseAdminTools.value) {
      const needsUsers = isDashboardPage || isAdminPage
      const needsOrganizations = isDashboardPage || isStoragePage || isAdminPage
      const needsOrganizationUsage = isAdminPage
      const needsTeams = isAdminPage
      const [, organizationResult, organizationUsageResult] = await Promise.all([
        needsUsers ? loadUsers() : Promise.resolve(),
        needsOrganizations ? safeRequest(() => getOrganizations(), { items: [] }) : Promise.resolve(null),
        needsOrganizationUsage ? safeRequest(() => getOrganizationUsage(), { items: [] }) : Promise.resolve(null),
        needsTeams ? loadTeams() : Promise.resolve(),
      ])
      if (organizationResult) organizations.value = organizationResult.items || []
      if (organizationUsageResult) organizationUsages.value = organizationUsageResult.items || []
      if (needsTeams) syncTeamFormDefaults()
      if (isAdminPage) {
        await Promise.all([loadBillingPricingPolicy(), loadChargebackPanel()])
      }
    } else {
      resetAdminOperationsAdminState()
      resetBillingState()
    }

    if (isAdmin.value && isDashboardPage) {
      await Promise.all([
        dashboardSummaryLoaded ? Promise.resolve() : loadAdminUsage(),
        dashboardSummaryLoaded ? Promise.resolve() : loadBackupStatus(),
        dashboardSummaryLoaded ? Promise.resolve() : loadRetentionStatus(),
        dashboardSummaryLoaded ? loadDataFlowDailyRollup() : loadDataFlowMonitoring(),
        loadDataFlowStorageStatus(),
        loadDataFlowRetention(),
        loadStorageExpansionExecutionLogRetentionStatus(),
        refreshLifecycleRules({ status: 'ALL', targetType: 'ALL' }),
        refreshLifecycleRuleConflicts(),
        loadStorageExpansionRequests(),
        loadStorageLayouts(),
        loadStorageExpansionSummary(),
        dashboardSummaryLoaded ? Promise.resolve() : refreshObjectShareAnalytics(),
        dashboardSummaryLoaded ? Promise.resolve() : handleLoadAuditLogs(),
      ])
    } else if (isAdmin.value && isAdminPage) {
      await Promise.all([
        refreshLifecycleRules(),
        refreshLifecycleRuleConflicts(),
        loadQuotaPolicies(),
        loadStorageExpansionRequests(),
        loadStorageLayouts(),
        loadStorageExpansionSummary(),
        loadStorageExpansionRunnerPreflight(),
        loadObjectSharePolicy(),
        loadEnterpriseAuthPlan(),
        refreshObjectShareAnalytics(),
        handleLoadAuditLogs(),
      ])
    } else if (!isAuditor.value) {
      resetAdminOnlyState()
    }

    if (isAuditPage && canUseAuditTools.value) {
      await handleLoadAuditLogs()
    }

    if (selectedBucket.value) {
      await loadSelectedBucketDetails(page)
    } else if (isObjectPage || isDashboardPage) {
      objects.value = []
      objectPrefixes.value = []
    }

    if (!background) {
      dashboardLoadState.error = errorMessage.value || ''
    }
  } catch (error) {
    if (!background) {
      dashboardLoadState.error = error?.message || 'Dashboard 데이터를 불러오지 못했습니다.'
    }
    setError(error)
  } finally {
    if (!background) {
      dashboardLoadState.loading = false
    }
  }
}

async function handleLogout() {
  await runAction(() => logoutApi())
  resetSessionData()
  await router.push('/login')
}

function handleSessionExpired() {
  resetSessionData()
  const currentRoute = router.currentRoute.value
  if (sessionRedirectPending || !currentRoute?.meta?.requiresAuth) {
    return
  }

  sessionRedirectPending = true
  router.replace({
    name: 'login',
    query: {
      redirect: currentRoute.fullPath || '/dashboard',
      reason: 'session-expired',
    },
  }).finally(() => {
    sessionRedirectPending = false
  })
}

function resetSessionData() {
  resetStorageSessionState()
  resetObjectSessionState()
  resetDashboardSessionState()
  resetBillingState()
  resetAdminOperationsSessionState()
  resetDashboardReadiness()
}

function resetAdminOnlyState() {
  resetStorageAdminState()
  resetDashboardAdminState()
  resetBillingState()
  resetAdminOperationsAdminState()
  resetDashboardReadiness()
}
</script>
