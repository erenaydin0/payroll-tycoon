// Screenshots of every main screen at phone widths, plus a horizontal-overflow check.
// Usage: npm run screens            (all scenarios)
//        npm run screens -- late    (only scenarios whose name contains "late")
//        THEME=gece npm run screens   (a src/theme/themes.ts id: shoots under that palette theme)
//        CONTRAST=1 npm run screens   (also lists text and icons under WCAG AA contrast, per screen; see contrast.mjs)
//        SCREENS_LABEL=toast npm run screens   (names the run folder: shots/2026-12-06-1405-toast)
// Output: shots/<date-time>[-label]/<scenario>/<width>/<screen>.png, a list of overflowing elements and of touch targets under 44 px.
// Every run gets its own folder under shots/, so before/after runs sit side by side; SCREENS_OUT overrides the folder.
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { scanContrast } from './contrast.mjs'
import { expectTheme, useTheme } from './theme.mjs'
import { checkCaptured, tagPage, waitForGame, waitForScreen } from './ready.mjs'

const PORT = Number(process.env.SCREENS_PORT ?? 5199)
const now = new Date()
const pad = (n) => String(n).padStart(2, '0')
const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`
const label = (process.env.SCREENS_LABEL ?? '').replace(/[^a-z0-9-]+/gi, '-').replace(/^-+|-+$/g, '')
const OUT = process.env.SCREENS_OUT ?? `shots/${stamp}${label ? `-${label}` : ''}`
const BASE = `http://localhost:${PORT}`
const THEME = process.env.THEME
const WIDTHS = process.env.WIDTHS ? process.env.WIDTHS.split(',').map(Number) : [360, 390, 430]
// Safari on an iPhone leaves ~740px of viewport once its toolbars are shown.
const HEIGHT = Number(process.env.SCREENS_HEIGHT ?? 740)
const SCENARIOS = [
  { name: 'new-offer', months: 0, stop: 'monthStart' },
  { name: 'early-start', months: 3, stop: 'monthStart' },
  { name: 'mid-start', months: 20, stop: 'monthStart' },
  { name: 'mid-playing', months: 20, stop: 'midMonth' },
  { name: 'mid-report', months: 20, stop: 'report' },
  { name: 'late-start', months: 90, stop: 'monthStart' },
]
const filter = process.argv[2]

// --bypass-lock: the capture server runs on its own port next to an open `npm run dev`.
const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe' })
const stop = () => server.kill()
process.on('exit', stop)
await new Promise((resolve, reject) => {
  let log = ''
  const timer = setTimeout(() => reject(new Error(`vite did not start:\n${log}`)), 30000)
  server.stderr.on('data', (d) => { log += String(d) })
  server.stdout.on('data', (d) => { log += String(d); if (String(d).includes('Local')) { clearTimeout(timer); resolve() } })
})

const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))
rmSync(OUT, { recursive: true, force: true })
const problems = []
const targets = []
const contrastFindings = new Map() // finding -> screens it shows on

/**
 * Frames, not milliseconds: waiting for the page to lay out and paint what was just changed. Under Playwright's fake
 * clock requestAnimationFrame is faked too, so there the clock itself is advanced by whole frames (16 ms each).
 */
const framesOf = async (page, count) => {
  if (page.__fakeClock) { await page.clock.runFor(16 * count); await page.evaluate(() => 0); return }
  await page.evaluate((n) => new Promise((done) => { const step = (left) => (left <= 0 ? done() : requestAnimationFrame(() => step(left - 1))); step(n) }), count)
}

// Overflow and touch-target checks on whatever is on screen; shared by the scenario walk and the time screens.
async function audit(page, tag, name) {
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
    for (const o of over) problems.push(`${tag} ${name}: overflow ${o}`)
    if (over.some((o) => o.includes('home-stage__box'))) {
      // The stage box is the one flagged intermittently: record its surroundings so the cause can be read from the log.
      const info = await page.evaluate(() => { const r = (el) => { const b = el?.getBoundingClientRect(); return b ? `${Math.round(b.left)}..${Math.round(b.right)} w${Math.round(b.width)}` : '-' }; const box = document.querySelector('.home-stage__box'); return { stage: r(box?.parentElement), box: r(box), scene: r(box?.querySelector('.office-scene')), chips: r(box?.querySelector('.scene-chips')), home: r(document.querySelector('main.home')), transform: box ? getComputedStyle(box).transform : '', boxStyle: box?.getAttribute('style') } })
      console.error('stage box overflow', tag, name, JSON.stringify(info))
    }
    // Touch targets: every visible control's hit area (its box, grown by an absolutely placed ::before/::after) is at least 44x44.
    const small = await page.evaluate((min) => {
      const out = []
      const grow = (el, r) => {
        let { left, top, right, bottom } = r
        for (const pseudo of ['::before', '::after']) {
          const s = getComputedStyle(el, pseudo)
          if (s.content === 'none' || s.position !== 'absolute') continue
          const n = (v) => (v.endsWith('px') ? parseFloat(v) : 0)
          left = Math.min(left, r.left + n(s.left)); top = Math.min(top, r.top + n(s.top))
          right = Math.max(right, r.right - n(s.right)); bottom = Math.max(bottom, r.bottom - n(s.bottom))
        }
        return { w: right - left, h: bottom - top }
      }
      for (const el of document.querySelectorAll('button, a[href], select, input:not([type="hidden"]), textarea, summary, [role="button"], [role="tab"], [role="radio"], [role="checkbox"]')) {
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.height === 0 || el.closest('[hidden], .visually-hidden')) continue
        const style = getComputedStyle(el)
        if (style.visibility === 'hidden' || style.display === 'none' || style.pointerEvents === 'none') continue
        if (el.matches('input[type="checkbox"], input[type="radio"]') && el.closest('label')) continue // the label is the target
        const { w, h } = grow(el, r)
        if (w < min - 0.5 || h < min - 0.5) out.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}" ${Math.round(w)}x${Math.round(h)}`)
      }
      return out
    }, 44)
    for (const o of small) targets.push(`${tag} ${name}: ${o}`)
}

for (const sc of SCENARIOS.filter((s) => !filter || s.name.includes(filter))) {
  for (const width of WIDTHS) {
    const dir = `${OUT}/${sc.name}/${width}`
    mkdirSync(dir, { recursive: true })
    const context = await browser.newContext({ viewport: { width, height: HEIGHT }, deviceScaleFactor: Number(process.env.SCREENS_DPR ?? 2), isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
    const page = await context.newPage()
    page.on('pageerror', (e) => { console.error('page error:', e.message); problems.push(`${sc.name}@${width}: page error ${e.message}`) })
    tagPage(page, `${sc.name}@${width}`)
    await useTheme(context, THEME)
    await page.goto(BASE)
    await page.evaluate(async ({ months, stop, theme }) => {
      const { scenario } = await import('/tools/screens/scenario.ts')
      const state = scenario(months, stop)
      localStorage.clear()
      if (theme) localStorage.setItem('payroll-tycoon.theme', theme) // the theme key sits apart from the save
      // Coach cards are covered by their own scenario below; here they would block every screen.
      const coach = await import('/src/coach.ts')
      const ids = new Set()
      for (let m = 1; m <= 120; m += 1) for (const w of [1, 2, 3, 4]) {
        const probe = { ...state, month: m, portfolio: state.portfolio && { ...state.portfolio, week: w } }
        try { for (const id of coach.coachTipIds(probe)) ids.add(id) } catch { /* shape differences: ignore */ }
      }
      for (const id of ['coach-job', 'coach-work', 'coach-offers', 'coach-overtime', 'goals', 'load', 'invest', 'morale']) ids.add(id)
      for (const level of [2, 3, 4, 5]) { ids.add(`level-${level}`); ids.add(`level-${level}-next`) } // move-in tips (week phase only)
      localStorage.setItem('payroll-tycoon-tips-v1', JSON.stringify([...ids]))
      const { SAVE_VERSION } = await import('/src/save.ts')
      localStorage.setItem('payroll-tycoon.save', JSON.stringify({ version: SAVE_VERSION, current: state, restorePoints: [] }))
    }, { ...sc, theme: THEME })
    await page.reload()
    await waitForGame(page, 'after reload')
    await waitForScreen(page, 'after reload')
    await expectTheme(page, THEME)

    const shot = async (name, expect) => {
      // Coach cards would cover every screen; close them first.
      for (let i = 0; i < 3; i += 1) {
        const coach = page.locator('.coach-backdrop button').last()
        if (await coach.count()) await coach.click().catch(() => {})
        else break
      }
      await waitForScreen(page, name, { expect })
      await audit(page, `${sc.name}@${width}`, name)
      if (process.env.CONTRAST) {
        for (const line of await page.evaluate(scanContrast)) {
          if (!contrastFindings.has(line)) contrastFindings.set(line, new Set())
          contrastFindings.get(line).add(`${sc.name}/${name}`)
        }
      }
      await page.screenshot({ path: `${dir}/${name}.png` })
      await checkCaptured(page, name)
    }

    // Leaves no sheet or backdrop standing: a sheet left open covers the bottom nav and every later click would wait for it.
    const closeSheets = async () => {
      for (let i = 0; i < 5 && (await page.locator('.sheet-backdrop').count()); i += 1) { await page.keyboard.press('Escape'); await page.waitForTimeout(200) }
    }
    const tab = async (label) => {
      await closeSheets()
      await page.locator('.bottom-nav button', { hasText: label }).click()
      await page.locator('.bottom-nav button[aria-current="page"]', { hasText: label }).waitFor() // the screen has switched
      await waitForScreen(page, `tab ${label}`) // the lazy chunk, its CSS and the fonts are in
    }

    await shot('01-office')
    if (await page.locator('.sheet-full').count()) {
      await page.locator('.sheet-full .sheet-body').evaluate((el) => el.scrollTo(0, el.scrollHeight))
      await shot('01-month-close-bottom', '.sheet-full')
      await page.keyboard.press('Escape'); await page.waitForTimeout(200)
      // The month report can only be left by starting the next month; the other scenarios cover the screens behind it.
      if (await page.locator('.sheet-full').count()) continue
      await shot('01-office-after-close')
    }
    // A month-start event card or a payroll-change notice covers the office: keep a shot of it, then clear it
    // through the dev-server GAME hook (src/devtools/debug.ts) so the rest of the walk can click.
    for (let i = 0; i < 3; i += 1) {
      const card = await page.evaluate(() => { const s = window.GAME?.state; return s?.payrollNotice ? 'notice' : s?.portfolio?.event ? 'event' : null })
      if (!card) break
      await shot(`01d-${card}`)
      await page.evaluate((kind) => window.GAME.dispatch(kind === 'event' ? { type: 'RESOLVE_EVENT', choice: 'a' } : { type: 'ACK_PAYROLL_NOTICE' }), card)
      await page.waitForTimeout(250)
    }
    // Contract renewals queue up at a month start (late game): keep one shot, then renew them all at the current fee.
    for (let i = 0; i < 20; i += 1) {
      const renew = page.locator('.event-choice', { hasText: 'Bu yılın fiyatıyla yenile' })
      if (!(await renew.count())) break
      if (i === 0) await shot('01e-renewal')
      await renew.first().click(); await page.waitForTimeout(150)
    }
    const capCut = page.locator('.cap-change')
    if (await capCut.count()) { await capCut.click(); await shot('01c-calendar', '.sheet-backdrop'); await page.keyboard.press('Escape'); await page.waitForTimeout(150) }
    const person = page.locator('.scene-hotspot').nth(1)
    if (await person.count()) { await person.click({ force: true }); await shot('01b-person', '.sheet-backdrop'); await page.keyboard.press('Escape'); await page.waitForTimeout(150) }
    const cal = page.locator('.month-cal-open')
    if (await cal.count()) { await cal.click(); await shot('02-office-plan', '.sheet-backdrop'); await page.keyboard.press('Escape') }
    await tab('Müşteriler'); await shot('03-clients')
    const exit = page.locator('.exit-button').first()
    if (await exit.count()) { await exit.click(); await shot('03b-drop', '.sheet-backdrop'); await page.keyboard.press('Escape'); await page.waitForTimeout(150) }
    const add = page.locator('.head-action', { hasText: 'Yeni müşteri' })
    if (await add.count() && await add.isEnabled()) { await add.click(); await shot('04-offers'); await page.locator('.back-button').click() }
    await tab('Ekip'); await shot('05-team')
    const board = page.locator('.team-board-action')
    if (await board.count()) {
      await board.click(); await shot('05-board', '.sheet-full')
      const auto = page.locator('.board-actions button', { hasText: 'Otomatik dağıt' })
      if (await auto.isEnabled()) { await auto.click(); await shot('05-board-auto') }
      await page.locator('.sheet-full .sheet-body').evaluate((el) => el.scrollTo(0, el.scrollHeight)); await shot('05-board-bottom')
      await page.keyboard.press('Escape'); await page.waitForTimeout(200)
    }
    await tab('Yatırım'); await shot('06-invest-ekip')
    for (const [i, t] of ['Ofis', 'Etkinlik'].entries()) {
      const b = page.getByRole('tab', { name: t })
      if (await b.count()) { await b.click(); await shot(`0${7 + i}-invest-${t.toLowerCase()}`) }
    }
    await tab('İşletme'); await shot('09-finance')
    await page.locator('.top-title.is-profile').click(); await shot('10-profile')
    const ach = page.locator('.achievement-card')
    if (await ach.count()) { await ach.click(); await shot('11-achievements', '.sheet-backdrop'); await page.keyboard.press('Escape') }
    await context.close()
  }
}

// The time screens (clock mode, a fake clock): the month strip with its fill, the close card, the Gelişmeler feed, the
// standing orders, the return summary, the closed office and the restructuring notice. Floor 1 and floor 2 states.
const TIME_SCENARIOS = [
  { name: 'time-garage', url: `${BASE}/?scenario=8&stop=midMonth&speed=1&tips=off` },
  { name: 'time-floor2', url: `${BASE}/?scenario=30&stop=midMonth&speed=1&tips=off` },
  { name: 'time-loss', url: `${BASE}/?scenario=8&stop=midMonth&speed=1&tips=off`, loss: true }, // no clients: the month closes in the red
]
for (const sc of TIME_SCENARIOS.filter((t) => !filter || t.name.includes(filter) || filter === 'time')) {
  for (const width of WIDTHS) {
    const dir = `${OUT}/${sc.name}/${width}`
    mkdirSync(dir, { recursive: true })
    const context = await browser.newContext({ viewport: { width, height: HEIGHT }, deviceScaleFactor: Number(process.env.SCREENS_DPR ?? 2), isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
    const page = await context.newPage()
    const tag = `${sc.name}@${width}`
    tagPage(page, tag)
    page.on('pageerror', (e) => { console.error('page error:', e.message); problems.push(`${tag}: page error ${e.message}`) })
    await useTheme(context, THEME)
    await page.clock.install({ time: new Date('2026-12-07T09:00:00Z') })
    page.__fakeClock = true
    await page.goto(sc.url)
    await waitForGame(page, 'after goto')
    await waitForScreen(page, 'after goto')
    await framesOf(page, 10)
    await expectTheme(page, THEME)
    await page.clock.pauseAt(new Date('2026-12-07T09:00:10Z'))
    const shot = async (name, expect) => { await framesOf(page, 10); await waitForScreen(page, name, { expect }); await audit(page, tag, name); await page.screenshot({ path: `${dir}/${name}.png` }); await checkCaptured(page, name) }
    const visible = async (on) => {
      await page.evaluate((v) => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (v ? 'visible' : 'hidden') })
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => !v })
        document.dispatchEvent(new Event('visibilitychange'))
      }, on)
      await framesOf(page, 5)
    }
    const nudge = async () => { await page.clock.runFor(500); await framesOf(page, 10) }

    await shot('t01-office-clock')
    if (sc.loss) await page.evaluate(() => { const s = window.GAME.state; window.GAME.dispatch({ type: 'LOAD_STATE', state: { ...s, portfolio: { ...s.portfolio, clients: [] } } }) })
    // the speed-up sheet
    await page.getByRole('button', { name: /Hızlandır/ }).click(); await nudge()
    await shot('t01b-speedups', '.sheet-backdrop')
    await page.keyboard.press('Escape'); await framesOf(page, 5)
    // the feed
    await page.getByRole('button', { name: /Gelişmeler/ }).click(); await nudge()
    await shot('t02-feed', '.sheet-backdrop')
    await page.keyboard.press('Escape'); await framesOf(page, 5)
    // the standing orders, from the profile
    await page.locator('.top-title.is-profile').click(); await nudge()
    await shot('t03-profile')
    await page.getByRole('button', { name: /Talimatlar/ }).first().click(); await nudge()
    await shot('t04-orders', '.sheet-backdrop')
    await page.locator('.sheet-head .sheet-close').click().catch(() => {}); await framesOf(page, 5)
    await page.keyboard.press('Escape'); await framesOf(page, 5)
    await page.locator('.bottom-nav button', { hasText: 'Ofis' }).first().click(); await framesOf(page, 5)
    // a month closing in front of the player: the card
    const month0 = await page.evaluate(() => window.GAME.state.month)
    for (let i = 0; i < 800; i += 1) {
      const { month, left } = await page.evaluate(() => { const s = window.GAME.state; return { month: s.month, left: s.clock.weekStartedAt + s.clock.weekMs - Date.now() } })
      if (month !== month0) break
      await page.clock.runFor(left > 12000 ? Math.min(left - 8000, 10 * 60 * 1000) : 1000); await framesOf(page, 2)
    }
    await waitForScreen(page, 'close card', { expect: '.close-banner', timeout: 5000 }).catch(() => {}) // absent is judged below
    if (await page.locator('.close-banner').count()) await shot('t05-close-card')
    else problems.push(`${tag}: the close card never appeared`)
    // a long absence, then the return summary
    await visible(false)
    await page.clock.fastForward(5 * 3600 * 1000)
    await visible(true); await nudge()
    await waitForScreen(page, 'return summary', { expect: '.away-summary', timeout: 5000 }).catch(() => {}) // absent is judged below
    if (await page.locator('.away-summary').count()) {
      await shot('t06-return-summary')
      const ad = page.getByRole('button', { name: /2× al/ })
      problems.push(...(sc.name === 'time-garage' && (await ad.count()) ? [`${tag}: a 2× offer in the garage`] : []))
      await page.locator('.away-summary .sheet-body, .away-summary').first().evaluate((el) => el.scrollTo?.(0, el.scrollHeight)).catch(() => {})
      await shot('t06b-return-summary-bottom')
      await page.getByRole('button', { name: 'Ofise dön' }).click(); await framesOf(page, 5)
    } else problems.push(`${tag}: no return summary after 5 hours away`)
    // the office left open for 13 hours
    await page.clock.fastForward(13 * 3600 * 1000); await page.clock.runFor(2000); await framesOf(page, 10)
    await waitForScreen(page, 'office closed', { expect: '.office-closed', timeout: 5000 }).catch(() => {}) // absent is judged below
    if (await page.locator('.office-closed').count()) { await shot('t07-office-closed'); await page.getByRole('button', { name: 'Ofisi aç' }).click(); await framesOf(page, 10) }
    else problems.push(`${tag}: the closed-office sign did not appear`)
    // the restructuring notice (a setback, not game over)
    await page.evaluate(() => {
      const state = window.GAME.state
      window.GAME.dispatch({ type: 'LOAD_STATE', state: { ...state, restructureNotice: { month: state.month, debt: 180000, instalment: 15000, clientId: state.portfolio?.clients[0]?.id ?? null, employeeName: state.portfolio?.employees?.[0]?.name ?? null } } })
    })
    await nudge()
    await waitForScreen(page, 'restructure', { timeout: 5000 }).catch(() => {})
    if (await page.getByRole('button', { name: 'Devam et' }).count()) await shot('t08-restructure')
    else problems.push(`${tag}: no restructuring dialog`)
    await context.close()
  }
}

// The goals and Kaşe screens (clock mode, a fake clock): the top bar chip, the Kaşe sheet, the theme section (a locked
// and an owned theme), the speed-up sheet with the two Kaşe rows (short of Kaşe and with enough), the company value and
// the league, the ceremony chip and dialog, the achievements sheet, and the dock with the longest tempo label.
// A debug session keeps its wallet in memory: &kase= is the starting balance, &own= the owned themes (src/devtools/debug.ts).
const GOALS_OWN = THEME ? `&own=${THEME}` : '&own=sepya'
const GOALS_SCENARIOS = [
  { name: 'goals-poor', url: `${BASE}/?scenario=20&stop=midMonth&speed=1&tips=off&kase=0${GOALS_OWN}` },
  { name: 'goals-rich', url: `${BASE}/?scenario=20&stop=midMonth&speed=1&tips=off&kase=400${GOALS_OWN}`, rich: true },
]
for (const sc of GOALS_SCENARIOS.filter((t) => !filter || t.name.includes(filter) || filter === 'goals')) {
  for (const width of WIDTHS) {
    const dir = `${OUT}/${sc.name}/${width}`
    mkdirSync(dir, { recursive: true })
    const context = await browser.newContext({ viewport: { width, height: HEIGHT }, deviceScaleFactor: Number(process.env.SCREENS_DPR ?? 2), isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
    const page = await context.newPage()
    const tag = `${sc.name}@${width}`
    tagPage(page, tag)
    page.on('pageerror', (e) => { console.error('page error:', e.message); problems.push(`${tag}: page error ${e.message}`) })
    await useTheme(context, THEME)
    await page.clock.install({ time: new Date('2026-12-07T09:00:00Z') })
    page.__fakeClock = true
    await page.goto(sc.url)
    await waitForGame(page, 'after goto')
    await waitForScreen(page, 'after goto')
    await framesOf(page, 10)
    await expectTheme(page, THEME)
    await page.clock.pauseAt(new Date('2026-12-07T09:00:10Z'))
    const shot = async (name, expect) => { await framesOf(page, 10); await waitForScreen(page, name, { expect }); await audit(page, tag, name); await page.screenshot({ path: `${dir}/${name}.png` }); await checkCaptured(page, name) }
    const nudge = async () => { await page.clock.runFor(500); await framesOf(page, 10) }
    const closeAll = async () => { for (let i = 0; i < 4 && (await page.locator('.sheet-backdrop').count()); i += 1) { await page.keyboard.press('Escape'); await framesOf(page, 5) } }

    // The top bar with the Kaşe chip, the ceremony chip on the scene, the dock with the longest tempo.
    const chip = page.locator('.kase-chip')
    if (!(await chip.count())) problems.push(`${tag}: no Kaşe chip in the top bar`)
    const barH = await page.evaluate(() => document.querySelector('.topbar')?.getBoundingClientRect().height ?? 0)
    if (barH > 64) problems.push(`${tag}: the top bar is ${Math.round(barH)} px tall (it wrapped)`)
    await page.evaluate(() => window.GAME.dispatch({ type: 'SET_OVERTIME', level: 2 }))
    await nudge()
    await page.clock.runFor(9000); await framesOf(page, 5) // the first step of a debug wallet collects its achievements: let that toast pass
    const cut = await page.evaluate(() => [...document.querySelectorAll('.home-bottom .month-actions > button')].filter((b) => b.getBoundingClientRect().height > 49 || [...b.querySelectorAll(':scope > span')].some((t) => t.scrollWidth > t.clientWidth + 1)).map((b) => b.textContent))
    if (cut.length) problems.push(`${tag}: dock slot cut or two lines with the longest tempo: ${cut.join(' | ')}`)
    if (!(await page.locator('.attention-chip', { hasText: 'Yılın Bordrocusu' }).count())) problems.push(`${tag}: no ceremony chip`)
    await shot('g01-office-chips-long-tempo')
    await page.evaluate(() => window.GAME.dispatch({ type: 'SET_OVERTIME', level: 0 }))

    await chip.click(); await nudge()
    await shot('g02-kase-sheet', '.sheet-backdrop')
    await page.locator('.sheet-body').evaluate((el) => el.scrollTo(0, el.scrollHeight)); await shot('g02b-kase-sheet-bottom')
    await closeAll()

    await page.getByRole('button', { name: /Hızlandır/ }).click(); await nudge()
    await shot('g03-speedups', '.sheet-backdrop')
    if (sc.rich) {
      await page.getByRole('button', { name: /^60 Kaşe$/ }).click(); await nudge()
      await shot('g03b-speedups-vacation', '.sheet-backdrop')
      await page.getByRole('button', { name: 'Tatili bitir' }).click(); await nudge()
    }
    await closeAll()

    await page.locator('.top-title.is-profile').click(); await nudge()
    await page.locator('.theme-grid').scrollIntoViewIfNeeded(); await shot('g04-profile-themes')
    if (sc.rich) {
      const buy = page.getByRole('button', { name: /Kaşe ile aç/ }).first()
      if (await buy.count()) { await buy.click(); await nudge(); await shot('g04b-theme-bought') }
    }
    await page.locator('.achievement-card').scrollIntoViewIfNeeded(); await page.locator('.achievement-card').click(); await nudge()
    await shot('g05-achievements', '.sheet-backdrop')
    await page.locator('.sheet-body').evaluate((el) => el.scrollTo(0, el.scrollHeight)); await shot('g05b-achievements-bottom')
    await closeAll()

    await page.locator('.bottom-nav button', { hasText: 'İşletme' }).click(); await nudge()
    await page.locator('.standing-card').scrollIntoViewIfNeeded(); await shot('g06-company-value')
    await page.locator('.league-table').scrollIntoViewIfNeeded(); await shot('g06b-league')
    await page.locator('.bottom-nav button', { hasText: 'Ofis' }).first().click(); await nudge()

    await page.locator('.attention-chip', { hasText: 'Yılın Bordrocusu' }).click(); await nudge()
    await shot('g07-ceremony')
    await page.getByRole('button', { name: 'Tamam' }).click(); await nudge()
    if (await page.locator('.attention-chip', { hasText: 'Yılın Bordrocusu' }).count()) problems.push(`${tag}: the ceremony chip stayed after it was acknowledged`)
    await context.close()
  }
}

await browser.close()
stop()
console.log(`Screenshots: ${OUT}/`)
console.log(problems.length ? `Problems (${problems.length}):\n${[...new Set(problems)].join('\n')}` : 'No overflow or page errors.')
console.log(targets.length ? `Touch targets under 44 px (${new Set(targets).size}):\n${[...new Set(targets)].join('\n')}` : 'Every touch target is at least 44 px.')
if (process.env.CONTRAST) {
  console.log(contrastFindings.size ? `Contrast failures (${contrastFindings.size}) under theme ${THEME ?? 'varsayilan'}:` : `No contrast failures under theme ${THEME ?? 'varsayilan'}.`)
  for (const [line, screens] of contrastFindings) console.log(`${line}  [${[...screens].slice(0, 4).join(', ')}${screens.size > 4 ? `, +${screens.size - 4}` : ''}]`)
}
process.exit(0)
