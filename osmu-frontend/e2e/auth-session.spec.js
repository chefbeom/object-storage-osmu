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

test('stale saved session returns to login redirect', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('osmu.auth.tokens', JSON.stringify({
      accessToken: 'stale-access',
      refreshToken: 'stale-refresh',
    }))
    window.sessionStorage.removeItem('osmu.auth.tokens')
  })

  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/users/me')) {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({
          error: {
            code: 'AUTHENTICATION_REQUIRED',
            message: 'session expired',
          },
        }),
      })
      return
    }

    if (url.pathname.endsWith('/auth/refresh') || url.pathname.endsWith('/dashboard/layout/widgets')) {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({
          error: {
            code: 'AUTHENTICATION_REQUIRED',
            message: 'session expired',
          },
        }),
      })
      return
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [],
        items: [],
      }),
    })
  })

  await page.goto(`${frontendBaseUrl}/dashboard`)

  await expect(page).toHaveURL(/\/login\?/)
  await expect(page.getByTestId('login-form')).toBeVisible()
  await expect(page).toHaveURL(/redirect=(%2F|\/)dashboard/)
})

test('stored developer session opens developer console without login', async ({ page }) => {
  const apiRequests = []
  await installDeveloperApiMocks(page, { apiRequests })
  await page.addInitScript(() => {
    window.localStorage.removeItem('osmu.dashboard.widgets.v1')
    window.localStorage.setItem('osmu.auth.tokens', JSON.stringify({
      accessToken: 'developer-stored-access',
      refreshToken: 'developer-stored-refresh',
    }))
    window.sessionStorage.removeItem('osmu.auth.tokens')
  })

  await page.goto(`${frontendBaseUrl}/developer`)

  await expect(page.getByTestId('login-form')).toHaveCount(0)
  await expect(page).toHaveURL(/\/developer$/)
  await expect(page.getByTestId('developer-page')).toBeVisible()
  await expect(page.getByTestId('developer-s3-endpoint')).toContainText('/api/s3')
  await selectWorkspaceTab(page, 'examples')
  await expect(page.getByTestId('developer-client-aws-cli')).toContainText(`s3://${developerBucketName}`)

  expect(apiRequests).toEqual(expect.arrayContaining([
    { method: 'GET', path: '/buckets' },
    { method: 'GET', path: '/access-keys' },
    { method: 'GET', path: '/developer/s3-client-config' },
  ]))
  const unrelatedRequests = apiRequests.filter(({ method, path }) => method === 'GET' && (
    path.startsWith('/admin/')
    || path.startsWith('/dashboard/layout')
    || ['/users', '/organizations', '/organization-usage', '/teams'].includes(path)
    || path.startsWith('/buckets/' + developerBucketName + '/')
  ))
  expect(unrelatedRequests).toEqual([])
})

test('developer login lands on S3 API console with access key controls', async ({ page }) => {
  await installDeveloperApiMocks(page)
  await page.addInitScript(() => {
    window.localStorage.removeItem('osmu.dashboard.widgets.v1')
    window.localStorage.removeItem('osmu.auth.tokens')
    window.localStorage.removeItem('osmu.login.rememberedId')
    window.sessionStorage.removeItem('osmu.auth.tokens')
  })

  await page.goto(`${frontendBaseUrl}/login?mode=developer`)

  await expect(page.getByTestId('login-form')).toBeVisible()
  await expect(page.getByTestId('login-mode-developer')).toBeChecked()
  await expect(page.getByTestId('login-submit-button')).toContainText('개발자 콘솔로 로그인')
  await page.getByTestId('login-id-input').fill(developerLoginId)
  await page.getByTestId('login-password-input').fill(developerPassword)
  await page.getByTestId('login-submit-button').click()

  await expect(page).toHaveURL(/\/developer$/)
  await expect(page.getByTestId('developer-page')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Developer' })).toBeVisible()
  await expect(page.getByTestId('developer-s3-endpoint-panel')).toContainText('API 접속 정보')
  await expect(page.getByTestId('developer-s3-endpoint')).toContainText('/api/s3')
  await expect(page.getByTestId('developer-s3-signature')).toContainText('AWS4-HMAC-SHA256')
  await selectWorkspaceTab(page, 'examples')
  await expect(page.getByTestId('developer-client-snippets-panel')).toContainText('S3 클라이언트 예시')
  await expect(page.getByTestId('developer-client-aws-cli')).toContainText(`s3://${developerBucketName}`)

  await selectWorkspaceTab(page, 'credentials')
  await page.getByTestId('access-key-name-input').fill('developer-browser-key')
  await page.getByTestId('access-key-bucket-select').selectOption(developerBucketName)
  await page.getByTestId('access-key-scope-add-button').click()
  await expect(page.getByTestId('access-key-scope-list')).toContainText(developerBucketName)
  await page.getByTestId('access-key-scope-remove-button').click()
  await expect(page.getByTestId('access-key-scope-list')).toHaveCount(0)
  await expect(page.getByTestId('access-key-create-button')).toBeDisabled()
  await page.getByTestId('access-key-scope-add-button').click()
  await expect(page.getByTestId('access-key-scope-list')).toContainText(developerBucketName)
  await page.getByTestId('access-key-create-button').click()
  await expect(page.getByTestId('access-key-secret-box')).toContainText('developer-e2e-secret')
  await expect(page.getByTestId('status-alert')).toContainText('developer-browser-key Access Key 발급 완료')
  await expect(page.getByTestId('access-key-list')).toContainText('developer-browser-key')
  await expect(page.getByTestId('access-key-list')).toContainText(developerBucketName)
  await page.getByTestId('access-key-delete-button').first().click()
  await expect(page.getByTestId('confirm-dialog')).toContainText('Access Key')
  await page.getByTestId('confirm-cancel-button').click()
  await expect(page.getByTestId('confirm-dialog')).toHaveCount(0)
  await expect(page.getByTestId('access-key-list')).toContainText('ACTIVE')
  await page.getByTestId('access-key-delete-button').first().click()
  await page.getByTestId('confirm-submit-button').click()
  await expect(page.getByTestId('status-alert')).toContainText('비활성화 완료')
  await expect(page.getByTestId('access-key-list')).toContainText('INACTIVE')
})

test('developer refresh failure clears session and redirects from portal click', async ({ page }) => {
  const authRefreshRequests = []
  const unauthorizedPaths = []
  await installDeveloperApiMocks(page, {
    authRefreshFails: true,
    authRefreshRequests,
    unauthorizedPaths,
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
  await expect(page.getByTestId('logout-button')).toBeVisible()
  await expect(page.getByTestId('developer-s3-endpoint')).toContainText('/api/s3')
  unauthorizedPaths.push('/buckets')
  await page.getByTestId('refresh-button').click()

  await expect(page).toHaveURL(/\/login\?/)
  await expect(page).toHaveURL(/reason=session-expired/)
  await expect(page.getByTestId('login-form')).toBeVisible()
  await expect(page.getByTestId('logout-button')).toHaveCount(0)
  expect(authRefreshRequests).toHaveLength(1)
  await expect.poll(() => page.evaluate(() => ({
    local: window.localStorage.getItem('osmu.auth.tokens'),
    session: window.sessionStorage.getItem('osmu.auth.tokens'),
  }))).toEqual({ local: null, session: null })
})

test('developer logout clears stored tokens and returns to login', async ({ page }) => {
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
  await expect(page.getByTestId('developer-page')).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.sessionStorage.getItem('osmu.auth.tokens'))).toContain('developer-e2e-access')

  await page.getByTestId('logout-button').click()

  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByTestId('login-form')).toBeVisible()
  await expect(page.getByTestId('logout-button')).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => ({
    local: window.localStorage.getItem('osmu.auth.tokens'),
    session: window.sessionStorage.getItem('osmu.auth.tokens'),
  }))).toEqual({ local: null, session: null })
})

test('user is redirected away from admin page', async ({ page }) => {
  await installDeveloperApiMocks(page)

  await page.goto(`${frontendBaseUrl}/login?mode=admin`)
  await page.getByTestId('login-id-input').fill(developerLoginId)
  await page.getByTestId('login-password-input').fill(developerPassword)
  await page.getByTestId('login-submit-button').click()
  await expect(page).toHaveURL(/\/developer(?:\?notice=admin-role-required)?$/)
  await expect.poll(() => page.evaluate(() => window.sessionStorage.getItem('osmu.auth.tokens'))).toContain('developer-e2e-access')

  await page.goto(`${frontendBaseUrl}/admin`)
  await expect(page).toHaveURL(/\/quick-start\?notice=admin-role-required$/)
  await expect(page.getByTestId('quick-start-page')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0)
  await expect(page.locator('#admin-access-keys')).toHaveCount(0)
})
