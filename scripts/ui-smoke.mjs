import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'

const port = 4173
const origin = `http://127.0.0.1:${port}`
const server = spawn(process.execPath, [
  'node_modules/vite/bin/vite.js',
  '--host', '127.0.0.1',
  '--port', String(port),
  '--strictPort',
], {
  env: { ...process.env, VITE_TIKORA_DEMO_MODE: 'true' },
  stdio: ['ignore', 'pipe', 'pipe'],
})

let browser
const failures = []
const serverOutput = []
server.stdout?.on('data', (chunk) => serverOutput.push(String(chunk)))
server.stderr?.on('data', (chunk) => serverOutput.push(String(chunk)))
try {
  let ready = false
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (server.exitCode !== null) throw new Error(`Vite exited before becoming ready (code ${server.exitCode}).`)
    try {
      const response = await fetch(origin)
      if (response.ok) { ready = true; break }
    } catch { /* Wait for the local dev server to start. */ }
    await delay(500)
  }
  assert.ok(ready, 'Vite dev server did not become ready within 30 seconds.')

  browser = await chromium.launch({ headless: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', (error) => failures.push('pageerror: ' + error.message))
  page.on('console', (message) => { if (message.type() === 'error') failures.push('console: ' + message.text()) })
  page.on('requestfailed', (request) => {
    const errorText = request.failure()?.errorText ?? 'unknown'
    const requestUrl = new URL(request.url())
    // Playwright reports ERR_ABORTED when navigation or viewport changes cancel in-flight images.
    // External reference-repository PNGs can also be blocked by Chromium's ORB protection.
    // Keep local assets and all non-image request failures fatal; do not mutate reference assets.
    const blockedExternalReferenceImage =
      errorText === 'net::ERR_BLOCKED_BY_ORB' &&
      request.resourceType() === 'image' &&
      requestUrl.hostname === 'raw.githubusercontent.com' &&
      requestUrl.pathname.startsWith('/ravaunrichards/Tikora-UI-UX-References/')
    if (errorText !== 'net::ERR_ABORTED' && !blockedExternalReferenceImage) {
      failures.push('request failed: ' + request.url() + ' · ' + errorText)
    }
  })
  page.on('response', async (response) => {
    if (response.status() >= 400) {
      const body = await response.text().catch(() => '')
      failures.push('HTTP ' + response.status() + ' ' + response.url() + ' · ' + body.slice(0, 5000))
    }
  })
  await page.goto(origin, { waitUntil: 'domcontentloaded' })
  try {
    await page.locator('.app-frame').waitFor({ state: 'visible', timeout: 15000 })
  } catch (error) {
    const html = await page.locator('body').innerText().catch(() => '')
    throw new Error((error instanceof Error ? error.message : 'App shell did not render.') + '\\nVite server output: ' + serverOutput.join('').slice(-12000) + '\\nBrowser diagnostics: ' + failures.join(' | ') + '\\nVisible page text: ' + html.slice(0, 1200))
  }

  for (const width of [320, 360, 375, 390, 430, 600, 768, 900, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    const dimensions = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
      offenders: [...document.querySelectorAll('body *')].map((element) => {
        const rect = element.getBoundingClientRect()
        return { tag: element.tagName.toLowerCase(), id: element.id, className: typeof element.className === 'string' ? element.className : '', left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), scrollWidth: element.scrollWidth, clientWidth: element.clientWidth, text: (element.textContent || '').trim().slice(0, 70) }
      }).filter((element) => element.right > window.innerWidth + 1 || element.left < -1).sort((a, b) => b.right - a.right).slice(0, 12),
    }))
    if (dimensions.document > dimensions.viewport + 2 || dimensions.body > dimensions.viewport + 2) console.log('Overflow diagnostics at ' + width + 'px: ' + JSON.stringify(dimensions.offenders))
    assert.ok(
      dimensions.document <= dimensions.viewport + 2 && dimensions.body <= dimensions.viewport + 2,
      `Horizontal overflow at ${width}px: document=${dimensions.document}px, body=${dimensions.body}px.`,
    )
  }

  const categoryForDestination = {
    Friends: 'Discover & Community',
    Rankings: 'Discover & Community',
    'Send gifts': 'Live & Entertainment',
    Messages: 'Communication',
    Activity: 'Communication',
    Profile: 'Personalization & Account',
  }
  async function findSidebarDestination(label) {
    const direct = page.locator('.sidebar-nav .nav-item').filter({ hasText: label }).first()
    if (await direct.count()) return direct
    const categoryName = categoryForDestination[label]
    assert.ok(categoryName, 'No sidebar category was mapped for ' + label)
    const trigger = page.locator('.sidebar-nav .menu-accordion-trigger').filter({ hasText: categoryName }).first()
    await trigger.waitFor({ state: 'visible' })
    if (await trigger.getAttribute('aria-expanded') !== 'true') await trigger.click()
    return page.locator('.sidebar-nav .menu-destination').filter({ hasText: label }).first()
  }

  await page.setViewportSize({ width: 1440, height: 900 })
  const communityTrigger = page.locator('.sidebar-nav .menu-accordion-trigger').filter({ hasText: 'Discover & Community' }).first()
  await communityTrigger.waitFor({ state: 'visible' })
  if (await communityTrigger.getAttribute('aria-expanded') === 'true') await communityTrigger.click()
  assert.equal(await communityTrigger.getAttribute('aria-expanded'), 'false', 'Navigation categories must collapse on demand.')
  await communityTrigger.click()
  assert.equal(await communityTrigger.getAttribute('aria-expanded'), 'true', 'Navigation categories must expand on demand.')

  for (const label of ['Home', 'For You', 'Friends', 'Rankings', 'Send gifts', 'Messages', 'Activity', 'Profile', 'All Features']) {
    const item = await findSidebarDestination(label)
    await item.waitFor({ state: 'visible' })
    await item.click()
    assert.ok((await item.getAttribute('class'))?.includes('active'), 'Desktop navigation did not activate "' + label + '".')
    await page.locator('.main-content').waitFor({ state: 'visible' })
  }

  await page.setViewportSize({ width: 390, height: 844 })
  const mobileSidebar = page.locator('.sidebar')
  await mobileSidebar.waitFor({ state: 'visible' })
  const mobileNav = page.locator('nav.mobile-nav')
  assert.equal(await mobileNav.isVisible(), false, 'The compact bottom navigation must stay hidden while the vertical sidebar is used on mobile.')
  for (const label of ['Home', 'For You', 'Friends', 'Messages', 'Profile', 'All Features']) {
    const item = await findSidebarDestination(label)
    await item.waitFor({ state: 'visible' })
    const labelStyle = await item.evaluate((container, expectedLabel) => {
      const candidates = [...container.querySelectorAll('*')]
      const labelElement = candidates.find((element) =>
        element.children.length === 0 && element.textContent.trim() === expectedLabel
      ) ?? container
      return {
        writingMode: getComputedStyle(labelElement).writingMode,
        textOrientation: getComputedStyle(labelElement).textOrientation,
        flexDirection: getComputedStyle(container).flexDirection,
        whiteSpace: getComputedStyle(labelElement).whiteSpace,
      }
    }, label)
    assert.equal(labelStyle.writingMode, 'horizontal-tb', 'Mobile label "' + label + '" must use horizontal writing.')
    assert.equal(labelStyle.flexDirection, 'row', 'Mobile item "' + label + '" must keep its icon and label side by side.')
    assert.equal(labelStyle.whiteSpace, 'nowrap', 'Mobile label "' + label + '" must remain on one horizontal line.')
    await item.click()
    assert.ok((await item.getAttribute('class'))?.includes('active'), 'Mobile sidebar did not activate "' + label + '".')
  }

  for (const theme of ['dark', 'light', 'amoled']) {
    await page.evaluate((value) => {
      localStorage.setItem('tikora.wallpaper-home.v1', JSON.stringify({
        wallpaperId: 'aurora', customImage: '', theme: value, layout: 'comfortable',
      }))
    }, theme)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.locator('.app-frame').waitFor({ state: 'visible' })
    await page.waitForFunction((value) => document.documentElement.dataset.tikoraTheme === value, theme)
    const applied = await page.locator('html').getAttribute('data-tikora-theme')
    assert.equal(applied, theme, `Saved ${theme} appearance was not applied on reload.`)
  }

  assert.deepEqual(failures, [], `Uncaught browser errors: ${failures.join('; ')}`)
  console.log('PASS responsive UI smoke: 11 viewport widths, 9 desktop navigation destinations, 6 mobile sidebar destinations, persisted Dark/Light/AMOLED appearance and no uncaught browser errors.')
} finally {
  if (browser) await browser.close()
  server.kill('SIGTERM')
}
