// Notification screens: the waiting chip after the third month, the explain sheet, the settings sheet; plus the schedule
// made when the page goes to the background (the test provider keeps it in memory).
// Usage: node tools/screens/notifications.mjs [out folder]   (default shots/notifications); needs no running server.
// THEME=gece shoots under that palette theme. Devices: WIDTHS=360,390 (default). Problems print as lines and the exit code is 1.
import { spawn } from 'node:child_process'
import { assertPortFree } from './server.mjs'
import { expectTheme, useTheme } from './theme.mjs'
import { guardPage, waitForGame, waitForScreen } from './ready.mjs'
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'

const PORT = Number(process.env.SCREENS_PORT ?? 5199)
const OUT = process.argv[2] ?? 'shots/notifications'
const WIDTHS = (process.env.WIDTHS ?? '360,390').split(',').map(Number)
const THEME = process.env.THEME
let failed = false
const check = (ok, message) => { if (!ok) { console.log(`  PROBLEM ${message}`); failed = true } }

const frames = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))

/** Clears what time or the scenario put in the way (notices, event cards, sheets) and waits for a still office. */
async function settle(page) {
  await page.waitForFunction(() => {
    const game = window.GAME
    if (!game?.state) return false
    const dirty = () => { window.__settled = 0; return false }
    if (game.state.payrollNotice) { game.dispatch({ type: 'ACK_PAYROLL_NOTICE' }); return dirty() }
    if (game.state.portfolio?.event) { game.dispatch({ type: 'RESOLVE_EVENT', choice: 'a' }); return dirty() }
    const close = document.querySelector('.sheet-close, .coach-backdrop button')
    if (close) { close.click(); return dirty() }
    if (document.querySelector('.sheet-backdrop, .event-backdrop, .coach-backdrop, .toast')) return dirty()
    window.__settled = (window.__settled ?? 0) + 1
    return window.__settled >= 3
  }, null, { polling: 'raf', timeout: 30000 })
  await page.evaluate(() => document.fonts.ready)
}

const hide = (page, hidden) => page.evaluate((value) => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (value ? 'hidden' : 'visible') })
  document.dispatchEvent(new Event('visibilitychange'))
}, hidden)

await assertPortFree(PORT)

const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe' })
process.on('exit', () => server.kill())
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('vite did not start')), 30000)
  server.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(timer); resolve() } })
})
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))
mkdirSync(OUT, { recursive: true })

for (const width of WIDTHS) {
  const tag = `${width}${THEME ? `-${THEME}` : ''}`
  const context = await browser.newContext({ viewport: { width, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce', timezoneId: 'Europe/Istanbul' })
  const page = guardPage(await context.newPage(), tag)
  page.on('pageerror', (e) => { console.log(`  PAGE ERROR ${e.message}`); failed = true })
  await useTheme(page, THEME)
  // Month 7 of a garage game, the clock running at real speed, with the in-memory test notifications (permission 'prompt').
  await page.goto(`http://localhost:${PORT}/?scenario=6&tips=off&speed=1&notifications=test`)
  await waitForGame(page, 'after goto')
  await settle(page)
  await expectTheme(page, THEME)

  const chip = page.locator('.attention-chip', { hasText: 'haber vereyim' })
  await chip.waitFor({ timeout: 10000 })
  check((await chip.boundingBox()).height >= 44, 'the question chip is at least 44 px high')
  await page.screenshot({ path: `${OUT}/chip-${tag}.png` })

  await chip.click()
  await page.locator('.sheet').waitFor()
  await frames(page)
  await page.screenshot({ path: `${OUT}/ask-${tag}.png` })
  for (const button of await page.locator('.sheet-actions button').all()) check((await button.boundingBox()).height >= 44, 'the sheet buttons are at least 44 px high')
  check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), 'the ask sheet does not overflow sideways')

  // "Şimdi değil" first: remembered, the chip is gone; asking again is a week later (covered by the unit tests).
  await page.getByRole('button', { name: 'Şimdi değil' }).click()
  await page.locator('.sheet').waitFor({ state: 'detached' })
  await frames(page)
  check((await chip.count()) === 0, 'the chip is gone after "Şimdi değil"')
  check((await page.evaluate(() => JSON.parse(localStorage.getItem('payroll-tycoon.notifications') ?? '{}').ask?.declines)) === 1, 'the decline is stored')

  // Turn it on from the settings (the way back after "not now").
  await page.getByRole('button', { name: 'Profil' }).click()
  await page.locator('.screen').waitFor()
  await page.getByRole('button', { name: /Bildirimler/ }).click()
  await page.locator('.sheet').waitFor()
  await frames(page)
  await page.screenshot({ path: `${OUT}/settings-off-${tag}.png` })
  await page.getByRole('switch', { name: 'Bildirimleri aç' }).click()
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('payroll-tycoon.notifications') ?? '{}').prefs?.master === true, null, { timeout: 5000 })
  await frames(page)
  await page.screenshot({ path: `${OUT}/settings-on-${tag}.png` })
  for (const sw of await page.getByRole('switch').all()) check((await sw.boundingBox()).height >= 44, 'the switches are at least 44 px high')
  check(!(await page.evaluate(() => document.querySelector('.sheet').scrollWidth > document.querySelector('.sheet').clientWidth)), 'the settings sheet does not overflow sideways')
  await page.locator('.sheet-close').click()

  // Going to the background schedules, coming back cancels.
  await hide(page, true)
  await page.waitForFunction(() => window.__platformTest.pendingNotifications().length > 0, null, { timeout: 5000 })
  const plan = await page.evaluate(() => window.__platformTest.pendingNotifications().map((n) => `${new Date(n.at).toISOString()} #${n.id} ${n.title}: ${n.body}`))
  console.log(`${tag}: scheduled ${plan.length}\n  ${plan.join('\n  ')}`)
  check(plan.length >= 1 && plan.length <= 3, 'between one and three notifications are scheduled')
  await hide(page, false)
  await page.waitForFunction(() => window.__platformTest.pendingNotifications().length === 0, null, { timeout: 5000 })
  console.log(`${tag}: cancelled on return`)
  await context.close()
}
await browser.close()
process.exit(failed ? 1 : 0)
