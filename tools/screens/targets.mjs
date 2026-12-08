// Touch-target check for the screens the main walk (capture.mjs) does not open: the setup wizard, the character
// creator's tabs, the first-client pick, the name form and a mid-month event card.
// Usage: node tools/screens/targets.mjs   (starts its own dev server; prints every control under 44x44)
import { spawn } from 'node:child_process'
import { assertPortFree } from './server.mjs'
import { chromium } from '@playwright/test'
import { tagPage, waitForScreen } from './ready.mjs'

const PORT = Number(process.env.SCREENS_PORT ?? 5197)
const MIN = 44
await assertPortFree(PORT)
const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe' })
process.on('exit', () => server.kill())
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('vite did not start')), 30000)
  server.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(timer); resolve() } })
})
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))
const found = new Set()
let checked = 0

/** Same measure as capture.mjs: the box grown by an absolutely placed ::before/::after. */
async function check(page, label) {
  checked += 1
  await waitForScreen(page, label)
  const small = await page.evaluate((min) => {
    const out = []
    for (const el of document.querySelectorAll('button, a[href], select, input:not([type="hidden"]), textarea, summary, [role="button"], [role="tab"], [role="radio"], [role="checkbox"]')) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0 || el.closest('[hidden], .visually-hidden')) continue
      const style = getComputedStyle(el)
      if (style.visibility === 'hidden' || style.display === 'none' || style.pointerEvents === 'none') continue
      if (el.matches('input[type="checkbox"], input[type="radio"]') && el.closest('label')) continue
      let { left, top, right, bottom } = r
      for (const pseudo of ['::before', '::after']) {
        const s = getComputedStyle(el, pseudo)
        if (s.content === 'none' || s.position !== 'absolute') continue
        const n = (v) => (v.endsWith('px') ? parseFloat(v) : 0)
        left = Math.min(left, r.left + n(s.left)); top = Math.min(top, r.top + n(s.top))
        right = Math.max(right, r.right - n(s.right)); bottom = Math.max(bottom, r.bottom - n(s.bottom))
      }
      if (right - left < min - 0.5 || bottom - top < min - 0.5) out.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}" ${Math.round(right - left)}x${Math.round(bottom - top)}`)
    }
    return out
  }, MIN)
  for (const s of small) found.add(`${label}: ${s}`)
}

for (const width of [360, 390, 430]) {
  const context = await browser.newContext({ viewport: { width, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
  const page = tagPage(await context.newPage(), `targets@${width}`)
  // Setup wizard, every step.
  await page.goto(`http://localhost:${PORT}/`)
  await page.evaluate(() => localStorage.clear())
  await page.reload(); await page.waitForTimeout(300)
  for (let step = 0; step < 6; step += 1) {
    await check(page, `${width} wizard ${step}`)
    for (const tab of await page.getByRole('tab').all()) { await tab.click(); await page.waitForTimeout(80); await check(page, `${width} wizard ${step} tab`) }
    const fields = page.locator('.wizard input')
    for (const f of await fields.all()) await f.fill('Deneme')
    const next = page.locator('.wizard-foot .primary-button')
    if (!(await next.count()) || !(await next.isEnabled())) break
    await next.click(); await page.waitForTimeout(150)
  }
  // First-client pick.
  const pick = page.locator('.primary-button', { hasText: 'İlk müşteriyi seç' })
  if (await pick.count()) { await pick.click(); await page.waitForTimeout(150); await check(page, `${width} starter`) }
  // A played game: profile, name form, appearance editor with all tabs, an event card.
  await page.goto(`http://localhost:${PORT}/?scenario=20&stop=midMonth&tips=off&tab=profile`)
  await page.waitForTimeout(500)
  // Whatever card is open first (payroll notice, event, renewal) is checked, then cleared like office.mjs does.
  await check(page, `${width} month card`)
  for (let i = 0; i < 30; i += 1) {
    const done = await page.evaluate(() => {
      const s = window.GAME?.state
      if (!s) return false
      if (s.payrollNotice) { window.GAME.dispatch({ type: 'ACK_PAYROLL_NOTICE' }); return false }
      if (s.portfolio?.event) { window.GAME.dispatch({ type: 'RESOLVE_EVENT', choice: 'a' }); return false }
      return true
    })
    const renew = page.locator('.event-choice', { hasText: 'Bu yılın fiyatıyla yenile' })
    if (await renew.count()) { await check(page, `${width} renewal`); await renew.first().click(); await page.waitForTimeout(100); continue }
    if (done) break
    await page.waitForTimeout(100)
  }
  await page.waitForTimeout(200)
  await check(page, `${width} profile`)
  await page.locator('.icon-button').first().click(); await page.waitForTimeout(100); await check(page, `${width} name form`)
  await page.locator('.name-form .secondary-button').click()
  await page.locator('.row-button', { hasText: 'Görünümü düzenle' }).click(); await page.waitForTimeout(150)
  for (const tab of await page.getByRole('tab').all()) { await tab.click(); await page.waitForTimeout(80); await check(page, `${width} creator tab`) }
  await context.close()
}
await browser.close()
console.log(`${checked} screens checked.`)
console.log(found.size ? `Touch targets under ${MIN} px (${found.size}):\n${[...found].join('\n')}` : `Every touch target is at least ${MIN} px.`)
process.exit(0)
