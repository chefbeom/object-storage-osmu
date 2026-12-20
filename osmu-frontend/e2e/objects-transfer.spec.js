import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import {
  adminLoginId,
  adminPassword,
  buildOperationalAccessKeys,
  clearStoredBrowserSession,
  developerBucketName,
  developerLoginId,
  developerPassword,
  expectAdminBucketContextReady,
  expectOperationsConvergence,
  frontendBaseUrl,
  installDeveloperApiMocks,
  installRealMinioPartDelay,
  parseTagInput,
  readRequestJson,
  realMultipartBucketName,
  realMultipartFileBytes,
  realMultipartFixtureEnabled,
  selectWorkspaceTab,
} from './helpers/demoContext.js'

test('developer object page size selection resets cursor and keeps limit on next page', async ({ page }) => {
  const objectListRequests = []
  await installDeveloperApiMocks(page, {
    objectListRequests,
    objectPages: [
      {
        items: [{
          key: 'page-size-first.txt',
          sizeBytes: 128,
          contentType: 'text/plain',
          tags: { project: 'osmu' },
        }],
        prefixes: ['page-size/'],
        nextCursor: 'page-size-cursor-2',
      },
      {
        items: [{
          key: 'page-size-second.txt',
          sizeBytes: 256,
          contentType: 'text/plain',
          tags: { project: 'osmu', stage: 'next' },
        }],
        prefixes: [],
        nextCursor: '',
      },
    ],
  })
  await page.addInitScript(() => {
    window.localStorage.removeItem('osmu.dashboard.widgets.v1')
    window.localStorage.removeItem('osmu.auth.tokens')
    window.localStorage.removeItem('osmu.login.rememberedId')
    window.sessionStorage.removeItem('osmu.auth.tokens')
  })

  await page.goto(`${frontendBaseUrl}/login?mode=developer`)
  await page.getByTestId('login-id-input').fill(developerLoginId)
  await page.getByTestId('login-password-input').fill(developerPassword)
  await page.getByTestId('login-submit-button').click()

  await expect(page).toHaveURL(/\/developer$/)
  await page.getByRole('link', { name: 'Objects' }).click()
  await expect(page).toHaveURL(/\/objects$/)
  await expect(page.getByTestId('object-table')).toContainText('page-size-first.txt')

  objectListRequests.length = 0
  const firstPageLimitResponse = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return url.pathname.endsWith(`/api/buckets/${developerBucketName}/objects`)
      && url.searchParams.get('limit') === '50'
      && !url.searchParams.has('cursor')
  })
  await page.getByTestId('object-list-limit-select').selectOption('50')
  await firstPageLimitResponse
  await expect(page.getByTestId('object-list-limit-select')).toHaveValue('50')
  await expect(page.getByTestId('object-table')).toContainText('page-size-first.txt')
  expect(objectListRequests[objectListRequests.length - 1]).toMatchObject({
    limit: '50',
    cursor: '',
  })

  const objectNextButton = page.getByTestId('object-next-button')
  await expect(objectNextButton).toBeEnabled()
  const nextPageLimitResponse = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return url.pathname.endsWith(`/api/buckets/${developerBucketName}/objects`)
      && url.searchParams.get('limit') === '50'
      && url.searchParams.get('cursor') === 'page-size-cursor-2'
  })
  await objectNextButton.click()
  await nextPageLimitResponse
  await expect(page.getByTestId('object-table')).toContainText('page-size-second.txt')
  expect(objectListRequests[objectListRequests.length - 1]).toMatchObject({
    limit: '50',
    cursor: 'page-size-cursor-2',
  })
})

test('developer object download refreshes expired access token and retries once', async ({ page }) => {
  const authRefreshRequests = []
  const objectDownloadRequests = []
  const downloadKey = 'auth-refresh-download.txt'
  await installDeveloperApiMocks(page, {
    authRefreshRequests,
    objectDownloadRequests,
    objectDownloadAuthFailures: [downloadKey],
    objectPages: [{
      items: [{
        key: downloadKey,
        sizeBytes: 64,
        contentType: 'text/plain',
        tags: { project: 'osmu' },
      }],
      prefixes: [],
      nextCursor: '',
    }],
  })
  await page.addInitScript(() => {
    window.localStorage.removeItem('osmu.dashboard.widgets.v1')
    window.localStorage.removeItem('osmu.auth.tokens')
    window.localStorage.removeItem('osmu.login.rememberedId')
    window.sessionStorage.removeItem('osmu.auth.tokens')
  })

  await page.goto(`${frontendBaseUrl}/login?mode=developer`)
  await page.getByTestId('login-id-input').fill(developerLoginId)
  await page.getByTestId('login-password-input').fill(developerPassword)
  await page.getByTestId('login-submit-button').click()

  await expect(page).toHaveURL(/\/developer$/)
  await page.getByRole('link', { name: 'Objects' }).click()
  await expect(page.getByTestId('object-table')).toContainText(downloadKey)

  const retriedDownloadResponse = page.waitForResponse((response) => (
    response.status() === 200
      && new URL(response.url()).pathname.endsWith(`/api/buckets/${developerBucketName}/objects/${downloadKey}`)
  ))
  await page.getByTestId('object-download-button').first().click()
  await retriedDownloadResponse

  await expect(page.getByTestId('status-alert')).toContainText(downloadKey)
  expect(authRefreshRequests).toHaveLength(1)
  expect(authRefreshRequests[0]).toMatchObject({ refreshToken: 'developer-e2e-refresh' })
  expect(objectDownloadRequests).toHaveLength(2)
  expect(objectDownloadRequests[0]).toMatchObject({
    key: downloadKey,
    authorization: 'Bearer developer-e2e-access',
    attempt: 1,
  })
  expect(objectDownloadRequests[1]).toMatchObject({
    key: downloadKey,
    authorization: 'Bearer developer-e2e-access-refreshed',
    attempt: 2,
  })
})

test('developer can cancel and retry single object upload', async ({ page }) => {
  const objectUploadRequests = []
  const retryKey = 'browser-retry.txt'
  await installDeveloperApiMocks(page, {
    objectUploadRequests,
    objectUploadDelays: [2000, 0],
    objectUploadKey: retryKey,
  })
  await page.addInitScript(() => {
    window.localStorage.removeItem('osmu.dashboard.widgets.v1')
    window.localStorage.removeItem('osmu.auth.tokens')
    window.localStorage.removeItem('osmu.login.rememberedId')
    window.sessionStorage.removeItem('osmu.auth.tokens')
  })

  await page.goto(`${frontendBaseUrl}/login?mode=developer`)
  await page.getByTestId('login-id-input').fill(developerLoginId)
  await page.getByTestId('login-password-input').fill(developerPassword)
  await page.getByTestId('login-submit-button').click()

  await expect(page).toHaveURL(/\/developer$/)
  await page.getByRole('link', { name: 'Objects' }).click()
  await page.getByTestId('object-key-input').fill(retryKey)
  await page.getByTestId('object-tags-input').fill('project=osmu')
  await page.getByTestId('object-file-input').setInputFiles({
    name: retryKey,
    mimeType: 'text/plain',
    buffer: Buffer.from('retry payload'),
  })

  const firstUploadRequest = page.waitForRequest((request) => (
    request.method() === 'POST'
      && new URL(request.url()).pathname.endsWith(`/api/buckets/${developerBucketName}/objects`)
  ))
  await page.getByTestId('object-upload-button').click()
  await firstUploadRequest
  await expect(page.getByTestId('object-upload-cancel-button')).toBeEnabled()
  await page.getByTestId('object-upload-cancel-button').click()

  await expect(page.getByTestId('object-upload-progress')).toBeVisible()
  await expect(page.getByTestId('object-upload-retry-button')).toBeEnabled()

  const retryUploadResponse = page.waitForResponse((response) => (
    response.status() === 200
      && new URL(response.url()).pathname.endsWith(`/api/buckets/${developerBucketName}/objects`)
  ))
  await page.getByTestId('object-upload-retry-button').click()
  await retryUploadResponse

  await expect(page.getByTestId('status-alert')).toContainText(retryKey)
  await expect(page.getByTestId('object-table')).toContainText(retryKey)
  expect(objectUploadRequests).toHaveLength(2)
})

test('developer can pause and resume multipart object upload from pending session', async ({ page }) => {
  test.skip(process.env.OSMU_BROWSER_MULTIPART_FIXTURE !== 'true', 'Requires small multipart Vite fixture env.')

  const multipartUploadRequests = []
  const multipartRefreshRequests = []
  const multipartPartsRequests = []
  const multipartCompleteRequests = []
  const multipartAbortRequests = []
  const multipartPartUploadRequests = []
  const multipartKey = 'browser-multipart-pause.bin'
  await installDeveloperApiMocks(page, {
    multipartUploadRequests,
    multipartRefreshRequests,
    multipartPartsRequests,
    multipartCompleteRequests,
    multipartAbortRequests,
    multipartPartUploadRequests,
    multipartPartUploadDelays: [2000, 2000, 2000, 0, 0, 0],
  })
  await page.addInitScript(() => {
    window.localStorage.removeItem('osmu.dashboard.widgets.v1')
    window.localStorage.removeItem('osmu.auth.tokens')
    window.localStorage.removeItem('osmu.login.rememberedId')
    window.sessionStorage.removeItem('osmu.auth.tokens')
  })

  await page.goto(`${frontendBaseUrl}/login?mode=developer`)
  await page.getByTestId('login-id-input').fill(developerLoginId)
  await page.getByTestId('login-password-input').fill(developerPassword)
  await page.getByTestId('login-submit-button').click()

  await expect(page).toHaveURL(/\/developer$/)
  await page.getByRole('link', { name: 'Objects' }).click()
  await page.getByTestId('object-key-input').fill(multipartKey)
  await page.getByTestId('object-tags-input').fill('project=osmu,stage=multipart')
  await page.getByTestId('object-file-input').setInputFiles({
    name: multipartKey,
    mimeType: 'application/octet-stream',
    buffer: Buffer.alloc(96, 7),
  })

  const createResponse = page.waitForResponse((response) => (
    response.status() === 200
      && new URL(response.url()).pathname.endsWith(`/api/buckets/${developerBucketName}/objects/multipart-upload`)
  ))
  await page.getByTestId('object-upload-button').click()
  await createResponse
  await expect(page.getByTestId('object-upload-pause-button')).toBeEnabled()
  await page.getByTestId('object-upload-pause-button').click()

  await expect(page.getByTestId('status-alert')).toContainText('Multipart upload paused')
  await expect(page.getByTestId('object-upload-progress')).toContainText('Multipart upload paused')
  await expect(page.getByTestId('object-multipart-resume-panel')).toBeVisible()
  const pausedRow = page.getByTestId('object-multipart-resume-row').filter({ hasText: multipartKey })
  await expect(pausedRow).toBeVisible()
  await expect(pausedRow.getByTestId('object-multipart-resume-button')).toBeEnabled()
  await expect.poll(() => page.evaluate(() => (
    Object.keys(window.sessionStorage).filter((key) => key.startsWith('osmu.multipartUpload.')).length
  ))).toBe(1)
  expect(multipartAbortRequests).toHaveLength(0)

  const completeResponse = page.waitForResponse((response) => (
    response.status() === 200
      && new URL(response.url()).pathname.endsWith(`/api/buckets/${developerBucketName}/objects/multipart-upload/complete`)
  ))
  await pausedRow.getByTestId('object-multipart-resume-button').click()
  await completeResponse

  await expect(page.getByTestId('status-alert')).toContainText(multipartKey)
  await expect(page.getByTestId('object-table')).toContainText(multipartKey)
  await expect.poll(() => page.evaluate(() => (
    Object.keys(window.sessionStorage).filter((key) => key.startsWith('osmu.multipartUpload.')).length
  ))).toBe(0)
  expect(multipartUploadRequests).toHaveLength(1)
  expect(multipartRefreshRequests).toHaveLength(1)
  expect(multipartPartsRequests).toHaveLength(1)
  expect(multipartCompleteRequests).toHaveLength(1)
  expect(multipartAbortRequests).toHaveLength(0)
  expect(multipartPartUploadRequests.length).toBeGreaterThan(0)
})

test('developer can pause and resume real MinIO multipart object upload from pending session', async ({ page }) => {
  test.skip(!realMultipartFixtureEnabled, 'Requires Docker local demo real multipart fixture env.')
  test.skip(!realMultipartBucketName, 'Requires OSMU_BROWSER_REAL_MULTIPART_BUCKET.')
  test.setTimeout(120_000)

  const partProbe = await installRealMinioPartDelay(page)
  const multipartKey = `browser-real-multipart-${Date.now()}.bin`
  await clearStoredBrowserSession(page)

  await page.goto(`${frontendBaseUrl}/login?mode=developer`)
  await page.getByTestId('login-id-input').fill(developerLoginId)
  await page.getByTestId('login-password-input').fill(developerPassword)
  await page.getByTestId('login-submit-button').click()

  await expect(page).toHaveURL(/\/developer$/)
  await page.getByRole('link', { name: 'Storage' }).click()
  const bucketRow = page.getByTestId(`bucket-row-${realMultipartBucketName}`)
  await expect(bucketRow).toBeVisible()
  await bucketRow.click()
  await page.getByRole('link', { name: 'Objects' }).click()
  await expect(page.getByTestId('object-panel')).toContainText(realMultipartBucketName)

  await page.getByTestId('object-key-input').fill(multipartKey)
  await page.getByTestId('object-tags-input').fill('project=osmu,stage=real-multipart')
  await page.getByTestId('object-file-input').setInputFiles({
    name: multipartKey,
    mimeType: 'application/octet-stream',
    buffer: Buffer.alloc(realMultipartFileBytes, 7),
  })

  const createResponse = page.waitForResponse((response) => (
    response.status() === 200
      && new URL(response.url()).pathname.endsWith(`/api/buckets/${realMultipartBucketName}/objects/multipart-upload`)
  ))
  await page.getByTestId('object-upload-button').click()
  await createResponse
  await expect(page.getByTestId('object-upload-pause-button')).toBeEnabled()
  await page.getByTestId('object-upload-pause-button').click()

  await expect(page.getByTestId('status-alert')).toContainText('Multipart upload paused')
  await expect(page.getByTestId('object-upload-progress')).toContainText('Multipart upload paused')
  const pausedRow = page.getByTestId('object-multipart-resume-row').filter({ hasText: multipartKey })
  await expect(pausedRow).toBeVisible()
  await expect(pausedRow.getByTestId('object-multipart-resume-button')).toBeEnabled()
  await expect.poll(() => page.evaluate(() => (
    Object.keys(window.sessionStorage).filter((key) => key.startsWith('osmu.multipartUpload.')).length
  ))).toBe(1)

  const refreshResponse = page.waitForResponse((response) => (
    response.status() === 200
      && new URL(response.url()).pathname.endsWith(`/api/buckets/${realMultipartBucketName}/objects/multipart-upload/refresh`)
  ))
  const partsResponse = page.waitForResponse((response) => (
    response.status() === 200
      && new URL(response.url()).pathname.endsWith(`/api/buckets/${realMultipartBucketName}/objects/multipart-upload/parts`)
  ))
  const completeResponse = page.waitForResponse((response) => (
    response.status() === 200
      && new URL(response.url()).pathname.endsWith(`/api/buckets/${realMultipartBucketName}/objects/multipart-upload/complete`)
  ))
  await pausedRow.getByTestId('object-multipart-resume-button').click()
  await refreshResponse
  await partsResponse
  await completeResponse

  await expect(page.getByTestId('status-alert')).toContainText(multipartKey)
  await expect(page.getByTestId('object-table')).toContainText(multipartKey)
  await expect.poll(() => page.evaluate(() => (
    Object.keys(window.sessionStorage).filter((key) => key.startsWith('osmu.multipartUpload.')).length
  ))).toBe(0)
  expect(partProbe.putCount).toBeGreaterThan(0)
})

test('developer can create and complete presigned object upload handoff', async ({ page }) => {
  const presignedUploadRequests = []
  const presignedUploadCompletes = []
  const presignedKey = 'browser-presigned.txt'
  await installDeveloperApiMocks(page, {
    presignedUploadRequests,
    presignedUploadCompletes,
  })
  await page.addInitScript(() => {
    window.localStorage.removeItem('osmu.dashboard.widgets.v1')
    window.localStorage.removeItem('osmu.auth.tokens')
    window.localStorage.removeItem('osmu.login.rememberedId')
    window.sessionStorage.removeItem('osmu.auth.tokens')
  })

  await page.goto(`${frontendBaseUrl}/login?mode=developer`)
  await page.getByTestId('login-id-input').fill(developerLoginId)
  await page.getByTestId('login-password-input').fill(developerPassword)
  await page.getByTestId('login-submit-button').click()

  await expect(page).toHaveURL(/\/developer$/)
  await page.getByRole('link', { name: 'Objects' }).click()
  await page.getByTestId('object-key-input').fill(presignedKey)
  await page.getByTestId('object-tags-input').fill('project=osmu,stage=presigned')
  await expect(page.getByTestId('object-presigned-upload-complete-button')).toBeDisabled()

  const createResponse = page.waitForResponse((response) => (
    response.status() === 200
      && new URL(response.url()).pathname.endsWith(`/api/buckets/${developerBucketName}/objects/presigned-upload`)
  ))
  await page.getByTestId('object-presigned-upload-url-button').click()
  await createResponse

  await expect(page.getByTestId('status-alert')).toContainText('Presigned upload URL')
  await expect(page.getByTestId('object-presigned-url')).toContainText('browser-presigned-1')
  await expect(page.getByTestId('object-presigned-upload-complete-button')).toBeEnabled()

  const completeResponse = page.waitForResponse((response) => (
    response.status() === 200
      && new URL(response.url()).pathname.endsWith(`/api/buckets/${developerBucketName}/objects/presigned-upload/complete`)
  ))
  await page.getByTestId('object-presigned-upload-complete-button').click()
  await completeResponse

  await expect(page.getByTestId('status-alert')).toContainText('Presigned upload 완료')
  await expect(page.getByTestId('object-presigned-url')).toHaveCount(0)
  await expect(page.getByTestId('object-table')).toContainText(presignedKey)
  await expect(page.getByTestId('object-table')).toContainText('stage=presigned')
  expect(presignedUploadRequests).toHaveLength(1)
  expect(presignedUploadRequests[0]).toMatchObject({
    key: presignedKey,
    tags: 'project=osmu,stage=presigned',
    contentType: 'application/octet-stream',
    uploadId: 'browser-presigned-1',
  })
  expect(presignedUploadCompletes).toEqual([{
    uploadId: 'browser-presigned-1',
    key: presignedKey,
  }])
})

test('developer object metadata detail shows drift fields from fixture', async ({ page }) => {
  const driftKey = 'metadata-drift.txt'
  await installDeveloperApiMocks(page, {
    objectPages: [{
      items: [{
        key: driftKey,
        sizeBytes: 64,
        contentType: 'text/plain',
        tags: { project: 'osmu' },
      }],
      prefixes: [],
      nextCursor: '',
    }],
    objectMetadataByKey: {
      [driftKey]: {
        key: driftKey,
        sizeBytes: 64,
        storageSizeBytes: 128,
        contentType: 'text/plain',
        storageContentType: 'application/octet-stream',
        etag: 'index-etag',
        storageEtag: 'storage-etag',
        checksums: { SHA256: 'index-sha256' },
        storageChecksums: { SHA256: 'storage-sha256' },
        lastModifiedAt: '2026-06-20T00:00:00Z',
        storageLastModifiedAt: '2026-06-21T00:00:00Z',
        tags: { project: 'osmu' },
        storageTags: { project: 'archive' },
        syncStatus: 'STALE',
      },
    },
  })
  await page.addInitScript(() => {
    window.localStorage.removeItem('osmu.dashboard.widgets.v1')
    window.localStorage.removeItem('osmu.auth.tokens')
    window.localStorage.removeItem('osmu.login.rememberedId')
    window.sessionStorage.removeItem('osmu.auth.tokens')
  })

  await page.goto(`${frontendBaseUrl}/login?mode=developer`)
  await page.getByTestId('login-id-input').fill(developerLoginId)
  await page.getByTestId('login-password-input').fill(developerPassword)
  await page.getByTestId('login-submit-button').click()

  await expect(page).toHaveURL(/\/developer$/)
  await page.getByRole('link', { name: 'Objects' }).click()
  await expect(page.getByTestId('object-table')).toContainText(driftKey)
  await page.getByTestId('object-detail-button').first().click()

  const detailPanel = page.getByTestId('object-detail-panel')
  await expect(detailPanel).toContainText(driftKey)
  await expect(page.getByTestId('object-metadata-sync-status')).toHaveClass(/mock/)
  await expect(detailPanel).toContainText('Index size')
  await expect(detailPanel).toContainText('64')
  await expect(detailPanel).toContainText('Storage size')
  await expect(detailPanel).toContainText('128')
  await expect(detailPanel).toContainText('index-etag')
  await expect(detailPanel).toContainText('storage-etag')
  await expect(detailPanel).toContainText('project=archive')
  await expect(detailPanel.getByTestId('object-metadata-row-state').filter({ hasText: 'Drift' })).toHaveCount(12)
})

test('developer can inspect and delete pending multipart resume sessions', async ({ page }) => {
  await installDeveloperApiMocks(page)
  await page.addInitScript(() => {
    window.localStorage.removeItem('osmu.dashboard.widgets.v1')
    window.localStorage.removeItem('osmu.auth.tokens')
    window.localStorage.removeItem('osmu.login.rememberedId')
    window.sessionStorage.removeItem('osmu.auth.tokens')
  })

  await page.goto(`${frontendBaseUrl}/login?mode=developer`)
  await page.getByTestId('login-id-input').fill(developerLoginId)
  await page.getByTestId('login-password-input').fill(developerPassword)
  await page.getByTestId('login-submit-button').click()

  await expect(page).toHaveURL(/\/developer$/)
  await page.getByRole('link', { name: 'Objects' }).click()
  await page.getByTestId('object-key-input').fill('resume.bin')
  await page.getByTestId('object-tags-input').fill('project=osmu')
  await page.getByTestId('object-file-input').setInputFiles({
    name: 'resume.bin',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('resume-fixture'),
  })

  const resumePartSizeBytes = process.env.OSMU_BROWSER_MULTIPART_FIXTURE === 'true' ? 32 : 64 * 1024 * 1024
  const seededKeys = await page.evaluate(({ bucketName, partSizeBytes }) => {
    const input = document.querySelector('[data-testid="object-file-input"]')
    const file = input.files[0]
    const hashString = (value) => {
      let hash = 0
      for (let index = 0; index < value.length; index += 1) {
        hash = ((hash << 5) - hash + value.charCodeAt(index)) | 0
      }
      return Math.abs(hash).toString(36)
    }
    const storageKeyFor = ({ key, tags, fileName, fileSize, fileLastModified, contentType }) => {
      const identity = JSON.stringify({
        bucketName,
        key,
        tags,
        fileName,
        fileSize,
        fileLastModified,
        contentType,
        partSizeBytes,
      })
      return `osmu.multipartUpload.${hashString(identity)}`
    }
    const now = Date.now()
    const matchingStorageKey = storageKeyFor({
      key: 'resume.bin',
      tags: 'project=osmu',
      fileName: file.name,
      fileSize: file.size,
      fileLastModified: file.lastModified,
      contentType: file.type || 'application/octet-stream',
    })
    const expiredStorageKey = 'osmu.multipartUpload.expired-browser-e2e'
    window.sessionStorage.setItem(matchingStorageKey, JSON.stringify({
      uploadId: 'browser-resume-upload',
      bucketName,
      key: 'resume.bin',
      tags: 'project=osmu',
      fileName: file.name,
      fileSize: file.size,
      fileLastModified: file.lastModified,
      contentType: file.type || 'application/octet-stream',
      partSizeBytes,
      completedParts: [{ partNumber: 1, etag: 'etag-1', sizeBytes: file.size }],
      partCount: 3,
      expiresAt: new Date(now + 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(now).toISOString(),
    }))
    window.sessionStorage.setItem(expiredStorageKey, JSON.stringify({
      uploadId: 'browser-expired-upload',
      bucketName,
      key: 'expired.bin',
      tags: '',
      fileName: 'expired.bin',
      fileSize: 4096,
      fileLastModified: 0,
      contentType: 'application/octet-stream',
      partSizeBytes,
      completedParts: [],
      partCount: 2,
      expiresAt: new Date(now - 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(now - 30 * 60 * 1000).toISOString(),
    }))
    return { matchingStorageKey, expiredStorageKey }
  }, { bucketName: developerBucketName, partSizeBytes: resumePartSizeBytes })

  await page.getByTestId('refresh-button').click()
  await expect(page.getByTestId('object-multipart-resume-panel')).toBeVisible()
  await expect(page.getByTestId('object-multipart-resume-row')).toHaveCount(2)

  const matchingRow = page.getByTestId('object-multipart-resume-row').filter({ hasText: 'resume.bin' })
  await expect(matchingRow).toContainText('1 of 3 parts')
  await expect(matchingRow.getByTestId('object-multipart-resume-button')).toBeEnabled()

  const expiredRow = page.getByTestId('object-multipart-resume-row').filter({ hasText: 'expired.bin' })
  await expect(expiredRow).toContainText('Expired')
  await expect(expiredRow.getByTestId('object-multipart-resume-button')).toBeDisabled()
  await expiredRow.getByTestId('object-multipart-resume-delete-button').click()
  await expect(page.getByTestId('confirm-dialog')).toContainText('Multipart resume')
  await page.getByTestId('confirm-submit-button').click()

  await expect(page.getByTestId('status-alert')).toContainText('Multipart resume')
  await expect(page.getByTestId('object-multipart-resume-row').filter({ hasText: 'expired.bin' })).toHaveCount(0)
  await expect(page.getByTestId('object-multipart-resume-row').filter({ hasText: 'resume.bin' })).toHaveCount(1)
  await expect.poll(() => page.evaluate((keys) => ({
    matchingPresent: Boolean(window.sessionStorage.getItem(keys.matchingStorageKey)),
    expiredPresent: Boolean(window.sessionStorage.getItem(keys.expiredStorageKey)),
  }), seededKeys)).toEqual({
    matchingPresent: true,
    expiredPresent: false,
  })
})
