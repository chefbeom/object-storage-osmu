import { expect, test } from '@playwright/test'
import { adminLoginId, adminPassword, frontendBaseUrl } from './helpers/demoContext.js'

test('bucket directory visualization navigates tree, treemap, distribution, and opens objects view', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${frontendBaseUrl}/login?mode=admin`)
  await page.getByTestId('login-id-input').fill(adminLoginId)
  await page.getByTestId('login-password-input').fill(adminPassword)
  await page.getByTestId('login-submit-button').click()
  await expect(page.getByTestId('logout-button')).toBeVisible()

  await page.getByRole('link', { name: 'Storage' }).click()
  await expect(page).toHaveURL(/\/storage$/)
  const visualizer = page.getByTestId('bucket-directory-visualizer')
  await expect(visualizer).toBeVisible()
  await expect(page.getByTestId('directory-tree-node').filter({ hasText: 'videos/' })).toBeVisible()
  await expect(page.getByTestId('directory-tree-node').filter({ hasText: 'raw/' })).toBeVisible()

  await page.locator('[data-testid="directory-tree-node"][data-prefix="videos/raw/"]').click()
  await expect(page.getByTestId('directory-inspector-panel')).toContainText('videos/raw/')
  await expect(page.getByTestId('directory-inspector-panel')).toContainText('sample-video-manifest.txt')

  await page.getByTestId('directory-viz-mode-treemap').click()
  await expect(page.getByTestId('directory-treemap-grid')).toBeVisible()
  await expect(page.getByTestId('directory-treemap-tile').first()).toContainText('videos/')

  await page.getByTestId('directory-viz-mode-distribution').click()
  await expect(page.getByTestId('directory-distribution-panel')).toBeVisible()
  await expect(page.getByTestId('directory-distribution-panel')).toContainText('문서 · 텍스트')
  await expect(page.getByTestId('directory-distribution-panel')).toContainText('videos/raw/')

  await page.getByTestId('directory-viz-mode-tree').click()
  await page.locator('[data-testid="directory-tree-node"][data-prefix="videos/raw/"]').click()
  await page.getByTestId('directory-open-objects-button').click()

  await expect(page).toHaveURL(/\/objects$/)
  await expect(page.getByTestId('object-table')).toContainText('sample-video-manifest.txt')

  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(200)
  const objectsOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(objectsOverflow).toBeLessThanOrEqual(1)

  await page.getByRole('link', { name: 'Storage' }).click()
  await expect(page.getByTestId('bucket-directory-visualizer')).toBeVisible()
  await page.waitForTimeout(200)
  const storageOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(storageOverflow).toBeLessThanOrEqual(1)
})
