import { computed, reactive, ref } from 'vue'
import {
  applyStorageExpansionExecutionRecord,
  bulkDisableAccessKeys,
  createAccessKey,
  createOrganization,
  createStorageExpansionExecutionPlan,
  createStorageExpansionExecutionRecord,
  createStorageExpansionGitOpsPlan,
  createStorageExpansionRequest,
  createStorageLayoutPlan,
  createTeam,
  createUser,
  deleteAccessKey,
  deleteObject,
  deleteObjectLifecycleRule,
  deleteQuotaPolicy,
  deleteTeam,
  downloadStorageExpansionGitOpsArtifactBundle,
  downloadStorageExpansionManifestArtifact,
  dryRunObjectLifecycleRule,
  getAuditLogs,
  getEnterpriseAuthPlan,
  getObjectLifecycleConflicts,
  getObjectLifecycleRules,
  getObjectLifecycleS3Xml,
  getObjectRetentionStatus,
  getObjectShareAnalytics,
  getObjectSharePolicy,
  getQuotaPolicies,
  getQuotaPolicyHistory,
  getS3ClientConfig,
  getStorageExpansionExecutionLogRetentionStatus,
  getStorageExpansionExecutions,
  getStorageExpansionRequestManifest,
  getStorageExpansionRequests,
  getStorageExpansionRunnerPreflight,
  getStorageExpansionSummary,
  getStorageLayoutCapabilities,
  getStorageLayoutPlans,
  getTeams,
  getUsers,
  importObjectLifecycleS3Xml,
  recordStorageExpansionDryRunExecution,
  recordStorageExpansionGitOpsPrExecution,
  rotateAccessKey,
  runObjectRetentionPurge,
  runStorageExpansionApplyExecution,
  runStorageExpansionDryRunExecution,
  runStorageExpansionExecutionLogRetention,
  runStorageExpansionGitOpsPrExecution,
  runStorageExpansionRollbackExecution,
  saveObjectLifecycleRule,
  saveObjectSharePolicy,
  saveQuotaPolicy,
  simulateStorageLayoutPlan,
  updateStorageExpansionRequestStatus,
  updateStorageLayoutPlanStatus,
  updateUserStatus,
} from '../services/api.js'
import { BYTES_PER_GIB } from '../utils/dashboardDefaults.js'

export function useAdminOperationsWorkspace(ctx) {
  const retentionPolicy = reactive({
    enabled: false,
    retentionDays: 0,
    batchSize: 0,
    purgedObjectCount: 0,
    failedObjectCount: 0,
    failedRunCount: 0,
    lastPurgedCount: null,
    pending: false,
  })

  const executionLogRetention = reactive({
    enabled: false,
    retentionDays: 0,
    batchSize: 0,
    pendingOutputCount: 0,
    redactedOutputCount: 0,
    failedRunCount: 0,
    lastRedactedOutputCount: null,
    pending: false,
  })


  const objectSharePolicy = reactive({
    requirePassword: false,
    requireIpAllowlist: false,
    maxExpiresSeconds: 604800,
    maxDownloadsLimit: null,
    updatedAt: null,
  })

  const objectSharePolicyForm = reactive({
    requirePassword: false,
    requireIpAllowlist: false,
    maxExpiresSeconds: 604800,
    maxDownloadsLimit: '',
    pending: false,
  })

  const objectShareAnalytics = reactive({
    totalLinks: 0,
    activeLinks: 0,
    expiredLinks: 0,
    revokedLinks: 0,
    limitReachedLinks: 0,
    passwordProtectedLinks: 0,
    ipRestrictedLinks: 0,
    totalDownloads: 0,
    lastAccessedAt: null,
    recentLinks: [],
  })

  const objectShareAnalyticsFilter = reactive({ bucketName: '', status: '', limit: 10 })

  const enterpriseAuthPlan = ref(defaultEnterpriseAuthPlan())

  const accessKeyForm = reactive({ name: 'local-dev-key', expiresAt: '', scopeBucket: '', scopePermissions: ['READ', 'WRITE', 'DELETE'], scopes: [] })

  const userForm = reactive({ loginId: '', email: '', name: '', password: '', role: 'USER', organizationId: '' })

  const organizationForm = reactive({ name: '', description: '', defaultQuotaTb: 10 })

  const teamForm = reactive({ organizationId: '', name: '', description: '', memberIds: [] })

  const quotaPolicyForm = reactive({ targetType: 'USER', targetId: '', targetSearch: '', quotaGb: 100, reason: '', editingKey: '' })

  const storageExpansionForm = reactive({ capacityGb: 1024, serverCount: 4, volumesPerServer: 1, reason: '' })

  const storageLayoutForm = reactive({
    layoutCode: 'RAID6',
    storageClassName: 'osmu-storage',
    serverCount: 4,
    volumesPerServer: 1,
    volumeSizeGiB: 1024,
    reason: '',
  })

  const storageExpansionExecutionForm = reactive({
    requestId: '',
    executionType: 'HELM_DIFF',
    result: 'SUCCESS',
    command: '',
    output: '',
    externalUrl: '',
    artifactSha256: '',
    notes: '',
    dryRunType: 'KUBECTL_DIFF',
    dryRunResult: 'SUCCESS',
    dryRunOutput: '',
    dryRunExternalUrl: '',
    dryRunNotes: '',
    applyRunType: 'KUBECTL_APPLY',
    gitOpsPrUrl: '',
    gitOpsMergeSha: '',
    gitOpsPipelineUrl: '',
    gitOpsNotes: '',
    rollbackType: 'HELM_ROLLBACK',
    rollbackHelmRevision: '',
    rollbackKubectlTarget: 'statefulset/osmu-minio',
  })

  const lifecycleRuleForm = reactive({
    ruleId: '',
    name: '',
    enabled: true,
    priority: 100,
    bucketName: '',
    targetType: 'OBJECT_VERSION',
    prefix: '',
    tags: '',
    retentionDays: 30,
    batchSize: 100,
    pending: false,
  })

  const lifecycleRuleConflicts = reactive({ ruleCount: 0, conflictCount: 0, conflicts: [], pending: false })

  const lifecycleRulePreview = reactive({
    ruleId: '',
    ruleName: '',
    targetType: '',
    candidateCount: 0,
    candidateBytes: 0,
    cutoff: '',
    truncated: false,
    candidates: [],
    pendingRuleId: '',
  })

  const lifecycleXml = reactive({ content: '', importedCount: null, pending: false })

  const auditFilter = reactive({ eventType: '', actorId: '', requestId: '', targetType: '', targetId: '', result: '', from: '', to: '', limit: 50 })

  const accessKeys = ref([])

  const users = ref([])

  const usersNextCursor = ref('')

  const usersLoading = ref(false)

  let userLoadSequence = 0

  const organizations = ref([])

  const organizationUsages = ref([])

  const teams = ref([])

  const teamOrganizationFilter = ref('')

  const teamsNextCursor = ref('')

  const teamsLoading = ref(false)

  let teamLoadSequence = 0

  const quotaPolicies = ref([])

  const quotaPoliciesNextCursor = ref('')

  const quotaPoliciesLoading = ref(false)

  let quotaPolicyLoadSequence = 0

  const quotaPolicyHistory = ref([])

  const storageExpansionRequests = ref([])

  const storageExpansionStatusFilter = ref('OPEN')

  const storageExpansionNextCursor = ref('')

  const storageExpansionRequestsLoading = ref(false)

  let storageExpansionRequestLoadSequence = 0

  const storageLayoutCatalog = ref([])

  const storageLayoutPlans = ref([])

  const storageLayoutStatusFilter = ref('OPEN')

  const storageLayoutNextCursor = ref('')

  const storageLayoutPlansLoading = ref(false)

  const storageLayoutSimulation = ref(null)

  let storageLayoutPlanLoadSequence = 0

  const storageExpansionManifest = ref(null)

  const storageExpansionExecutionPlan = ref(null)

  const storageExpansionGitOpsPlan = ref(null)

  const storageExpansionExecutions = ref([])

  const storageExpansionExecutionHistoryRequest = ref(null)

  const storageExpansionExecutionNextCursor = ref('')

  const storageExpansionExecutionsLoading = ref(false)

  let storageExpansionExecutionLoadSequence = 0

  const storageExpansionApplyEvidence = ref('')

  const storageExpansionSummary = reactive({
    requestCount: 0,
    openRequestCount: 0,
    plannedRequestCount: 0,
    approvedRequestCount: 0,
    appliedRequestCount: 0,
    rejectedRequestCount: 0,
    totalRequestedCapacityBytes: 0,
    openRequestedCapacityBytes: 0,
    totalEstimatedUsableCapacityBytes: 0,
    openEstimatedUsableCapacityBytes: 0,
    executionCount: 0,
    successExecutionCount: 0,
    failedExecutionCount: 0,
    skippedExecutionCount: 0,
    timedOutExecutionCount: 0,
    latestRequest: null,
    latestExecution: null,
    recentExecutions: [],
  })

  const storageExpansionRunnerPreflight = reactive({
    status: 'DISABLED',
    ready: false,
    enabledRunnerCount: 0,
    failedCheckCount: 0,
    checks: [],
  })

  const s3ClientConfig = reactive({
    endpoint: '',
    region: '',
    signatureVersion: '',
    service: '',
    pathStyleSupported: true,
    virtualHostedStyleEnabled: false,
    virtualHostedStyleDomainSuffixes: [],
  })

  const lifecycleRules = ref([])

  const lifecycleRuleStatusFilter = ref('ALL')

  const lifecycleRuleTargetFilter = ref('ALL')

  const lifecycleRulesNextCursor = ref('')

  const lifecycleRulesLoading = ref(false)

  let lifecycleRuleLoadSequence = 0

  const auditLogs = ref([])

  const auditNextCursor = ref('')

  const quickStartAccessKey = ref('')

  const newSecretKey = ref('')

  const quotaPolicyAllTargetOptions = computed(() => {
    if (quotaPolicyForm.targetType === 'ORGANIZATION') {
      return organizations.value.map((organization) => ({ id: String(organization.id), label: `${organization.name} (#${organization.id})` }))
    }
    if (quotaPolicyForm.targetType === 'BUCKET') {
      return ctx.storage.buckets.value.map((bucket) => ({ id: String(bucket.id), label: `${bucket.name} (#${bucket.id})` }))
    }
    return users.value.map((user) => ({ id: String(user.id), label: `${user.loginId} (#${user.id})` }))
  })

  const quotaPolicyTargetOptions = computed(() => {
    const query = quotaPolicyForm.targetSearch.trim().toLowerCase()
    if (!query) return quotaPolicyAllTargetOptions.value
    return quotaPolicyAllTargetOptions.value.filter((target) => target.label.toLowerCase().includes(query))
  })


  async function loadEnterpriseAuthPlan() {
    const result = await ctx.shell.safeRequest(() => getEnterpriseAuthPlan(), null)
    enterpriseAuthPlan.value = result?.data || defaultEnterpriseAuthPlan()
  }


  function resetEnterpriseAuthPlan() {
    enterpriseAuthPlan.value = defaultEnterpriseAuthPlan()
  }


  function defaultEnterpriseAuthPlan() {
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
      roleMappings: [],
      gates: [],
      nextImplementationSteps: [],
      generatedAt: '',
    }
  }


  async function loadS3ClientConfig() {
    const result = await ctx.shell.safeRequest(() => getS3ClientConfig(), null)
    if (result?.data) {
      applyS3ClientConfig(result.data)
    }
  }


  async function loadRetentionStatus() {
    const result = await ctx.shell.safeRequest(() => getObjectRetentionStatus(), null)
    if (result?.data) {
      applyRetentionStatus(result.data)
    }
  }


  async function loadStorageExpansionExecutionLogRetentionStatus() {
    const result = await ctx.shell.safeRequest(() => getStorageExpansionExecutionLogRetentionStatus(), null)
    if (result?.data) {
      applyStorageExpansionExecutionLogRetentionStatus(result.data)
    }
  }


  async function handleQuickStartCreateAccessKey({ name, permissions }) {
    if (!ctx.storage.selectedBucket.value) {
      ctx.shell.setErrorMessage('?? ???? ???? ???.')
      return
    }
    const result = await ctx.shell.runAction(() => createAccessKey({
      name: String(name || '').trim() || 'my-app-key',
      bucketScopes: [{ bucketName: ctx.storage.selectedBucket.value, permissions: Array.isArray(permissions) ? permissions : ['READ', 'WRITE'] }],
      expiresAt: null,
    }))
    if (!result?.data) return
    quickStartAccessKey.value = result.data.accessKey || ''
    newSecretKey.value = result.data.secretKey || ''
    await ctx.shell.loadDashboard()
    ctx.shell.setStatusMessage(`${result.data.name || 'Access Key'} ?? ??`)
  }


  async function handleCreateAccessKey() {
    const result = await ctx.shell.runAction(() => createAccessKey({
      name: accessKeyForm.name,
      bucketScopes: accessKeyForm.scopes.map((scope) => ({ bucketName: scope.bucketName, permissions: [...scope.permissions] })),
      expiresAt: ctx.shell.localDateTimeToIso(accessKeyForm.expiresAt) || null,
    }))
    if (result) {
      newSecretKey.value = result.data.secretKey
      await ctx.shell.loadDashboard()
      ctx.shell.setStatusMessage(`${result.data?.name || accessKeyForm.name} Access Key 발급 완료`)
    }
  }


  function handleRotateAccessKey(keyId) {
    ctx.shell.openConfirmDialog({
      title: 'Access Key Secret Rotate',
      message: `Access Key #${keyId} secret을 새로 발급합니다. 기존 Secret Key는 rotation grace period 동안만 허용됩니다.`,
      confirmLabel: 'Rotate',
      action: async () => {
        const result = await ctx.shell.runAction(() => rotateAccessKey(keyId))
        if (!result) return false
        newSecretKey.value = result.data.secretKey
        await ctx.shell.loadDashboard()
        ctx.shell.setStatusMessage(`Access Key #${keyId} Secret Rotate 완료`)
        return true
      },
    })
  }


  function handleDeleteAccessKey(keyId) {
    ctx.shell.openConfirmDialog({
      title: 'Access Key 비활성화',
      message: `Access Key #${keyId}를 비활성화합니다. 기존 S3 클라이언트 접근이 중단됩니다.`,
      confirmLabel: '비활성화',
      action: async () => {
        const result = await ctx.shell.runAction(() => ctx.shell.runCommand(() => deleteAccessKey(keyId)))
        if (!result) return false
        await ctx.shell.loadDashboard()
        ctx.shell.setStatusMessage(`Access Key #${keyId} 비활성화 완료`)
        return true
      },
    })
  }


  function handleBulkDisableAccessKeys(keyIds) {
    const ids = Array.isArray(keyIds) ? [...new Set(keyIds)].filter((keyId) => keyId !== undefined && keyId !== null) : []
    if (ids.length === 0) {
      ctx.shell.setStatusMessage('비활성화할 Access Key 후보가 없습니다.')
      return
    }
    ctx.shell.openConfirmDialog({
      title: 'Access Key Bulk Cleanup',
      message: `${ids.length}개의 만료/미사용 Access Key를 비활성화합니다. 기존 S3 클라이언트 접근이 중단됩니다.`,
      confirmLabel: 'Bulk disable',
      action: async () => {
        const result = await ctx.shell.runAction(() => bulkDisableAccessKeys(ids))
        if (!result?.data) return false
        await ctx.shell.loadDashboard()
        ctx.shell.setStatusMessage(`${result.data.disabledCount}개 Access Key 비활성화 완료 / ${result.data.skippedCount}개 건너뜀`)
        return true
      },
    })
  }


  function handleAddAccessKeyScope() {
    if (!accessKeyForm.scopeBucket || accessKeyForm.scopePermissions.length === 0) {
      ctx.shell.setErrorMessage('버킷과 권한을 선택해야 합니다.')
      return
    }
    const existing = accessKeyForm.scopes.find((scope) => scope.bucketName === accessKeyForm.scopeBucket)
    if (existing) {
      existing.permissions = ctx.objects.mergePermissions(existing.permissions, accessKeyForm.scopePermissions)
      return
    }
    accessKeyForm.scopes.push({ bucketName: accessKeyForm.scopeBucket, permissions: [...accessKeyForm.scopePermissions] })
  }


  function handleRemoveAccessKeyScope(bucketName) {
    const index = accessKeyForm.scopes.findIndex((scope) => scope.bucketName === bucketName)
    if (index >= 0) {
      accessKeyForm.scopes.splice(index, 1)
    }
  }


  function syncAccessKeyBucketSelection() {
    const bucketNames = ctx.storage.buckets.value.map((bucket) => bucket.name)
    accessKeyForm.scopes = accessKeyForm.scopes.filter((scope) => bucketNames.includes(scope.bucketName))
    if (!bucketNames.includes(accessKeyForm.scopeBucket)) {
      accessKeyForm.scopeBucket = bucketNames[0] ?? ''
    }
  }


  async function loadObjectSharePolicy() {
    const result = await ctx.shell.safeRequest(() => getObjectSharePolicy(), null)
    if (result?.data) {
      Object.assign(objectSharePolicy, result.data)
      objectSharePolicyForm.requirePassword = Boolean(result.data.requirePassword)
      objectSharePolicyForm.requireIpAllowlist = Boolean(result.data.requireIpAllowlist)
      objectSharePolicyForm.maxExpiresSeconds = result.data.maxExpiresSeconds ?? 604800
      objectSharePolicyForm.maxDownloadsLimit = result.data.maxDownloadsLimit ?? ''
    }
  }


  async function handleSaveObjectSharePolicy() {
    objectSharePolicyForm.pending = true
    const result = await ctx.shell.runAction(() => saveObjectSharePolicy({
      requirePassword: objectSharePolicyForm.requirePassword,
      requireIpAllowlist: objectSharePolicyForm.requireIpAllowlist,
      maxExpiresSeconds: Number(objectSharePolicyForm.maxExpiresSeconds || 604800),
      maxDownloadsLimit: objectSharePolicyForm.maxDownloadsLimit === '' ? null : Number(objectSharePolicyForm.maxDownloadsLimit),
    }))
    objectSharePolicyForm.pending = false
    if (result?.data) {
      Object.assign(objectSharePolicy, result.data)
      await refreshObjectShareAnalytics()
      ctx.shell.setStatusMessage('공유 링크 정책 저장 완료')
    }
  }


  function resetObjectSharePolicy() {
    Object.assign(objectSharePolicy, {
      requirePassword: false,
      requireIpAllowlist: false,
      maxExpiresSeconds: 604800,
      maxDownloadsLimit: null,
      updatedAt: null,
    })
    objectSharePolicyForm.requirePassword = false
    objectSharePolicyForm.requireIpAllowlist = false
    objectSharePolicyForm.maxExpiresSeconds = 604800
    objectSharePolicyForm.maxDownloadsLimit = ''
    objectSharePolicyForm.pending = false
    resetObjectShareAnalytics()
  }


  async function refreshObjectShareAnalytics() {
    if (!ctx.shell.isAdmin.value) return
    const result = await ctx.shell.safeRequest(() => getObjectShareAnalytics(objectShareAnalyticsFilter.limit, {
      bucketName: objectShareAnalyticsFilter.bucketName,
      status: objectShareAnalyticsFilter.status,
    }), null)
    if (result?.data) {
      applyObjectShareAnalytics(result.data)
    }
  }


  function applyObjectShareAnalytics(data) {
    Object.assign(objectShareAnalytics, {
      totalLinks: data.totalLinks ?? 0,
      activeLinks: data.activeLinks ?? 0,
      expiredLinks: data.expiredLinks ?? 0,
      revokedLinks: data.revokedLinks ?? 0,
      limitReachedLinks: data.limitReachedLinks ?? 0,
      passwordProtectedLinks: data.passwordProtectedLinks ?? 0,
      ipRestrictedLinks: data.ipRestrictedLinks ?? 0,
      totalDownloads: data.totalDownloads ?? 0,
      lastAccessedAt: data.lastAccessedAt ?? null,
      recentLinks: data.recentLinks ?? [],
    })
  }


  function resetObjectShareAnalytics() {
    applyObjectShareAnalytics({})
  }


  async function loadQuotaPolicies(options = {}) {
    const append = options.append === true
    const cursor = append ? quotaPoliciesNextCursor.value : ''
    if (append && (!cursor || quotaPoliciesLoading.value)) return

    const loadSequence = ++quotaPolicyLoadSequence
    quotaPoliciesLoading.value = true
    try {
      const policyFallback = append
        ? { items: [], nextCursor: quotaPoliciesNextCursor.value }
        : { items: [], nextCursor: null }
      const historyRequest = append
        ? Promise.resolve({ items: quotaPolicyHistory.value })
        : ctx.shell.safeRequest(() => getQuotaPolicyHistory(50), { items: [] })
      const [policyResult, historyResult] = await Promise.all([
        ctx.shell.safeRequest(() => getQuotaPolicies({ cursor, limit: 50 }), policyFallback),
        historyRequest,
      ])
      if (loadSequence !== quotaPolicyLoadSequence) return
      if (append) {
        const existingKeys = new Set(quotaPolicies.value.map((policy) => String(policy.targetType) + '-' + String(policy.targetId)))
        quotaPolicies.value = [
          ...quotaPolicies.value,
          ...(policyResult.items || []).filter((policy) => !existingKeys.has(String(policy.targetType) + '-' + String(policy.targetId))),
        ]
      } else {
        quotaPolicies.value = policyResult.items || []
        quotaPolicyHistory.value = historyResult.items || []
      }
      quotaPoliciesNextCursor.value = policyResult.nextCursor || ''
    } finally {
      if (loadSequence === quotaPolicyLoadSequence) {
        quotaPoliciesLoading.value = false
      }
    }
  }


  async function handleLoadMoreQuotaPolicies() {
    await loadQuotaPolicies({ append: true })
  }


  async function loadStorageLayouts(options = {}) {
    const append = options.append === true
    const cursor = append ? storageLayoutNextCursor.value : ''
    if (append && (!cursor || storageLayoutPlansLoading.value)) return

    const loadSequence = ++storageLayoutPlanLoadSequence
    storageLayoutPlansLoading.value = true
    try {
      const plansFallback = append
        ? { items: [], nextCursor: storageLayoutNextCursor.value }
        : { items: [], nextCursor: null }
      const catalogRequest = append
        ? Promise.resolve({ data: storageLayoutCatalog.value })
        : ctx.shell.safeRequest(() => getStorageLayoutCapabilities(), { data: [] })
      const [catalogResult, plansResult] = await Promise.all([
        catalogRequest,
        ctx.shell.safeRequest(() => getStorageLayoutPlans({
          status: storageLayoutStatusFilter.value,
          cursor,
          limit: 50,
        }), plansFallback),
      ])
      if (loadSequence !== storageLayoutPlanLoadSequence) return
      if (append) {
        const existingIds = new Set(storageLayoutPlans.value.map((plan) => plan.id))
        storageLayoutPlans.value = [
          ...storageLayoutPlans.value,
          ...(plansResult.items || []).filter((plan) => !existingIds.has(plan.id)),
        ]
      } else {
        storageLayoutCatalog.value = catalogResult.data || []
        storageLayoutPlans.value = plansResult.items || []
      }
      storageLayoutNextCursor.value = plansResult.nextCursor || ''
    } finally {
      if (loadSequence === storageLayoutPlanLoadSequence) {
        storageLayoutPlansLoading.value = false
      }
    }
  }


  async function handleStorageLayoutStatusFilter(status) {
    const allowedStatuses = ['OPEN', 'ALL', 'PLANNED', 'APPROVED', 'REJECTED']
    storageLayoutStatusFilter.value = allowedStatuses.includes(status) ? status : 'OPEN'
    await loadStorageLayouts()
  }


  async function handleLoadMoreStorageLayoutPlans() {
    await loadStorageLayouts({ append: true })
  }


  function updateStorageLayoutForm(payload) {
    if (!payload || !['layoutCode', 'storageClassName', 'serverCount', 'volumesPerServer', 'volumeSizeGiB', 'reason'].includes(payload.field)) {
      return
    }
    const numericFields = ['serverCount', 'volumesPerServer', 'volumeSizeGiB']
    storageLayoutForm[payload.field] = numericFields.includes(payload.field)
      ? Number(payload.value || 0)
      : payload.value
  }


  async function handleCreateStorageLayoutPlan() {
    const result = await ctx.shell.runAction(() => createStorageLayoutPlan({
      layoutCode: storageLayoutForm.layoutCode,
      storageClassName: storageLayoutForm.storageClassName,
      serverCount: Number(storageLayoutForm.serverCount || 0),
      volumesPerServer: Number(storageLayoutForm.volumesPerServer || 0),
      volumeSizeGiB: Number(storageLayoutForm.volumeSizeGiB || 0),
      reason: storageLayoutForm.reason,
    }))
    if (!result?.data) return
    storageLayoutSimulation.value = null
    resetStorageLayoutForm()
    await loadStorageLayouts()
    ctx.shell.setStatusMessage('Storage layout plan created: ' + result.data.poolName)
  }


  async function handleUpdateStorageLayoutPlanStatus(payload) {
    if (!payload?.plan?.id || !payload.status) return
    const result = await ctx.shell.runAction(() => updateStorageLayoutPlanStatus(payload.plan.id, payload.status))
    if (!result?.data) return
    await loadStorageLayouts()
    ctx.shell.setStatusMessage('Storage layout plan status updated: ' + result.data.poolName + ' ' + result.data.status)
  }


  async function handleSimulateStorageLayoutPlan(plan) {
    if (!plan?.id) return
    const result = await ctx.shell.runAction(() => simulateStorageLayoutPlan(plan.id))
    if (!result?.data) return
    storageLayoutSimulation.value = result.data
    storageLayoutPlans.value = storageLayoutPlans.value.map((candidate) => (
      candidate.id === result.data.plan?.id ? result.data.plan : candidate
    ))
    ctx.shell.setStatusMessage('Storage layout simulation completed: ' + result.data.plan?.poolName)
  }


  function resetStorageLayoutForm() {
    storageLayoutForm.layoutCode = 'RAID6'
    storageLayoutForm.storageClassName = 'osmu-storage'
    storageLayoutForm.serverCount = 4
    storageLayoutForm.volumesPerServer = 1
    storageLayoutForm.volumeSizeGiB = 1024
    storageLayoutForm.reason = ''
  }

  async function loadStorageExpansionRequests(options = {}) {
    const append = options.append === true
    const cursor = append ? storageExpansionNextCursor.value : ''
    if (append && (!cursor || storageExpansionRequestsLoading.value)) return

    const loadSequence = ++storageExpansionRequestLoadSequence
    storageExpansionRequestsLoading.value = true
    try {
      const fallback = append
        ? { items: [], nextCursor: storageExpansionNextCursor.value }
        : { items: [], nextCursor: null }
      const result = await ctx.shell.safeRequest(() => getStorageExpansionRequests({
        status: storageExpansionStatusFilter.value,
        cursor,
        limit: 50,
      }), fallback)
      if (loadSequence !== storageExpansionRequestLoadSequence) return
      if (append) {
        const existingIds = new Set(storageExpansionRequests.value.map((request) => request.id))
        storageExpansionRequests.value = [
          ...storageExpansionRequests.value,
          ...(result.items || []).filter((request) => !existingIds.has(request.id)),
        ]
      } else {
        storageExpansionRequests.value = result.items || []
      }
      storageExpansionNextCursor.value = result.nextCursor || ''
    } finally {
      if (loadSequence === storageExpansionRequestLoadSequence) {
        storageExpansionRequestsLoading.value = false
      }
    }
  }


  async function handleStorageExpansionStatusFilter(status) {
    const allowedStatuses = ['OPEN', 'ALL', 'PLANNED', 'APPROVED', 'APPLIED', 'REJECTED']
    storageExpansionStatusFilter.value = allowedStatuses.includes(status) ? status : 'OPEN'
    await loadStorageExpansionRequests()
  }


  async function handleLoadMoreStorageExpansionRequests() {
    await loadStorageExpansionRequests({ append: true })
  }


  async function loadStorageExpansionSummary() {
    const result = await ctx.shell.safeRequest(() => getStorageExpansionSummary(), { data: null })
    if (result?.data) {
      applyStorageExpansionSummary(result.data)
    }
  }


  async function loadStorageExpansionRunnerPreflight() {
    const result = await ctx.shell.safeRequest(() => getStorageExpansionRunnerPreflight(), { data: null })
    if (result?.data) {
      applyStorageExpansionRunnerPreflight(result.data)
    }
  }


  async function handleSaveQuotaPolicy() {
    if (!quotaPolicyForm.targetId) {
      ctx.shell.setErrorMessage('쿼터 대상이 필요합니다.')
      return
    }
    const quotaBytes = Number(quotaPolicyForm.quotaGb || 1) * BYTES_PER_GIB
    const result = await ctx.shell.runAction(() => saveQuotaPolicy(quotaPolicyForm.targetType, quotaPolicyForm.targetId, quotaBytes, quotaPolicyForm.reason))
    if (result) {
      resetQuotaPolicyForm()
      await loadQuotaPolicies()
      await ctx.shell.loadDashboard()
      ctx.shell.setStatusMessage('쿼터 정책 저장 완료')
    }
  }


  function editQuotaPolicy(policy) {
    quotaPolicyForm.targetType = policy.targetType
    quotaPolicyForm.targetId = String(policy.targetId)
    quotaPolicyForm.quotaGb = Math.max(1, Math.round(Number(policy.quotaBytes || 0) / BYTES_PER_GIB))
    quotaPolicyForm.reason = 'quota update'
    quotaPolicyForm.editingKey = `${policy.targetType}-${policy.targetId}`
  }


  function handleDeleteQuotaPolicy(policy) {
    ctx.shell.openConfirmDialog({
      title: '쿼터 정책 삭제',
      message: `${policy.targetType} #${policy.targetId} 쿼터 정책을 삭제합니다.`,
      confirmLabel: '삭제',
      action: async () => {
        const result = await ctx.shell.runAction(() => ctx.shell.runCommand(() => deleteQuotaPolicy(policy.targetType, policy.targetId, quotaPolicyForm.reason || 'policy cleanup')))
        if (!result) return false
        await loadQuotaPolicies()
        ctx.shell.setStatusMessage(`${policy.targetType} #${policy.targetId} 쿼터 정책 삭제 완료`)
        return true
      },
    })
  }


  function resetQuotaPolicyTarget() {
    quotaPolicyForm.targetId = ''
    quotaPolicyForm.targetSearch = ''
  }


  function resetQuotaPolicyForm() {
    quotaPolicyForm.targetType = 'USER'
    quotaPolicyForm.targetId = ''
    quotaPolicyForm.targetSearch = ''
    quotaPolicyForm.quotaGb = 100
    quotaPolicyForm.reason = ''
    quotaPolicyForm.editingKey = ''
  }


  async function handleCreateStorageExpansionRequest() {
    const requestedCapacityBytes = Number(storageExpansionForm.capacityGb || 1) * BYTES_PER_GIB
    const result = await ctx.shell.runAction(() => createStorageExpansionRequest({
      requestedCapacityBytes,
      serverCount: Number(storageExpansionForm.serverCount || 4),
      volumesPerServer: Number(storageExpansionForm.volumesPerServer || 1),
      reason: storageExpansionForm.reason,
    }))
    if (!result?.data) return
    await loadStorageExpansionRequests()
    storageExpansionManifest.value = null
    storageExpansionExecutionPlan.value = null
    storageExpansionGitOpsPlan.value = null
    storageExpansionExecutions.value = []
    storageExpansionExecutionHistoryRequest.value = null
    storageExpansionExecutionNextCursor.value = ''
    storageExpansionExecutionLoadSequence += 1
    resetStorageExpansionExecutionForm()
    resetStorageExpansionForm()
    await loadStorageExpansionSummary()
    ctx.shell.setStatusMessage(`Storage expansion request created: ${result.data.poolName}`)
  }


  async function handlePreviewStorageExpansionManifest(request) {
    if (!request?.id) return
    const result = await ctx.shell.runAction(() => getStorageExpansionRequestManifest(request.id))
    if (!result?.data) return
    storageExpansionManifest.value = result.data
    ctx.shell.setStatusMessage(`Storage expansion manifest preview: ${result.data.poolName}`)
  }


  async function handleDownloadStorageExpansionManifest(artifact) {
    if (!storageExpansionManifest.value?.requestId) return
    const value = ['tenant', 'helm', 'bundle'].includes(artifact) ? artifact : 'bundle'
    const content = await ctx.shell.runAction(() => downloadStorageExpansionManifestArtifact(
      storageExpansionManifest.value.requestId,
      value,
    ))
    if (content === null || content === undefined) return
    const suffix = value === 'tenant' ? 'tenant' : value === 'helm' ? 'helm-values' : 'bundle'
    const filename = `osmu-storage-expansion-${storageExpansionManifest.value.poolName}-${suffix}.yaml`
    ctx.shell.downloadBlob(new Blob([content], { type: 'application/x-yaml;charset=utf-8' }), filename)
    ctx.shell.setStatusMessage(`Storage expansion manifest downloaded: ${filename}`)
  }


  async function handleCreateStorageExpansionExecutionPlan(request) {
    if (!request?.id) return
    const result = await ctx.shell.runAction(() => createStorageExpansionExecutionPlan(request.id))
    if (!result?.data) return
    storageExpansionExecutionPlan.value = result.data
    storageExpansionApplyEvidence.value = result.data.evidenceTemplate || ''
    ctx.shell.setStatusMessage(`Storage expansion dry-run ready: ${result.data.poolName}`)
  }


  async function handleCreateStorageExpansionGitOpsPlan(request) {
    if (!request?.id) return
    const result = await ctx.shell.runAction(() => createStorageExpansionGitOpsPlan(request.id))
    if (!result?.data) return
    storageExpansionGitOpsPlan.value = result.data
    ctx.shell.setStatusMessage(`Storage expansion GitOps draft ready: ${result.data.branchName}`)
  }


  async function handleRecordStorageExpansionDryRunExecution() {
    if (!storageExpansionExecutionPlan.value?.requestId) return
    const result = await ctx.shell.runAction(() => recordStorageExpansionDryRunExecution(
      storageExpansionExecutionPlan.value.requestId,
      {
        executionType: storageExpansionExecutionForm.dryRunType,
        result: storageExpansionExecutionForm.dryRunResult,
        output: storageExpansionExecutionForm.dryRunOutput,
        externalUrl: storageExpansionExecutionForm.dryRunExternalUrl,
        notes: storageExpansionExecutionForm.dryRunNotes,
      },
    ))
    if (!result?.data) return
    storageExpansionExecutions.value = [
      result.data,
      ...storageExpansionExecutions.value.filter((execution) => execution.id !== result.data.id),
    ]
    storageExpansionExecutionForm.requestId = result.data.requestId
    storageExpansionExecutionForm.dryRunOutput = ''
    storageExpansionExecutionForm.dryRunExternalUrl = ''
    storageExpansionExecutionForm.dryRunNotes = ''
    await loadStorageExpansionSummary()
    ctx.shell.setStatusMessage(`Storage expansion dry-run recorded: ${result.data.executionType} ${result.data.result}`)
  }


  async function handleRunStorageExpansionDryRunExecution() {
    if (!storageExpansionExecutionPlan.value?.requestId) return
    const result = await ctx.shell.runAction(() => runStorageExpansionDryRunExecution(
      storageExpansionExecutionPlan.value.requestId,
      {
        executionType: storageExpansionExecutionForm.dryRunType,
      },
    ))
    if (!result?.data) return
    storageExpansionExecutions.value = [
      result.data,
      ...storageExpansionExecutions.value.filter((execution) => execution.id !== result.data.id),
    ]
    storageExpansionExecutionForm.requestId = result.data.requestId
    await loadStorageExpansionSummary()
    ctx.shell.setStatusMessage(`Storage expansion dry-run runner: ${result.data.executionType} ${result.data.result}`)
  }


  async function handleRunStorageExpansionApplyExecution() {
    if (!storageExpansionExecutionPlan.value?.requestId) return
    const result = await ctx.shell.runAction(() => runStorageExpansionApplyExecution(
      storageExpansionExecutionPlan.value.requestId,
      {
        applyType: storageExpansionExecutionForm.applyRunType,
      },
    ))
    if (!result?.data?.execution) return
    storageExpansionExecutions.value = [
      result.data.execution,
      ...storageExpansionExecutions.value.filter((execution) => execution.id !== result.data.execution.id),
    ]
    if (result.data.request) {
      await loadStorageExpansionRequests()
      if (result.data.request.status === 'APPLIED') {
        if (storageExpansionManifest.value?.requestId === result.data.request.id) {
          storageExpansionManifest.value = null
        }
        if (storageExpansionExecutionPlan.value?.requestId === result.data.request.id) {
          storageExpansionExecutionPlan.value = null
        }
        if (storageExpansionGitOpsPlan.value?.requestId === result.data.request.id) {
          storageExpansionGitOpsPlan.value = null
        }
        storageExpansionApplyEvidence.value = ''
      }
    }
    await loadStorageExpansionSummary()
    ctx.shell.setStatusMessage(`Storage expansion apply runner: ${result.data.execution.result}`)
  }


  async function handleRunStorageExpansionRollbackExecution() {
    const requestId = Number(storageExpansionExecutionForm.requestId || 0)
    if (!requestId) return
    const payload = {
      rollbackType: storageExpansionExecutionForm.rollbackType,
      kubectlTarget: storageExpansionExecutionForm.rollbackKubectlTarget,
    }
    const revision = Number(storageExpansionExecutionForm.rollbackHelmRevision || 0)
    if (revision > 0) {
      payload.helmRevision = revision
    }
    const result = await ctx.shell.runAction(() => runStorageExpansionRollbackExecution(requestId, payload))
    if (!result?.data?.execution) return
    storageExpansionExecutions.value = [
      result.data.execution,
      ...storageExpansionExecutions.value.filter((execution) => execution.id !== result.data.execution.id),
    ]
    if (result.data.request) {
      storageExpansionRequests.value = storageExpansionRequests.value.map((request) => (
        request.id === result.data.request.id ? result.data.request : request
      ))
    }
    await loadStorageExpansionSummary()
    ctx.shell.setStatusMessage(`Storage expansion rollback runner: ${result.data.execution.result}`)
  }


  async function handleRunStorageExpansionGitOpsPrExecution() {
    if (!storageExpansionGitOpsPlan.value?.requestId) return
    const result = await ctx.shell.runAction(() => runStorageExpansionGitOpsPrExecution(storageExpansionGitOpsPlan.value.requestId))
    if (!result?.data) return
    storageExpansionExecutions.value = [
      result.data,
      ...storageExpansionExecutions.value.filter((execution) => execution.id !== result.data.id),
    ]
    storageExpansionExecutionForm.requestId = result.data.requestId
    if (result.data.externalUrl) {
      storageExpansionExecutionForm.gitOpsPrUrl = result.data.externalUrl
    }
    await loadStorageExpansionSummary()
    ctx.shell.setStatusMessage(`Storage expansion GitOps PR runner: ${result.data.result}`)
  }


  async function handleRecordStorageExpansionGitOpsPrExecution() {
    if (!storageExpansionGitOpsPlan.value?.requestId) return
    const result = await ctx.shell.runAction(() => recordStorageExpansionGitOpsPrExecution(
      storageExpansionGitOpsPlan.value.requestId,
      {
        externalUrl: storageExpansionExecutionForm.gitOpsPrUrl,
        mergeSha: storageExpansionExecutionForm.gitOpsMergeSha,
        pipelineUrl: storageExpansionExecutionForm.gitOpsPipelineUrl,
        notes: storageExpansionExecutionForm.gitOpsNotes,
      },
    ))
    if (!result?.data) return
    storageExpansionExecutions.value = [
      result.data,
      ...storageExpansionExecutions.value.filter((execution) => execution.id !== result.data.id),
    ]
    storageExpansionExecutionForm.requestId = result.data.requestId
    storageExpansionExecutionForm.gitOpsPrUrl = ''
    storageExpansionExecutionForm.gitOpsMergeSha = ''
    storageExpansionExecutionForm.gitOpsPipelineUrl = ''
    storageExpansionExecutionForm.gitOpsNotes = ''
    await loadStorageExpansionSummary()
    ctx.shell.setStatusMessage(`Storage expansion GitOps PR recorded: ${result.data.externalUrl}`)
  }


  async function handleDownloadStorageExpansionGitOpsBundle() {
    if (!storageExpansionGitOpsPlan.value?.requestId) return
    const blob = await ctx.shell.runAction(() => downloadStorageExpansionGitOpsArtifactBundle(storageExpansionGitOpsPlan.value.requestId))
    if (!blob) return
    const filename = `osmu-storage-expansion-${storageExpansionGitOpsPlan.value.poolName}-gitops.zip`
    ctx.shell.downloadBlob(blob, filename)
    ctx.shell.setStatusMessage(`Storage expansion GitOps bundle downloaded: ${filename}`)
  }


  async function handleLoadStorageExpansionExecutions(request, options = {}) {
    const append = options.append === true
    const targetRequest = append ? storageExpansionExecutionHistoryRequest.value : request
    if (!targetRequest?.id) return
    const cursor = append ? storageExpansionExecutionNextCursor.value : ''
    if (append && (!cursor || storageExpansionExecutionsLoading.value)) return

    if (!append) {
      storageExpansionExecutionHistoryRequest.value = targetRequest
      storageExpansionExecutionForm.requestId = targetRequest.id
      storageExpansionExecutions.value = []
      storageExpansionExecutionNextCursor.value = ''
    }

    const loadSequence = ++storageExpansionExecutionLoadSequence
    storageExpansionExecutionsLoading.value = true
    try {
      const result = await ctx.shell.runAction(() => getStorageExpansionExecutions(targetRequest.id, {
        cursor,
        limit: 50,
      }))
      if (!result || loadSequence !== storageExpansionExecutionLoadSequence) return
      if (append) {
        const existingIds = new Set(storageExpansionExecutions.value.map((execution) => execution.id))
        storageExpansionExecutions.value = [
          ...storageExpansionExecutions.value,
          ...(result.items || []).filter((execution) => !existingIds.has(execution.id)),
        ]
      } else {
        storageExpansionExecutions.value = result.items || []
      }
      storageExpansionExecutionNextCursor.value = result.nextCursor || ''
      ctx.shell.setStatusMessage(`Storage expansion execution history loaded: ${targetRequest.poolName || `pool-${targetRequest.id}`}`)
    } finally {
      if (loadSequence === storageExpansionExecutionLoadSequence) {
        storageExpansionExecutionsLoading.value = false
      }
    }
  }


  async function handleLoadMoreStorageExpansionExecutions() {
    await handleLoadStorageExpansionExecutions(storageExpansionExecutionHistoryRequest.value, { append: true })
  }


  async function handleCreateStorageExpansionExecutionRecord() {
    const requestId = Number(storageExpansionExecutionForm.requestId || 0)
    if (!requestId) return
    const result = await ctx.shell.runAction(() => createStorageExpansionExecutionRecord(requestId, {
      executionType: storageExpansionExecutionForm.executionType,
      result: storageExpansionExecutionForm.result,
      command: storageExpansionExecutionForm.command,
      output: storageExpansionExecutionForm.output,
      externalUrl: storageExpansionExecutionForm.externalUrl,
      artifactSha256: storageExpansionExecutionForm.artifactSha256,
      notes: storageExpansionExecutionForm.notes,
    }))
    if (!result?.data) return
    storageExpansionExecutions.value = [
      result.data,
      ...storageExpansionExecutions.value.filter((execution) => execution.id !== result.data.id),
    ]
    const previousRequestId = storageExpansionExecutionForm.requestId
    resetStorageExpansionExecutionForm()
    storageExpansionExecutionForm.requestId = previousRequestId
    await loadStorageExpansionSummary()
    ctx.shell.setStatusMessage(`Storage expansion execution recorded: ${result.data.executionType} ${result.data.result}`)
  }


  async function handleApplyStorageExpansionFromExecution(execution) {
    if (!execution?.requestId || !execution.id) return
    const result = await ctx.shell.runAction(() => applyStorageExpansionExecutionRecord(execution.requestId, execution.id))
    if (!result?.data) return
    await loadStorageExpansionRequests()
    if (storageExpansionManifest.value?.requestId === result.data.id) {
      storageExpansionManifest.value = null
    }
    if (storageExpansionExecutionPlan.value?.requestId === result.data.id) {
      storageExpansionExecutionPlan.value = null
    }
    if (storageExpansionGitOpsPlan.value?.requestId === result.data.id) {
      storageExpansionGitOpsPlan.value = null
    }
    storageExpansionApplyEvidence.value = ''
    await loadStorageExpansionSummary()
    ctx.shell.setStatusMessage(`Storage expansion applied from execution: ${result.data.poolName}`)
  }


  async function handleUpdateStorageExpansionStatus(payload) {
    if (!payload?.request?.id || !payload.status) return
    const result = await ctx.shell.runAction(() => updateStorageExpansionRequestStatus(
      payload.request.id,
      payload.status,
      payload.appliedEvidence || '',
    ))
    if (!result?.data) return
    await loadStorageExpansionRequests()
    if (storageExpansionManifest.value?.requestId === result.data.id) {
      storageExpansionManifest.value = null
    }
    if (storageExpansionExecutionPlan.value?.requestId === result.data.id) {
      storageExpansionExecutionPlan.value = null
    }
    if (storageExpansionGitOpsPlan.value?.requestId === result.data.id) {
      storageExpansionGitOpsPlan.value = null
    }
    if (result.data.status === 'APPLIED') {
      storageExpansionApplyEvidence.value = ''
    }
    await loadStorageExpansionSummary()
    ctx.shell.setStatusMessage(`Storage expansion status updated: ${result.data.poolName} ${result.data.status}`)
  }


  function resetStorageExpansionForm() {
    storageExpansionForm.capacityGb = 1024
    storageExpansionForm.serverCount = 4
    storageExpansionForm.volumesPerServer = 1
    storageExpansionForm.reason = ''
  }


  function resetStorageExpansionExecutionForm() {
    storageExpansionExecutionForm.requestId = ''
    storageExpansionExecutionForm.executionType = 'HELM_DIFF'
    storageExpansionExecutionForm.result = 'SUCCESS'
    storageExpansionExecutionForm.command = ''
    storageExpansionExecutionForm.output = ''
    storageExpansionExecutionForm.externalUrl = ''
    storageExpansionExecutionForm.artifactSha256 = ''
    storageExpansionExecutionForm.notes = ''
    storageExpansionExecutionForm.dryRunType = 'KUBECTL_DIFF'
    storageExpansionExecutionForm.dryRunResult = 'SUCCESS'
    storageExpansionExecutionForm.dryRunOutput = ''
    storageExpansionExecutionForm.dryRunExternalUrl = ''
    storageExpansionExecutionForm.dryRunNotes = ''
    storageExpansionExecutionForm.applyRunType = 'KUBECTL_APPLY'
    storageExpansionExecutionForm.gitOpsPrUrl = ''
    storageExpansionExecutionForm.gitOpsMergeSha = ''
    storageExpansionExecutionForm.gitOpsPipelineUrl = ''
    storageExpansionExecutionForm.gitOpsNotes = ''
    storageExpansionExecutionForm.rollbackType = 'HELM_ROLLBACK'
    storageExpansionExecutionForm.rollbackHelmRevision = ''
    storageExpansionExecutionForm.rollbackKubectlTarget = 'statefulset/osmu-minio'
  }


  async function refreshLifecycleRules(options = {}) {
    const append = options.append === true
    const cursor = append ? lifecycleRulesNextCursor.value : ''
    if (append && (!cursor || lifecycleRulesLoading.value)) return

    const loadSequence = ++lifecycleRuleLoadSequence
    lifecycleRulesLoading.value = true
    try {
      const fallback = append
        ? { items: [], nextCursor: lifecycleRulesNextCursor.value }
        : { items: [], nextCursor: null }
      const result = await ctx.shell.safeRequest(() => getObjectLifecycleRules({
        status: options.status || lifecycleRuleStatusFilter.value,
        targetType: options.targetType || lifecycleRuleTargetFilter.value,
        cursor,
        limit: 50,
      }), fallback)
      if (loadSequence !== lifecycleRuleLoadSequence) return
      if (append) {
        const existingRuleIds = new Set(lifecycleRules.value.map((rule) => rule.ruleId))
        lifecycleRules.value = [
          ...lifecycleRules.value,
          ...(result.items || []).filter((rule) => !existingRuleIds.has(rule.ruleId)),
        ]
      } else {
        lifecycleRules.value = result.items || []
      }
      lifecycleRulesNextCursor.value = result.nextCursor || ''
    } finally {
      if (loadSequence === lifecycleRuleLoadSequence) {
        lifecycleRulesLoading.value = false
      }
    }
  }


  async function handleLifecycleRuleStatusFilter(status) {
    const allowedStatuses = ['ALL', 'ENABLED', 'DISABLED']
    lifecycleRuleStatusFilter.value = allowedStatuses.includes(status) ? status : 'ALL'
    await refreshLifecycleRules()
  }


  async function handleLifecycleRuleTargetFilter(targetType) {
    const allowedTargetTypes = ['ALL', 'OBJECT_VERSION', 'TRASH_OBJECT']
    lifecycleRuleTargetFilter.value = allowedTargetTypes.includes(targetType) ? targetType : 'ALL'
    await refreshLifecycleRules()
  }


  async function handleLoadMoreLifecycleRules() {
    await refreshLifecycleRules({ append: true })
  }


  function resetLifecycleRuleForm() {
    lifecycleRuleForm.ruleId = ''
    lifecycleRuleForm.name = ''
    lifecycleRuleForm.enabled = true
    lifecycleRuleForm.priority = 100
    lifecycleRuleForm.bucketName = ''
    lifecycleRuleForm.targetType = 'OBJECT_VERSION'
    lifecycleRuleForm.prefix = ''
    lifecycleRuleForm.tags = ''
    lifecycleRuleForm.retentionDays = 30
    lifecycleRuleForm.batchSize = 100
    lifecycleRuleForm.pending = false
  }


  async function handleSaveObjectLifecycleRule() {
    lifecycleRuleForm.pending = true
    const payload = {
      ruleId: lifecycleRuleForm.ruleId || null,
      name: lifecycleRuleForm.name,
      enabled: lifecycleRuleForm.enabled,
      priority: Number(lifecycleRuleForm.priority || 100),
      bucketName: lifecycleRuleForm.bucketName,
      targetType: lifecycleRuleForm.targetType,
      prefix: lifecycleRuleForm.prefix,
      tags: lifecycleRuleForm.tags,
      retentionDays: Number(lifecycleRuleForm.retentionDays || 30),
      batchSize: Number(lifecycleRuleForm.batchSize || 100),
    }
    const result = await ctx.shell.runAction(() => saveObjectLifecycleRule(payload))
    lifecycleRuleForm.pending = false
    if (result) {
      resetLifecycleRuleForm()
      await refreshLifecycleRules()
      await refreshLifecycleRuleConflicts()
      ctx.shell.setStatusMessage(`${payload.name} lifecycle rule 저장 완료`)
    }
  }


  function editLifecycleRule(rule) {
    lifecycleRuleForm.ruleId = rule.ruleId
    lifecycleRuleForm.name = rule.name
    lifecycleRuleForm.enabled = Boolean(rule.enabled)
    lifecycleRuleForm.priority = rule.priority || 100
    lifecycleRuleForm.bucketName = rule.bucketName || ''
    lifecycleRuleForm.targetType = rule.targetType || 'OBJECT_VERSION'
    lifecycleRuleForm.prefix = rule.prefix || ''
    lifecycleRuleForm.tags = ctx.objects.objectTagsToInput(rule.tags)
    lifecycleRuleForm.retentionDays = rule.retentionDays || 30
    lifecycleRuleForm.batchSize = rule.batchSize || 100
  }


  function handleDeleteObjectLifecycleRule(rule) {
    ctx.shell.openConfirmDialog({
      title: 'Lifecycle rule 삭제',
      message: `${rule.name} rule을 삭제합니다.`,
      confirmLabel: 'Delete',
      action: async () => {
        const result = await ctx.shell.runAction(() => ctx.shell.runCommand(() => deleteObjectLifecycleRule(rule.ruleId)))
        if (!result) return false
        await refreshLifecycleRules()
        await refreshLifecycleRuleConflicts()
        ctx.shell.setStatusMessage(`${rule.name} lifecycle rule 삭제 완료`)
        return true
      },
    })
  }


  async function handleDryRunObjectLifecycleRule(rule) {
    lifecycleRulePreview.pendingRuleId = rule.ruleId
    const result = await ctx.shell.runAction(() => dryRunObjectLifecycleRule(rule.ruleId, 25))
    lifecycleRulePreview.pendingRuleId = ''
    if (result?.data) {
      Object.assign(lifecycleRulePreview, {
        ruleId: rule.ruleId,
        ruleName: rule.name,
        targetType: result.data.targetType || rule.targetType,
        candidateCount: result.data.candidateCount || 0,
        candidateBytes: result.data.candidateBytes || 0,
        cutoff: result.data.cutoff || '',
        truncated: Boolean(result.data.truncated),
        candidates: result.data.candidates || [],
        pendingRuleId: '',
      })
    }
  }


  async function refreshLifecycleRuleConflicts() {
    if (!ctx.shell.isAdmin.value) return
    lifecycleRuleConflicts.pending = true
    const result = await ctx.shell.safeRequest(() => getObjectLifecycleConflicts(), null)
    lifecycleRuleConflicts.pending = false
    if (result?.data) {
      applyLifecycleRuleConflicts(result.data)
    }
  }


  function applyLifecycleRuleConflicts(data) {
    lifecycleRuleConflicts.ruleCount = data.ruleCount || 0
    lifecycleRuleConflicts.conflictCount = data.conflictCount || 0
    lifecycleRuleConflicts.conflicts = data.conflicts || []
  }


  function resetLifecycleRuleConflicts() {
    lifecycleRuleConflicts.ruleCount = 0
    lifecycleRuleConflicts.conflictCount = 0
    lifecycleRuleConflicts.conflicts = []
    lifecycleRuleConflicts.pending = false
    lifecycleRulePreview.ruleId = ''
    lifecycleRulePreview.ruleName = ''
    lifecycleRulePreview.candidates = []
  }


  async function handleExportLifecycleXml() {
    lifecycleXml.pending = true
    const result = await ctx.shell.runAction(() => getObjectLifecycleS3Xml())
    lifecycleXml.pending = false
    if (result?.data) {
      lifecycleXml.content = result.data.xml || ''
      ctx.shell.setStatusMessage('Lifecycle XML export 완료')
    }
  }


  async function handleImportLifecycleXml() {
    lifecycleXml.pending = true
    const result = await ctx.shell.runAction(() => importObjectLifecycleS3Xml(lifecycleXml.content))
    lifecycleXml.pending = false
    if (result?.data) {
      lifecycleXml.importedCount = result.data.importedCount ?? result.data.ruleCount ?? null
      await refreshLifecycleRules()
      await refreshLifecycleRuleConflicts()
      ctx.shell.setStatusMessage(`Lifecycle XML import 완료: ${lifecycleXml.importedCount ?? 0} rules`)
    }
  }


  function resetLifecycleXml() {
    lifecycleXml.content = ''
    lifecycleXml.importedCount = null
    lifecycleXml.pending = false
  }


  async function handleRunObjectRetentionPurge() {
    retentionPolicy.pending = true
    const result = await ctx.shell.runAction(() => runObjectRetentionPurge())
    retentionPolicy.pending = false
    if (result?.data) {
      retentionPolicy.lastPurgedCount = result.data.purgedCount ?? result.data.deletedCount ?? 0
      await loadRetentionStatus()
      await ctx.shell.loadDashboard()
      ctx.shell.setStatusMessage(`Retention purge 완료: ${retentionPolicy.lastPurgedCount} objects`)
    }
  }


  async function handleRunStorageExpansionExecutionLogRetention() {
    executionLogRetention.pending = true
    const result = await ctx.shell.runAction(() => runStorageExpansionExecutionLogRetention())
    executionLogRetention.pending = false
    if (result?.data) {
      executionLogRetention.lastRedactedOutputCount = result.data.redactedOutputCount ?? 0
      if (result.data.status) {
        applyStorageExpansionExecutionLogRetentionStatus(result.data.status)
      } else {
        await loadStorageExpansionExecutionLogRetentionStatus()
      }
      ctx.shell.setStatusMessage(`Execution log retention complete: ${executionLogRetention.lastRedactedOutputCount} outputs`)
    }
  }


  async function handleCreateOrganization() {
    const defaultQuotaBytes = Number(organizationForm.defaultQuotaTb || 1) * 1024 * BYTES_PER_GIB
    const result = await ctx.shell.runAction(() => createOrganization({
      name: organizationForm.name,
      description: organizationForm.description,
      defaultQuotaBytes,
    }))
    if (result) {
      organizationForm.name = ''
      organizationForm.description = ''
      await ctx.shell.loadDashboard()
      ctx.shell.setStatusMessage(`${result.data?.name || organizationForm.name || '조직'} 생성 완료`)
    }
  }


  async function loadUsers(options = {}) {
    if (!ctx.shell.canUseAdminTools.value) {
      users.value = []
      usersNextCursor.value = ''
      usersLoading.value = false
      userLoadSequence += 1
      return
    }
    const append = options.append === true
    const cursor = append ? usersNextCursor.value : ''
    if (append && (!cursor || usersLoading.value)) return

    const loadSequence = ++userLoadSequence
    usersLoading.value = true
    try {
      const fallback = append
        ? { items: [], nextCursor: usersNextCursor.value }
        : { items: [], nextCursor: null }
      const result = await ctx.shell.safeRequest(() => getUsers({ cursor, limit: 200 }), fallback)
      if (loadSequence !== userLoadSequence) return
      if (append) {
        const existingIds = new Set(users.value.map((user) => user.id))
        users.value = [
          ...users.value,
          ...(result.items || []).filter((user) => !existingIds.has(user.id)),
        ]
      } else {
        users.value = result.items || []
      }
      usersNextCursor.value = result.nextCursor || ''
    } finally {
      if (loadSequence === userLoadSequence) {
        usersLoading.value = false
      }
    }
  }


  async function handleLoadMoreUsers() {
    await loadUsers({ append: true })
  }


  async function loadTeams(options = {}) {
    if (!ctx.shell.canUseAdminTools.value) {
      teams.value = []
      teamsNextCursor.value = ''
      teamsLoading.value = false
      teamLoadSequence += 1
      return
    }
    const append = options.append === true
    const cursor = append ? teamsNextCursor.value : ''
    if (append && (!cursor || teamsLoading.value)) return

    const organizationId = teamOrganizationFilter.value
    const loadSequence = ++teamLoadSequence
    teamsLoading.value = true
    try {
      const fallback = append
        ? { items: [], nextCursor: teamsNextCursor.value }
        : { items: [], nextCursor: null }
      const result = await ctx.shell.safeRequest(() => getTeams({
        organizationId,
        cursor,
        limit: 50,
      }), fallback)
      if (loadSequence !== teamLoadSequence || teamOrganizationFilter.value !== organizationId) return
      if (append) {
        const existingIds = new Set(teams.value.map((team) => team.id))
        teams.value = [
          ...teams.value,
          ...(result.items || []).filter((team) => !existingIds.has(team.id)),
        ]
      } else {
        teams.value = result.items || []
      }
      teamsNextCursor.value = result.nextCursor || ''
      syncTeamFormDefaults()
    } finally {
      if (loadSequence === teamLoadSequence) {
        teamsLoading.value = false
      }
    }
  }


  async function handleTeamOrganizationFilter(value) {
    const requestedOrganizationId = String(value || '').trim()
    const isVisibleOrganization = requestedOrganizationId === ''
      || organizations.value.some((organization) => String(organization.id) === requestedOrganizationId)
    teamOrganizationFilter.value = isVisibleOrganization ? requestedOrganizationId : ''
    await loadTeams()
  }


  async function handleLoadMoreTeams() {
    await loadTeams({ append: true })
  }


  async function handleCreateTeam() {
    if (!teamForm.organizationId || !teamForm.name) {
      ctx.shell.setErrorMessage('조직과 팀 이름을 입력해야 합니다.')
      return
    }
    const memberIds = teamForm.memberIds
      .map((memberId) => Number(memberId))
      .filter((memberId) => Number.isFinite(memberId) && memberId > 0)
    const result = await ctx.shell.runAction(() => createTeam({
      organizationId: Number(teamForm.organizationId),
      name: teamForm.name,
      description: teamForm.description,
      memberIds,
    }))
    if (result) {
      const createdName = result.data?.name || teamForm.name
      resetTeamForm()
      await loadTeams()
      ctx.shell.setStatusMessage(`${createdName} 팀 생성 완료`)
    }
  }


  function handleDeleteTeam(team) {
    ctx.shell.openConfirmDialog({
      title: '팀 삭제',
      message: `${team.name} 팀을 삭제하고 연결된 TEAM 버킷 권한을 정리합니다.`,
      confirmLabel: '삭제',
      action: async () => {
        const result = await ctx.shell.runAction(() => ctx.shell.runCommand(() => deleteTeam(team.id)))
        if (!result) return false
        await loadTeams()
        await ctx.storage.loadBucketPermissions()
        ctx.shell.setStatusMessage(`${team.name} 팀 삭제 완료`)
        return true
      },
    })
  }


  function resetTeamForm() {
    teamForm.name = ''
    teamForm.description = ''
    teamForm.memberIds = []
    syncTeamFormDefaults()
  }


  function syncTeamFormDefaults() {
    if (!teamForm.organizationId && organizations.value.length > 0) {
      teamForm.organizationId = String(organizations.value[0].id)
    }
  }


  async function handleCreateUser() {
    const result = await ctx.shell.runAction(() => createUser({
      loginId: userForm.loginId,
      email: userForm.email,
      name: userForm.name,
      password: userForm.password,
      role: userForm.role,
      organizationId: userForm.organizationId ? Number(userForm.organizationId) : null,
    }))
    if (result) {
      userForm.loginId = ''
      userForm.email = ''
      userForm.name = ''
      userForm.password = ''
      userForm.organizationId = ''
      await ctx.shell.loadDashboard()
      ctx.shell.setStatusMessage(`${result.data?.loginId || userForm.loginId || '사용자'} 생성 완료`)
    }
  }


  async function handleToggleUserStatus(user) {
    const nextStatus = user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    if (nextStatus === 'INACTIVE') {
      ctx.shell.openConfirmDialog({
        title: '사용자 비활성화',
        message: `${user.loginId} 사용자를 비활성화합니다. 연결된 Access Key도 사용할 수 없습니다.`,
        confirmLabel: '비활성화',
        action: () => applyUserStatus(user.id, nextStatus),
      })
      return
    }
    await applyUserStatus(user.id, nextStatus)
  }


  async function applyUserStatus(userId, nextStatus) {
    const result = await ctx.shell.runAction(() => updateUserStatus(userId, nextStatus))
    if (!result) return false
    await ctx.shell.loadDashboard()
    ctx.shell.setStatusMessage(`사용자 상태 ${nextStatus} 변경 완료`)
    return true
  }


  async function handleLoadAuditLogs() {
    if (!ctx.shell.canUseAuditTools.value) return
    const result = await ctx.shell.safeRequest(() => getAuditLogs(auditFilterPayload()), { items: [], nextCursor: '' })
    auditLogs.value = result.items || []
    auditNextCursor.value = result.nextCursor || ''
  }


  async function handleLoadNextAuditLogs() {
    if (!auditNextCursor.value) return
    const result = await ctx.shell.runAction(() => getAuditLogs(auditFilterPayload(auditNextCursor.value)))
    if (result) {
      auditLogs.value = [...auditLogs.value, ...result.items]
      auditNextCursor.value = result.nextCursor || ''
    }
  }


  async function handleResetAuditFilter() {
    auditFilter.eventType = ''
    auditFilter.actorId = ''
    auditFilter.requestId = ''
    auditFilter.targetType = ''
    auditFilter.targetId = ''
    auditFilter.result = ''
    auditFilter.from = ''
    auditFilter.to = ''
    auditFilter.limit = 50
    await handleLoadAuditLogs()
  }


  function handleExportAuditCsv() {
    const rows = [
      ['id', 'eventType', 'actorId', 'targetType', 'targetId', 'result', 'requestId'],
      ...auditLogs.value.map((entry) => [
        entry.id,
        entry.eventType,
        entry.actorId,
        entry.targetType,
        entry.targetId,
        entry.result,
        entry.requestId,
      ]),
    ]
    const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
    ctx.shell.downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'osmu-audit.csv')
  }


  function applyRetentionStatus(data) {
    retentionPolicy.enabled = Boolean(data.enabled)
    retentionPolicy.retentionDays = data.retentionDays || 0
    retentionPolicy.batchSize = data.batchSize || 0
    retentionPolicy.purgedObjectCount = data.purgedObjectCount || 0
    retentionPolicy.failedObjectCount = data.failedObjectCount || 0
    retentionPolicy.failedRunCount = data.failedRunCount || 0
    retentionPolicy.lastPurgedCount = data.lastPurgedCount ?? retentionPolicy.lastPurgedCount
  }


  function applyStorageExpansionExecutionLogRetentionStatus(data) {
    executionLogRetention.enabled = Boolean(data.enabled)
    executionLogRetention.retentionDays = data.retentionDays || 0
    executionLogRetention.batchSize = data.batchSize || 0
    executionLogRetention.pendingOutputCount = data.pendingOutputCount || 0
    executionLogRetention.redactedOutputCount = data.redactedOutputCount || 0
    executionLogRetention.failedRunCount = data.failedRunCount || 0
  }


  function applyStorageExpansionSummary(data) {
    Object.assign(storageExpansionSummary, {
      requestCount: data.requestCount || 0,
      openRequestCount: data.openRequestCount || 0,
      plannedRequestCount: data.plannedRequestCount || 0,
      approvedRequestCount: data.approvedRequestCount || 0,
      appliedRequestCount: data.appliedRequestCount || 0,
      rejectedRequestCount: data.rejectedRequestCount || 0,
      totalRequestedCapacityBytes: data.totalRequestedCapacityBytes || 0,
      openRequestedCapacityBytes: data.openRequestedCapacityBytes || 0,
      totalEstimatedUsableCapacityBytes: data.totalEstimatedUsableCapacityBytes || 0,
      openEstimatedUsableCapacityBytes: data.openEstimatedUsableCapacityBytes || 0,
      executionCount: data.executionCount || 0,
      successExecutionCount: data.successExecutionCount || 0,
      failedExecutionCount: data.failedExecutionCount || 0,
      skippedExecutionCount: data.skippedExecutionCount || 0,
      timedOutExecutionCount: data.timedOutExecutionCount || 0,
      latestRequest: data.latestRequest || null,
      latestExecution: data.latestExecution || null,
      recentExecutions: Array.isArray(data.recentExecutions) ? data.recentExecutions : [],
    })
  }


  function applyStorageExpansionRunnerPreflight(data) {
    Object.assign(storageExpansionRunnerPreflight, {
      status: data.status || 'DISABLED',
      ready: Boolean(data.ready),
      enabledRunnerCount: data.enabledRunnerCount || 0,
      failedCheckCount: data.failedCheckCount || 0,
      checks: Array.isArray(data.checks) ? data.checks : [],
    })
  }


  function resetRetentionPolicy() {
    Object.assign(retentionPolicy, {
      enabled: false,
      retentionDays: 0,
      batchSize: 0,
      purgedObjectCount: 0,
      failedObjectCount: 0,
      failedRunCount: 0,
      lastPurgedCount: null,
      pending: false,
    })
  }


  function resetStorageExpansionExecutionLogRetention() {
    Object.assign(executionLogRetention, {
      enabled: false,
      retentionDays: 0,
      batchSize: 0,
      pendingOutputCount: 0,
      redactedOutputCount: 0,
      failedRunCount: 0,
      lastRedactedOutputCount: null,
      pending: false,
    })
  }


  function resetStorageExpansionSummary() {
    applyStorageExpansionSummary({})
  }


  function resetStorageExpansionRunnerPreflight() {
    applyStorageExpansionRunnerPreflight({})
  }


  function applyS3ClientConfig(data) {
    Object.assign(s3ClientConfig, {
      endpoint: data.endpoint || '',
      region: data.region || '',
      signatureVersion: data.signatureVersion || '',
      service: data.service || '',
      pathStyleSupported: data.pathStyleSupported !== false,
      virtualHostedStyleEnabled: Boolean(data.virtualHostedStyleEnabled),
      virtualHostedStyleDomainSuffixes: Array.isArray(data.virtualHostedStyleDomainSuffixes)
        ? data.virtualHostedStyleDomainSuffixes
        : [],
    })
  }


  function resetS3ClientConfig() {
    applyS3ClientConfig({})
  }


  function auditFilterPayload(cursor = '') {
    return {
      eventType: auditFilter.eventType.trim(),
      actorId: auditFilter.actorId.trim(),
      requestId: auditFilter.requestId.trim(),
      targetType: auditFilter.targetType.trim(),
      targetId: auditFilter.targetId.trim(),
      result: auditFilter.result,
      cursor,
      from: ctx.shell.localDateTimeToIso(auditFilter.from),
      to: ctx.shell.localDateTimeToIso(auditFilter.to),
      limit: auditFilter.limit || 50,
    }
  }


  function resetAdminOperationsSessionState() {
    accessKeys.value = []
    users.value = []
    organizations.value = []
    organizationUsages.value = []
    resetS3ClientConfig()
    resetAdminOperationsAdminState()
  }

  function resetAdminOperationsAdminState() {
    users.value = []
    usersNextCursor.value = ''
    usersLoading.value = false
    userLoadSequence += 1
    teams.value = []
    teamOrganizationFilter.value = ''
    teamsNextCursor.value = ''
    teamsLoading.value = false
    teamLoadSequence += 1
    auditLogs.value = []
    auditNextCursor.value = ''
    quotaPolicies.value = []
    quotaPoliciesNextCursor.value = ''
    quotaPoliciesLoading.value = false
    quotaPolicyLoadSequence += 1
    quotaPolicyHistory.value = []
    storageExpansionRequests.value = []
    storageExpansionStatusFilter.value = 'OPEN'
    storageExpansionNextCursor.value = ''
    storageExpansionRequestsLoading.value = false
    storageExpansionRequestLoadSequence += 1
    storageLayoutCatalog.value = []
    storageLayoutPlans.value = []
    storageLayoutStatusFilter.value = 'OPEN'
    storageLayoutNextCursor.value = ''
    storageLayoutPlansLoading.value = false
    storageLayoutSimulation.value = null
    storageLayoutPlanLoadSequence += 1
    storageExpansionManifest.value = null
    storageExpansionExecutionPlan.value = null
    storageExpansionGitOpsPlan.value = null
    storageExpansionExecutions.value = []
    storageExpansionExecutionHistoryRequest.value = null
    storageExpansionExecutionNextCursor.value = ''
    storageExpansionExecutionsLoading.value = false
    storageExpansionExecutionLoadSequence += 1
    storageExpansionApplyEvidence.value = ''
    resetStorageExpansionExecutionForm()
    lifecycleRules.value = []
    lifecycleRuleStatusFilter.value = 'ALL'
    lifecycleRuleTargetFilter.value = 'ALL'
    lifecycleRulesNextCursor.value = ''
    lifecycleRulesLoading.value = false
    lifecycleRuleLoadSequence += 1
    resetRetentionPolicy()
    resetStorageExpansionExecutionLogRetention()
    resetStorageExpansionSummary()
    resetStorageExpansionRunnerPreflight()
    resetLifecycleRuleForm()
    resetLifecycleRuleConflicts()
    resetLifecycleXml()
    resetQuotaPolicyForm()
    resetStorageExpansionForm()
    resetObjectSharePolicy()
    resetObjectShareAnalytics()
    resetEnterpriseAuthPlan()
  }

  return {
    retentionPolicy,
    executionLogRetention,
    objectSharePolicy,
    objectSharePolicyForm,
    objectShareAnalytics,
    objectShareAnalyticsFilter,
    enterpriseAuthPlan,
    accessKeyForm,
    userForm,
    organizationForm,
    teamForm,
    quotaPolicyForm,
    storageExpansionForm,
    storageLayoutForm,
    storageExpansionExecutionForm,
    lifecycleRuleForm,
    lifecycleRuleConflicts,
    lifecycleRulePreview,
    lifecycleXml,
    auditFilter,
    accessKeys,
    users,
    usersNextCursor,
    usersLoading,
    organizations,
    organizationUsages,
    teams,
    teamOrganizationFilter,
    teamsNextCursor,
    teamsLoading,
    quotaPolicies,
    quotaPoliciesNextCursor,
    quotaPoliciesLoading,
    quotaPolicyHistory,
    storageExpansionRequests,
    storageExpansionStatusFilter,
    storageExpansionNextCursor,
    storageExpansionRequestsLoading,
    storageLayoutCatalog,
    storageLayoutPlans,
    storageLayoutStatusFilter,
    storageLayoutNextCursor,
    storageLayoutPlansLoading,
    storageLayoutSimulation,
    storageExpansionManifest,
    storageExpansionExecutionPlan,
    storageExpansionGitOpsPlan,
    storageExpansionExecutions,
    storageExpansionExecutionHistoryRequest,
    storageExpansionExecutionNextCursor,
    storageExpansionExecutionsLoading,
    storageExpansionApplyEvidence,
    storageExpansionSummary,
    storageExpansionRunnerPreflight,
    s3ClientConfig,
    lifecycleRules,
    lifecycleRuleStatusFilter,
    lifecycleRuleTargetFilter,
    lifecycleRulesNextCursor,
    lifecycleRulesLoading,
    auditLogs,
    auditNextCursor,
    quickStartAccessKey,
    newSecretKey,
    quotaPolicyAllTargetOptions,
    quotaPolicyTargetOptions,
    loadEnterpriseAuthPlan,
    resetEnterpriseAuthPlan,
    loadS3ClientConfig,
    loadRetentionStatus,
    loadStorageExpansionExecutionLogRetentionStatus,
    handleQuickStartCreateAccessKey,
    handleCreateAccessKey,
    handleRotateAccessKey,
    handleDeleteAccessKey,
    handleBulkDisableAccessKeys,
    handleAddAccessKeyScope,
    handleRemoveAccessKeyScope,
    syncAccessKeyBucketSelection,
    loadObjectSharePolicy,
    handleSaveObjectSharePolicy,
    resetObjectSharePolicy,
    refreshObjectShareAnalytics,
    applyObjectShareAnalytics,
    resetObjectShareAnalytics,
    loadQuotaPolicies,
    handleLoadMoreQuotaPolicies,
    loadStorageLayouts,
    handleStorageLayoutStatusFilter,
    handleLoadMoreStorageLayoutPlans,
    updateStorageLayoutForm,
    handleCreateStorageLayoutPlan,
    handleUpdateStorageLayoutPlanStatus,
    handleSimulateStorageLayoutPlan,
    resetStorageLayoutForm,
    loadStorageExpansionRequests,
    handleStorageExpansionStatusFilter,
    handleLoadMoreStorageExpansionRequests,
    loadStorageExpansionSummary,
    loadStorageExpansionRunnerPreflight,
    handleSaveQuotaPolicy,
    editQuotaPolicy,
    handleDeleteQuotaPolicy,
    resetQuotaPolicyTarget,
    resetQuotaPolicyForm,
    handleCreateStorageExpansionRequest,
    handlePreviewStorageExpansionManifest,
    handleDownloadStorageExpansionManifest,
    handleCreateStorageExpansionExecutionPlan,
    handleCreateStorageExpansionGitOpsPlan,
    handleRecordStorageExpansionDryRunExecution,
    handleRunStorageExpansionDryRunExecution,
    handleRunStorageExpansionApplyExecution,
    handleRunStorageExpansionRollbackExecution,
    handleRunStorageExpansionGitOpsPrExecution,
    handleRecordStorageExpansionGitOpsPrExecution,
    handleDownloadStorageExpansionGitOpsBundle,
    handleLoadStorageExpansionExecutions,
    handleLoadMoreStorageExpansionExecutions,
    handleCreateStorageExpansionExecutionRecord,
    handleApplyStorageExpansionFromExecution,
    handleUpdateStorageExpansionStatus,
    resetStorageExpansionForm,
    resetStorageExpansionExecutionForm,
    refreshLifecycleRules,
    handleLifecycleRuleStatusFilter,
    handleLifecycleRuleTargetFilter,
    handleLoadMoreLifecycleRules,
    resetLifecycleRuleForm,
    handleSaveObjectLifecycleRule,
    editLifecycleRule,
    handleDeleteObjectLifecycleRule,
    handleDryRunObjectLifecycleRule,
    refreshLifecycleRuleConflicts,
    applyLifecycleRuleConflicts,
    resetLifecycleRuleConflicts,
    handleExportLifecycleXml,
    handleImportLifecycleXml,
    resetLifecycleXml,
    handleRunObjectRetentionPurge,
    handleRunStorageExpansionExecutionLogRetention,
    handleCreateOrganization,
    loadUsers,
    handleLoadMoreUsers,
    loadTeams,
    handleTeamOrganizationFilter,
    handleLoadMoreTeams,
    handleCreateTeam,
    handleDeleteTeam,
    resetTeamForm,
    syncTeamFormDefaults,
    handleCreateUser,
    handleToggleUserStatus,
    applyUserStatus,
    handleLoadAuditLogs,
    handleLoadNextAuditLogs,
    handleResetAuditFilter,
    handleExportAuditCsv,
    applyRetentionStatus,
    applyStorageExpansionExecutionLogRetentionStatus,
    applyStorageExpansionSummary,
    applyStorageExpansionRunnerPreflight,
    resetRetentionPolicy,
    resetStorageExpansionExecutionLogRetention,
    resetStorageExpansionSummary,
    resetStorageExpansionRunnerPreflight,
    applyS3ClientConfig,
    resetS3ClientConfig,
    auditFilterPayload,
    resetAdminOperationsSessionState,
    resetAdminOperationsAdminState,
  }
}
