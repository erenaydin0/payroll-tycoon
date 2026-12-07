// Clean office-scene shots (no notices, cards or sheets) for checking the pixel grid, one per floor and width.
// Usage: node tools/screens/office.mjs [out folder]   (default shots/office); needs no running server.
// THEME=gece (a src/theme/themes.ts id) shoots under that palette theme; WIDTHS=390 limits the widths. A profile screen shot is added when THEME is set.
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'

const PORT = Number(process.env.SCREENS_PORT ?? 5198)
const OUT = process.argv[2] ?? 'shots/office'
const WIDTHS = (process.env.WIDTHS ?? '360,390,430').split(',').map(Number)
const THEME = process.env.THEME
// Months played by the screenshot bot to reach each floor (tools/screens/scenario.ts).
// floor5 is the headquarters' main office drawn from the floor 4 save (the debug page's &level=5; the rules still see floor 4).
const FLOORS = [{ name: 'floor1', months: 3 }, { name: 'floor2', months: 20, tekir: true }, { name: 'floor4', months: 90 }, { name: 'floor5', months: 90, level: 5 }]
const ONLY = process.env.FLOORS?.split(',') // FLOORS=floor2,floor5 limits the floors

const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe' })
process.on('exit', () => server.kill())
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('vite did not start')), 30000)
  server.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(timer); resolve() } })
})
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))
mkdirSync(OUT, { recursive: true })
for (const floor of FLOORS.filter((f) => !ONLY || ONLY.includes(f.name))) {
  for (const width of WIDTHS) {
    const context = await browser.newContext({ viewport: { width, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
    const page = await context.newPage()
    if (THEME) await page.addInitScript((id) => localStorage.setItem('payroll-tycoon.theme', id), THEME)
    await page.goto(`http://localhost:${PORT}/?scenario=${floor.months}&tips=off${floor.level ? `&level=${floor.level}` : ''}`)
    await page.waitForTimeout(500)
    // Clear month-start cards and renewals through the dev GAME hook so the office is bare.
    for (let i = 0; i < 30; i += 1) {
      const done = await page.evaluate(() => {
        const s = window.GAME?.state
        if (!s) return false
        if (s.payrollNotice) { window.GAME.dispatch({ type: 'ACK_PAYROLL_NOTICE' }); return false }
        if (s.portfolio?.event) { window.GAME.dispatch({ type: 'RESOLVE_EVENT', choice: 'a' }); return false }
        return true
      })
      const renew = page.locator('.event-choice', { hasText: 'Mevcut ücretle yenile' })
      if (await renew.count()) { await renew.first().click(); await page.waitForTimeout(100); continue }
      if (done) break
      await page.waitForTimeout(100)
    }
    for (const close of await page.locator('.sheet-close').all()) await close.click().catch(() => {})
    for (let i = 0; i < 4; i += 1) {
      const ack = page.getByRole('button', { name: 'Anladım' })
      if (await ack.count()) { await ack.first().click(); await page.waitForTimeout(250) }
    }
    // tekir: hire Tekir Abi first (the bot does not always), so he is in the picture.
    if (floor.tekir) await page.evaluate(() => { if (!window.GAME?.state.portfolio?.tekin) window.GAME.dispatch({ type: 'HIRE_TEKIN' }) })
    await page.waitForTimeout(300)
    const fit = await page.evaluate(() => {
      const stage = document.querySelector('.home-stage .office-scene__stage')
      if (!stage) return null
      const r = stage.getBoundingClientRect()
      return { scale: getComputedStyle(stage).getPropertyValue('--s'), width: r.width, height: r.height, left: r.left }
    })
    console.log(`${floor.name}@${width}: ${JSON.stringify(fit)}`)
    await page.screenshot({ path: `${OUT}/${floor.name}-${width}.png` })
    if (THEME && floor.name === 'floor2') {
      await page.getByRole('button', { name: 'Profil' }).click()
      await page.waitForTimeout(400)
      await page.screenshot({ path: `${OUT}/profile-${width}.png` })
      await page.locator('.screen').evaluate((el) => { el.scrollTop = el.scrollHeight })
      await page.waitForTimeout(200)
      await page.screenshot({ path: `${OUT}/profile-end-${width}.png` })
    }
    await context.close()
  }
}
await browser.close()
process.exit(0)
