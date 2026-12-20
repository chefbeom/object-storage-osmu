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

test('developer can filter access keys and inspect operational hints', async ({ page }) => {
  await installDeveloperApiMocks(page, {
    accessKeys: buildOperationalAccessKeys(),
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

  await selectWorkspaceTab(page, 'credentials')
  await expect(page.getByTestId('access-key-cleanup-summary')).toContainText('3 selected / 3 cleanup candidates')
  await expect(page.getByTestId('access-key-list')).toContainText('Disable expired')
  await expect(page.getByTestId('access-key-list')).toContainText('Rotate soon')
  await expect(page.getByTestId('access-key-list')).toContainText('Review unused')
  await expect(page.getByTestId('access-key-list')).toContainText('Review stale')
  await expect(page.getByTestId('access-key-list')).toContainText('Recent active usage detected')

  await page.getByTestId('access-key-filter-expired').click()
  await expect(page.getByTestId('access-key-list')).toContainText('expired-browser-key')
  await expect(page.getByTestId('access-key-list')).not.toContainText('healthy-browser-key')

  await page.getByTestId('access-key-filter-expiring').click()
  await expect(page.getByTestId('access-key-list')).toContainText('expiring-browser-key')
  await expect(page.getByTestId('access-key-list')).not.toContainText('expired-browser-key')

  await page.getByTestId('access-key-filter-unused').click()
  await expect(page.getByTestId('access-key-list')).toContainText('unused-browser-key')
  await expect(page.getByTestId('access-key-list')).toContainText('stale-browser-key')
  await expect(page.getByTestId('access-key-list')).not.toContainText('healthy-browser-key')

  await page.getByTestId('access-key-filter-inactive').click()
  await expect(page.getByTestId('access-key-list')).toContainText('inactive-browser-key')
  await expect(page.getByTestId('access-key-list')).not.toContainText('unused-browser-key')
})

test('developer can export and confirm access key bulk cleanup', async ({ page }) => {
  await installDeveloperApiMocks(page, {
    accessKeys: buildOperationalAccessKeys(),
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

  await selectWorkspaceTab(page, 'credentials')
  await expect(page.getByTestId('access-key-cleanup-summary')).toContainText('3 selected / 3 cleanup candidates')
  await expect(page.getByTestId('access-key-cleanup-candidate')).toHaveCount(3)
  await expect(page.getByTestId('access-key-cleanup-preview')).toContainText('expired-browser-key')
  await expect(page.getByTestId('access-key-cleanup-preview')).toContainText('unused-browser-key')
  await expect(page.getByTestId('access-key-cleanup-preview')).toContainText('stale-browser-key')
  await expect(page.getByTestId('access-key-cleanup-preview')).not.toContainText('expiring-browser-key')

  await page
    .getByTestId('access-key-cleanup-candidate')
    .filter({ hasText: 'stale-browser-key' })
    .getByTestId('access-key-cleanup-candidate-checkbox')
    .uncheck()
  await expect(page.getByTestId('access-key-cleanup-summary')).toContainText('2 selected / 3 cleanup candidates')

  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId('access-key-cleanup-export-button').click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/^osmu-access-key-cleanup-\d{4}-\d{2}-\d{2}\.json$/)
  const downloadPath = await download.path()
  expect(downloadPath).toBeTruthy()
  const payload = JSON.parse(await readFile(downloadPath, 'utf8'))
  expect(payload.schemaVersion).toBe('osmu.access-key-cleanup-preview.v1')
  expect(payload.candidateCount).toBe(3)
  expect(payload.selectedCount).toBe(2)
  expect(payload.excludedCount).toBe(1)
  expect(payload.selectedCandidateIds).toEqual([11, 13])
  expect(payload.excludedCandidateIds).toEqual([14])
  expect(JSON.stringify(payload)).not.toContain('developer-e2e-super-secret')

  await page.getByTestId('access-key-cleanup-button').click()
  await expect(page.getByTestId('confirm-dialog')).toContainText('Access Key Bulk Cleanup')
  await page.getByTestId('confirm-submit-button').click()
  await expect(page.getByTestId('status-alert')).toContainText('Access Key')
  await expect(page.getByTestId('access-key-cleanup-summary')).toContainText('0 selected / 1 cleanup candidates')
  await expect(page.getByTestId('access-key-cleanup-button')).toBeDisabled()

  await page.getByTestId('access-key-filter-inactive').click()
  await expect(page.getByTestId('access-key-list')).toContainText('expired-browser-key')
  await expect(page.getByTestId('access-key-list')).toContainText('unused-browser-key')
  await expect(page.getByTestId('access-key-list')).toContainText('inactive-browser-key')
  await expect(page.getByTestId('access-key-list')).not.toContainText('stale-browser-key')
})
