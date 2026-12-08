// Screens for the incentive interface (stage C4a): the Teşvikler panel, the report and forecast lines, the people cards,
// the look editor, the informal-work card and the move-in card, at 360/390/430 px.
// Usage: SCREENS_PORT=5187 node tools/screens/incentives.mjs [out folder] [filter]   (default shots/incentives)
// THEME=gece (a src/theme/themes.ts id) shoots under that palette theme. WIDTHS=360,390 limits the widths.
// CONTRAST=1 also lists text and icons of the incentive parts under WCAG AA contrast (contrast.mjs).
// Besides the pictures it checks for horizontal overflow, touch targets under 44 px and page errors (printed, exit code 1).
// Like office.mjs it never sleeps: the page is polled with requestAnimationFrame until a state holds.
import { spawn } from 'node:child_process'
import { assertPortFree } from './server.mjs'
import { expectTheme, useTheme } from './theme.mjs'
import { guardPage, waitForGame, waitForScreen } from './ready.mjs'
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { scanContrast } from './contrast.mjs'

const PORT = Number(process.env.SCREENS_PORT ?? 5198)
const OUT = process.argv[2] ?? 'shots/incentives'
const FILTER = process.argv[3]
const THEME = process.env.THEME
const WIDTHS = process.env.WIDTHS ? process.env.WIDTHS.split(',').map(Number) : [360, 390, 430]
const HEIGHT = Number(process.env.SCREENS_HEIGHT ?? 740)
const problems = []
const contrast = new Map()

const frames = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))

/** Clears the notices that stand in front of a scenario (payroll note, renewal cards, coach cards) and waits until the page stays calm. */
async function settle(page, { keepEvent = false } = {}) {
  await page.waitForFunction((keep) => {
    const game = window.GAME
    if (!game?.state) return false
    const dirty = () => { window.__calm = 0; return false }
    if (game.state.payrollNotice) { game.dispatch({ type: 'ACK_PAYROLL_NOTICE' }); return dirty() }
    if (!keep && game.state.portfolio?.event) { game.dispatch({ type: 'RESOLVE_EVENT', choice: 'a' }); return dirty() }
    const renew = [...document.querySelectorAll('.event-choice')].find((b) => b.textContent.includes('Bu yılın fiyatıyla yenile'))
    if (renew) { renew.click(); return dirty() }
    const coach = document.querySelector('.coach-backdrop button')
    if (coach) { coach.click(); return dirty() }
    if (document.querySelector('.toast')) return dirty()
    window.__calm = (window.__calm ?? 0) + 1
    return window.__calm >= 3
  }, keepEvent, { polling: 'raf', timeout: 30000 })
  await page.evaluate(() => document.fonts.ready)
}

/** Horizontal overflow and touch targets under 44 px on what is on screen. */
async function audit(page, tag) {
  const found = await page.evaluate(() => {
    const w = document.documentElement.clientWidth
    const out = []
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === 'hidden') continue
      let clipped = false
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const o = getComputedStyle(a)
        if (/(hidden|clip|auto|scroll)/.test(o.overflowX + o.overflow)) { const ar = a.getBoundingClientRect(); if (ar.right <= w + 1 && ar.left >= -1) { clipped = true; break } }
      }
      if (clipped) continue
      if (r.right > w + 1 || r.left < -1) {
        const p = el.parentElement?.getBoundingClientRect()
        if (p && (p.right > w + 1 || p.left < -1)) continue
        out.push(`overflow ${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${(el.textContent ?? '').trim().slice(0, 40)}" ${Math.round(r.left)}..${Math.round(r.right)}`)
      }
    }
    for (const el of document.querySelectorAll('button, a[href], select, input:not([type="hidden"]), summary, [role="button"], [role="tab"], [role="radio"]')) {
      const r = el.getBoundingClientRect()
      const s = getComputedStyle(el)
      if (r.width === 0 || r.height === 0 || s.visibility === 'hidden' || s.display === 'none' || s.pointerEvents === 'none') continue
      // The hit area is the box grown by an absolutely placed ::before/::after (as capture.mjs measures it).
      let { left, top, right, bottom } = r
      for (const pseudo of ['::before', '::after']) {
        const p = getComputedStyle(el, pseudo)
        if (p.content === 'none' || p.position !== 'absolute') continue
        const n = (v) => (v.endsWith('px') ? parseFloat(v) : 0)
        left = Math.min(left, r.left + n(p.left)); top = Math.min(top, r.top + n(p.top))
        right = Math.max(right, r.right - n(p.right)); bottom = Math.max(bottom, r.bottom - n(p.bottom))
      }
      if (right - left < 43.5 || bottom - top < 43.5) out.push(`target ${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}" ${Math.round(right - left)}x${Math.round(bottom - top)}`)
    }
    const small = []
    for (const el of document.querySelectorAll('.inc-panel *, .person-badges *, .inc-hint *, .inc-supports *, .movein-incentives *, .finance-sub *, .mc-sub *')) {
      if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
      const size = parseFloat(getComputedStyle(el).fontSize)
      if (size < 13.99) small.push(`text ${el.tagName.toLowerCase()}.${[...el.classList].join('.')} ${size}px "${el.textContent.trim().slice(0, 30)}"`)
    }
    return [...out, ...small]
  })
  for (const line of found) problems.push(`${tag}: ${line}`)
}

await assertPortFree(PORT)

const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe' })
process.on('exit', () => server.kill())
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('vite did not start')), 30000)
  server.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(timer); resolve() } })
})
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))

/** Scenarios: name, url query, and the steps that take the shots. */
const url = (query) => `http://localhost:${PORT}/?tips=off&${query}`
const SCENARIOS = [
  {
    name: 'floor1', query: 'scenario=8&stop=midMonth&tab=finance',
    run: async ({ page, shot }) => { await panel(page); await shot('panel') },
  },
  {
    name: 'floor2', query: 'scenario=20&stop=midMonth&tab=finance',
    run: async ({ page, shot }) => {
      await panel(page); await shot('panel')
      await expand(page, 'Kadın istihdamı'); await expand(page, 'Genç istihdamı'); await shot('panel-open')
      await page.locator('.finance-report').scrollIntoViewIfNeeded(); await page.evaluate(() => document.querySelector('.finance-report').scrollIntoView({ block: 'start' })); await frames(page)
      await shot('forecast')
    },
  },
  {
    name: 'floor2-report', query: 'scenario=20&stop=report&tab=finance',
    run: async ({ page, shot }) => {
      await page.evaluate(() => document.querySelector('.finance-report')?.scrollIntoView({ block: 'start' })); await frames(page)
      await shot('finance-report')
      await panel(page); await shot('panel')
    },
  },
  {
    name: 'floor2-close', query: 'scenario=20&stop=report',
    run: async ({ page, shot }) => {
      await page.locator('.sheet-full').waitFor()
      await page.evaluate(() => { const b = document.querySelector('.mc-costs'); b?.scrollIntoView({ block: 'start' }) }); await frames(page)
      await shot('month-close')
      await page.locator('.sheet-full .sheet-body').evaluate((el) => el.scrollTo(0, el.scrollHeight)); await frames(page); await shot('month-close-bottom')
    },
  },
  {
    name: 'floor4', query: 'scenario=115&stop=midMonth&tab=finance',
    run: async ({ page, shot }) => {
      await panel(page); await shot('panel')
      await expand(page, 'Genç istihdamı'); await expand(page, 'Engelli istihdamı'); await expand(page, 'İlave istihdam'); await shot('panel-open')
    },
  },
  {
    name: 'floor4-report', query: 'scenario=115&stop=report&tab=finance',
    run: async ({ page, shot }) => {
      await page.evaluate(() => document.querySelector('.finance-report')?.scrollIntoView({ block: 'start' })); await frames(page)
      await shot('finance-report')
    },
  },
  {
    name: 'team', query: 'scenario=60&stop=midMonth&tab=team',
    run: async ({ page, shot }) => {
      // Candidates: a young woman, a disabled man and an İŞKUR graduate, so every tag and a hint show.
      await page.evaluate(async () => {
        const { hireHints } = await import('/src/game/incentiveView.ts')
        const state = window.GAME.state
        const pf = state.portfolio
        const born = (age) => state.month - age * 12 - 3
        const { disabled: _d, iskur: _i, ...base } = pf.candidates[0]
        const candidates = [
          { ...base, id: 'c-a', name: 'Elif Şahin', born: born(23) },
          { ...base, id: 'c-b', name: 'Mehmet Demir', born: born(41), disabled: true },
          { ...base, id: 'c-c', name: 'Ayşe Kaya', born: born(22), iskur: true },
          { ...base, id: 'c-d', name: 'Burak Çelik', born: born(35) },
        ]
        console.log('hints', JSON.stringify(hireHints({ ...pf, candidates }, candidates, state.month)))
        window.GAME.dispatch({ type: 'LOAD_STATE', state: { ...state, portfolio: { ...pf, candidates } } })
      })
      await settle(page)
      await shot('team')
      await page.locator('.team-screen .head-action').click()
      await page.locator('.pp-candidate').first().waitFor(); await frames(page)
      await shot('hire')
      await page.locator('.pp-candidate').nth(1).scrollIntoViewIfNeeded(); await frames(page); await shot('hire-2')
      await page.locator('.sheet .sheet-close').click(); await frames(page) // the hiring sheet (stage E2) closes with its X
      // An employee with a running support: the first card whose support list shows.
      const names = await page.evaluate(async () => {
        const { personSupports } = await import('/src/game/incentiveView.ts')
        const { incentiveStatus } = await import('/src/portfolio.ts')
        const s = window.GAME.state
        const status = incentiveStatus(s.portfolio, s.month)
        return s.portfolio.employees.filter((e) => personSupports(e, s.month, status).length > 0).map((e) => e.name)
      })
      console.log('supported', JSON.stringify(names))
      const name = names[0] ?? (await page.evaluate(() => window.GAME.state.portfolio.employees[0].name))
      await page.evaluate(() => document.querySelectorAll('details.team-group').forEach((d) => { d.open = true }))
      await page.locator('.person-row', { hasText: name }).first().click()
      await page.locator('.pp-profile').waitFor(); await frames(page)
      await shot('employee')
      await page.getByRole('button', { name: /Görünümü değiştir/ }).click()
      await page.locator('.creator').waitFor(); await frames(page)
      const body = await page.locator('.creator-body').count()
      if (body) problems.push('team: the look editor still shows the body switch')
      await shot('look-editor')
    },
  },
  {
    name: 'informal', query: 'scenario=20&stop=midMonth',
    run: async ({ page, shot }) => {
      await page.evaluate(() => {
        const state = window.GAME.state
        const hire = state.portfolio.employees[state.portfolio.employees.length - 1]
        window.GAME.dispatch({ type: 'LOAD_STATE', state: { ...state, portfolio: { ...state.portfolio, event: { id: 'informal', clientId: null, employeeId: hire.id, amount: Math.round(hire.salary * 21.75 / 100) * 3 } } } })
      })
      // The waiting card is a chip on the scene; it opens when tapped (nothing opens by itself).
      await page.getByRole('button', { name: /Olay kartı bekliyor/ }).click()
      await page.locator('.event-sheet').waitFor()
      await frames(page); await shot('card')
      await page.locator('.event-choice').first().click()
      await page.locator('.toast').waitFor(); await frames(page)
      console.log('toast', JSON.stringify(await page.locator('.toast').innerText()))
      await shot('result-toast')
      await page.locator('.toast').click().catch(() => {})
      await page.evaluate(() => window.GAME.dispatch({ type: 'ACK_PAYROLL_NOTICE' }))
      await page.locator('.bottom-nav button', { hasText: 'İşletme' }).click(); await frames(page)
      await panel(page); await shot('panel-warning')
    },
  },
  {
    name: 'movein', query: 'scenario=20&stop=monthStart',
    run: async ({ page, shot }) => {
      await settle(page)
      await page.evaluate(() => { const s = window.GAME.state; window.GAME.dispatch({ type: 'LOAD_STATE', state: { ...s, cash: s.cash + 9_000_000_000_00 } }) })
      await settle(page)
      await page.evaluate(() => window.GAME.dispatch({ type: 'UPGRADE_OFFICE' }))
      await page.locator('[aria-label="Yeni ofis"]').waitFor({ timeout: 8000 }).catch(() => problems.push('movein: no move-in card after UPGRADE_OFFICE'))
      await frames(page); await shot('move-in-3')
    },
  },
]

async function panel(page) {
  await page.locator('.inc-panel').waitFor()
  await page.evaluate(() => document.querySelector('.inc-panel').scrollIntoView({ block: 'start' }))
  await frames(page)
}
async function expand(page, label) {
  const row = page.locator('.inc-head', { hasText: label }).first()
  if (await row.count() && (await row.evaluate((el) => el.tagName)) === 'BUTTON') { await row.click(); await frames(page) }
}

mkdirSync(OUT, { recursive: true })
for (const sc of SCENARIOS.filter((s) => !FILTER || s.name.includes(FILTER))) {
  for (const width of WIDTHS) {
    const context = await browser.newContext({ viewport: { width, height: HEIGHT }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
    const page = guardPage(await context.newPage(), `${sc.name}@${width}`)
    const tag = `${sc.name}@${width}`
    page.on('pageerror', (e) => problems.push(`${tag}: page error ${e.message}`))
    page.on('console', (m) => { if (['hints', 'supported', 'toast'].some((p) => m.text().startsWith(p))) console.log(`${tag} ${m.text()}`) })
    await useTheme(context, THEME)
    await page.goto(url(sc.query))
    await waitForGame(page, 'after goto')
    await settle(page, { keepEvent: sc.name === 'informal' })
    await expectTheme(page, THEME)
    const dir = `${OUT}/${THEME ?? 'default'}/${width}`
    mkdirSync(dir, { recursive: true })
    const shot = async (name) => {
      await waitForScreen(page, name); await frames(page); await audit(page, `${tag}/${name}`)
      if (process.env.CONTRAST) for (const line of await page.evaluate(scanContrast)) if (/inc-|person-|movein|finance-sub|finance-group|mc-sub|mc-group|decision-impact/.test(line)) contrast.set(line, `${tag}/${name}`)
      await page.screenshot({ path: `${dir}/${sc.name}-${name}.png` }) }
    // console.log from page code is forwarded above; run the scenario's steps
    try { await sc.run({ page, shot }) } catch (e) { problems.push(`${tag}: ${String(e.message).split('\n')[0]}`); await page.screenshot({ path: `${dir}/${sc.name}-failed.png` }).catch(() => {}) }
    await context.close()
  }
}
await browser.close()
console.log(problems.length ? `Problems (${problems.length}):\n${[...new Set(problems)].join('\n')}` : 'No overflow, small target, small text or page error.')
if (process.env.CONTRAST) console.log(contrast.size ? `Contrast failures (${contrast.size}):\n${[...contrast].map(([l, w]) => `${l}  [${w}]`).join('\n')}` : 'No contrast failures.')
console.log(`Screenshots: ${OUT}/`)
process.exit(problems.length ? 1 : 0)
