import { computed, reactive, ref } from 'vue'
import {
  applyStorageProfileRequest,
  createBucket,
  createStorageProfileRequest,
  deleteBucket,
  deleteBucketLifecycleS3Xml,
  deleteBucketTags,
  getAdminStorageProfileRequests,
  getBucketLifecycleS3Xml,
  getBucketDirectoryTree,
  getBucketPermissions,
  getBucketStorageProfile,
  getBucketTags,
  getStorageProfileRequests,
  getStorageProfiles,
  grantBucketPermissions,
  putBucketLifecycleS3Xml,
  putBucketTags,
  revokeBucketPermission,
  syncBucketUsage,
  updateStorageProfileRequestStatus,
} from '../services/api.js'
import { buildBucketListRows } from '../utils/buckets.js'
import { normalizeBucketDirectoryTree } from '../utils/directoryTree.js'
import { tagPairsToMap, tagsToInput, validateBucketTagInput } from '../utils/tags.js'
import { formatBytes } from '../utils/formatters.js'
import { BYTES_PER_GIB } from '../utils/dashboardDefaults.js'

export function useStorageWorkspace(ctx) {
  const bucketForm = reactive({ name: '', quotaGb: 100, ownerType: 'USER', ownerId: '' })

  const bucketPermissionForm = reactive({ subjectType: 'USER', subjectId: '', permissions: ['READ'] })

  const storageProfileForm = reactive({ requestedProfile: 'STANDARD', reason: '' })

  const storageProfileAdminNote = ref('')

  const bucketLifecycleXml = reactive({ content: '', ruleCount: 0, savedCount: null, pending: false })

  const bucketTags = reactive({ content: '', tagCount: 0, savedCount: null, pending: false })

  const buckets = ref([])

  const bucketPermissions = ref([])

  const storageProfiles = ref([])

  const storageProfileRequests = ref([])

  const storageProfileHistoryNextCursor = ref('')

  const storageProfileHistoryLoading = ref(false)

  let storageProfileHistoryLoadSequence = 0

  const adminStorageProfileRequests = ref([])

  const storageProfileStatusFilter = ref('OPEN')

  const storageProfileNextCursor = ref('')

  const storageProfileRequestsLoading = ref(false)

  let storageProfileRequestLoadSequence = 0

  const bucketStorageProfile = ref(null)

  const bucketDirectoryTree = ref(null)

  const bucketDirectoryTreeLoading = ref(false)

  let bucketDirectoryTreeLoadSequence = 0

  const selectedBucket = ref('')

  const canCreateOrgBucket = computed(() => ctx.shell.isAdmin.value || (ctx.shell.isOrgAdmin.value && Boolean(ctx.shell.session.user?.organizationId)))

  const selectedBucketRecord = computed(() => buckets.value.find((bucket) => bucket.name === selectedBucket.value))

  const bucketRows = computed(() => buildBucketListRows(buckets.value, formatBytes))

  const bucketObjectsLabel = computed(() => {
    if (!selectedBucketRecord.value) return 'No bucket'
    return `${selectedBucketRecord.value.objectCount || 0} objects`
  })

  const canManageSelectedBucket = computed(() => {
    const bucket = selectedBucketRecord.value
    if (!bucket || !ctx.shell.session.user) return false
    return ctx.shell.isAdmin.value
      || (bucket.ownerType === 'USER' && bucket.ownerId === ctx.shell.session.user.id)
      || (bucket.ownerType === 'ORG' && ctx.shell.isOrgAdmin.value && bucket.ownerId === ctx.shell.session.user.organizationId)
  })

  const canShowBucketPermissions = computed(() => canManageSelectedBucket.value || bucketPermissions.value.length > 0)

  const hasSelectedBucketAdminPermission = computed(() => bucketPermissions.value.some((permission) => permission.permission === 'ADMIN'))

  const canUseBucketLifecycle = computed(() => canManageSelectedBucket.value || hasSelectedBucketAdminPermission.value)

  const canUseBucketTags = computed(() => canUseBucketLifecycle.value)

  async function loadStorageProfiles() {
    const result = await ctx.shell.safeRequest(() => getStorageProfiles(), { items: [] })
    storageProfiles.value = result.items || []
    if (!storageProfileForm.requestedProfile && storageProfiles.value.length > 0) {
      storageProfileForm.requestedProfile = storageProfiles.value[0].code
    }
  }


  async function loadStorageProfileRequests(options = {}) {
    const append = options.append === true
    const bucketName = selectedBucket.value
    if (!bucketName) {
      storageProfileRequests.value = []
      storageProfileHistoryNextCursor.value = ''
      return
    }
    const cursor = append ? storageProfileHistoryNextCursor.value : ''
    if (append && (!cursor || storageProfileHistoryLoading.value)) return

    const loadSequence = ++storageProfileHistoryLoadSequence
    storageProfileHistoryLoading.value = true
    try {
      const fallback = append
        ? { items: [], nextCursor: storageProfileHistoryNextCursor.value }
        : { items: [], nextCursor: null }
      const result = await ctx.shell.safeRequest(() => getStorageProfileRequests({
        bucketName,
        cursor,
        limit: 5,
      }), fallback)
      if (loadSequence !== storageProfileHistoryLoadSequence
        || selectedBucket.value !== bucketName
        || ctx.shell.activePage.value !== 'storage') return
      if (append) {
        const existingIds = new Set(storageProfileRequests.value.map((request) => request.id))
        storageProfileRequests.value = [
          ...storageProfileRequests.value,
          ...(result.items || []).filter((request) => !existingIds.has(request.id)),
        ]
      } else {
        storageProfileRequests.value = result.items || []
      }
      storageProfileHistoryNextCursor.value = result.nextCursor || ''
    } finally {
      if (loadSequence === storageProfileHistoryLoadSequence) {
        storageProfileHistoryLoading.value = false
      }
    }
  }


  async function loadAdminStorageProfileRequests(options = {}) {
    const append = options.append === true
    const cursor = append ? storageProfileNextCursor.value : ''
    if (append && (!cursor || storageProfileRequestsLoading.value)) return

    const loadSequence = ++storageProfileRequestLoadSequence
    storageProfileRequestsLoading.value = true
    try {
      const fallback = append
        ? { items: [], nextCursor: storageProfileNextCursor.value }
        : { items: [], nextCursor: null }
      const result = await ctx.shell.safeRequest(() => getAdminStorageProfileRequests({
        status: storageProfileStatusFilter.value,
        cursor,
        limit: 50,
      }), fallback)
      if (loadSequence !== storageProfileRequestLoadSequence) return
      if (append) {
        const existingIds = new Set(adminStorageProfileRequests.value.map((request) => request.id))
        adminStorageProfileRequests.value = [
          ...adminStorageProfileRequests.value,
          ...(result.items || []).filter((request) => !existingIds.has(request.id)),
        ]
      } else {
        adminStorageProfileRequests.value = result.items || []
      }
      storageProfileNextCursor.value = result.nextCursor || ''
    } finally {
      if (loadSequence === storageProfileRequestLoadSequence) {
        storageProfileRequestsLoading.value = false
      }
    }
  }


  async function handleStorageProfileStatusFilter(status) {
    const allowedStatuses = ['OPEN', 'ALL', 'PENDING', 'APPROVED', 'APPLIED', 'REJECTED']
    storageProfileStatusFilter.value = allowedStatuses.includes(status) ? status : 'OPEN'
    await loadAdminStorageProfileRequests()
  }


  async function handleLoadMoreAdminStorageProfileRequests() {
    await loadAdminStorageProfileRequests({ append: true })
  }


  async function handleLoadMoreStorageProfileRequests() {
    await loadStorageProfileRequests({ append: true })
  }


  async function handleQuickStartCreateBucket({ name, quotaGb }) {
    const bucketName = String(name || '').trim()
    if (!bucketName) {
      ctx.shell.setErrorMessage('?? ??? ???? ???.')
      return
    }
    const result = await ctx.shell.runAction(() => createBucket({
      name: bucketName,
      quotaBytes: Number(quotaGb || 1) * BYTES_PER_GIB,
    }))
    if (!result?.data) return
    selectedBucket.value = result.data.name
    ctx.adminOps.quickStartAccessKey.value = ''
    ctx.adminOps.newSecretKey.value = ''
    await ctx.shell.loadDashboard()
    ctx.shell.setStatusMessage(`${result.data.name} ??? ?? ??`)
  }


  async function handleOpenQuickStartObjects() {
    if (!selectedBucket.value) return
    await ctx.shell.router.push('/objects')
    await nextTick()
    await ctx.objects.loadObjects()
  }


  async function handleCreateBucket() {
    const quotaBytes = Number(bucketForm.quotaGb || 1) * BYTES_PER_GIB
    const payload = { name: bucketForm.name, quotaBytes }
    if (bucketForm.ownerType === 'ORG') {
      if (!canCreateOrgBucket.value) {
        ctx.shell.setErrorMessage('조직 버킷 생성 권한이 없습니다.')
        return
      }
      if (ctx.shell.isAdmin.value && !bucketForm.ownerId) {
        ctx.shell.setErrorMessage('조직을 선택해야 합니다.')
        return
      }
      payload.ownerType = 'ORG'
      payload.ownerId = ctx.shell.isAdmin.value ? Number(bucketForm.ownerId) : ctx.shell.session.user?.organizationId
    }
    const result = await ctx.shell.runAction(() => createBucket(payload))
    if (result) {
      bucketForm.name = ''
      bucketForm.ownerType = 'USER'
      bucketForm.ownerId = ''
      selectedBucket.value = result.data.name
      await ctx.shell.loadDashboard()
      ctx.shell.setStatusMessage(`${result.data?.name || payload.name} 버킷 생성 완료`)
    }
  }


  function handleDeleteBucket(bucketName) {
    ctx.shell.openConfirmDialog({
      title: '버킷 삭제',
      message: `${bucketName} 버킷을 삭제합니다. 비어 있는 버킷만 삭제할 수 있습니다.`,
      confirmLabel: '삭제',
      action: async () => {
        const result = await ctx.shell.runAction(() => ctx.shell.runCommand(() => deleteBucket(bucketName)))
        if (!result) return false
        if (selectedBucket.value === bucketName) {
          selectedBucket.value = ''
          resetSelectedBucketState()
        }
        await ctx.shell.loadDashboard()
        ctx.shell.setStatusMessage(`${bucketName} 버킷 삭제 완료`)
        return true
      },
    })
  }


  async function handleSyncBucket(bucketName) {
    const result = await ctx.shell.runAction(() => syncBucketUsage(bucketName))
    if (result) {
      await ctx.shell.loadDashboard()
      const summary = result.data || {}
      ctx.shell.setStatusMessage(`${bucketName} 버킷 사용량 동기화 완료 (added ${summary.metadataAddedCount || 0}, updated ${summary.metadataUpdatedCount || 0}, removed ${summary.metadataRemovedCount || 0})`)
    }
  }


  async function selectBucket(bucketName) {
    selectedBucket.value = bucketName
    resetSelectedBucketState()
    ctx.objects.refreshPendingMultipartUploads()
    await loadSelectedBucketDetails()
  }


  function resetSelectedBucketState() {
    ctx.objects.objectPrefix.value = ''
    ctx.objects.objectSearch.value = ''
    ctx.objects.objectTagFilter.value = ''
    ctx.objects.objectViewMode.value = 'active'
    ctx.objects.objectNextCursor.value = ''
    ctx.objects.objectMetadata.value = null
    ctx.objects.objectTagForm.key = ''
    ctx.objects.objectTagForm.tags = ''
    ctx.objects.resetObjectVersions()
    ctx.objects.resetObjectShareLinks()
    resetBucketLifecycleXml()
    resetBucketTags()
    bucketStorageProfile.value = null
    bucketDirectoryTree.value = null
    bucketDirectoryTreeLoading.value = false
    bucketDirectoryTreeLoadSequence += 1
    storageProfileRequests.value = []
    storageProfileHistoryNextCursor.value = ''
    storageProfileHistoryLoading.value = false
    storageProfileHistoryLoadSequence += 1
    ctx.objects.presignedUrl.value = ''
    ctx.objects.shareLinkUrl.value = ''
    ctx.objects.shareLinkPassword.value = ''
    ctx.objects.shareLinkAllowedIpCidrs.value = ''
  }


  async function loadSelectedBucketDetails(page = ctx.shell.activePage.value) {
    if (page === 'dashboard' || page === 'objects') {
      await ctx.objects.loadObjects()
      return
    }
    if (page === 'storage') {
      await loadStorageProfileDetails()
      return
    }
    if (page === 'admin') {
      await Promise.all([
        loadBucketPermissions(),
        loadBucketLifecycleXml(),
        loadBucketTags(),
      ])
    }
  }


  async function loadBucketStorageProfile() {
    if (!selectedBucket.value) {
      bucketStorageProfile.value = null
      return
    }
    const result = await ctx.shell.safeRequest(() => getBucketStorageProfile(selectedBucket.value), null)
    bucketStorageProfile.value = result?.data || null
  }


  async function loadBucketDirectoryTree(targetBucket = selectedBucket.value) {
    const bucketName = targetBucket || ''
    if (!bucketName) {
      bucketDirectoryTree.value = null
      return null
    }
    const loadSequence = ++bucketDirectoryTreeLoadSequence
    bucketDirectoryTreeLoading.value = true
    try {
      const result = await ctx.shell.safeRequest(() => getBucketDirectoryTree(bucketName), null)
      if (loadSequence !== bucketDirectoryTreeLoadSequence || selectedBucket.value !== bucketName) {
        return null
      }
      const quotaBytes = buckets.value.find((bucket) => bucket.name === bucketName)?.quotaBytes || 0
      const normalized = result?.data
        ? normalizeBucketDirectoryTree(result.data, { bucketName, quotaBytes })
        : null
      bucketDirectoryTree.value = normalized
      return normalized
    } finally {
      if (loadSequence === bucketDirectoryTreeLoadSequence) {
        bucketDirectoryTreeLoading.value = false
      }
    }
  }

  async function loadStorageProfileDetails() {
    await Promise.all([loadBucketStorageProfile(), loadStorageProfileRequests(), loadBucketDirectoryTree()])
  }


  async function handleCreateStorageProfileRequest() {
    if (!selectedBucket.value || !storageProfileForm.requestedProfile) return
    const result = await ctx.shell.runAction(() => createStorageProfileRequest(selectedBucket.value, {
      requestedProfile: storageProfileForm.requestedProfile,
      reason: storageProfileForm.reason,
    }))
    if (!result?.data) return
    storageProfileForm.reason = ''
    await loadStorageProfileDetails()
    ctx.shell.setStatusMessage(`Storage profile requested: ${result.data.requestedProfile?.name || result.data.requestedProfile?.code}`)
  }


  async function handleUpdateStorageProfileRequestStatus(payload) {
    if (!payload?.request?.id || !payload.status) return
    const result = await ctx.shell.runAction(() => updateStorageProfileRequestStatus(
      payload.request.id,
      payload.status,
      storageProfileAdminNote.value,
    ))
    if (!result?.data) return
    storageProfileAdminNote.value = ''
    await Promise.all([loadAdminStorageProfileRequests(), loadBucketStorageProfile()])
    ctx.shell.setStatusMessage(`Storage profile request ${result.data.status}: ${result.data.bucketName}`)
  }


  async function handleApplyStorageProfileRequest(payload) {
    const request = payload?.request
    if (!request?.id) return
    const result = await ctx.shell.runAction(() => applyStorageProfileRequest(request.id, payload.storageLayoutPlanId))
    if (!result?.data) return
    await Promise.all([loadAdminStorageProfileRequests(), loadBucketStorageProfile()])
    ctx.shell.setStatusMessage(`Storage profile applied: ${result.data.bucketName} ${result.data.requestedProfile?.code}`)
  }


  async function loadBucketPermissions() {
    if (!selectedBucket.value) {
      bucketPermissions.value = []
      return
    }
    const result = await ctx.shell.safeRequest(() => getBucketPermissions(selectedBucket.value), { items: [] })
    bucketPermissions.value = result.items || []
  }


  async function handleGrantBucketPermissions() {
    if (!selectedBucket.value || !bucketPermissionForm.subjectId || bucketPermissionForm.permissions.length === 0) {
      ctx.shell.setErrorMessage('버킷, 대상, 권한을 선택해야 합니다.')
      return
    }
    const result = await ctx.shell.runAction(() => grantBucketPermissions(selectedBucket.value, {
      subjectType: bucketPermissionForm.subjectType,
      subjectId: Number(bucketPermissionForm.subjectId),
      permissions: bucketPermissionForm.permissions,
    }))
    if (result) {
      bucketPermissions.value = result.items
      ctx.shell.setStatusMessage(`${selectedBucket.value} 버킷 권한 부여 완료`)
    }
  }


  function handleRevokeBucketPermission(permissionId) {
    ctx.shell.openConfirmDialog({
      title: '버킷 권한 회수',
      message: `${selectedBucket.value} 버킷 권한 #${permissionId}를 회수합니다.`,
      confirmLabel: '회수',
      action: async () => {
        const result = await ctx.shell.runAction(() => ctx.shell.runCommand(() => revokeBucketPermission(selectedBucket.value, permissionId)))
        if (!result) return false
        await loadBucketPermissions()
        ctx.shell.setStatusMessage(`${selectedBucket.value} 버킷 권한 회수 완료`)
        return true
      },
    })
  }


  async function loadBucketLifecycleXml() {
    if (!selectedBucket.value || !canUseBucketLifecycle.value) {
      resetBucketLifecycleXml()
      return
    }
    bucketLifecycleXml.pending = true
    const result = await ctx.shell.safeRequest(() => getBucketLifecycleS3Xml(selectedBucket.value), null)
    bucketLifecycleXml.pending = false
    if (result?.data) {
      bucketLifecycleXml.content = result.data.xml || ''
      bucketLifecycleXml.ruleCount = result.data.ruleCount ?? 0
      bucketLifecycleXml.savedCount = null
    }
  }


  async function handlePutBucketLifecycleXml() {
    if (!selectedBucket.value) return
    bucketLifecycleXml.pending = true
    const result = await ctx.shell.runAction(() => putBucketLifecycleS3Xml(selectedBucket.value, bucketLifecycleXml.content))
    bucketLifecycleXml.pending = false
    if (result?.data) {
      const savedRuleCount = result.data.savedCount ?? result.data.ruleCount ?? result.data.importedCount ?? null
      bucketLifecycleXml.content = result.data.xml || bucketLifecycleXml.content
      bucketLifecycleXml.ruleCount = result.data.ruleCount ?? result.data.importedCount ?? bucketLifecycleXml.ruleCount
      bucketLifecycleXml.savedCount = savedRuleCount
      ctx.shell.setStatusMessage(`${selectedBucket.value} bucket lifecycle 저장 완료`)
    }
  }


  function handleDeleteBucketLifecycleXml() {
    if (!selectedBucket.value) return
    const bucketName = selectedBucket.value
    ctx.shell.openConfirmDialog({
      title: 'Bucket lifecycle 삭제',
      message: `${bucketName} 버킷의 S3 lifecycle XML 설정을 삭제합니다.`,
      confirmLabel: '삭제',
      action: async () => {
        bucketLifecycleXml.pending = true
        const result = await ctx.shell.runAction(() => ctx.shell.runCommand(() => deleteBucketLifecycleS3Xml(bucketName)))
        bucketLifecycleXml.pending = false
        if (!result) return false
        resetBucketLifecycleXml()
        ctx.shell.setStatusMessage(`${bucketName} bucket lifecycle 삭제 완료`)
        return true
      },
    })
  }


  function resetBucketLifecycleXml() {
    bucketLifecycleXml.content = ''
    bucketLifecycleXml.ruleCount = 0
    bucketLifecycleXml.savedCount = null
    bucketLifecycleXml.pending = false
  }


  async function loadBucketTags() {
    if (!selectedBucket.value || !canUseBucketTags.value) {
      resetBucketTags()
      return
    }
    bucketTags.pending = true
    const result = await ctx.shell.safeRequest(() => getBucketTags(selectedBucket.value), null)
    bucketTags.pending = false
    if (result?.data) {
      bucketTags.content = tagsToInput(result.data.tags)
      bucketTags.tagCount = result.data.tagCount ?? Object.keys(result.data.tags || {}).length
      bucketTags.savedCount = null
    }
  }


  async function handlePutBucketTags() {
    if (!selectedBucket.value) return
    const parsedTags = validateBucketTagInput(bucketTags.content)
    if (parsedTags.error) {
      ctx.shell.setErrorMessage(parsedTags.error)
      return
    }
    bucketTags.pending = true
    const result = await ctx.shell.runAction(() => putBucketTags(selectedBucket.value, tagPairsToMap(parsedTags.tags)))
    bucketTags.pending = false
    if (result?.data) {
      bucketTags.content = tagsToInput(result.data.tags)
      bucketTags.tagCount = result.data.tagCount ?? Object.keys(result.data.tags || {}).length
      bucketTags.savedCount = bucketTags.tagCount
      ctx.shell.setStatusMessage(`${selectedBucket.value} bucket tags 저장 완료`)
    }
  }


  function handleDeleteBucketTags() {
    if (!selectedBucket.value) return
    const bucketName = selectedBucket.value
    ctx.shell.openConfirmDialog({
      title: 'Bucket tags 삭제',
      message: `${bucketName} 버킷의 S3 tag 설정을 삭제합니다.`,
      confirmLabel: '삭제',
      action: async () => {
        bucketTags.pending = true
        const result = await ctx.shell.runAction(() => ctx.shell.runCommand(() => deleteBucketTags(bucketName)))
        bucketTags.pending = false
        if (!result) return false
        resetBucketTags()
        ctx.shell.setStatusMessage(`${bucketName} bucket tags 삭제 완료`)
        return true
      },
    })
  }


  function resetBucketTags() {
    bucketTags.content = ''
    bucketTags.tagCount = 0
    bucketTags.savedCount = null
    bucketTags.pending = false
  }


  function setSelectedBucket(value) {
    selectedBucket.value = value
  }

  function setStorageProfileAdminNote(value) {
    storageProfileAdminNote.value = value
  }

  function resetStorageSessionState() {
    buckets.value = []
    storageProfiles.value = []
    storageProfileRequests.value = []
    storageProfileHistoryNextCursor.value = ''
    storageProfileHistoryLoading.value = false
    storageProfileHistoryLoadSequence += 1
    adminStorageProfileRequests.value = []
    bucketStorageProfile.value = null
    bucketDirectoryTree.value = null
    bucketDirectoryTreeLoading.value = false
    bucketDirectoryTreeLoadSequence += 1
    storageProfileForm.requestedProfile = 'STANDARD'
    storageProfileForm.reason = ''
    storageProfileAdminNote.value = ''
    bucketPermissions.value = []
    selectedBucket.value = ''
  }

  function resetStorageAdminState() {
    adminStorageProfileRequests.value = []
    storageProfileStatusFilter.value = 'OPEN'
    storageProfileNextCursor.value = ''
    storageProfileRequestsLoading.value = false
    storageProfileRequestLoadSequence += 1
  }

  return {
    bucketForm,
    bucketPermissionForm,
    storageProfileForm,
    storageProfileAdminNote,
    bucketLifecycleXml,
    bucketTags,
    buckets,
    bucketPermissions,
    storageProfiles,
    storageProfileRequests,
    storageProfileHistoryNextCursor,
    storageProfileHistoryLoading,
    adminStorageProfileRequests,
    storageProfileStatusFilter,
    storageProfileNextCursor,
    storageProfileRequestsLoading,
    bucketStorageProfile,
    bucketDirectoryTree,
    bucketDirectoryTreeLoading,
    selectedBucket,
    canCreateOrgBucket,
    selectedBucketRecord,
    bucketRows,
    bucketObjectsLabel,
    canManageSelectedBucket,
    canShowBucketPermissions,
    hasSelectedBucketAdminPermission,
    canUseBucketLifecycle,
    canUseBucketTags,
    loadStorageProfiles,
    loadStorageProfileRequests,
    loadAdminStorageProfileRequests,
    handleStorageProfileStatusFilter,
    handleLoadMoreAdminStorageProfileRequests,
    handleLoadMoreStorageProfileRequests,
    handleQuickStartCreateBucket,
    handleOpenQuickStartObjects,
    handleCreateBucket,
    handleDeleteBucket,
    handleSyncBucket,
    selectBucket,
    resetSelectedBucketState,
    loadSelectedBucketDetails,
    loadBucketStorageProfile,
    loadBucketDirectoryTree,
    loadStorageProfileDetails,
    handleCreateStorageProfileRequest,
    handleUpdateStorageProfileRequestStatus,
    handleApplyStorageProfileRequest,
    loadBucketPermissions,
    handleGrantBucketPermissions,
    handleRevokeBucketPermission,
    loadBucketLifecycleXml,
    handlePutBucketLifecycleXml,
    handleDeleteBucketLifecycleXml,
    resetBucketLifecycleXml,
    loadBucketTags,
    handlePutBucketTags,
    handleDeleteBucketTags,
    resetBucketTags,
    setSelectedBucket,
    setStorageProfileAdminNote,
    resetStorageSessionState,
    resetStorageAdminState,
  }
}
