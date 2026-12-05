// Screenshots of every main screen at phone widths, plus a horizontal-overflow check.
// Usage: npm run screens            (all scenarios)
//        npm run screens -- late    (only scenarios whose name contains "late")
// Output: screenshots/<scenario>/<width>/<screen>.png and a list of overflowing elements.
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { chromium } from '@playwright/test'

const PORT = Number(process.env.SCREENS_PORT ?? 5199)
const OUT = process.env.SCREENS_OUT ?? 'screenshots'
const BASE = `http://localhost:${PORT}`
const WIDTHS = [360, 390, 430]
// Safari on an iPhone leaves ~740px of viewport once its toolbars are shown.
const HEIGHT = Number(process.env.SCREENS_HEIGHT ?? 740)
const SCENARIOS = [
  { name: 'new-offer', months: 0, stop: 'monthStart' },
  { name: 'early-start', months: 3, stop: 'monthStart' },
  { name: 'mid-start', months: 20, stop: 'monthStart' },
  { name: 'mid-playing', months: 20, stop: 'midMonth' },
  { name: 'mid-report', months: 20, stop: 'report' },
  { name: 'late-start', months: 90, stop: 'monthStart' },
  { name: 'finale-report', months: 0, stop: 'finale' },
]
const filter = process.argv[2]

const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' })
const stop = () => server.kill()
process.on('exit', stop)
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('vite did not start')), 30000)
  server.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(timer); resolve() } })
})

const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))
rmSync(OUT, { recursive: true, force: true })
const problems = []

for (const sc of SCENARIOS.filter((s) => !filter || s.name.includes(filter))) {
  for (const width of WIDTHS) {
    const dir = `${OUT}/${sc.name}/${width}`
    mkdirSync(dir, { recursive: true })
    const context = await browser.newContext({ viewport: { width, height: HEIGHT }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
    const page = await context.newPage()
    page.on('pageerror', (e) => problems.push(`${sc.name}@${width}: page error ${e.message}`))
    await page.goto(BASE)
    await page.evaluate(async ({ months, stop }) => {
      const { scenario } = await import('/tools/screens/scenario.ts')
      const mod = await import('/tools/screens/scenario.ts')
      const state = stop === 'finale' ? mod.finaleFixture() : scenario(months, stop)
      localStorage.clear()
      // Coach cards are covered by their own scenario below; here they would block every screen.
      const coach = await import('/src/coach.ts')
      const ids = new Set()
      for (let m = 1; m <= 120; m += 1) for (const w of [1, 2, 3, 4]) {
        const probe = { ...state, month: m, portfolio: state.portfolio && { ...state.portfolio, week: w } }
        try { for (const t of coach.coachTips(probe)) ids.add(t.id) } catch { /* shape differences: ignore */ }
      }
      for (const id of ['coach-job', 'coach-work', 'coach-offers', 'coach-overtime', 'goals', 'load', 'invest', 'morale']) ids.add(id)
      localStorage.setItem('payroll-tycoon-tips-v1', JSON.stringify([...ids]))
      localStorage.setItem('payroll-tycoon.save', JSON.stringify({ version: 1, current: state, restorePoints: [] }))
    }, sc)
    await page.reload()
    await page.waitForTimeout(400)

    const shot = async (name) => {
      // Coach cards would cover every screen; close them first.
      for (let i = 0; i < 3; i += 1) {
        const coach = page.locator('.coach-backdrop button').last()
        if (await coach.count()) await coach.click().catch(() => {})
        else break
      }
      await page.waitForTimeout(150)
      const over = await page.evaluate(() => {
        const w = document.documentElement.clientWidth
        const out = []
        for (const el of document.querySelectorAll('body *')) {
          const r = el.getBoundingClientRect()
          if (r.width === 0 || r.height === 0) continue
          const style = getComputedStyle(el)
          if (style.visibility === 'hidden') continue
          // Sprites and scenes are deliberately cropped by a clipping parent; only unclipped overflow is a bug.
          let clipped = false
          for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
            const o = getComputedStyle(a)
            if (/(hidden|clip|auto|scroll)/.test(o.overflowX + o.overflow)) { const ar = a.getBoundingClientRect(); if (ar.right <= w + 1 && ar.left >= -1) { clipped = true; break } }
          }
          if (clipped) continue
          if (r.right > w + 1 || r.left < -1) {
            // Only report elements whose parent does not already overflow (the root cause).
            const p = el.parentElement?.getBoundingClientRect()
            if (p && (p.right > w + 1 || p.left < -1)) continue
            out.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${(el.textContent ?? '').trim().slice(0, 40)}" ${Math.round(r.left)}..${Math.round(r.right)}`)
          }
        }
        return out
      })
      for (const o of over) problems.push(`${sc.name}@${width} ${name}: overflow ${o}`)
      await page.screenshot({ path: `${dir}/${name}.png` })
    }

    const tab = async (label) => { await page.locator('.bottom-nav button', { hasText: label }).click(); await page.waitForTimeout(200) }

    await shot('01-office')
    const finale = page.locator('.finale-sheet')
    if (await finale.count()) { await page.locator('.finale-sheet .sheet-body').evaluate((el) => el.scrollTo(0, el.scrollHeight)); await shot('01-finale-bottom'); await finale.getByRole('button', { name: /Sonsuz Mod’a geç/ }).click(); await page.waitForTimeout(200) }
    if (await page.locator('.sheet-full').count()) {
      await page.locator('.sheet-full .sheet-body').evaluate((el) => el.scrollTo(0, el.scrollHeight))
      await shot('01-month-close-bottom')
      await page.keyboard.press('Escape'); await page.waitForTimeout(200)
      await shot('01-office-after-close')
    }
    const capCut = page.locator('.cap-change')
    if (await capCut.count()) { await capCut.click(); await page.waitForTimeout(200); await shot('01c-calendar'); await page.keyboard.press('Escape'); await page.waitForTimeout(150) }
    const person = page.locator('.scene-hotspot').nth(1)
    if (await person.count()) { await person.click({ force: true }); await page.waitForTimeout(200); await shot('01b-person'); await page.keyboard.press('Escape'); await page.waitForTimeout(150) }
    const cal = page.locator('.month-cal-open')
    if (await cal.count()) { await cal.click(); await page.waitForTimeout(200); await shot('02-office-plan'); await page.keyboard.press('Escape') }
    await tab('Müşteriler'); await shot('03-clients')
    const exit = page.locator('.exit-button').first()
    if (await exit.count()) { await exit.click(); await page.waitForTimeout(200); await shot('03b-drop'); await page.keyboard.press('Escape'); await page.waitForTimeout(150) }
    const add = page.locator('.head-action', { hasText: 'Yeni müşteri' })
    if (await add.count() && await add.isEnabled()) { await add.click(); await shot('04-offers'); await page.locator('.back-button').click() }
    await tab('Ekip'); await shot('05-team')
    const board = page.locator('.team-card.is-link')
    if (await board.count()) {
      await board.click(); await page.waitForTimeout(200); await shot('05-board')
      const auto = page.locator('.board-actions button', { hasText: 'Otomatik dağıt' })
      if (await auto.isEnabled()) { await auto.click(); await page.waitForTimeout(200); await shot('05-board-auto') }
      await page.locator('.sheet-full .sheet-body').evaluate((el) => el.scrollTo(0, el.scrollHeight)); await shot('05-board-bottom')
      await page.keyboard.press('Escape'); await page.waitForTimeout(200)
    }
    await tab('Yatırım'); await shot('06-invest-ekip')
    for (const [i, t] of ['Ofis', 'Etkinlik'].entries()) {
      const b = page.getByRole('tab', { name: t })
      if (await b.count()) { await b.click(); await shot(`0${7 + i}-invest-${t.toLowerCase()}`) }
    }
    await tab('Finans'); await shot('09-finance')
    await page.locator('.top-profile').click(); await page.waitForTimeout(200); await shot('10-profile')
    const ach = page.locator('.achievement-card')
    if (await ach.count()) { await ach.click(); await shot('11-achievements'); await page.keyboard.press('Escape') }
    await context.close()
  }
}

await browser.close()
stop()
console.log(problems.length ? `Problems (${problems.length}):\n${[...new Set(problems)].join('\n')}` : 'No overflow or page errors.')
process.exit(0)
