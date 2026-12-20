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

test('org admin can open scoped admin page without global operation panels', async ({ page }) => {
  await installDeveloperApiMocks(page, {
    user: {
      id: 2102,
      loginId: 'org-admin-browser',
      name: 'Org Admin Browser',
      role: 'ORG_ADMIN',
      organizationId: 3001,
    },
  })
  await page.addInitScript(() => {
    window.localStorage.removeItem('osmu.dashboard.widgets.v1')
    window.localStorage.removeItem('osmu.auth.tokens')
    window.localStorage.removeItem('osmu.login.rememberedId')
    window.sessionStorage.removeItem('osmu.auth.tokens')
  })

  await page.goto(`${frontendBaseUrl}/login?mode=admin`)
  await page.getByTestId('login-id-input').fill('org-admin-browser')
  await page.getByTestId('login-password-input').fill(adminPassword)
  await page.getByTestId('login-submit-button').click()

  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByTestId('admin-role-empty-state')).toBeVisible()
  await expect(page.getByTestId('admin-role-restricted-panel-list')).toContainText('Share policy / analytics')
  await expect(page.getByTestId('admin-role-restricted-panel-list')).toContainText('Quota, lifecycle, retention')
  await expect(page.getByTestId('admin-role-restricted-panel-list')).toContainText('Storage expansion and runner controls')
  await expect(page.getByRole('link', { name: 'Admin' })).toBeVisible()
  await expect(page.getByTestId('admin-approval-workflow-panel')).toHaveCount(0)
  await expect(page.getByTestId('admin-security-audit-policy-panel')).toHaveCount(0)
  await expect(page.getByTestId('object-share-policy-panel')).toHaveCount(0)
  await expect(page.getByTestId('object-share-analytics-panel')).toHaveCount(0)
  await expect(page.getByTestId('quota-policy-panel')).toHaveCount(0)
  await expect(page.locator('.lifecycle-rules')).toHaveCount(0)
  await expect(page.getByTestId('storage-expansion-panel')).toHaveCount(0)
  await expect(page.getByTestId('admin-storage-profile-panel')).toHaveCount(0)
  await selectWorkspaceTab(page, 'access')
  await expect(page.locator('#admin-access-keys')).toBeVisible()
})

test('admin action failures show remediation guidance', async ({ page }) => {
  await installDeveloperApiMocks(page, {
    user: {
      id: 2101,
      loginId: 'admin-remediation-browser',
      name: 'Admin Remediation Browser',
      role: 'ADMIN',
    },
    adminActionFailures: [
      {
        status: 401,
        code: 'AUTHENTICATION_REQUIRED',
        requestId: 'remediation-401',
        message: 'admin session expired',
      },
      {
        status: 403,
        code: 'AUTHORIZATION_FAILED',
        requestId: 'remediation-403',
        message: 'admin scope denied',
      },
      {
        status: 400,
        code: 'VALIDATION_ERROR',
        requestId: 'remediation-400',
        message: 'invalid admin request',
      },
      {
        status: 404,
        code: 'NOT_FOUND',
        requestId: 'remediation-404',
        message: 'target missing',
      },
      {
        status: 409,
        code: 'STATE_CONFLICT',
        requestId: 'remediation-409',
        message: 'state conflict',
      },
    ],
  })
  await page.addInitScript(() => {
    window.localStorage.removeItem('osmu.dashboard.widgets.v1')
    window.localStorage.removeItem('osmu.auth.tokens')
    window.localStorage.removeItem('osmu.login.rememberedId')
    window.sessionStorage.removeItem('osmu.auth.tokens')
  })

  await page.goto(`${frontendBaseUrl}/login?mode=admin`)
  await page.getByTestId('login-id-input').fill('admin-remediation-browser')
  await page.getByTestId('login-password-input').fill(adminPassword)
  await page.getByTestId('login-submit-button').click()
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByTestId('storage-expansion-panel')).toBeVisible()
  await expect(page.getByTestId('storage-expansion-list')).toContainText('증설 요청 없음')
  await expect(page.getByTestId('storage-expansion-create-button')).toBeEnabled()

  const submitStorageExpansionRequest = async () => {
    await page.getByTestId('storage-expansion-form').evaluate((form) => form.requestSubmit())
  }

  const expectRemediation = async ({ code, status, requestId, hasPrimary = true }) => {
    await expect.poll(() => page.evaluate(() => ({
      error: document.querySelector('[data-testid="error-alert"]')?.textContent || '',
      panel: document.querySelector('[data-testid="admin-action-remediation-panel"]')?.textContent || '',
      code: document.querySelector('[data-testid="admin-action-remediation-code"]')?.textContent || '',
      hasDetail: Boolean(document.querySelector('[data-testid="admin-action-remediation-detail"]')),
      stepCount: document.querySelectorAll('[data-testid="admin-action-remediation-steps"] li').length,
      primaryCount: document.querySelectorAll('[data-testid="admin-action-remediation-primary"]').length,
    })), { timeout: 5000, intervals: [50, 100, 250] }).toEqual(expect.objectContaining({
      error: expect.stringContaining(`Request ID ${requestId}`),
      panel: expect.any(String),
      code: `${code} / HTTP ${status}`,
      hasDetail: true,
      stepCount: 3,
      primaryCount: hasPrimary ? 1 : 0,
    }))
  }

  await submitStorageExpansionRequest()
  await expectRemediation({ code: 'AUTHENTICATION_REQUIRED', status: 401, requestId: 'remediation-401' })

  await submitStorageExpansionRequest()
  await expectRemediation({ code: 'AUTHORIZATION_FAILED', status: 403, requestId: 'remediation-403' })

  await submitStorageExpansionRequest()
  await expectRemediation({ code: 'VALIDATION_ERROR', status: 400, requestId: 'remediation-400', hasPrimary: false })

  await submitStorageExpansionRequest()
  await expectRemediation({ code: 'NOT_FOUND', status: 404, requestId: 'remediation-404' })

  await submitStorageExpansionRequest()
  await expectRemediation({ code: 'STATE_CONFLICT', status: 409, requestId: 'remediation-409' })
})

test('admin dashboard shows operations readiness convergence handoff', async ({ page }) => {
  test.skip(!expectOperationsConvergence, 'operations convergence fixture is not enabled for this E2E target')

  await page.addInitScript(() => {
    window.localStorage.removeItem('osmu.dashboard.widgets.v1')
    window.localStorage.removeItem('osmu.auth.tokens')
    window.localStorage.removeItem('osmu.login.rememberedId')
    window.sessionStorage.removeItem('osmu.auth.tokens')
  })

  await page.goto(`${frontendBaseUrl}/login?mode=admin`)
  await expect(page.getByTestId('login-form')).toBeVisible()
  await page.getByTestId('login-id-input').fill(adminLoginId)
  await page.getByTestId('login-password-input').fill(adminPassword)
  await page.getByTestId('login-submit-button').click()
  await expect(page.getByTestId('logout-button')).toBeVisible()

  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByTestId('readiness-convergence-item-summary')).toContainText('action-required')
  await expect(page.getByTestId('readiness-convergence-summary')).toContainText('dispatch-ready-subset-browser')
  await expect(page.getByTestId('readiness-convergence-summary')).toContainText('2 of 8 stages ready')
  await expect(page.getByTestId('readiness-convergence-summary')).toContainText('sync not-ready')
  await expect(page.getByTestId('readiness-convergence-summary')).toContainText('source action-required')
  await expect(page.getByTestId('readiness-convergence-commands')).toContainText('Open browser dispatch for ready subset')
  await expect(page.getByTestId('readiness-convergence-commands')).toContainText('invoke-operations-evidence-plan.ps1')
  await expect(page.getByTestId('readiness-convergence-command-copy-button')).toBeVisible()
  await expect(page.getByTestId('readiness-convergence-command-list-copy-button').first()).toBeVisible()
  await expect(page.getByTestId('readiness-convergence-dispatch-link')).toHaveAttribute('href', /container-security-ci\.yml/)
})

test('admin can complete lightweight storage portal click path', async ({ page }) => {
  const suffix = Date.now().toString(36)
  const bucketName = `e2e-${suffix}`
  const deleteBucketName = `e2e-delete-${suffix}`
  const objectKey = `e2e/hello-${suffix}.txt`

  await page.addInitScript(() => {
    window.localStorage.removeItem('osmu.dashboard.widgets.v1')
    window.localStorage.removeItem('osmu.auth.tokens')
    window.localStorage.removeItem('osmu.login.rememberedId')
    window.sessionStorage.removeItem('osmu.auth.tokens')
  })
  await page.goto(`${frontendBaseUrl}/login?mode=admin`)

  await expect(page.getByTestId('login-form')).toBeVisible()
  await expect(page.getByTestId('login-mode-admin')).toBeChecked()
  await page.getByTestId('login-id-input').fill(adminLoginId)
  await page.getByTestId('login-password-input').fill(adminPassword)
  await page.getByTestId('login-submit-button').click()

  await expect(page.getByTestId('logout-button')).toBeVisible()
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByTestId('admin-security-audit-policy-panel')).toBeVisible()
  await selectWorkspaceTab(page, 'access')
  await expect(page.locator('#admin-access-keys')).toBeVisible()
  await expectAdminBucketContextReady(page)
  await selectWorkspaceTab(page, 'overview')
  await expect(page.getByTestId('admin-security-audit-policy-panel')).toBeVisible()
  await expect(page.getByTestId('admin-security-policy-metrics')).toBeVisible()
  await expect(page.getByTestId('admin-security-policy-list')).toContainText('Access key hygiene')
  await expect(page.getByTestId('admin-security-policy-list')).toContainText('Share link protection')
  await expect(page.getByTestId('admin-security-policy-list')).toContainText('Audit trail')
  await expect(page.getByTestId('admin-security-policy-row')).toHaveCount(6)
  await page.getByTestId('admin-security-audit-open-audit-link').click()
  await expect(page).toHaveURL(/\/audit$/)
  await expect(page.getByTestId('audit-panel')).toBeVisible()
  await expect(page.getByTestId('audit-filter-form')).toBeVisible()
  await page.getByRole('link', { name: 'Admin' }).click()
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByTestId('admin-security-audit-policy-panel')).toBeVisible()

  await page.getByRole('link', { name: 'Storage' }).click()
  await expect(page.getByTestId('bucket-panel')).toBeVisible()

  await page.getByTestId('bucket-name-input').fill(deleteBucketName)
  await page.getByTestId('bucket-quota-input').fill('1')
  await page.getByTestId('bucket-owner-type-select').selectOption('USER')
  await page.getByTestId('bucket-create-button').click()
  await expect(page.getByTestId('status-alert')).toContainText('버킷 생성 완료')

  const deleteBucketRow = page.getByTestId(`bucket-row-${deleteBucketName}`)
  await expect(deleteBucketRow).toBeVisible()
  await deleteBucketRow.getByTestId('bucket-delete-button').click()
  await expect(page.getByTestId('confirm-dialog')).toContainText(deleteBucketName)
  await page.getByTestId('confirm-cancel-button').click()
  await expect(page.getByTestId('confirm-dialog')).toHaveCount(0)
  await expect(deleteBucketRow).toBeVisible()
  await expect(page.getByTestId('status-alert')).not.toContainText('버킷 삭제 완료')
  await deleteBucketRow.getByTestId('bucket-delete-button').click()
  await expect(page.getByTestId('confirm-dialog')).toContainText(deleteBucketName)
  await page.getByTestId('confirm-submit-button').click()
  await expect(page.getByTestId('confirm-dialog')).toHaveCount(0)
  await expect(page.getByTestId('status-alert')).toContainText('버킷 삭제 완료')
  await expect(deleteBucketRow).toHaveCount(0)

  await page.getByTestId('bucket-name-input').fill(bucketName)
  await page.getByTestId('bucket-quota-input').fill('1')
  await page.getByTestId('bucket-owner-type-select').selectOption('USER')
  await page.getByTestId('bucket-create-button').click()

  const bucketRow = page.getByTestId(`bucket-row-${bucketName}`)
  await expect(bucketRow).toBeVisible()
  await expect(bucketRow.getByTestId('bucket-row-name')).toHaveText(bucketName)
  await expect(bucketRow.getByTestId('bucket-row-usage')).toContainText(/0 B \/ 1(?:\.0)? GB/)
  await expect(bucketRow.getByTestId('bucket-row-object-count')).toHaveText('0')
  await bucketRow.click()
  await expect(page.getByTestId('storage-profile-panel')).toBeVisible()
  await expect(page.getByTestId('storage-profile-select')).toContainText('Performance')
  await page.getByTestId('storage-profile-select').selectOption('PERFORMANCE')
  await page.getByTestId('storage-profile-reason-input').fill('browser storage profile request')
  await page.getByTestId('storage-profile-request-button').click()
  await expect(page.getByTestId('status-alert')).toContainText('Storage profile requested')
  await expect(page.getByTestId('storage-profile-request-row').first()).toContainText(bucketName)
  await expect(page.getByTestId('storage-profile-request-row').first()).toContainText(/Performance|PERFORMANCE/)
  await expect(page.getByTestId('storage-profile-request-status').first()).toContainText('PENDING')
  await page.getByRole('link', { name: 'Admin' }).click()
  await expect(page.getByTestId('admin-approval-workflow-panel')).toBeVisible()
  await expect(page.getByTestId('admin-approval-workflow-metrics')).toContainText('Profiles')
  const approvalWorkflowProfileItem = page.getByTestId('admin-approval-workflow-list').locator('li').filter({ hasText: bucketName }).first()
  await expect(approvalWorkflowProfileItem).toContainText('Storage profile')
  await expect(approvalWorkflowProfileItem).toContainText('PENDING')
  await expect(approvalWorkflowProfileItem.getByTestId('admin-approval-profile-approve-button')).toBeVisible()
  await expect(approvalWorkflowProfileItem.getByTestId('admin-approval-profile-reject-button')).toBeVisible()
  await selectWorkspaceTab(page, 'storage')
  await expect(page.getByTestId('admin-storage-profile-panel')).toBeVisible()
  const adminProfileRequestRow = page.getByTestId('admin-storage-profile-request-row').filter({ hasText: bucketName }).first()
  await expect(adminProfileRequestRow).toContainText('PENDING')
  await expect(adminProfileRequestRow.getByTestId('admin-storage-profile-approve-button')).toBeVisible()
  await page.getByTestId('storage-profile-admin-note-input').fill('browser profile approval')
  await selectWorkspaceTab(page, 'overview')
  await approvalWorkflowProfileItem.getByTestId('admin-approval-profile-approve-button').click()
  await expect(page.getByTestId('status-alert')).toContainText('Storage profile request APPROVED')
  await expect(approvalWorkflowProfileItem).toContainText('APPROVED')
  await expect(approvalWorkflowProfileItem.getByTestId('admin-approval-profile-apply-button')).toBeVisible()
  await selectWorkspaceTab(page, 'storage')
  await page.getByTestId('storage-layout-code-select').selectOption('RAID0')
  await page.getByTestId('storage-layout-storage-class-input').fill('osmu-storage')
  await page.getByTestId('storage-layout-server-count-input').fill('2')
  await page.getByTestId('storage-layout-volumes-per-server-input').fill('1')
  await page.getByTestId('storage-layout-volume-size-input').fill('256')
  await page.getByTestId('storage-layout-reason-input').fill('browser profile apply layout')
  await page.getByTestId('storage-layout-create-button').click()
  await expect(page.getByTestId('status-alert')).toContainText('Storage layout plan created')
  const raid0LayoutRow = page.getByTestId('storage-layout-plan-list').locator('li').filter({ hasText: 'RAID 0-like' }).first()
  await raid0LayoutRow.getByTestId('storage-layout-simulate-button').click()
  await raid0LayoutRow.getByTestId('storage-layout-approve-button').click()
  await expect(raid0LayoutRow).toContainText('APPROVED')
  await expect(adminProfileRequestRow.getByTestId('admin-storage-profile-request-status')).toContainText('APPROVED')
  await expect(adminProfileRequestRow.getByTestId('admin-storage-profile-apply-button')).toBeVisible()
  await adminProfileRequestRow.getByTestId('admin-storage-profile-layout-select').selectOption({ index: 1 })
  await selectWorkspaceTab(page, 'overview')
  await approvalWorkflowProfileItem.getByTestId('admin-approval-profile-apply-button').click()
  await expect(page.getByTestId('status-alert')).toContainText('Storage profile applied')
  await selectWorkspaceTab(page, 'storage')
  await page.getByTestId('storage-profile-status-filter').selectOption('ALL')
  await expect(adminProfileRequestRow.getByTestId('admin-storage-profile-request-status')).toContainText('APPLIED')
  await page.getByTestId('storage-profile-status-filter').selectOption('OPEN')

  const expansionReason = `browser expansion workflow ${suffix}`
  await page.getByTestId('storage-expansion-capacity-input').fill('2')
  await page.getByTestId('storage-expansion-server-count-input').fill('4')
  await page.getByTestId('storage-expansion-volumes-input').fill('1')
  await page.getByTestId('storage-expansion-reason-input').fill(expansionReason)
  await page.getByTestId('storage-expansion-create-button').click()
  await expect(page.getByTestId('status-alert')).toContainText('Storage expansion request created')
  const expansionRow = page.getByTestId('storage-expansion-list').locator('li').filter({ hasText: expansionReason }).first()
  await expect(expansionRow).toContainText('PLANNED')
  const expansionPoolName = (await expansionRow.locator('b').first().innerText()).split(' / ')[0]
  await selectWorkspaceTab(page, 'overview')
  const approvalWorkflowExpansionItem = page.getByTestId('admin-approval-workflow-list').locator('li').filter({ hasText: expansionPoolName }).first()
  await expect(approvalWorkflowExpansionItem).toContainText('Storage expansion')
  await expect(approvalWorkflowExpansionItem).toContainText('PLANNED')
  await approvalWorkflowExpansionItem.getByTestId('admin-approval-expansion-approve-button').click()
  await expect(page.getByTestId('status-alert')).toContainText('Storage expansion status updated')
  await expect(approvalWorkflowExpansionItem).toContainText('APPROVED')
  await expect(approvalWorkflowExpansionItem.getByTestId('admin-approval-expansion-plan-button')).toBeVisible()
  await expect(approvalWorkflowExpansionItem.getByTestId('admin-approval-expansion-reject-button')).toBeVisible()
  await approvalWorkflowExpansionItem.getByTestId('admin-approval-expansion-plan-button').click()
  await expect(page.getByTestId('status-alert')).toContainText('Storage expansion dry-run ready')
  await expect(page.getByTestId('storage-expansion-execution-plan-panel')).toContainText(expansionPoolName)
  await page.getByTestId('storage-expansion-apply-evidence-input').fill('browser expansion workflow evidence')
  await selectWorkspaceTab(page, 'overview')
  await approvalWorkflowExpansionItem.getByTestId('admin-approval-expansion-apply-button').click()
  await expect(page.getByTestId('status-alert')).toContainText('Storage expansion status updated')
  await expect(expansionRow).toContainText('APPLIED')

  await page.getByRole('link', { name: 'Objects' }).click()
  await expect(page.getByTestId('object-panel')).toContainText(bucketName)

  await Promise.all([
    page.waitForResponse((response) => response.request().method() === 'GET' && response.url().includes('/lifecycle')),
    page.getByRole('link', { name: 'Admin' }).click(),
  ])
  await selectWorkspaceTab(page, 'access')
  await expect(page.getByTestId('bucket-lifecycle-panel')).toBeVisible()
  await expect(page.getByTestId('bucket-lifecycle-load-button')).toBeVisible()
  await expect(page.getByTestId('bucket-lifecycle-save-button')).toBeVisible()
  await expect(page.getByTestId('bucket-lifecycle-delete-button')).toBeVisible()
  await expect(page.getByTestId('bucket-lifecycle-textarea')).toBeVisible()
  const lifecycleXml = [
    '<LifecycleConfiguration>',
    '  <Rule>',
    '    <ID>Browser lifecycle</ID>',
    '    <Status>Enabled</Status>',
    '    <Filter><Prefix>e2e/raw/</Prefix></Filter>',
    '    <Expiration><Days>7</Days></Expiration>',
    '  </Rule>',
    '</LifecycleConfiguration>',
  ].join('\n')
  await page.getByTestId('bucket-lifecycle-textarea').fill(lifecycleXml)
  await page.getByTestId('bucket-lifecycle-save-button').click()
  await expect(page.getByTestId('status-alert')).toContainText('bucket lifecycle')
  await expect(page.getByTestId('bucket-lifecycle-rule-count')).toContainText('1 rules')
  await expect(page.getByTestId('bucket-lifecycle-saved-count')).toContainText('saved 1 rules')
  await page.getByTestId('bucket-lifecycle-textarea').fill('')
  await page.getByTestId('bucket-lifecycle-load-button').click()
  await expect(page.getByTestId('bucket-lifecycle-textarea')).toHaveValue(/Browser lifecycle/)
  await expect(page.getByTestId('bucket-lifecycle-textarea')).toHaveValue(/e2e\/raw\//)
  await page.getByTestId('bucket-lifecycle-delete-button').click()
  await expect(page.getByTestId('confirm-dialog')).toContainText('Bucket lifecycle')
  await page.getByTestId('confirm-submit-button').click()
  await expect(page.getByTestId('status-alert')).toContainText('bucket lifecycle')
  await expect(page.getByTestId('bucket-lifecycle-textarea')).toHaveValue('')
  await expect(page.getByTestId('bucket-lifecycle-rule-count')).toContainText('0 rules')
  await expect(page.getByTestId('bucket-tags-panel')).toBeVisible()
  await expect(page.getByTestId('bucket-tags-load-button')).toBeVisible()
  await expect(page.getByTestId('bucket-tags-save-button')).toBeVisible()
  await expect(page.getByTestId('bucket-tags-delete-button')).toBeVisible()
  await expect(page.getByTestId('bucket-tags-input')).toBeVisible()
  await page.getByTestId('bucket-tags-input').fill('project=osmu,stage=e2e')
  await page.getByTestId('bucket-tags-save-button').click()
  await expect(page.getByTestId('status-alert')).toContainText('bucket tags 저장 완료')
  await expect(page.getByTestId('bucket-tags-count')).toContainText('2 tags')
  await page.getByTestId('bucket-tags-input').fill('')
  await page.getByTestId('bucket-tags-load-button').click()
  await expect(page.getByTestId('bucket-tags-input')).toHaveValue(/project=osmu/)
  await expect(page.getByTestId('bucket-tags-input')).toHaveValue(/stage=e2e/)
  await page.getByTestId('bucket-tags-delete-button').click()
  await expect(page.getByTestId('confirm-dialog')).toContainText('Bucket tags')
  await page.getByTestId('confirm-submit-button').click()
  await expect(page.getByTestId('status-alert')).toContainText('bucket tags 삭제 완료')
  await expect(page.getByTestId('bucket-tags-input')).toHaveValue('')

  await page.getByRole('link', { name: 'Objects' }).click()
  await expect(page.getByTestId('object-prefix-breadcrumb')).toBeVisible()
  await expect(page.getByTestId('object-prefix-breadcrumb-button').first()).toBeVisible()
  await page.getByTestId('object-key-input').fill(objectKey)
  await page.getByTestId('object-tags-input').fill('project=osmu,stage=e2e')
  await page.getByTestId('object-file-input').setInputFiles({
    name: 'hello.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('hello from browser e2e'),
  })
  await expect(page.getByTestId('object-upload-button')).toBeEnabled()
  await page.getByTestId('object-upload-button').click()

  await page.getByTestId('object-list-limit-select').selectOption('50')
  await expect(page.getByTestId('object-list-limit-select')).toHaveValue('50')
  await expect(page.getByTestId('object-prefix-row').first()).toContainText('e2e')
  await page.getByTestId('object-prefix-open-button').first().click()
  await expect(page.getByTestId('object-prefix-input')).toHaveValue('e2e/')
  await expect(page.getByTestId('object-prefix-breadcrumb-button').filter({ hasText: 'e2e' })).toBeVisible()
  await page.getByTestId('object-prefix-breadcrumb-button').filter({ hasText: '/' }).click()
  await expect(page.getByTestId('object-prefix-input')).toHaveValue('')
  await page.getByTestId('object-prefix-open-button').first().click()
  await expect(page.getByTestId('object-prefix-input')).toHaveValue('e2e/')

  await page.getByTestId('object-search-input').fill('hello')
  await page.getByTestId('object-search-button').click()
  await expect(page.getByTestId('object-table')).toContainText(objectKey)
  await expect(page.getByTestId('object-key-match').first()).toContainText(/hello/i)
  await expect(page.getByTestId('object-tag-edit-button').first()).toBeVisible()

  await page.getByTestId('object-tag-filter-input').fill('project=osmu')
  await page.getByTestId('object-search-button').click()
  await expect(page.getByTestId('object-table')).toContainText(objectKey)
  await expect(page.getByTestId('object-table')).toContainText('project=osmu')

  await page.getByTestId('object-tag-edit-button').first().click()
  await expect(page.getByTestId('object-tag-key-input')).toHaveValue(objectKey)
  await expect(page.getByTestId('object-tag-value-input')).toHaveValue(/project=osmu/)
  await page.getByTestId('object-tag-value-input').fill('project=archive,stage=curated')
  await page.getByTestId('object-tag-save-button').click()
  await page.getByTestId('object-tag-filter-input').fill('project=archive')
  await page.getByTestId('object-search-button').click()
  await expect(page.getByTestId('object-table')).toContainText(objectKey)
  await expect(page.getByTestId('object-table')).toContainText('project=archive')
  await expect(page.getByTestId('object-table')).toContainText('stage=curated')

  await page.getByTestId('object-detail-button').first().click()
  await expect(page.getByTestId('object-detail-panel')).toContainText(objectKey)
  await expect(page.getByTestId('object-detail-panel')).toContainText('project=archive')
  await expect(page.getByTestId('object-detail-panel')).toContainText('stage=curated')
  await expect(page.getByTestId('object-metadata-row-state').first()).toContainText(/Synced|Drift|Missing/)

  await page.getByTestId('object-tag-edit-button').first().click()
  await page.getByTestId('object-tag-value-input').fill('bad key=value')
  await page.getByTestId('object-tag-save-button').click()
  await expect(page.getByTestId('error-alert')).toContainText('Tag keys can contain')
  await expect(page.getByTestId('object-table')).toContainText('stage=curated')

  await page.getByRole('link', { name: 'Audit' }).click()
  await page.getByTestId('audit-result-select').selectOption('SUCCESS')
  await page.getByTestId('audit-limit-input').fill('5')
  await page.getByTestId('audit-search-button').click()
  await expect(page.getByTestId('audit-list')).toContainText(/BUCKET|OBJECT|LOGIN/)
  await expect(page.getByTestId('audit-entry').first()).toContainText('SUCCESS')
  await expect(page.getByTestId('audit-entry')).toHaveCount(5)
  const auditNextButton = page.getByTestId('audit-next-button')
  await expect(auditNextButton).toBeEnabled()
  await auditNextButton.click()
  await expect(page.getByTestId('audit-entry').nth(5)).toContainText('SUCCESS')
  const auditDownloadPromise = page.waitForEvent('download')
  await page.getByTestId('audit-export-button').click()
  const auditDownload = await auditDownloadPromise
  expect(auditDownload.suggestedFilename()).toBe('osmu-audit.csv')
  await page.getByTestId('audit-reset-button').click()
  await expect(page.getByTestId('audit-result-select')).toHaveValue('')
  await expect(page.getByTestId('audit-limit-input')).toHaveValue('50')
})
