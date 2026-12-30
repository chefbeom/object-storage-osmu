import { computed, reactive, ref } from 'vue'
import {
  MULTIPART_UPLOAD_THRESHOLD_BYTES,
  cleanupObjectShareLinks,
  completePresignedUpload,
  createObjectShareLink,
  createPresignedDownloadUrl,
  createPresignedUploadUrl,
  deleteObject,
  deleteObjectShareLink,
  deleteObjectVersion,
  deleteStoredMultipartUploadSession,
  downloadObject,
  downloadObjectVersion,
  getObjectMetadata,
  getObjectShareLinks,
  getObjects,
  getStoredMultipartUploadSessionForFile,
  getStoredMultipartUploadSessions,
  listObjectVersions,
  purgeObject,
  restoreObject,
  restoreObjectVersion,
  updateObjectTags,
  uploadObject,
  uploadObjectMultipart,
} from '../services/api.js'
import {
  buildObjectMetadataDetailRows,
  buildObjectPrefixBreadcrumbs,
  parentObjectPrefix,
  splitObjectKeyBySearch,
} from '../utils/objectExplorer.js'
import { buildBucketDirectoryTree, findDirectoryNode } from '../utils/directoryTree.js'
import { canStartUpload } from '../utils/uploads.js'
import { mergePermissions } from '../utils/accessKeys.js'
import { tagsToInput, validateObjectTagInput } from '../utils/tags.js'
import {
  formatBytes,
  formatChecksumMap,
  formatDateTime,
  formatObjectTags,
  formatOptionalBytes,
} from '../utils/formatters.js'

export function useObjectWorkspace(ctx) {
  const objectForm = reactive({ key: '', tags: '', file: null })

  const objectTagForm = reactive({ key: '', tags: '' })

  const objectPrefix = ref('')

  const objectSearch = ref('')

  const objectTagFilter = ref('')

  const objectViewMode = ref('active')

  const objectListLimit = ref(100)

  const objectPrefixes = ref([])

  const objectNextCursor = ref('')

  const objectMetadata = ref(null)

  const objectVersions = reactive({ key: '', items: [], pending: false })

  const objectShareLinks = reactive({ key: '', items: [], pending: false })

  const uploadState = reactive({
    active: false,
    loadedBytes: 0,
    totalBytes: 0,
    percent: 0,
    message: '',
    retryable: false,
    multipart: false,
    errorCode: '',
    errorStatus: 0,
    requestId: '',
  })

  const objects = ref([])

  const presignedUrl = ref('')

  const shareLinkUrl = ref('')

  const shareLinkPassword = ref('')

  const shareLinkAllowedIpCidrs = ref('')

  const pendingUploadId = ref('')

  const uploadController = ref(null)

  const uploadAbortMode = ref('')

  const lastUploadRequest = ref(null)

  const pendingMultipartUploads = ref([])

  const nextActionLabel = computed(() => {
    if (!ctx.shell.isLoggedIn.value) return '로그인 후 상태를 확인하세요'
    if (!ctx.storage.buckets.value.length) return '첫 버킷을 생성하세요'
    if (!ctx.storage.selectedBucket.value) return '작업할 버킷을 선택하세요'
    if (!objects.value.length && !objectPrefixes.value.length) return '파일을 업로드하거나 prefix를 확인하세요'
    return '파일 탐색, 공유, 정책 점검을 진행하세요'
  })

  const canSubmitUpload = computed(() => ctx.shell.isLoggedIn.value && Boolean(ctx.storage.selectedBucket.value) && Boolean(objectForm.file) && canStartUpload(uploadState))

  const canRetryUpload = computed(() => Boolean(lastUploadRequest.value) && uploadState.retryable && canStartUpload(uploadState))

  const objectPrefixBreadcrumbs = computed(() => buildObjectPrefixBreadcrumbs(objectPrefix.value))

  const matchingMultipartResumeSession = computed(() => {
    if (!ctx.storage.selectedBucket.value || !objectForm.file || !objectForm.key) return null
    const pendingSessions = pendingMultipartUploads.value
    const session = getStoredMultipartUploadSessionForFile(ctx.storage.selectedBucket.value, objectForm.key, objectForm.file, objectForm.tags)
    if (!session) return null
    return pendingSessions.some((pending) => pending.storageKey === session.storageKey) ? session : null
  })

  const visibleMultipartResumeSessions = computed(() => pendingMultipartUploads.value
    .filter((session) => !ctx.storage.selectedBucket.value || session.bucketName === ctx.storage.selectedBucket.value)
    .slice(0, 5))

  const objectMetadataRows = computed(() => buildObjectMetadataDetailRows(objectMetadata.value, {
    formatBytes,
    formatOptionalBytes,
    formatObjectTags,
    formatChecksumMap,
    formatDateTime,
  }))

  const resolvedDirectoryTree = computed(() => {
    const bucketName = ctx.storage.selectedBucket.value
    const quotaBytes = ctx.storage.selectedBucketRecord?.value?.quotaBytes || 0
    const apiTree = ctx.storage.bucketDirectoryTree?.value
    if (apiTree && apiTree.bucketName === bucketName && (apiTree.directoryCount > 0 || apiTree.totalObjects > 0)) {
      return apiTree
    }
    return buildBucketDirectoryTree({
      bucketName,
      quotaBytes,
      objects: objectViewMode.value === 'active' ? objects.value : [],
      prefixes: objectViewMode.value === 'active' ? objectPrefixes.value : [],
    })
  })

  function prefixSummary(prefix) {
    if (!prefix) return null
    return findDirectoryNode(resolvedDirectoryTree.value?.directories || [], prefix)
  }

  async function handleRefreshDirectoryTree() {
    if (!ctx.storage.selectedBucket.value) return
    await ctx.storage.loadBucketDirectoryTree?.(ctx.storage.selectedBucket.value)
  }

  function resetUploadRuntime() {
    presignedUrl.value = ''
    shareLinkUrl.value = ''
    shareLinkPassword.value = ''
    shareLinkAllowedIpCidrs.value = ''
    pendingUploadId.value = ''
    pendingMultipartUploads.value = []
    uploadState.active = false
    uploadState.loadedBytes = 0
    uploadState.totalBytes = 0
    uploadState.percent = 0
    uploadState.message = ''
    uploadState.retryable = false
    lastUploadRequest.value = null
  }


  async function loadObjects({ append = false } = {}) {
    if (!ctx.storage.selectedBucket.value) {
      objects.value = []
      objectPrefixes.value = []
      objectNextCursor.value = ''
      return
    }
    const tagError = validateTagInput(objectTagFilter.value)
    if (tagError) {
      ctx.shell.setErrorMessage(tagError)
      return
    }
    const result = await ctx.shell.runAction(() => getObjects(ctx.storage.selectedBucket.value, {
      prefix: objectPrefix.value,
      delimiter: objectViewMode.value === 'active' ? '/' : '',
      search: objectSearch.value,
      tag: objectTagFilter.value,
      cursor: append ? objectNextCursor.value : '',
      limit: objectListLimit.value,
      deleted: objectViewMode.value === 'trash',
    }))
    if (!result) return
    objects.value = append ? [...objects.value, ...result.items] : result.items
    objectPrefixes.value = objectViewMode.value === 'active'
      ? (append ? [...new Set([...objectPrefixes.value, ...(result.prefixes || [])])] : result.prefixes || [])
      : []
    objectNextCursor.value = result.nextCursor || ''
    if (!append) {
      objectMetadata.value = null
      resetObjectVersions()
      resetObjectShareLinks()
      shareLinkUrl.value = ''
      if (objectViewMode.value === 'active') {
        void ctx.storage.loadBucketDirectoryTree?.(ctx.storage.selectedBucket.value)
      }
    }
  }


  async function handleObjectViewModeChange(mode) {
    objectViewMode.value = mode
    objectNextCursor.value = ''
    await loadObjects()
  }


  async function handleOpenObjectPrefix(prefix) {
    objectPrefix.value = prefix
    await loadObjects()
  }


  async function handleSelectObjectPrefix(prefix) {
    objectPrefix.value = prefix
    await loadObjects()
  }


  async function handleObjectPrefixUp() {
    objectPrefix.value = parentObjectPrefix(objectPrefix.value)
    await loadObjects()
  }


  async function handleResetObjectFilter() {
    objectPrefix.value = ''
    objectSearch.value = ''
    objectTagFilter.value = ''
    await loadObjects()
  }


  function handleFileChange(event) {
    objectForm.file = event.target.files?.[0] ?? null
    lastUploadRequest.value = null
    uploadState.retryable = false
    uploadState.message = ''
    resetUploadErrorState()
    if (!objectForm.key && objectForm.file) {
      objectForm.key = objectForm.file.name
    }
    refreshPendingMultipartUploads()
    if (matchingMultipartResumeSession.value) {
      uploadState.message = 'Multipart resume ready'
    }
  }


  async function handleUploadObject() {
    if (!ctx.storage.selectedBucket.value || !objectForm.file) {
      ctx.shell.setErrorMessage('버킷과 파일을 선택해야 합니다.')
      return
    }
    const tagError = validateTagInput(objectForm.tags)
    if (tagError) {
      ctx.shell.setErrorMessage(tagError)
      return
    }
    const request = {
      bucketName: ctx.storage.selectedBucket.value,
      key: objectForm.key || objectForm.file.name,
      tags: objectForm.tags,
      file: objectForm.file,
    }
    lastUploadRequest.value = request
    await startObjectUpload(request)
  }


  async function startObjectUpload(request) {
    const controller = new AbortController()
    uploadController.value = controller
    uploadAbortMode.value = ''
    uploadState.active = true
    uploadState.loadedBytes = 0
    uploadState.totalBytes = request.file.size || 0
    uploadState.percent = 0
    uploadState.message = ''
    uploadState.retryable = false
    uploadState.multipart = false
    resetUploadErrorState()
    ctx.shell.clearError()

    try {
      const uploadFn = request.file.size >= MULTIPART_UPLOAD_THRESHOLD_BYTES ? uploadObjectMultipart : uploadObject
      uploadState.multipart = uploadFn === uploadObjectMultipart
      uploadState.message = uploadFn === uploadObjectMultipart ? 'Multipart upload' : ''
      await uploadFn(request.bucketName, request.key, request.file, request.tags, updateUploadProgress, {
        signal: controller.signal,
        preserveSessionOnAbort: () => uploadAbortMode.value === 'pause',
        onResume: ({ completedBytes }) => {
          uploadState.message = completedBytes > 0 ? 'Multipart resume' : 'Multipart upload'
        },
      })
      uploadState.percent = 100
      uploadState.retryable = false
      uploadState.multipart = false
      resetUploadErrorState()
      lastUploadRequest.value = null
      objectForm.key = ''
      objectForm.tags = ''
      objectForm.file = null
      refreshPendingMultipartUploads()
      await ctx.shell.loadDashboard()
      ctx.shell.setStatusMessage(`${request.key} 업로드 완료`)
    } catch (error) {
      const aborted = controller.signal.aborted
      const paused = aborted && uploadAbortMode.value === 'pause'
      const message = aborted ? '업로드를 취소했습니다.' : error.message
      const resolvedMessage = paused ? 'Multipart upload paused. Resume from pending multipart.' : message
      paused ? ctx.shell.setStatusMessage(resolvedMessage) : aborted ? ctx.shell.setErrorMessage(resolvedMessage) : ctx.shell.setError(error)
      uploadState.message = resolvedMessage
      uploadState.retryable = true
      uploadState.errorCode = aborted ? '' : error?.code || ''
      uploadState.errorStatus = aborted ? 0 : Number(error?.status || 0)
      uploadState.requestId = aborted ? '' : error?.requestId || ''
      refreshPendingMultipartUploads()
    } finally {
      uploadState.active = false
      uploadState.multipart = false
      uploadAbortMode.value = ''
      if (uploadController.value === controller) {
        uploadController.value = null
      }
    }
  }


  function resetUploadErrorState() {
    uploadState.errorCode = ''
    uploadState.errorStatus = 0
    uploadState.requestId = ''
  }


  function updateUploadProgress(progress) {
    uploadState.loadedBytes = progress.loaded
    uploadState.totalBytes = progress.total
    uploadState.percent = progress.percent
  }


  function handleCancelUpload() {
    uploadAbortMode.value = 'cancel'
    uploadController.value?.abort()
  }


  function handlePauseUpload() {
    uploadAbortMode.value = 'pause'
    uploadController.value?.abort()
  }


  async function handleRetryUpload() {
    if (lastUploadRequest.value) {
      await startObjectUpload(lastUploadRequest.value)
    }
  }


  async function handleResumeMatchingMultipartUpload(session) {
    if (isMatchingResumeSession(session)) {
      await handleUploadObject()
    }
  }


  function handleDiscardMultipartResume(storageKey) {
    ctx.shell.openConfirmDialog({
      title: 'Multipart resume 삭제',
      message: '저장된 multipart 업로드 재개 정보를 삭제합니다. 진행 중이던 업로드는 처음부터 다시 시작해야 합니다.',
      confirmLabel: '삭제',
      action: async () => {
        deleteStoredMultipartUploadSession(storageKey)
        refreshPendingMultipartUploads()
        ctx.shell.setStatusMessage('Multipart resume 삭제 완료')
        return true
      },
    })
  }


  function isMatchingResumeSession(session) {
    return Boolean(matchingMultipartResumeSession.value?.storageKey)
      && matchingMultipartResumeSession.value.storageKey === session.storageKey
  }


  function refreshPendingMultipartUploads() {
    pendingMultipartUploads.value = getStoredMultipartUploadSessions({ bucketName: ctx.storage.selectedBucket.value || undefined })
  }


  async function handleCreatePresignedDownloadUrl(key) {
    const result = await ctx.shell.runAction(() => createPresignedDownloadUrl(ctx.storage.selectedBucket.value, key))
    if (result) {
      presignedUrl.value = result.data.url
      ctx.shell.setStatusMessage(`${key} Presigned URL 생성 완료`)
    }
  }


  async function handleCreatePresignedUploadUrl() {
    if (!ctx.storage.selectedBucket.value || !objectForm.key) {
      ctx.shell.setErrorMessage('버킷과 key를 입력해야 합니다.')
      return
    }
    const result = await ctx.shell.runAction(() => createPresignedUploadUrl(ctx.storage.selectedBucket.value, {
      key: objectForm.key,
      tags: objectForm.tags,
      contentType: objectForm.file?.type || 'application/octet-stream',
      expiresInSeconds: 900,
    }))
    if (result) {
      presignedUrl.value = result.data.url
      pendingUploadId.value = result.data.uploadId
      ctx.shell.setStatusMessage(`${objectForm.key} Presigned upload URL 생성 완료`)
    }
  }


  async function handleCompletePresignedUpload() {
    const result = await ctx.shell.runAction(() => completePresignedUpload(ctx.storage.selectedBucket.value, {
      uploadId: pendingUploadId.value,
      key: objectForm.key,
    }))
    if (result) {
      pendingUploadId.value = ''
      presignedUrl.value = ''
      await ctx.shell.loadDashboard()
      ctx.shell.setStatusMessage(`${objectForm.key} Presigned upload 완료`)
    }
  }


  function handleStartObjectTagEdit(object) {
    objectTagForm.key = object.key
    objectTagForm.tags = objectTagsToInput(object.tags)
  }


  async function handleUpdateObjectTags() {
    if (!ctx.storage.selectedBucket.value || !objectTagForm.key) {
      ctx.shell.setErrorMessage('버킷과 object key를 선택해야 합니다.')
      return
    }
    const tagError = validateTagInput(objectTagForm.tags)
    if (tagError) {
      ctx.shell.setErrorMessage(tagError)
      return
    }
    const result = await ctx.shell.runAction(() => updateObjectTags(ctx.storage.selectedBucket.value, { key: objectTagForm.key, tags: objectTagForm.tags }))
    if (result) {
      objectTagForm.tags = objectTagsToInput(result.data.tags)
      await ctx.shell.loadDashboard()
      ctx.shell.setStatusMessage(`${objectTagForm.key} 태그 저장 완료`)
    }
  }


  function handleResetObjectTagForm() {
    objectTagForm.key = ''
    objectTagForm.tags = ''
  }


  async function handleLoadObjectMetadata(key) {
    const result = await ctx.shell.runAction(() => getObjectMetadata(ctx.storage.selectedBucket.value, key))
    if (result) {
      objectMetadata.value = result.data
    }
  }


  async function handleLoadObjectVersions(key) {
    objectVersions.key = key
    objectVersions.pending = true
    const result = await ctx.shell.runAction(() => listObjectVersions(ctx.storage.selectedBucket.value, key))
    objectVersions.pending = false
    if (result) {
      objectVersions.items = result.data || []
    }
  }


  function resetObjectVersions() {
    objectVersions.key = ''
    objectVersions.items = []
    objectVersions.pending = false
  }


  function resetObjectShareLinks() {
    objectShareLinks.key = ''
    objectShareLinks.items = []
    objectShareLinks.pending = false
  }


  async function handleCreateObjectShareLink(key) {
    const result = await ctx.shell.runAction(() => createObjectShareLink(ctx.storage.selectedBucket.value, key, {
      expiresInSeconds: 3600,
      note: 'Created from admin dashboard',
      maxDownloads: 100,
      password: shareLinkPassword.value,
      allowedIpCidrs: shareLinkAllowedIpCidrs.value,
    }))
    if (result) {
      shareLinkUrl.value = result.data.url
      await handleLoadObjectShareLinks(key)
      await ctx.adminOps.refreshObjectShareAnalytics()
      ctx.shell.setStatusMessage(`${key} 공유 링크 생성 완료`)
    }
  }


  async function handleLoadObjectShareLinks(key) {
    objectShareLinks.key = key
    objectShareLinks.pending = true
    const result = await ctx.shell.runAction(() => getObjectShareLinks(ctx.storage.selectedBucket.value, key, 20))
    objectShareLinks.pending = false
    if (result) {
      objectShareLinks.items = result.items || []
    }
  }


  function handleRevokeObjectShareLink(linkId) {
    if (!objectShareLinks.key) return
    const bucketName = ctx.storage.selectedBucket.value
    const objectKey = objectShareLinks.key
    ctx.shell.openConfirmDialog({
      title: '공유 링크 해제',
      message: `${objectKey} 공유 링크 #${linkId}를 해제합니다.`,
      confirmLabel: '해제',
      action: async () => {
        objectShareLinks.pending = true
        const result = await ctx.shell.runAction(() => ctx.shell.runCommand(() => deleteObjectShareLink(bucketName, linkId)))
        objectShareLinks.pending = false
        if (!result) return false
        await handleLoadObjectShareLinks(objectKey)
        await ctx.adminOps.refreshObjectShareAnalytics()
        ctx.shell.setStatusMessage(`${objectKey} 공유 링크 해제 완료`)
        return true
      },
    })
  }


  function handleCleanupObjectShareLinks() {
    if (!ctx.storage.selectedBucket.value) return
    const bucketName = ctx.storage.selectedBucket.value
    const objectKey = objectShareLinks.key
    ctx.shell.openConfirmDialog({
      title: '만료 공유 링크 정리',
      message: `${bucketName} 버킷의 만료된 공유 링크를 EXPIRED 상태로 정리합니다.`,
      confirmLabel: '정리',
      action: async () => {
        objectShareLinks.pending = true
        const result = await ctx.shell.runAction(() => cleanupObjectShareLinks(bucketName))
        objectShareLinks.pending = false
        if (!result) return false
        if (objectKey) {
          await handleLoadObjectShareLinks(objectKey)
        }
        await ctx.adminOps.refreshObjectShareAnalytics()
        ctx.shell.setStatusMessage(`${bucketName} 만료 공유 링크 정리 완료`)
        return true
      },
    })
  }


  async function handleDownloadObject(key) {
    const blob = await ctx.shell.runAction(() => downloadObject(ctx.storage.selectedBucket.value, key))
    if (blob) {
      ctx.shell.downloadBlob(blob, key.split('/').pop() || 'download')
      ctx.shell.setStatusMessage(`${key} 다운로드 시작`)
    }
  }


  function handleDeleteObject(key) {
    ctx.shell.openConfirmDialog({
      title: '파일 삭제',
      message: `${selectedBucket.value}/${key} 파일을 휴지통으로 이동합니다.`,
      confirmLabel: '휴지통 이동',
      action: async () => {
        const result = await ctx.shell.runAction(() => ctx.shell.runCommand(() => deleteObject(ctx.storage.selectedBucket.value, key)))
        if (!result) return false
        await ctx.shell.loadDashboard()
        ctx.shell.setStatusMessage(`${key} 휴지통 이동 완료`)
        return true
      },
    })
  }


  function handleRestoreObject(key) {
    ctx.shell.openConfirmDialog({
      title: 'Object Restore',
      message: `${selectedBucket.value}/${key} 파일을 복구합니다.`,
      confirmLabel: 'Restore',
      action: async () => {
        const result = await ctx.shell.runAction(() => restoreObject(ctx.storage.selectedBucket.value, key))
        if (!result) return false
        await ctx.shell.loadDashboard()
        ctx.shell.setStatusMessage(`${key} 복구 완료`)
        return true
      },
    })
  }


  function handlePurgeObject(key) {
    ctx.shell.openConfirmDialog({
      title: 'Object Purge',
      message: `${selectedBucket.value}/${key} 파일을 영구 삭제합니다. 되돌릴 수 없습니다.`,
      confirmLabel: 'Purge',
      action: async () => {
        const result = await ctx.shell.runAction(() => ctx.shell.runCommand(() => purgeObject(ctx.storage.selectedBucket.value, key)))
        if (!result) return false
        await ctx.shell.loadDashboard()
        ctx.shell.setStatusMessage(`${key} 휴지통 이동 완료`)
        return true
      },
    })
  }


  async function handleRestoreObjectVersion(versionId) {
    if (!objectVersions.key) return
    objectVersions.pending = true
    const result = await ctx.shell.runAction(() => restoreObjectVersion(ctx.storage.selectedBucket.value, objectVersions.key, versionId))
    objectVersions.pending = false
    if (result) {
      await ctx.shell.loadDashboard()
      await handleLoadObjectVersions(result.data.key)
      ctx.shell.setStatusMessage(`${result.data.key} version 복구 완료`)
    }
  }


  async function handleDownloadObjectVersion(versionId) {
    if (!objectVersions.key) return
    const blob = await ctx.shell.runAction(() => downloadObjectVersion(ctx.storage.selectedBucket.value, objectVersions.key, versionId))
    if (blob) {
      ctx.shell.downloadBlob(blob, `${objectVersions.key.split('/').pop() || 'download'}.version-${versionId}`)
      ctx.shell.setStatusMessage(`${objectVersions.key} version 다운로드 시작`)
    }
  }


  function handleDeleteObjectVersion(versionId) {
    const key = objectVersions.key
    ctx.shell.openConfirmDialog({
      title: 'Object Version Delete',
      message: `${selectedBucket.value}/${key} version ${versionId}를 영구 삭제합니다.`,
      confirmLabel: 'Delete',
      action: async () => {
        objectVersions.pending = true
        const result = await ctx.shell.runAction(() => ctx.shell.runCommand(() => deleteObjectVersion(ctx.storage.selectedBucket.value, key, versionId)))
        objectVersions.pending = false
        if (!result) return false
        await ctx.shell.loadDashboard()
        await handleLoadObjectVersions(key)
        ctx.shell.setStatusMessage(`${key} version 삭제 완료`)
        return true
      },
    })
  }


  async function handleLoadNextObjects() {
    if (objectNextCursor.value) {
      await loadObjects({ append: true })
    }
  }


  function validateTagInput(tags) {
    return validateObjectTagInput(tags)
  }


  function objectTagsToInput(tags) {
    return tagsToInput(tags)
  }


  function objectKeyParts(key) {
    return splitObjectKeyBySearch(key, objectSearch.value)
  }


  function mergePermissions(current, next) {
    const values = new Set([...(current ?? []), ...(next ?? [])])
    return ['READ', 'WRITE', 'DELETE', 'ADMIN'].filter((permission) => values.has(permission))
  }


  function resetObjectSessionState() {
    objects.value = []
    objectPrefixes.value = []
    objectPrefix.value = ''
    objectSearch.value = ''
    objectTagFilter.value = ''
    objectViewMode.value = 'active'
    objectMetadata.value = null
    resetObjectVersions()
    resetObjectShareLinks()
    resetUploadRuntime()
  }

  return {
    objectForm,
    objectTagForm,
    objectPrefix,
    objectSearch,
    objectTagFilter,
    objectViewMode,
    objectListLimit,
    objectPrefixes,
    objectNextCursor,
    objectMetadata,
    objectVersions,
    objectShareLinks,
    uploadState,
    objects,
    presignedUrl,
    shareLinkUrl,
    shareLinkPassword,
    shareLinkAllowedIpCidrs,
    pendingUploadId,
    uploadController,
    uploadAbortMode,
    lastUploadRequest,
    pendingMultipartUploads,
    nextActionLabel,
    canSubmitUpload,
    canRetryUpload,
    objectPrefixBreadcrumbs,
    matchingMultipartResumeSession,
    visibleMultipartResumeSessions,
    objectMetadataRows,
    resolvedDirectoryTree,
    bucketDirectoryTreeLoading: computed(() => Boolean(ctx.storage.bucketDirectoryTreeLoading?.value)),
    prefixSummary,
    handleRefreshDirectoryTree,
    resetUploadRuntime,
    loadObjects,
    handleObjectViewModeChange,
    handleOpenObjectPrefix,
    handleSelectObjectPrefix,
    handleObjectPrefixUp,
    handleResetObjectFilter,
    handleFileChange,
    handleUploadObject,
    startObjectUpload,
    resetUploadErrorState,
    updateUploadProgress,
    handleCancelUpload,
    handlePauseUpload,
    handleRetryUpload,
    handleResumeMatchingMultipartUpload,
    handleDiscardMultipartResume,
    isMatchingResumeSession,
    refreshPendingMultipartUploads,
    handleCreatePresignedDownloadUrl,
    handleCreatePresignedUploadUrl,
    handleCompletePresignedUpload,
    handleStartObjectTagEdit,
    handleUpdateObjectTags,
    handleResetObjectTagForm,
    handleLoadObjectMetadata,
    handleLoadObjectVersions,
    resetObjectVersions,
    resetObjectShareLinks,
    handleCreateObjectShareLink,
    handleLoadObjectShareLinks,
    handleRevokeObjectShareLink,
    handleCleanupObjectShareLinks,
    handleDownloadObject,
    handleDeleteObject,
    handleRestoreObject,
    handlePurgeObject,
    handleRestoreObjectVersion,
    handleDownloadObjectVersion,
    handleDeleteObjectVersion,
    handleLoadNextObjects,
    validateTagInput,
    objectTagsToInput,
    objectKeyParts,
    mergePermissions,
    resetObjectSessionState,
  }
}
