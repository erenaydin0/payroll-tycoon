// Screens for the spending places (stage C4b): the Harcama panel (benefits with their ramp, certificates, the marketing picker
// at capacity and with free capacity, reputation investments, documents), certificates and supports on a person card, the
// missing-document terms on a client row, a client sheet and an offer card, the opportunity card, the forecast with tax and the
// month report lines, at 360/390/430 px.
// Usage: SCREENS_PORT=5203 node tools/screens/spending.mjs [out folder] [filter]   (default shots/spending)
// THEME=gece (a src/theme/themes.ts id) shoots under that palette theme. WIDTHS=360,390 limits the widths.
// Besides the pictures it checks for horizontal overflow, touch targets under 44 px, text under 14 px and page errors
// (printed, exit code 1). Like incentives.mjs it never sleeps: the page is polled with requestAnimationFrame.
import { spawn } from 'node:child_process'
import { assertPortFree } from './server.mjs'
import { expectTheme, useTheme } from './theme.mjs'
import { guardPage, waitForGame, waitForScreen } from './ready.mjs'
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'

const PORT = Number(process.env.SCREENS_PORT ?? 5203)
const OUT = process.argv[2] ?? 'shots/spending'
const FILTER = process.argv[3]
const THEME = process.env.THEME
const WIDTHS = process.env.WIDTHS ? process.env.WIDTHS.split(',').map(Number) : [360, 390, 430]
const HEIGHT = Number(process.env.SCREENS_HEIGHT ?? 740)
const problems = []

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
    for (const el of document.querySelectorAll('.sp-panel *, .cert-main *, .cert-badge, .doc-terms *, .inc-supports *, .mc-costs .mc-row *, .finance-report *')) {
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

const url = (query) => `http://localhost:${PORT}/?tips=off&${query}`

/**
 * Changes the running game: `body` is the text of a function of (s, lib) that returns the next state. `lib` carries the
 * game's own builders (newClient, feeFor, docsRequired...), so the saves stay valid under the real rules.
 */
async function patch(page, body, { keepEvent = false } = {}) {
  await page.evaluate(async (code) => {
    const portfolio = await import('/src/portfolio.ts')
    const rules = await import('/src/portfolio/spendingRules.ts')
    const { priceIndex } = await import('/src/inflation.ts')
    const lib = { ...portfolio, docsRequired: rules.docsRequired, priceIndex }
    const state = window.GAME.state
    const next = new Function('s', 'lib', code)(state, lib)
    window.GAME.dispatch({ type: 'LOAD_STATE', state: next })
  }, body)
  await settle(page, { keepEvent })
}
const RICH = 's.cash + 50_000_000_000'

async function openTab(page, label) {
  await page.locator('.bottom-nav button', { hasText: label }).click(); await frames(page)
}
async function openSpend(page) {
  await openTab(page, 'Yatırım')
  await page.getByRole('tab', { name: 'Harcama' }).click(); await page.locator('.sp-panel').waitFor(); await frames(page)
}
async function scrollTo(page, selector, block = 'start') {
  await page.evaluate(([sel, b]) => document.querySelector(sel)?.scrollIntoView({ block: b }), [selector, block]); await frames(page)
}
async function scrollToText(page, selector, text) {
  await page.evaluate(([sel, t]) => [...document.querySelectorAll(sel)].find((el) => el.textContent.includes(t))?.scrollIntoView({ block: 'start' }), [selector, text]); await frames(page)
}

/** Scenarios: name, url query, and the steps that take the shots. */
const SCENARIOS = [
  {
    name: 'floor1', query: 'scenario=8&stop=midMonth',
    run: async ({ page, shot }) => { await openSpend(page); await shot('panel-locked') },
  },
  {
    name: 'floor2', query: 'scenario=20&stop=midMonth',
    run: async ({ page, shot }) => {
      await patch(page, `return { ...s, cash: ${RICH} }`)
      await openSpend(page)
      await shot('panel')
      // A real switch: the meal card, then the feedback line the action wrote.
      await page.getByRole('switch', { name: 'Yemek kartı' }).click(); await frames(page)
      await scrollTo(page, '.sp-panel'); await shot('benefit-on')
      // Benefits already running for a few months: the ramp bar and the "oturdu" state.
      await patch(page, `return { ...s, portfolio: { ...s.portfolio, benefits: { meal: s.month - 3, health: s.month - 1 } } }`)
      await scrollTo(page, '.sp-panel'); await shot('benefits-ramp')
      await page.getByRole('switch', { name: 'Servis' }).click(); await page.getByRole('switch', { name: 'Servis' }).click(); await frames(page)
      await scrollTo(page, '.sp-feedback'); await shot('benefit-off-feedback')
      await scrollToText(page, '.section-label', 'SERTİFİKALAR'); await shot('certificates-summary')
      // Marketing with free capacity: the whole picker and a chosen step.
      await patch(page, `return { ...s, portfolio: { ...s.portfolio, clients: s.portfolio.clients.slice(0, 1) } }`)
      await scrollToText(page, '.section-label', 'PAZARLAMA'); await shot('marketing-free')
      await page.getByRole('radio', { name: /Dijital reklam ve iş ağı ilanı/ }).click(); await frames(page)
      await shot('marketing-step2')
      // At capacity: more clients than the team can carry.
      await patch(page, `const pf = s.portfolio; const index = lib.priceIndex(pf.seed, s.month)
        const pool = lib.CLIENT_CATALOG.filter((e) => !pf.clients.some((c) => c.id === e.id))
        const clients = [...pf.clients]
        for (const e of pool) { if (lib.workloadOf(clients) >= lib.capacityOf(pf) * 0.97) break; clients.push(lib.newClient(e, s.month, false, index)) }
        return { ...s, portfolio: { ...pf, clients } }`)
      await scrollToText(page, '.section-label', 'PAZARLAMA'); await shot('marketing-capacity')
      await scrollToText(page, '.section-label', 'İTİBAR'); await shot('reputation')
      await page.getByRole('button', { name: /Basın bülteni: Yap/ }).click(); await frames(page)
      await shot('reputation-cooldown')
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.locator('.sp-opportunity').scrollIntoViewIfNeeded(); await frames(page); await shot('documents-locked-and-opportunity')
    },
  },
  {
    name: 'floor2-finance', query: 'scenario=20&stop=midMonth&tab=finance',
    run: async ({ page, shot }) => {
      await patch(page, `return { ...s, cash: ${RICH}, portfolio: { ...s.portfolio, benefits: { meal: s.month - 1 }, marketing: 2 } }`)
      await scrollTo(page, '.finance-report'); await shot('forecast')
      await page.evaluate(() => window.scrollBy(0, 400)); await frames(page); await shot('forecast-bottom')
    },
  },
  {
    name: 'floor2-close', query: 'scenario=20&stop=report',
    run: async ({ page, shot }) => {
      // Layout check of the cost rows: the closed month gets a one-off, a benefit and a marketing line (the sums are not re-derived).
      await patch(page, `const pf = s.portfolio; const last = pf.history[pf.history.length - 1]
        const extra = { moveCost: 123_456_700, benefits: 90_000_000, marketing: 70_000_000 }
        return { ...s, portfolio: { ...pf, history: [...pf.history.slice(0, -1), { ...last, ...extra, expenses: last.expenses + extra.moveCost + extra.benefits + extra.marketing, net: last.net - extra.moveCost - extra.benefits - extra.marketing }] } }`)
      await page.locator('.sheet-full').waitFor()
      await page.evaluate(() => document.querySelector('.mc-costs')?.scrollIntoView({ block: 'start' })); await frames(page)
      await shot('month-close')
      await page.locator('.sheet-full .sheet-body').evaluate((el) => el.scrollTo(0, el.scrollHeight)); await frames(page); await shot('month-close-bottom')
    },
  },
  {
    name: 'floor2-report', query: 'scenario=20&stop=report&tab=finance',
    run: async ({ page, shot }) => {
      await patch(page, `const pf = s.portfolio; const last = pf.history[pf.history.length - 1]
        return { ...s, portfolio: { ...pf, history: [...pf.history.slice(0, -1), { ...last, benefits: 90_000_000, marketing: 70_000_000 }] } }`)
      await scrollTo(page, '.finance-report'); await shot('finance-report')
    },
  },
  {
    name: 'floor2-opportunity', query: 'scenario=20&stop=midMonth',
    run: async ({ page, shot }) => {
      await patch(page, `const pf = s.portfolio; const index = lib.priceIndex(pf.seed, s.month)
        const taken = new Set([...pf.clients.map((c) => c.id), ...pf.offerIds])
        const pool = lib.CLIENT_CATALOG.filter((e) => !taken.has(e.id) && (e.minLevel ?? 1) <= pf.level && e.deadline > pf.week).slice(0, 3)
        const fees = pool.reduce((sum, e) => sum + lib.feeFor(e, e.payrolls, 0, index), 0)
        return { ...s, portfolio: { ...pf, event: { id: 'opportunity', clientId: null, employeeId: null, amount: fees * 5, clients: pool.map((e) => e.id) } } }`, { keepEvent: true })
      await page.getByRole('button', { name: /Olay kartı bekliyor/ }).click()
      await page.locator('.event-sheet').waitFor(); await frames(page)
      await shot('card')
      await page.locator('.event-sheet .sheet-body').evaluate((el) => el.scrollTo(0, el.scrollHeight)); await frames(page); await shot('card-bottom')
    },
  },
  {
    name: 'floor3-team', query: 'scenario=60&stop=midMonth&tab=team',
    run: async ({ page, shot }) => {
      // Generated employees may already hold the certificates this floor sells: start from none so one can be bought.
      await patch(page, `return { ...s, cash: ${RICH}, portfolio: { ...s.portfolio, employees: s.portfolio.employees.map((e) => ({ ...e, certs: [] })) } }`)
      const name = await page.evaluate(async () => {
        const { personSupports } = await import('/src/game/incentiveView.ts')
        const { incentiveStatus } = await import('/src/portfolio.ts')
        const s = window.GAME.state
        const status = incentiveStatus(s.portfolio, s.month)
        const supported = s.portfolio.employees.filter((e) => personSupports(e, s.month, status).length > 0)
        console.log('supported', JSON.stringify(supported.map((e) => e.name)))
        return (supported[0] ?? s.portfolio.employees[0]).name
      })
      await page.evaluate(() => document.querySelectorAll('details.team-group').forEach((d) => { d.open = true }))
      await page.locator('.person-row', { hasText: name }).first().click()
      await page.locator('.pp-profile').waitFor(); await frames(page)
      await shot('person')
      await scrollTo(page, '[aria-label="Sertifikalar"]'); await shot('certificates')
      await page.locator('.cert-buy:not([disabled])').first().click(); await frames(page)
      await scrollTo(page, '[aria-label="Sertifikalar"]'); await shot('certificate-bought')
    },
  },
  {
    name: 'floor4-docs', query: 'scenario=115&stop=midMonth',
    run: async ({ page, shot }) => {
      // A client and an open offer that both ask for KVKK, so the panel, the client row and the offer card have something to say.
      await patch(page, `const pf = s.portfolio; const index = lib.priceIndex(pf.seed, s.month)
        const asking = lib.CLIENT_CATALOG.filter((e) => lib.docsRequired(e.payrolls).includes('kvkk') && !pf.clients.some((c) => c.id === e.id) && e.deadline >= pf.week)
        const client = lib.newClient(asking[0], s.month, false, index)
        return { ...s, cash: ${RICH}, portfolio: { ...pf, level: 4, documents: undefined, clients: [...pf.clients, client], offerIds: [asking[1].id, ...pf.offerIds.filter((id) => id !== asking[1].id)] } }`)
      await page.getByRole('button', { name: 'Tamam' }).click(); await frames(page) // the "Yönetim katı" move-in notice a forced floor 4 raises
      await openSpend(page)
      await scrollToText(page, '.section-label', 'BELGELER'); await shot('documents')
      await openTab(page, 'Müşteriler')
      await page.locator('.customer-list-row .doc-flag').first().scrollIntoViewIfNeeded(); await frames(page)
      await shot('client-row')
      await page.locator('.customer-list-row', { hasText: 'belge eksik' }).first().locator('.client-detail-trigger').click()
      await page.locator('.doc-terms').waitFor(); await frames(page); await shot('client-sheet')
      await page.keyboard.press('Escape'); await frames(page)
      if (await page.locator('.sheet-backdrop').count()) await page.locator('.sheet-backdrop').first().click({ position: { x: 4, y: 4 } })
      await page.getByRole('button', { name: /Yeni müşteri/ }).click(); await frames(page)
      await page.locator('.doc-terms').first().waitFor(); await frames(page)
      await page.evaluate(() => document.querySelector('.doc-terms')?.scrollIntoView({ block: 'center' })); await frames(page); await shot('offer')
      await page.locator('.back-button').click(); await frames(page)
      await openSpend(page)
      await scrollToText(page, '.section-label', 'BELGELER')
      await page.getByRole('button', { name: /KVKK uyum denetimi: Al/ }).click(); await frames(page)
      await shot('document-bought')
      // The fifth floor adds ISO 27001 (the rules see the same office, only the floor differs).
      await patch(page, `return { ...s, portfolio: { ...s.portfolio, level: 5 } }`)
      await scrollToText(page, '.section-label', 'BELGELER'); await shot('documents-floor5')
    },
  },
]

mkdirSync(OUT, { recursive: true })
for (const sc of SCENARIOS.filter((s) => !FILTER || s.name.includes(FILTER))) {
  for (const width of WIDTHS) {
    const context = await browser.newContext({ viewport: { width, height: HEIGHT }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
    const page = guardPage(await context.newPage(), `${sc.name}@${width}`)
    const tag = `${sc.name}@${width}`
    page.on('pageerror', (e) => problems.push(`${tag}: page error ${e.message}`))
    page.on('console', (m) => { if (['supported'].some((p) => m.text().startsWith(p))) console.log(`${tag} ${m.text()}`) })
    await useTheme(context, THEME)
    await page.goto(url(sc.query))
    await waitForGame(page, 'after goto')
    await settle(page, { keepEvent: false })
    await expectTheme(page, THEME)
    const dir = `${OUT}/${THEME ?? 'default'}/${width}`
    mkdirSync(dir, { recursive: true })
    const shot = async (name) => {
      await page.waitForSelector('.toast', { state: 'detached', timeout: 15000 }).catch(() => {})
      await waitForScreen(page, name); await frames(page); await audit(page, `${tag}/${name}`)
      await page.screenshot({ path: `${dir}/${sc.name}-${name}.png` }) }
    // console.log from page code is forwarded above; run the scenario's steps
    try { await sc.run({ page, shot }) } catch (e) { problems.push(`${tag}: ${String(e.message).split('\n')[0]}`); await page.screenshot({ path: `${dir}/${sc.name}-failed.png` }).catch(() => {}) }
    await context.close()
  }
}
await browser.close()
console.log(problems.length ? `Problems (${problems.length}):\n${[...new Set(problems)].join('\n')}` : 'No overflow, small target, small text or page error.')
console.log(`Screenshots: ${OUT}/`)
process.exit(problems.length ? 1 : 0)
