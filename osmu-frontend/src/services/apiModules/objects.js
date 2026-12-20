import {
  ApiClientError,
  assertValidObjectTagInput,
  assertValidObjectTagPayload,
  buildQuery,
  download,
  encodeObjectKey,
  MULTIPART_UPLOAD_CONCURRENCY,
  MULTIPART_UPLOAD_PART_RETRIES,
  MULTIPART_UPLOAD_PART_SIZE_BYTES,
  MULTIPART_UPLOAD_RETRY_BASE_DELAY_MS,
  MULTIPART_UPLOAD_RETRY_JITTER_RATIO,
  normalizeConcurrency,
  normalizeRetryCount,
  normalizeRetryDelay,
  normalizeRetryJitterRatio,
  request,
  upload,
} from './client.js'

const MULTIPART_UPLOAD_SESSION_STORAGE_PREFIX = 'osmu.multipartUpload.'
const MULTIPART_UPLOAD_EXPIRED_SESSION_GRACE_MS = 24 * 60 * 60 * 1000

export function getObjects(bucketName, options = {}) {
  const normalizedOptions = typeof options === 'string' ? { prefix: options } : options
  const { prefix = '', delimiter = '', search = '', tag = '', cursor = '', limit, deleted = false } = normalizedOptions
  const trimmedTag = tag.trim()
  if (trimmedTag) {
    assertValidObjectTagInput(trimmedTag)
  }
  const query = buildQuery({
    prefix: prefix.trim(),
    delimiter,
    search: search.trim(),
    tag: trimmedTag,
    cursor,
    limit: limit ? String(limit) : '',
    deleted: deleted ? 'true' : '',
  })
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects${query}`)
}

export function uploadObject(bucketName, key, file, tags, onProgress, options = {}) {
  assertValidObjectTagInput(tags)
  const body = new FormData()
  body.append('key', key)
  if (tags?.trim()) {
    body.append('tags', tags.trim())
  }
  body.append('file', file)

  return upload(`/buckets/${encodeURIComponent(bucketName)}/objects`, body, onProgress, options)
}

export function createPresignedUploadUrl(bucketName, payload) {
  assertValidObjectTagPayload(payload)
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/presigned-upload`, {
    method: 'POST',
    body: payload,
  })
}

export function completePresignedUpload(bucketName, payload) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/presigned-upload/complete`, {
    method: 'POST',
    body: payload,
  })
}

export function createMultipartUpload(bucketName, payload) {
  assertValidObjectTagPayload(payload)
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/multipart-upload`, {
    method: 'POST',
    body: payload,
  })
}

export function refreshMultipartUpload(bucketName, payload) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/multipart-upload/refresh`, {
    method: 'POST',
    body: payload,
  })
}

export function listMultipartUploadParts(bucketName, payload) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/multipart-upload/parts`, {
    method: 'POST',
    body: payload,
  })
}

export function getStoredMultipartUploadSessions(filters = {}) {
  const storage = browserSessionStorage()
  if (!storage) {
    return []
  }
  const sessions = []
  const storageKeys = []
  for (let index = 0; index < storage.length; index += 1) {
    storageKeys.push(storage.key(index))
  }
  for (const storageKey of storageKeys) {
    if (!storageKey?.startsWith(MULTIPART_UPLOAD_SESSION_STORAGE_PREFIX)) {
      continue
    }
    try {
      const session = JSON.parse(storage.getItem(storageKey) || 'null')
      if (!isStoredMultipartUploadSession(session)) {
        continue
      }
      if (filters.bucketName && session.bucketName !== filters.bucketName) {
        continue
      }
      if (filters.key && session.key !== filters.key) {
        continue
      }
      if (isPrunableExpiredMultipartUploadSession(session)) {
        clearMultipartUploadSession(storageKey)
        continue
      }
      sessions.push({
        ...session,
        storageKey,
        expired: isExpiredMultipartUploadSession(session),
      })
    } catch {
      clearMultipartUploadSession(storageKey)
    }
  }
  return sessions.sort((left, right) => timestampValue(right.updatedAt) - timestampValue(left.updatedAt))
}

export function getStoredMultipartUploadSessionForFile(bucketName, key, file, tags, partSizeBytes = MULTIPART_UPLOAD_PART_SIZE_BYTES) {
  const storageKey = multipartUploadSessionStorageKey(bucketName, key, file, tags, partSizeBytes)
  const session = readMultipartUploadSession(storageKey, bucketName, key, file, tags, partSizeBytes)
  return session ? { ...session, storageKey, expired: isExpiredMultipartUploadSession(session) } : null
}

export function deleteStoredMultipartUploadSession(storageKey) {
  clearMultipartUploadSession(storageKey)
}

export function completeMultipartUpload(bucketName, payload) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/multipart-upload/complete`, {
    method: 'POST',
    body: payload,
  })
}

export function abortMultipartUpload(bucketName, payload) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/multipart-upload/abort`, {
    method: 'POST',
    body: payload,
    retry: false,
  })
}

export async function uploadObjectMultipart(bucketName, key, file, tags, onProgress, options = {}) {
  assertValidObjectTagInput(tags)
  let uploadResult = null
  const completedParts = []
  let completedBytes = 0
  const partProgress = new Map()
  const partAbortController = new AbortController()
  const combinedSignal = combineAbortSignals(options.signal, partAbortController.signal)
  const concurrency = normalizeConcurrency(options.concurrency ?? MULTIPART_UPLOAD_CONCURRENCY)
  const partRetries = normalizeRetryCount(options.partRetries ?? MULTIPART_UPLOAD_PART_RETRIES)
  const retryBaseDelayMs = normalizeRetryDelay(options.retryBaseDelayMs ?? MULTIPART_UPLOAD_RETRY_BASE_DELAY_MS)
  const retryJitterRatio = normalizeRetryJitterRatio(options.retryJitterRatio ?? MULTIPART_UPLOAD_RETRY_JITTER_RATIO)
  const requestedPartSizeBytes = options.partSizeBytes ?? MULTIPART_UPLOAD_PART_SIZE_BYTES
  const resumeStorageKey = multipartUploadSessionStorageKey(bucketName, key, file, tags, requestedPartSizeBytes)
  let resumeSession = options.resume === false
    ? null
    : readMultipartUploadSession(resumeStorageKey, bucketName, key, file, tags, requestedPartSizeBytes)

  const reportMultipartProgress = () => {
    const activeBytes = Array.from(partProgress.values()).reduce((total, loaded) => total + loaded, 0)
    reportUploadProgress(onProgress, completedBytes + activeBytes, file.size)
  }

  const persistMultipartProgress = () => {
    if (options.resume === false || !uploadResult?.uploadId) {
      return
    }
    writeMultipartUploadSession(resumeStorageKey, {
      bucketName,
      key,
      tags: normalizeMultipartTags(tags),
      fileName: file.name,
      fileSize: file.size,
      fileLastModified: file.lastModified ?? 0,
      contentType: multipartContentType(file),
      uploadId: uploadResult.uploadId,
      partSizeBytes: uploadResult.partSizeBytes ?? requestedPartSizeBytes,
      partCount: uploadResult.partCount ?? uploadResult.parts?.length ?? 0,
      expiresAt: uploadResult.expiresAt ?? resumeSession?.expiresAt ?? null,
      completedParts: sortedCompletedParts(completedParts),
    })
  }

  try {
    if (resumeSession) {
      const refreshed = await refreshStoredMultipartUpload(bucketName, key, resumeSession, resumeStorageKey)
      uploadResult = refreshed?.upload ?? null
      if (uploadResult) {
        restoreCompletedParts(completedParts, refreshed.completedParts, uploadResult.parts)
        completedBytes = completedBytesForParts(completedParts, uploadResult.parts)
        persistMultipartProgress()
        options.onResume?.({ upload: uploadResult, completedParts: sortedCompletedParts(completedParts), completedBytes })
        reportMultipartProgress()
      } else {
        resumeSession = null
      }
    }

    if (!uploadResult) {
      const createResult = await createMultipartUpload(bucketName, {
        key,
        tags,
        contentType: multipartContentType(file),
        sizeBytes: file.size,
        partSizeBytes: requestedPartSizeBytes,
        expiresInSeconds: 900,
      })
      uploadResult = createResult.data
      persistMultipartProgress()
    }

    const completedPartNumbers = new Set(completedParts.map((part) => part.partNumber))
    const partUploads = uploadResult.parts
      .filter((part) => !completedPartNumbers.has(part.partNumber))
      .map((part) => ({
        part,
        blob: file.slice(part.startByte, part.endByte + 1),
      }))

    await uploadWithConcurrency(partUploads, concurrency, async ({ part, blob }) => {
      if (combinedSignal.signal?.aborted) {
        throw new Error('Upload aborted')
      }
      const etag = await uploadPresignedPartWithRetry(
        part.url,
        blob,
        (progress) => {
          partProgress.set(part.partNumber, progress.loaded)
          reportMultipartProgress()
        },
        combinedSignal.signal,
        {
          maxRetries: partRetries,
          retryBaseDelayMs,
          retryJitterRatio,
          onRetry: () => {
            partProgress.set(part.partNumber, 0)
            reportMultipartProgress()
          },
        },
      )
      partProgress.delete(part.partNumber)
      if (upsertCompletedPart(completedParts, { partNumber: part.partNumber, etag })) {
        completedBytes += blob.size
      }
      persistMultipartProgress()
      reportMultipartProgress()
    })

    const result = await completeMultipartUpload(bucketName, {
      uploadId: uploadResult.uploadId,
      key,
      parts: sortedCompletedParts(completedParts),
    })
    clearMultipartUploadSession(resumeStorageKey)
    return result
  } catch (error) {
    const aborted = options.signal?.aborted || combinedSignal.signal?.aborted || error?.message === 'Upload aborted'
    partAbortController.abort()
    if (uploadResult?.uploadId && aborted) {
      if (shouldPreserveMultipartSessionOnAbort(options)) {
        persistMultipartProgress()
      } else {
        await abortMultipartUpload(bucketName, { uploadId: uploadResult.uploadId, key }).catch(() => null)
        clearMultipartUploadSession(resumeStorageKey)
      }
    } else if (uploadResult?.uploadId) {
      persistMultipartProgress()
    }
    throw error
  } finally {
    combinedSignal.cleanup()
  }
}

export function updateObjectTags(bucketName, payload) {
  assertValidObjectTagPayload(payload)
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/tags`, {
    method: 'PUT',
    body: payload,
  })
}

export function getObjectMetadata(bucketName, key) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/metadata/${encodeObjectKey(key)}`)
}

export function listObjectVersions(bucketName, key) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/versions/${encodeObjectKey(key)}`)
}

export function restoreObjectVersion(bucketName, key, versionId) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/versions/${encodeURIComponent(versionId)}/restore/${encodeObjectKey(key)}`, {
    method: 'POST',
  })
}

export function downloadObjectVersion(bucketName, key, versionId) {
  return download(`/buckets/${encodeURIComponent(bucketName)}/objects/versions/${encodeURIComponent(versionId)}/download/${encodeObjectKey(key)}`)
}

export function deleteObjectVersion(bucketName, key, versionId) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/versions/${encodeURIComponent(versionId)}/delete/${encodeObjectKey(key)}`, {
    method: 'DELETE',
  })
}

export function createPresignedDownloadUrl(bucketName, key) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/presigned-download`, {
    method: 'POST',
    body: { key, expiresInSeconds: 900 },
  })
}

export function createObjectShareLink(bucketName, key, options = {}) {
  const body = {
    key,
    expiresInSeconds: options.expiresInSeconds ?? 3600,
  }
  if (options.note?.trim()) {
    body.note = options.note.trim()
  }
  if (options.maxDownloads !== undefined && options.maxDownloads !== null && options.maxDownloads !== '') {
    body.maxDownloads = Number(options.maxDownloads)
  }
  if (options.password?.trim()) {
    body.password = options.password.trim()
  }
  if (options.allowedIpCidrs?.trim()) {
    body.allowedIpCidrs = options.allowedIpCidrs.trim()
  }
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/share-links`, {
    method: 'POST',
    body,
  })
}

export function getObjectShareLinks(bucketName, key = '', limit = 50) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/share-links${buildQuery({ key, limit })}`)
}

export function deleteObjectShareLink(bucketName, linkId) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/share-links/${encodeURIComponent(linkId)}`, {
    method: 'DELETE',
  })
}

export function cleanupObjectShareLinks(bucketName) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/share-links/cleanup`, {
    method: 'POST',
  })
}

export function deleteObject(bucketName, key) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/${encodeObjectKey(key)}`, {
    method: 'DELETE',
  })
}

export function restoreObject(bucketName, key) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/restore/${encodeObjectKey(key)}`, {
    method: 'POST',
  })
}

export function purgeObject(bucketName, key) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/objects/purge/${encodeObjectKey(key)}`, {
    method: 'POST',
  })
}

export function downloadObject(bucketName, key) {
  return download(`/buckets/${encodeURIComponent(bucketName)}/objects/${encodeObjectKey(key)}`)
}

async function refreshStoredMultipartUpload(bucketName, key, session, storageKey) {
  try {
    const [refreshResult, partsResult] = await Promise.all([
      refreshMultipartUpload(bucketName, {
        uploadId: session.uploadId,
        key,
        expiresInSeconds: 900,
      }),
      listMultipartUploadParts(bucketName, {
        uploadId: session.uploadId,
        key,
      }),
    ])
    return {
      upload: refreshResult.data,
      completedParts: mergeCompletedParts(session.completedParts, partsResult.data.parts),
    }
  } catch (error) {
    if (error instanceof ApiClientError && [401, 404, 409].includes(error.status)) {
      clearMultipartUploadSession(storageKey)
      return null
    }
    throw error
  }
}

function multipartUploadSessionStorageKey(bucketName, key, file, tags, partSizeBytes) {
  const identity = JSON.stringify({
    bucketName,
    key,
    tags: normalizeMultipartTags(tags),
    fileName: file.name,
    fileSize: file.size,
    fileLastModified: file.lastModified ?? 0,
    contentType: multipartContentType(file),
    partSizeBytes,
  })
  return `${MULTIPART_UPLOAD_SESSION_STORAGE_PREFIX}${hashString(identity)}`
}

function readMultipartUploadSession(storageKey, bucketName, key, file, tags, partSizeBytes) {
  const storage = browserSessionStorage()
  if (!storage) {
    return null
  }
  try {
    const session = JSON.parse(storage.getItem(storageKey) || 'null')
    if (!isMatchingMultipartUploadSession(session, bucketName, key, file, tags, partSizeBytes)) {
      return null
    }
    if (isExpiredMultipartUploadSession(session)) {
      return null
    }
    return session
  } catch {
    clearMultipartUploadSession(storageKey)
    return null
  }
}

function writeMultipartUploadSession(storageKey, session) {
  const storage = browserSessionStorage()
  if (!storage) {
    return
  }
  try {
    storage.setItem(storageKey, JSON.stringify({
      ...session,
      updatedAt: new Date().toISOString(),
    }))
  } catch {
    clearMultipartUploadSession(storageKey)
  }
}

function clearMultipartUploadSession(storageKey) {
  const storage = browserSessionStorage()
  if (!storage) {
    return
  }
  try {
    storage.removeItem(storageKey)
  } catch {
    // Ignore storage cleanup failures.
  }
}

function browserSessionStorage() {
  if (typeof window === 'undefined') {
    return null
  }
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

function shouldPreserveMultipartSessionOnAbort(options) {
  const policy = options?.preserveSessionOnAbort
  return typeof policy === 'function' ? Boolean(policy()) : Boolean(policy)
}

function isMatchingMultipartUploadSession(session, bucketName, key, file, tags, partSizeBytes) {
  return Boolean(session?.uploadId)
    && session.bucketName === bucketName
    && session.key === key
    && session.tags === normalizeMultipartTags(tags)
    && session.fileName === file.name
    && session.fileSize === file.size
    && session.fileLastModified === (file.lastModified ?? 0)
    && session.contentType === multipartContentType(file)
    && session.partSizeBytes === partSizeBytes
    && Array.isArray(session.completedParts)
}

function isStoredMultipartUploadSession(session) {
  return Boolean(session?.uploadId)
    && typeof session.bucketName === 'string'
    && typeof session.key === 'string'
    && typeof session.fileName === 'string'
    && Number.isFinite(Number(session.fileSize))
    && Number.isFinite(Number(session.partSizeBytes))
    && Array.isArray(session.completedParts)
}

function isExpiredMultipartUploadSession(session) {
  if (!session?.expiresAt) {
    return false
  }
  const expiresAt = Date.parse(session.expiresAt)
  return Number.isFinite(expiresAt) && expiresAt <= Date.now()
}

function isPrunableExpiredMultipartUploadSession(session) {
  if (!session?.expiresAt) {
    return false
  }
  const expiresAt = Date.parse(session.expiresAt)
  return Number.isFinite(expiresAt) && expiresAt + MULTIPART_UPLOAD_EXPIRED_SESSION_GRACE_MS <= Date.now()
}

function timestampValue(value) {
  const timestamp = Date.parse(value || '')
  return Number.isFinite(timestamp) ? timestamp : 0
}

function restoreCompletedParts(target, storedParts, currentParts) {
  const validPartNumbers = new Set(currentParts.map((part) => part.partNumber))
  const restored = new Map()
  for (const part of storedParts ?? []) {
    const partNumber = Number(part.partNumber)
    const etag = typeof part.etag === 'string' ? part.etag.trim() : ''
    if (validPartNumbers.has(partNumber) && etag && !restored.has(partNumber)) {
      restored.set(partNumber, { partNumber, etag })
    }
  }
  target.splice(0, target.length, ...Array.from(restored.values()).sort(comparePartNumber))
}

function mergeCompletedParts(localParts, serverParts) {
  const merged = new Map()
  for (const part of [...(localParts ?? []), ...(serverParts ?? [])]) {
    const partNumber = Number(part.partNumber)
    const etag = typeof part.etag === 'string' ? part.etag.trim() : ''
    if (Number.isInteger(partNumber) && partNumber > 0 && etag) {
      merged.set(partNumber, { partNumber, etag })
    }
  }
  return Array.from(merged.values()).sort(comparePartNumber)
}

function upsertCompletedPart(completedParts, nextPart) {
  const existingIndex = completedParts.findIndex((part) => part.partNumber === nextPart.partNumber)
  if (existingIndex >= 0) {
    completedParts[existingIndex] = nextPart
    return false
  }
  completedParts.push(nextPart)
  return true
}

function completedBytesForParts(completedParts, allParts) {
  const byteSizeByPart = new Map(allParts.map((part) => [part.partNumber, multipartPartByteSize(part)]))
  return completedParts.reduce((total, part) => total + (byteSizeByPart.get(part.partNumber) ?? 0), 0)
}

function multipartPartByteSize(part) {
  const startByte = Number(part.startByte)
  const endByte = Number(part.endByte)
  if (!Number.isFinite(startByte) || !Number.isFinite(endByte) || endByte < startByte) {
    return 0
  }
  return endByte - startByte + 1
}

function sortedCompletedParts(completedParts) {
  return [...completedParts].sort(comparePartNumber)
}

function comparePartNumber(left, right) {
  return left.partNumber - right.partNumber
}

function normalizeMultipartTags(tags) {
  return tags?.trim() ?? ''
}

function multipartContentType(file) {
  return file.type || 'application/octet-stream'
}

function hashString(value) {
  let hash = 0
  for (let index = 0; index < value.length; index += 1) {
    hash = ((hash << 5) - hash + value.charCodeAt(index)) | 0
  }
  return Math.abs(hash).toString(36)
}

function uploadPresignedPart(url, blob, onProgress, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Upload aborted'))
      return
    }

    const xhr = new XMLHttpRequest()
    const abortUpload = () => xhr.abort()
    const cleanup = () => signal?.removeEventListener('abort', abortUpload)

    xhr.open('PUT', url)
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || !onProgress) {
        return
      }
      onProgress({ loaded: event.loaded, total: event.total })
    }
    xhr.onload = () => {
      cleanup()
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new ApiClientError(`Multipart part upload failed: HTTP ${xhr.status}`, { status: xhr.status }))
        return
      }
      const etag = xhr.getResponseHeader('ETag')
      if (!etag) {
        reject(new ApiClientError('Multipart part upload did not expose ETag.', { code: 'STORAGE_ERROR', status: xhr.status }))
        return
      }
      resolve(etag)
    }
    xhr.onerror = () => {
      cleanup()
      reject(new Error('Network error'))
    }
    xhr.onabort = () => {
      cleanup()
      reject(new Error('Upload aborted'))
    }
    signal?.addEventListener('abort', abortUpload, { once: true })
    xhr.send(blob)
  })
}

async function uploadPresignedPartWithRetry(url, blob, onProgress, signal, options = {}) {
  const maxRetries = normalizeRetryCount(options.maxRetries ?? MULTIPART_UPLOAD_PART_RETRIES)
  const retryBaseDelayMs = normalizeRetryDelay(options.retryBaseDelayMs ?? MULTIPART_UPLOAD_RETRY_BASE_DELAY_MS)
  const retryJitterRatio = normalizeRetryJitterRatio(options.retryJitterRatio ?? MULTIPART_UPLOAD_RETRY_JITTER_RATIO)
  let attempt = 0

  while (true) {
    try {
      return await uploadPresignedPart(url, blob, onProgress, signal)
    } catch (error) {
      if (signal?.aborted || !isRetryablePartUploadError(error) || attempt >= maxRetries) {
        throw error
      }
      attempt += 1
      options.onRetry?.(attempt, error)
      await waitForRetry(backoffDelayMs(attempt, retryBaseDelayMs, retryJitterRatio), signal)
    }
  }
}

function reportUploadProgress(onProgress, loaded, total) {
  onProgress?.({
    loaded,
    total,
    percent: total > 0 ? Math.round((loaded / total) * 100) : 0,
  })
}

function isRetryablePartUploadError(error) {
  if (error?.message === 'Upload aborted') {
    return false
  }
  if (error instanceof ApiClientError) {
    return error.status === 408 || error.status === 429 || error.status >= 500
  }
  return error?.message === 'Network error'
}

function backoffDelayMs(attempt, baseDelayMs, jitterRatio = 0) {
  const baseDelay = baseDelayMs * (2 ** Math.max(0, attempt - 1))
  if (jitterRatio <= 0) {
    return baseDelay
  }
  const spread = baseDelay * jitterRatio
  return Math.max(0, Math.round(baseDelay - spread + (Math.random() * spread * 2)))
}

function waitForRetry(delayMs, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Upload aborted'))
      return
    }

    const timeout = window.setTimeout(() => {
      cleanup()
      resolve()
    }, delayMs)
    const abort = () => {
      cleanup()
      reject(new Error('Upload aborted'))
    }
    const cleanup = () => {
      window.clearTimeout(timeout)
      signal?.removeEventListener('abort', abort)
    }
    signal?.addEventListener('abort', abort, { once: true })
  })
}

async function uploadWithConcurrency(items, concurrency, uploadItem) {
  let nextIndex = 0
  const workerCount = Math.min(concurrency, items.length)

  async function worker() {
    while (nextIndex < items.length) {
      const item = items[nextIndex]
      nextIndex += 1
      await uploadItem(item)
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => worker()))
}

function combineAbortSignals(...signals) {
  const activeSignals = signals.filter(Boolean)
  if (activeSignals.length === 0) {
    return { signal: null, cleanup: () => {} }
  }

  const controller = new AbortController()
  const abort = () => {
    if (!controller.signal.aborted) {
      controller.abort()
    }
  }

  for (const signal of activeSignals) {
    if (signal.aborted) {
      abort()
    } else {
      signal.addEventListener('abort', abort)
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => activeSignals.forEach((signal) => signal.removeEventListener('abort', abort)),
  }
}
