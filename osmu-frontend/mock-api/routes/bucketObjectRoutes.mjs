import { randomUUID } from 'node:crypto'
import {
  BYTES_PER_GIB,
  apiData,
  apiItems,
  escapeRegExp,
  multipartParts,
  parseMultipartUpload,
  parseTags,
  sendJson,
} from '../lib/http.mjs'
import {
  auditLog,
  objectRecord,
  recordDataFlow,
  state,
  storageProfiles,
  bucketRecord,
} from '../fixtures/initialState.mjs'
import { currentUser } from './authRoutes.mjs'
import { buildBucketDirectoryTree } from '../../src/utils/directoryTree.js'

export function findBucket(bucketName) {
  return state.buckets.find((bucket) => bucket.name === bucketName) || null
}


export function countLifecycleRules(xml = '') {
  return (String(xml).match(/<Rule(?:\s|>)/g) || []).length
}


export function objectsFor(bucketName) {
  if (!state.objects.has(bucketName)) {
    state.objects.set(bucketName, [])
  }
  return state.objects.get(bucketName)
}


export function listObjectsForMock(bucketName, { prefix = '', delimiter = '', search = '', tagFilter = {} } = {}) {
  const prefixes = new Set()
  const items = []
  for (const item of objectsFor(bucketName)) {
    if (prefix && !item.key.startsWith(prefix)) {
      continue
    }
    const remainder = prefix ? item.key.slice(prefix.length) : item.key
    if (delimiter && remainder.includes(delimiter)) {
      const nextPrefix = `${prefix}${remainder.slice(0, remainder.indexOf(delimiter) + 1)}`
      prefixes.add(nextPrefix)
      continue
    }
    if (search && !item.key.includes(search)) {
      continue
    }
    if (!objectMatchesTagFilter(item, tagFilter)) {
      continue
    }
    items.push(item)
  }
  return { items, prefixes: Array.from(prefixes).sort() }
}


export function objectMatchesTagFilter(item, tagFilter = {}) {
  return Object.entries(tagFilter).every(([key, value]) => String(item.tags?.[key] || '') === String(value))
}


export function isObjectDataPath(suffix) {
  if (!suffix.startsWith('/objects/')) {
    return false
  }
  return ![
    '/objects/metadata/',
    '/objects/versions/',
    '/objects/share-links',
    '/objects/presigned-',
    '/objects/multipart-upload',
    '/objects/tags',
  ].some((prefix) => suffix.startsWith(prefix))
}


export function refreshBucketUsage() {
  for (const bucket of state.buckets) {
    const objects = objectsFor(bucket.name)
    bucket.objectCount = objects.length
    bucket.usedBytes = objects.reduce((sum, item) => sum + Number(item.sizeBytes || 0), 0)
  }
}


export function storageProfileByCode(code) {
  return storageProfiles().find((profile) => profile.code === String(code || '').toUpperCase()) || storageProfiles()[1]
}


export function storageProfileAssignmentFor(bucketName) {
  return state.storageProfileAssignments.get(bucketName) || {
    bucketName,
    profile: storageProfileByCode('STANDARD'),
    appliedBy: 'system',
    appliedAt: null,
    updatedAt: null,
    defaultProfile: true,
  }
}


export function latestStorageProfileRequest(bucketName) {
  return state.storageProfileRequests.find((request) => request.bucketName === bucketName) || null
}


export function createStorageProfileRequest(bucketName, payload = {}) {
  const requestedProfile = storageProfileByCode(payload.requestedProfile)
  const currentProfile = storageProfileAssignmentFor(bucketName).profile
  const now = new Date().toISOString()
  return {
    id: state.storageProfileRequestSequence++,
    bucketName,
    currentProfile,
    requestedProfile,
    status: 'PENDING',
    reason: payload.reason || '',
    requestedBy: 'mock-user',
    approvedBy: null,
    approvedAt: null,
    appliedBy: null,
    appliedAt: null,
    adminNote: null,
    createdAt: now,
    updatedAt: now,
  }
}


export function findStorageProfileRequest(id) {
  return state.storageProfileRequests.find((request) => request.id === id) || null
}


export function handleBucketRoute(request, response, bucketName, suffix, bodyBuffer, jsonBody, url) {
  if (request.method === 'DELETE' && suffix === '') {
    state.buckets = state.buckets.filter((bucket) => bucket.name !== bucketName)
    state.objects.delete(bucketName)
    state.storageProfileAssignments.delete(bucketName)
    state.auditLogs.unshift(auditLog('BUCKET_DELETE', 'BUCKET', bucketName))
    sendJson(response, 200, apiData({ deleted: true }))
    return
  }
  if (request.method === 'GET' && suffix === '/storage-profile') {
    sendJson(response, 200, apiData({
      bucketName,
      assignment: storageProfileAssignmentFor(bucketName),
      latestRequest: latestStorageProfileRequest(bucketName),
    }))
    return
  }
  if (request.method === 'POST' && suffix === '/storage-profile-requests') {
    const bucket = findBucket(bucketName)
    if (!bucket) {
      sendJson(response, 404, { error: { code: 'NOT_FOUND', message: 'Bucket not found.' } })
      return
    }
    const requestRecord = createStorageProfileRequest(bucketName, jsonBody)
    state.storageProfileRequests.unshift(requestRecord)
    state.auditLogs.unshift(auditLog('STORAGE_PROFILE_REQUEST_CREATE', 'STORAGE_PROFILE_REQUEST', String(requestRecord.id), 'SUCCESS', requestRecord.requestedBy))
    sendJson(response, 200, apiData(requestRecord))
    return
  }
  if (request.method === 'POST' && suffix === '/sync') {
    refreshBucketUsage()
    sendJson(response, 200, apiData(findBucket(bucketName)))
    return
  }
  if (request.method === 'GET' && suffix === '/permissions') {
    sendJson(response, 200, apiItems([]))
    return
  }
  if (request.method === 'GET' && suffix === '/directory-tree') {
    const bucket = findBucket(bucketName)
    if (!bucket) {
      sendJson(response, 404, { error: { code: 'NOT_FOUND', message: 'Bucket not found.' } })
      return
    }
    const tree = buildBucketDirectoryTree({
      bucketName,
      quotaBytes: bucket.quotaBytes || 0,
      objects: objectsFor(bucketName),
    })
    sendJson(response, 200, apiData(tree))
    return
  }
  if (suffix === '/lifecycle') {
    const bucket = findBucket(bucketName)
    if (!bucket) {
      sendJson(response, 404, { error: { code: 'NOT_FOUND', message: 'Bucket not found.' } })
      return
    }
    if (request.method === 'GET') {
      sendJson(response, 200, apiData({ xml: bucket.lifecycleXml || '', ruleCount: bucket.lifecycleRuleCount || 0 }))
      return
    }
    if (request.method === 'PUT') {
      const xml = String(jsonBody.xml || '')
      const ruleCount = countLifecycleRules(xml)
      bucket.lifecycleXml = xml
      bucket.lifecycleRuleCount = ruleCount
      state.auditLogs.unshift(auditLog('BUCKET_LIFECYCLE_PUT', 'BUCKET', bucketName))
      sendJson(response, 200, apiData({ xml, ruleCount, savedCount: ruleCount, importedCount: ruleCount }))
      return
    }
    if (request.method === 'DELETE') {
      bucket.lifecycleXml = ''
      bucket.lifecycleRuleCount = 0
      state.auditLogs.unshift(auditLog('BUCKET_LIFECYCLE_DELETE', 'BUCKET', bucketName))
      sendJson(response, 200, apiData({ xml: '', ruleCount: 0, savedCount: 0 }))
      return
    }
  }
  if (suffix === '/tags') {
    const bucket = findBucket(bucketName)
    if (!bucket) {
      sendJson(response, 404, { error: { code: 'NOT_FOUND', message: 'Bucket not found.' } })
      return
    }
    if (request.method === 'GET') {
      sendJson(response, 200, apiData({ tags: bucket.tags || {}, tagCount: Object.keys(bucket.tags || {}).length }))
      return
    }
    if (request.method === 'PUT') {
      bucket.tags = { ...(jsonBody.tags || {}) }
      state.auditLogs.unshift(auditLog('BUCKET_TAGS_PUT', 'BUCKET', bucketName))
      sendJson(response, 200, apiData({ tags: bucket.tags, tagCount: Object.keys(bucket.tags).length }))
      return
    }
    if (request.method === 'DELETE') {
      bucket.tags = {}
      state.auditLogs.unshift(auditLog('BUCKET_TAGS_DELETE', 'BUCKET', bucketName))
      sendJson(response, 200, apiData({ tags: {}, tagCount: 0 }))
      return
    }
  }
  if (request.method === 'PUT' && suffix === '/objects/tags') {
    const objectKey = String(jsonBody.key || '')
    const object = objectsFor(bucketName).find((item) => item.key === objectKey)
    if (!object) {
      sendJson(response, 404, { error: { code: 'NOT_FOUND', message: 'Object not found.' } })
      return
    }
    object.tags = typeof jsonBody.tags === 'string' ? parseTags(jsonBody.tags) : { ...(jsonBody.tags || {}) }
    object.updatedAt = new Date().toISOString()
    state.auditLogs.unshift(auditLog('OBJECT_TAGS_PUT', 'OBJECT', `${bucketName}/${objectKey}`))
    sendJson(response, 200, apiData({ key: object.key, tags: object.tags, tagCount: Object.keys(object.tags).length }))
    return
  }  if (request.method === 'GET' && suffix === '/objects') {
    const prefix = url.searchParams.get('prefix') || ''
    const delimiter = url.searchParams.get('delimiter') || ''
    const search = url.searchParams.get('search') || ''
    const tagFilter = parseTags(url.searchParams.get('tag') || '')
    const listed = listObjectsForMock(bucketName, { prefix, delimiter, search, tagFilter })
    recordDataFlow('LIST', 'list', 'METADATA', bucketName, '', currentUser(request).loginId, 'SUCCESS', 0, 'Object list read', 'REST')
    sendJson(response, 200, { items: listed.items, prefixes: listed.prefixes, nextCursor: '' })
    return
  }
  if (request.method === 'POST' && suffix === '/objects') {
    const upload = parseMultipartUpload(bodyBuffer, request.headers['content-type'] || '')
    const record = objectRecord(upload.key || upload.fileName || 'upload.bin', upload.content || '', parseTags(upload.tags))
    const objects = objectsFor(bucketName)
    state.objects.set(bucketName, [...objects.filter((item) => item.key !== record.key), record])
    refreshBucketUsage()
    state.auditLogs.unshift(auditLog('OBJECT_UPLOAD', 'OBJECT', `${bucketName}/${record.key}`))
    recordDataFlow('UPLOAD', 'upload', 'INGRESS', bucketName, record.key, currentUser(request).loginId, 'SUCCESS', record.sizeBytes, 'Object uploaded', 'REST')
    sendJson(response, 200, apiData(record))
    return
  }
  const objectMetadataMatch = /^\/objects\/metadata\/(.+)$/.exec(suffix)
  if (objectMetadataMatch && request.method === 'GET') {
    const objectKey = decodeURIComponent(objectMetadataMatch[1])
    const object = objectsFor(bucketName).find((item) => item.key === objectKey)
    if (!object) {
      sendJson(response, 404, { error: { code: 'NOT_FOUND', message: 'Object not found.' } })
      return
    }
    const etag = object.etag || `mock-${Math.max(1, Number(object.sizeBytes || 0)).toString(16)}`
    const checksums = object.checksums && Object.keys(object.checksums).length > 0 ? object.checksums : { SHA256: `mock-sha256-${Math.max(1, Number(object.sizeBytes || 0)).toString(16)}` }
    sendJson(response, 200, apiData({
      key: object.key,
      syncStatus: object.status || 'SYNCED',
      sizeBytes: object.sizeBytes,
      storageSizeBytes: object.sizeBytes,
      contentType: object.contentType,
      storageContentType: object.contentType,
      etag,
      storageEtag: etag,
      checksums,
      storageChecksums: checksums,
      lastModifiedAt: object.updatedAt || object.createdAt,
      storageLastModifiedAt: object.updatedAt || object.createdAt,
      tags: object.tags || {},
      storageTags: object.tags || {},
    }))
    return
  }  if (request.method === 'GET' && isObjectDataPath(suffix)) {
    const objectKey = decodeURIComponent(suffix.slice('/objects/'.length))
    const object = objectsFor(bucketName).find((item) => item.key === objectKey)
    if (!object) {
      recordDataFlow('FAILURE', 'download', 'CONTROL', bucketName, objectKey, currentUser(request).loginId, 'FAILED', 0, 'Object not found', 'REST')
      sendJson(response, 404, { error: { code: 'NOT_FOUND', message: 'Object not found.' } })
      return
    }
    recordDataFlow('DOWNLOAD', 'download', 'EGRESS', bucketName, object.key, currentUser(request).loginId, 'SUCCESS', object.sizeBytes, 'Object downloaded', 'REST')
    response.writeHead(200, {
      'Content-Type': object.contentType || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${object.key.split('/').pop() || 'download'}"`,
    })
    response.end(`mock object: ${object.key}`)
    return
  }
  if (request.method === 'DELETE' && isObjectDataPath(suffix)) {
    const objectKey = decodeURIComponent(suffix.slice('/objects/'.length))
    state.objects.set(bucketName, objectsFor(bucketName).filter((item) => item.key !== objectKey))
    refreshBucketUsage()
    state.auditLogs.unshift(auditLog('OBJECT_DELETE', 'OBJECT', `${bucketName}/${objectKey}`))
    recordDataFlow('DELETE', 'delete', 'METADATA', bucketName, objectKey, currentUser(request).loginId, 'SUCCESS', 0, 'Object deleted', 'REST')
    response.writeHead(204)
    response.end()
    return
  }
  sendJson(response, 200, apiData({ ok: true }))
}


export function tryHandleBucketObjectRoute(request, response, path, bodyBuffer, jsonBody, url) {
  if (request.method === 'GET' && path === '/storage-profiles') {
    sendJson(response, 200, apiItems(storageProfiles()))
    return true
  }
  if (request.method === 'GET' && path === '/storage-profile-requests') {
    const user = currentUser(request)
    const items = user.role === 'ADMIN'
      ? state.storageProfileRequests
      : state.storageProfileRequests.filter((item) => findBucket(item.bucketName)?.ownerId === user.id)
    sendJson(response, 200, apiItems(items))
    return true
  }
  if (request.method === 'GET' && path === '/buckets') {
    refreshBucketUsage()
    sendJson(response, 200, apiItems(state.buckets))
    return true
  }
  if (request.method === 'POST' && path === '/buckets') {
    const bucket = bucketRecord(jsonBody.name, Number(jsonBody.quotaBytes || BYTES_PER_GIB))
    bucket.ownerId = currentUser(request).id
    state.buckets = state.buckets.filter((item) => item.name !== bucket.name)
    state.buckets.push(bucket)
    state.objects.set(bucket.name, [])
    state.auditLogs.unshift(auditLog('BUCKET_CREATE', 'BUCKET', bucket.name))
    sendJson(response, 200, apiData(bucket))
    return true
  }
  const bucketMatch = /^\/buckets\/([^/]+)(.*)$/.exec(path)
  if (bucketMatch) {
    handleBucketRoute(request, response, decodeURIComponent(bucketMatch[1]), bucketMatch[2], bodyBuffer, jsonBody, url)
    return true
  }
  return false
}
