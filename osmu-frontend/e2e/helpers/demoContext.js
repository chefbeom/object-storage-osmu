import { expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { buildBucketDirectoryTree } from '../../src/utils/directoryTree.js'

export const frontendBaseUrl = process.env.OSMU_FRONTEND_BASE_URL || 'http://localhost:5173'
export const adminLoginId = process.env.OSMU_ADMIN_LOGIN_ID || 'admin'
export const adminPassword = process.env.OSMU_ADMIN_PASSWORD || 'password'
export const developerLoginId = process.env.OSMU_DEVELOPER_LOGIN_ID || 'developer'
export const developerPassword = process.env.OSMU_DEVELOPER_PASSWORD || 'password'
export const developerBucketName = 'developer-e2e-bucket'
export const expectOperationsConvergence = process.env.OSMU_EXPECT_OPERATIONS_CONVERGENCE === 'true'
export const realMultipartFixtureEnabled = process.env.OSMU_BROWSER_REAL_MULTIPART_FIXTURE === 'true'
export const realMultipartBucketName = process.env.OSMU_BROWSER_REAL_MULTIPART_BUCKET || ''
export const realMultipartMinioPort = process.env.OSMU_MINIO_API_PORT || '9000'
export const realMultipartPartDelayMs = Number(process.env.OSMU_BROWSER_REAL_MULTIPART_PART_DELAY_MS || 1500)
export const realMultipartFileBytes = Number(process.env.OSMU_BROWSER_REAL_MULTIPART_FILE_BYTES || 12 * 1024 * 1024)

export function parseTagInput(tags = '') {
  return String(tags)
    .split(',')
    .map((pair) => pair.trim())
    .filter(Boolean)
    .reduce((result, pair) => {
      const separatorIndex = pair.indexOf('=')
      if (separatorIndex > 0 && separatorIndex < pair.length - 1) {
        result[pair.slice(0, separatorIndex).trim()] = pair.slice(separatorIndex + 1).trim()
      }
      return result
    }, {})
}

export function readRequestJson(request) {
  try {
    return request.postDataJSON() || {}
  } catch {
    return {}
  }
}

export function normalizeApiPath(pathname) {
  const stripped = String(pathname || '').replace(/^\/api(?=\/|$)/, '') || '/'
  const collapsed = stripped.replace(/\/{2,}/g, '/')
  return collapsed.length > 1 ? collapsed.replace(/\/$/, '') : collapsed
}

export async function expectAdminBucketContextReady(page) {
  await expect(
    page.getByTestId('admin-bucket-empty-state')
      .or(page.getByTestId('bucket-lifecycle-panel'))
      .first(),
  ).toBeVisible()
}

export async function clearStoredBrowserSession(page) {
  await page.addInitScript(() => {
    window.localStorage.removeItem('osmu.dashboard.widgets.v1')
    window.localStorage.removeItem('osmu.auth.tokens')
    window.localStorage.removeItem('osmu.login.rememberedId')
    window.sessionStorage.removeItem('osmu.auth.tokens')
    for (const key of Object.keys(window.sessionStorage)) {
      if (key.startsWith('osmu.multipartUpload.')) {
        window.sessionStorage.removeItem(key)
      }
    }
  })
}

export async function installRealMinioPartDelay(page) {
  const probe = { putCount: 0 }
  await page.route(`http://localhost:${realMultipartMinioPort}/**`, async (route) => {
    if (route.request().method() === 'PUT') {
      probe.putCount += 1
      if (realMultipartPartDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, realMultipartPartDelayMs))
      }
    }
    try {
      await route.continue()
    } catch (error) {
      if (!/abort|closed|Target/i.test(error?.message || '')) {
        throw error
      }
    }
  })
  return probe
}

export function buildOperationalAccessKeys(now = Date.now()) {
  const isoAfterDays = (days) => new Date(now + days * 24 * 60 * 60 * 1000).toISOString()
  const isoBeforeDays = (days) => new Date(now - days * 24 * 60 * 60 * 1000).toISOString()
  return [
    {
      id: 11,
      name: 'expired-browser-key',
      accessKey: 'OSMUEXPIRED',
      secretKey: 'developer-e2e-super-secret',
      status: 'ACTIVE',
      bucketScopes: [{ bucketName: developerBucketName, permissions: ['READ'] }],
      expiresAt: isoBeforeDays(1),
      lastUsedAt: isoBeforeDays(1),
      usageCount: 3,
    },
    {
      id: 12,
      name: 'expiring-browser-key',
      accessKey: 'OSMUEXPIRING',
      secretKey: 'developer-e2e-super-secret',
      status: 'ACTIVE',
      bucketScopes: [{ bucketName: developerBucketName, permissions: ['READ'] }],
      expiresAt: isoAfterDays(2),
      lastUsedAt: isoBeforeDays(1),
      usageCount: 2,
    },
    {
      id: 13,
      name: 'unused-browser-key',
      accessKey: 'OSMUUNUSED',
      secretKey: 'developer-e2e-super-secret',
      status: 'ACTIVE',
      bucketScopes: [{ bucketName: developerBucketName, permissions: ['READ'] }],
      expiresAt: isoAfterDays(30),
      lastUsedAt: null,
      usageCount: 0,
    },
    {
      id: 14,
      name: 'stale-browser-key',
      accessKey: 'OSMUSTALE',
      secretKey: 'developer-e2e-super-secret',
      status: 'ACTIVE',
      bucketScopes: [{ bucketName: developerBucketName, permissions: ['READ'] }],
      expiresAt: isoAfterDays(30),
      lastUsedAt: isoBeforeDays(45),
      usageCount: 1,
    },
    {
      id: 15,
      name: 'healthy-browser-key',
      accessKey: 'OSMUHEALTHY',
      secretKey: 'developer-e2e-super-secret',
      status: 'ACTIVE',
      bucketScopes: [{ bucketName: developerBucketName, permissions: ['READ'] }],
      expiresAt: isoAfterDays(30),
      lastUsedAt: isoBeforeDays(1),
      usageCount: 7,
    },
    {
      id: 16,
      name: 'inactive-browser-key',
      accessKey: 'OSMUINACTIVE',
      secretKey: 'developer-e2e-super-secret',
      status: 'INACTIVE',
      bucketScopes: [{ bucketName: developerBucketName, permissions: ['READ'] }],
      expiresAt: isoAfterDays(30),
      lastUsedAt: null,
      usageCount: 0,
    },
  ]
}

export async function installDeveloperApiMocks(page, options = {}) {
  const developerUser = {
    id: 2001,
    loginId: developerLoginId,
    name: 'Developer User',
    role: 'USER',
    ...(options.user || {}),
  }
  const accessKeys = (options.accessKeys || []).map((key) => ({ ...key }))
  const adminActionFailures = (options.adminActionFailures || []).map((failure) => ({
    ...failure,
    remainingResponses: failure.remainingResponses ?? (failure.status === 401 ? 2 : 1),
  }))
  const objectPages = options.objectPages || [{ items: [], prefixes: [], nextCursor: '' }]
  const apiRequests = options.apiRequests
  const objectListRequests = options.objectListRequests
  const objectDownloadRequests = options.objectDownloadRequests
  const objectDownloadAuthFailures = new Set(options.objectDownloadAuthFailures || [])
  const objectDownloadAttempts = new Map()
  const authRefreshRequests = options.authRefreshRequests
  const unauthorizedPaths = options.unauthorizedPaths || []
  const objectMetadataByKey = options.objectMetadataByKey || {}
  const objectUploadRequests = options.objectUploadRequests
  const objectUploadAttempts = new Map()
  const objectUploadDelays = options.objectUploadDelays || []
  const objectUploadKey = options.objectUploadKey || ''
  const presignedUploadRequests = options.presignedUploadRequests
  const presignedUploadCompletes = options.presignedUploadCompletes
  const presignedUploads = new Map()
  const multipartUploadRequests = options.multipartUploadRequests
  const multipartRefreshRequests = options.multipartRefreshRequests
  const multipartPartsRequests = options.multipartPartsRequests
  const multipartCompleteRequests = options.multipartCompleteRequests
  const multipartAbortRequests = options.multipartAbortRequests
  const multipartPartUploadRequests = options.multipartPartUploadRequests
  const multipartPartUploadDelays = [...(options.multipartPartUploadDelays || [])]
  const multipartUploads = new Map()
  const multipartUploadedParts = new Map()
  let presignedUploadCounter = 0
  let multipartUploadCounter = 0
  let adminActionFailureIndex = 0

  await page.route('https://storage.local/**', async (route) => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    const corsHeaders = {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'PUT,OPTIONS',
      'access-control-allow-headers': '*',
      'access-control-expose-headers': 'ETag',
    }
    if (method === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: corsHeaders })
    }
    if (method === 'PUT' && url.pathname.startsWith('/multipart/')) {
      const [, , uploadId, partToken] = url.pathname.split('/')
      const partNumber = Number(partToken?.replace('part-', '') || 0)
      const etag = `"browser-${uploadId}-${partNumber}"`
      if (Array.isArray(multipartPartUploadRequests)) {
        multipartPartUploadRequests.push({ uploadId, partNumber })
      }
      const delayMs = Number(multipartPartUploadDelays.shift() || 0)
      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs))
      }
      multipartUploadedParts.set(uploadId, [
        ...(multipartUploadedParts.get(uploadId) || []).filter((part) => part.partNumber !== partNumber),
        { partNumber, etag },
      ].sort((left, right) => left.partNumber - right.partNumber))
      return route.fulfill({
        status: 200,
        headers: {
          ...corsHeaders,
          ETag: etag,
        },
        body: '',
      })
    }
    return route.fulfill({ status: 404, headers: corsHeaders, body: '' })
  })

  await page.route('**/api/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = normalizeApiPath(url.pathname)
    const method = request.method()
    if (Array.isArray(apiRequests)) {
      apiRequests.push({ method, path })
    }
    const json = (body, status = 200) => route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify(body),
    })

    if (method === 'POST' && path === '/auth/login') {
      return json({
        data: {
          accessToken: 'developer-e2e-access',
          refreshToken: 'developer-e2e-refresh',
          user: developerUser,
        },
      })
    }

    if (method === 'POST' && path === '/auth/refresh') {
      if (Array.isArray(authRefreshRequests)) {
        authRefreshRequests.push(readRequestJson(request))
      }
      if (options.authRefreshFails) {
        return json({
          error: {
            code: 'AUTHENTICATION_REQUIRED',
            message: 'refresh token expired',
          },
        }, 401)
      }
      return json({
        data: {
          accessToken: 'developer-e2e-access-refreshed',
          refreshToken: 'developer-e2e-refresh',
          user: developerUser,
        },
      })
    }

    if (method === 'POST' && path === '/admin/storage-expansion/requests' && adminActionFailureIndex < adminActionFailures.length) {
      const failure = adminActionFailures[adminActionFailureIndex]
      failure.remainingResponses -= 1
      if (failure.remainingResponses <= 0) {
        adminActionFailureIndex += 1
      }
      return json({
        error: {
          code: failure.code,
          message: failure.message || failure.code,
          requestId: failure.requestId,
        },
      }, failure.status)
    }

    if (method === 'GET' && path === '/users/me') {
      return json({ data: developerUser })
    }

    if (unauthorizedPaths.includes(path)) {
      return json({
        error: {
          code: 'AUTHENTICATION_REQUIRED',
          message: 'access token expired',
        },
      }, 401)
    }

    if (method === 'GET' && ['/health', '/storage/health', '/database/health'].includes(path)) {
      return json({ data: { status: 'UP', storage: 'MOCK', database: 'MOCK' } })
    }

    if (method === 'GET' && path === '/developer/s3-client-config') {
      return json({
        data: {
          endpoint: 'http://localhost:8080/api/s3',
          region: 'us-east-1',
          signatureVersion: 'AWS4-HMAC-SHA256',
          virtualHostedStyleEnabled: true,
          virtualHostedStyleDomainSuffixes: ['localhost'],
        },
      })
    }

    if (method === 'GET' && path === '/buckets') {
      return json({
        items: [{
          id: 3001,
          name: developerBucketName,
          ownerType: 'USER',
          ownerId: developerUser.id,
          quotaBytes: 1073741824,
          usedBytes: 0,
          objectCount: 0,
        }],
      })
    }

    if (method === 'GET' && path === `/buckets/${developerBucketName}/objects`) {
      const requestDetails = {
        prefix: url.searchParams.get('prefix') || '',
        delimiter: url.searchParams.get('delimiter') || '',
        search: url.searchParams.get('search') || '',
        tag: url.searchParams.get('tag') || '',
        cursor: url.searchParams.get('cursor') || '',
        limit: url.searchParams.get('limit') || '',
        deleted: url.searchParams.get('deleted') || '',
      }
      if (Array.isArray(objectListRequests)) {
        objectListRequests.push(requestDetails)
      }
      const pageIndex = requestDetails.cursor ? Math.min(1, objectPages.length - 1) : 0
      const page = objectPages[pageIndex] || objectPages[0] || { items: [], prefixes: [], nextCursor: '' }
      return json({
        items: page.items || [],
        prefixes: page.prefixes || [],
        nextCursor: page.nextCursor || '',
      })
    }

    if (method === 'POST' && path === `/buckets/${developerBucketName}/objects`) {
      const attempt = (objectUploadAttempts.get(path) || 0) + 1
      objectUploadAttempts.set(path, attempt)
      if (Array.isArray(objectUploadRequests)) {
        objectUploadRequests.push({ attempt })
      }
      const delayMs = Number(objectUploadDelays[attempt - 1] || 0)
      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs))
      }
      const uploadedKey = objectUploadKey || `browser-upload-${attempt}.txt`
      const firstPage = objectPages[0]
      if (firstPage && !firstPage.items?.some((item) => item.key === uploadedKey)) {
        firstPage.items = [
          ...(firstPage.items || []),
          {
            key: uploadedKey,
            sizeBytes: 13,
            contentType: 'text/plain',
            tags: { project: 'osmu' },
          },
        ]
      }
      try {
        return await json({ data: { key: uploadedKey } })
      } catch {
        return undefined
      }
    }

    if (method === 'POST' && path === `/buckets/${developerBucketName}/objects/multipart-upload`) {
      const body = readRequestJson(request)
      multipartUploadCounter += 1
      const uploadId = `browser-multipart-${multipartUploadCounter}`
      const partSizeBytes = Number(body.partSizeBytes || 32)
      const sizeBytes = Number(body.sizeBytes || 0)
      const partCount = Math.max(1, Math.ceil(sizeBytes / partSizeBytes))
      const parts = Array.from({ length: partCount }, (_, index) => {
        const partNumber = index + 1
        const startByte = index * partSizeBytes
        const endByte = Math.min(sizeBytes - 1, startByte + partSizeBytes - 1)
        return {
          partNumber,
          url: `https://storage.local/multipart/${uploadId}/part-${partNumber}`,
          startByte,
          endByte,
        }
      })
      const upload = {
        uploadId,
        key: body.key || `multipart-${multipartUploadCounter}.bin`,
        tags: body.tags || '',
        contentType: body.contentType || 'application/octet-stream',
        partSizeBytes,
        partCount,
        parts,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      }
      multipartUploads.set(uploadId, upload)
      multipartUploadedParts.set(uploadId, [])
      if (Array.isArray(multipartUploadRequests)) {
        multipartUploadRequests.push({ ...body, uploadId })
      }
      return json({ data: upload })
    }

    if (method === 'POST' && path === `/buckets/${developerBucketName}/objects/multipart-upload/refresh`) {
      const body = readRequestJson(request)
      const upload = multipartUploads.get(body.uploadId)
      if (Array.isArray(multipartRefreshRequests)) {
        multipartRefreshRequests.push({ ...body })
      }
      return json({ data: upload })
    }

    if (method === 'POST' && path === `/buckets/${developerBucketName}/objects/multipart-upload/parts`) {
      const body = readRequestJson(request)
      if (Array.isArray(multipartPartsRequests)) {
        multipartPartsRequests.push({ ...body })
      }
      return json({ data: { parts: multipartUploadedParts.get(body.uploadId) || [] } })
    }

    if (method === 'POST' && path === `/buckets/${developerBucketName}/objects/multipart-upload/complete`) {
      const body = readRequestJson(request)
      const upload = multipartUploads.get(body.uploadId) || {
        key: body.key,
        tags: '',
        contentType: 'application/octet-stream',
      }
      if (Array.isArray(multipartCompleteRequests)) {
        multipartCompleteRequests.push({ ...body })
      }
      const firstPage = objectPages[0]
      if (firstPage && !firstPage.items?.some((item) => item.key === upload.key)) {
        firstPage.items = [
          ...(firstPage.items || []),
          {
            key: upload.key,
            sizeBytes: Number(upload.partSizeBytes || 0) * Number(upload.partCount || 1),
            contentType: upload.contentType,
            tags: parseTagInput(upload.tags),
          },
        ]
      }
      return json({
        data: {
          key: upload.key,
          contentType: upload.contentType,
          tags: parseTagInput(upload.tags),
        },
      })
    }

    if (method === 'POST' && path === `/buckets/${developerBucketName}/objects/multipart-upload/abort`) {
      const body = readRequestJson(request)
      if (Array.isArray(multipartAbortRequests)) {
        multipartAbortRequests.push({ ...body })
      }
      return json({ data: { success: true } })
    }

    if (method === 'POST' && path === `/buckets/${developerBucketName}/objects/presigned-upload`) {
      const body = readRequestJson(request)
      presignedUploadCounter += 1
      const uploadId = `browser-presigned-${presignedUploadCounter}`
      const upload = {
        uploadId,
        key: body.key || `presigned-${presignedUploadCounter}.txt`,
        tags: body.tags || '',
        contentType: body.contentType || 'application/octet-stream',
      }
      presignedUploads.set(uploadId, upload)
      if (Array.isArray(presignedUploadRequests)) {
        presignedUploadRequests.push({ ...body, uploadId })
      }
      return json({
        data: {
          uploadId,
          key: upload.key,
          url: `https://storage.local/presigned/${uploadId}`,
          expiresAt: '2026-06-21T00:15:00Z',
        },
      })
    }

    if (method === 'POST' && path === `/buckets/${developerBucketName}/objects/presigned-upload/complete`) {
      const body = readRequestJson(request)
      const upload = presignedUploads.get(body.uploadId) || {
        uploadId: body.uploadId,
        key: body.key,
        tags: '',
        contentType: 'application/octet-stream',
      }
      const completedKey = upload.key || body.key || 'presigned-complete.txt'
      if (Array.isArray(presignedUploadCompletes)) {
        presignedUploadCompletes.push({ ...body })
      }
      const firstPage = objectPages[0]
      if (firstPage && !firstPage.items?.some((item) => item.key === completedKey)) {
        firstPage.items = [
          ...(firstPage.items || []),
          {
            key: completedKey,
            sizeBytes: 17,
            contentType: upload.contentType,
            tags: parseTagInput(upload.tags),
          },
        ]
      }
      return json({
        data: {
          key: completedKey,
          sizeBytes: 17,
          contentType: upload.contentType,
          tags: parseTagInput(upload.tags),
        },
      })
    }

    const objectMetadataPathPrefix = `/buckets/${developerBucketName}/objects/metadata/`
    if (method === 'GET' && path.startsWith(objectMetadataPathPrefix)) {
      const key = decodeURIComponent(path.slice(objectMetadataPathPrefix.length))
      return json({
        data: objectMetadataByKey[key] || {
          key,
          sizeBytes: 0,
          storageSizeBytes: 0,
          contentType: 'application/octet-stream',
          storageContentType: 'application/octet-stream',
          etag: 'mock-etag',
          storageEtag: 'mock-etag',
          checksums: {},
          storageChecksums: {},
          lastModifiedAt: '2026-06-21T00:00:00Z',
          storageLastModifiedAt: '2026-06-21T00:00:00Z',
          tags: {},
          storageTags: {},
          syncStatus: 'SYNCED',
        },
      })
    }

    const objectDownloadPathPrefix = `/buckets/${developerBucketName}/objects/`
    if (method === 'GET' && path.startsWith(objectDownloadPathPrefix)) {
      const key = decodeURIComponent(path.slice(objectDownloadPathPrefix.length))
      const authorization = request.headers().authorization || ''
      const attempt = (objectDownloadAttempts.get(key) || 0) + 1
      objectDownloadAttempts.set(key, attempt)
      if (Array.isArray(objectDownloadRequests)) {
        objectDownloadRequests.push({ key, authorization, attempt })
      }
      if (objectDownloadAuthFailures.has(key) && attempt === 1) {
        return json({
          error: {
            code: 'AUTHENTICATION_REQUIRED',
            message: 'download token expired',
          },
        }, 401)
      }
      return route.fulfill({
        status: 200,
        contentType: 'text/plain',
        body: `download:${key}`,
      })
    }

    if (method === 'GET' && path === `/buckets/${developerBucketName}/permissions`) {
      return json({ items: [] })
    }

    if (method === 'GET' && path === `/buckets/${developerBucketName}/directory-tree`) {
      const allItems = objectPages.flatMap((pageItem) => pageItem.items || [])
      const allPrefixes = objectPages.flatMap((pageItem) => pageItem.prefixes || [])
      return json({
        data: buildBucketDirectoryTree({
          bucketName: developerBucketName,
          quotaBytes: 10 * 1024 * 1024 * 1024,
          objects: allItems,
          prefixes: allPrefixes,
        }),
      })
    }

    if (method === 'GET' && path === `/buckets/${developerBucketName}/lifecycle`) {
      return json({ data: { xml: '', ruleCount: 0 } })
    }

    if (method === 'GET' && path === `/buckets/${developerBucketName}/tags`) {
      return json({ data: { tags: {}, tagCount: 0 } })
    }

    if (method === 'GET' && path === '/access-keys') {
      return json({ items: accessKeys.map(({ secretKey: _secretKey, ...key }) => key) })
    }

    if (method === 'POST' && path === '/access-keys') {
      const body = await request.postDataJSON()
      const created = {
        id: accessKeys.length + 1,
        name: body.name,
        accessKey: `OSMUDEVE2E${accessKeys.length + 1}`,
        secretKey: 'developer-e2e-secret',
        status: 'ACTIVE',
        bucketScopes: body.bucketScopes || [],
        expiresAt: body.expiresAt || null,
        lastUsedAt: null,
      }
      accessKeys.push(created)
      return json({ data: created })
    }

    if (method === 'POST' && path === '/access-keys/bulk-disable') {
      const body = await request.postDataJSON()
      const keyIds = Array.isArray(body.keyIds) ? body.keyIds.map((id) => Number(id)) : []
      const disabledKeyIds = []
      const skippedKeyIds = []
      for (const keyId of keyIds) {
        const key = accessKeys.find((item) => item.id === keyId)
        if (key?.status === 'ACTIVE') {
          key.status = 'INACTIVE'
          disabledKeyIds.push(keyId)
        } else {
          skippedKeyIds.push(keyId)
        }
      }
      return json({
        data: {
          requestedCount: keyIds.length,
          disabledCount: disabledKeyIds.length,
          skippedCount: skippedKeyIds.length,
          disabledKeyIds,
          skippedKeyIds,
        },
      })
    }

    const accessKeyDeleteMatch = path.match(/^\/access-keys\/(\d+)$/)
    if (method === 'DELETE' && accessKeyDeleteMatch) {
      const keyId = Number(accessKeyDeleteMatch[1])
      const key = accessKeys.find((item) => item.id === keyId)
      if (key) {
        key.status = 'INACTIVE'
      }
      return json({
        data: key
          ? {
            ...key,
            secretKey: undefined,
          }
          : null,
      })
    }

    if (method === 'GET' && path === '/dashboard/layout/widgets') {
      return json({ data: [] })
    }

    if (method === 'GET' && path === '/dashboard/layout') {
      return json({ data: { source: 'DEFAULT', widgets: [], sections: [] } })
    }

    if (method === 'GET' && path === '/dashboard/layout/presets') {
      return json({ data: [] })
    }

    return json({ data: null, items: [] })
  })
}


export async function selectWorkspaceTab(page, tabId) {
  await page.getByTestId(`workspace-tab-${tabId}`).click()
}
