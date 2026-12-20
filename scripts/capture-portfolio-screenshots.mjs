import { existsSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'

const require = createRequire(new URL('../osmu-frontend/package.json', import.meta.url))
const { chromium } = require('@playwright/test')

const baseUrl = process.env.OSMU_FRONTEND_BASE_URL || 'http://localhost:5173'
const loginId = process.env.OSMU_ADMIN_LOGIN_ID || 'admin'
const password = process.env.OSMU_ADMIN_PASSWORD || 'password'
const outputDir = resolve(process.cwd(), 'docs/assets')

function findChromiumExecutable() {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH && existsSync(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH)) {
    return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  }
  const defaultPath = chromium.executablePath()
  if (defaultPath && existsSync(defaultPath)) {
    return defaultPath
  }
  const cacheDir = join(process.env.LOCALAPPDATA || '', 'ms-playwright')
  if (existsSync(cacheDir)) {
    const dirs = readdirSync(cacheDir).filter((name) => name.startsWith('chromium-')).sort().reverse()
    for (const dir of dirs) {
      for (const rel of ['chrome-win64/chrome.exe', 'chrome-win/chrome.exe']) {
        const candidate = join(cacheDir, dir, rel)
        if (existsSync(candidate)) return candidate
      }
    }
  }
  return undefined
}

async function capture() {
  const executablePath = findChromiumExecutable()
  const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) })
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  page.on('pageerror', (err) => console.error('PAGEERROR:', err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error('CONSOLE_ERROR:', msg.text())
  })

  await page.addInitScript(() => {
    window.localStorage.setItem('osmu.ui.locale.v1', 'ko')
    window.localStorage.removeItem('osmu.dashboard.widgets.v1')
  })

  await page.goto(`${baseUrl}/login?mode=admin`, { waitUntil: 'networkidle' })
  await page.getByTestId('login-id-input').fill(loginId)
  await page.getByTestId('login-password-input').fill(password)
  await page.getByTestId('login-submit-button').click()
  try {
    await page.getByTestId('logout-button').waitFor({ state: 'visible', timeout: 10000 })
  } catch (err) {
    console.error('Current URL after login:', page.url())
    console.error('Body snippet:', (await page.locator('body').innerText()).slice(0, 400))
    throw err
  }

  const targets = [
    { path: '/dashboard', readyTestId: 'dashboard-visuals-grid', filename: 'portfolio-dashboard.png' },
    { path: '/quick-start', readyTestId: 'quick-start-page', filename: 'portfolio-quick-start.png' },
    { path: '/admin', readyTestId: 'admin-security-audit-policy-panel', filename: 'portfolio-admin.png' },
    { path: '/developer', readyTestId: 'developer-s3-endpoint-panel', filename: 'portfolio-developer.png' },
  ]

  for (const target of targets) {
    await page.goto(`${baseUrl}${target.path}`, { waitUntil: 'networkidle' })
    await page.getByTestId(target.readyTestId).waitFor({ state: 'visible' })
    await page.waitForTimeout(300)
    await page.screenshot({ path: resolve(outputDir, target.filename), fullPage: false })
    console.log(`Captured ${target.filename}`)
  }

  await browser.close()
}

capture().catch((error) => {
  console.error(error)
  process.exit(1)
})
