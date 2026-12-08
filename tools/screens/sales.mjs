// Screens for the sales UI (stage F2): the funnel on floors 1-4 (empty, mixed stages, a rival client, a tender, an expiring lead),
// quick accept, a table played to a deal and one to a walk-away with the second chance, the tender form and its report, the fair stand
// (before, during, after), the sales team, the Kaşe services (with the "N Kaşe eksik" state), the standing-order rows and the January talk,
// at 360/390/430 px.
// Usage: SCREENS_PORT=5219 node tools/screens/sales.mjs [out folder] [filter]   (default shots/sales)
//   SCREENS_URL=http://localhost:5219  use a running dev server instead of starting one
//   THEME=gece shoots under that palette theme (one width, 390, unless WIDTHS is set). WIDTHS=360,390 limits the widths.
// Besides the pictures it checks horizontal overflow, touch targets under 44 px, text under 14 px in the sales UI, notes that mention
// SALES_LOADING / SERVICE_LOADING (a lazy-wiring bug) and page errors (printed, exit code 1). Every picture waits for the real screen
// (ready.mjs): a captured loader is a failed capture.
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { expectTheme, useTheme } from './theme.mjs'
import { guardPage, waitForGame, waitForScreen } from './ready.mjs'

const PORT = Number(process.env.SCREENS_PORT ?? 5219)
const OUT = process.argv[2] ?? 'shots/sales'
const FILTER = process.argv[3]
const THEME = process.env.THEME
const WIDTHS = process.env.WIDTHS ? process.env.WIDTHS.split(',').map(Number) : [360, 390, 430]
const HEIGHT = Number(process.env.SCREENS_HEIGHT ?? 740)
const problems = []

const frames = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))

/** Clears the notices in front of a scenario and waits until the page stays calm. */
async function settle(page, { keepDialog = false } = {}) {
  await page.waitForFunction((dialog) => {
    const game = window.GAME
    if (!game?.state) return false
    const dirty = () => { window.__calm = 0; return false }
    if (game.state.payrollNotice) { game.dispatch({ type: 'ACK_PAYROLL_NOTICE' }); return dirty() }
    if (game.state.portfolio?.event) { game.dispatch({ type: 'RESOLVE_EVENT', choice: 'a' }); return dirty() }
    if (!dialog && game.state.away) { game.dispatch({ type: 'ACK_AWAY_SUMMARY' }); return dirty() }
    const coach = document.querySelector('.coach-backdrop button')
    if (coach) { coach.click(); return dirty() }
    if (document.querySelector('.toast') || document.querySelector('.pixel-loader')) return dirty()
    window.__calm = (window.__calm ?? 0) + 1
    return window.__calm >= 3
  }, keepDialog, { polling: 'raf', timeout: 30000 })
  await page.evaluate(() => document.fonts.ready)
}

// The sales UI: what the audits look at. Targets are checked inside sheets, the funnel page and the standing-order rows.
const SALES_SCOPE = '.sl-funnel, .sl-table, .sl-tender, .sl-fair, .sl-team, .sl-result, .sl-hand-wrap, .sl-foot-stack, .order-sales, .sl-talk'

async function audit(page, tag) {
  const found = await page.evaluate((scope) => {
    const w = document.documentElement.clientWidth
    const out = []
    const inScope = (el) => !!el.closest(scope) || !!el.closest('.sheet:has(.sl-table, .sl-tender, .sl-fair, .sl-team, .sl-result, .sl-hand-wrap, .sl-foot-stack)')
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
    for (const el of document.querySelectorAll('button, select, input, summary')) {
      if (!inScope(el)) continue
      const r = el.getBoundingClientRect()
      const s = getComputedStyle(el)
      if (r.width === 0 || r.height === 0 || s.visibility === 'hidden' || s.display === 'none' || s.pointerEvents === 'none') continue
      if (el.closest('.help-button, .sheet-backdrop[aria-hidden]')) continue
      if (r.width < 43.5 || r.height < 43.5) out.push(`target ${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`)
    }
    for (const el of document.querySelectorAll('body *')) {
      if (!inScope(el)) continue
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === 'hidden') continue
      const size = parseFloat(getComputedStyle(el).fontSize)
      if (size < 13.99) out.push(`text ${el.tagName.toLowerCase()}.${[...el.classList].join('.')} ${size}px "${el.textContent.trim().slice(0, 30)}"`)
    }
    for (const el of document.querySelectorAll('.sheet-note-toast, .toast, [role="status"]')) {
      if (/SALES_LOADING|SERVICE_LOADING|hazırlanıyor; birazdan/.test(el.textContent ?? '')) out.push(`loading note "${el.textContent.trim().slice(0, 60)}"`)
    }
    return out
  }, SALES_SCOPE)
  for (const line of found) problems.push(`${tag}: ${line}`)
}

let server = null
let base = process.env.SCREENS_URL
if (!base) {
  base = `http://localhost:${PORT}`
  server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe' })
  process.on('exit', () => server.kill())
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('vite did not start')), 30000)
    server.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(timer); resolve() } })
  })
}
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))
const url = (query) => `${base}/?tips=off&${query}`

/** Changes the running game: `body` is a function body of (s, lib) returning the next state. */
async function patch(page, body, opts) {
  await page.evaluate(async (code) => {
    const lib = { ...(await import('/src/portfolio.ts')), ...(await import('/src/portfolio/sales.ts')), ...(await import('/src/portfolio/catalog.ts')) }
    window.GAME.dispatch({ type: 'LOAD_STATE', state: new Function('s', 'lib', code)(window.GAME.state, lib) })
  }, body)
  await settle(page, opts)
}
const game = (page, fn, arg) => page.evaluate(fn, arg)
const levelOf = (level, extra = '') => `const level = ${level}; const staff = ['nermin', 'cem', 'elif', 'derya'].filter((id) => ({ nermin: 2, cem: 3, elif: 3, derya: 4 })[id] <= level)
  return { ...s, portfolio: { ...s.portfolio, level, tekir: true, koksal: level >= 4, staff, perks: [...new Set([...(s.portfolio.perks ?? []), 'sales'])], employees: s.portfolio.employees.slice(0, 8), board: undefined${extra} } }`

// The first catalog client that is not ours, is not on the list, and fits the floor.
const PICK = `const pf = s.portfolio; const pick = (n, test = () => true) => lib.CLIENT_CATALOG.filter((e) => !pf.clients.some((c) => c.id === e.id) && !pf.offerIds.includes(e.id) && (e.minLevel ?? 1) <= pf.level && e.deadline >= pf.week && test(e.payrolls)).slice(0, n).map((e) => e.id)`

const openTab = async (page, label) => { await page.locator('.bottom-nav button', { hasText: label }).click(); await frames(page) }
/** Closes the floor-up and ceremony sheets a patched level raises. */
const dismissSheets = async (page) => {
  await page.locator('.sheet').first().waitFor({ timeout: 2500 }).catch(() => {})
  for (let i = 0; i < 4; i += 1) {
    const ok = page.locator('.sheet').getByRole('button', { name: 'Tamam' })
    if (!(await ok.count())) return
    await ok.first().click(); await frames(page)
  }
}
const openFunnel = async (page) => {
  await dismissSheets(page)
  await openTab(page, 'Müşteriler')
  await page.locator('.head-action', { hasText: 'Yeni müşteri' }).click()
  await page.locator('.sl-funnel').waitFor()
  await waitForScreen(page, 'funnel', { expect: '.sl-lead, .empty-state' })
}
const scrollTo = async (page, selector) => { await page.evaluate((sel) => { document.querySelector(sel)?.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70) }, selector); await frames(page) }
const closeSheet = async (page) => { await page.locator('.sheet-close').last().click(); await frames(page) }
const dialogOpen = (page, selector) => page.locator(`.sheet ${selector}`).first().waitFor()

/** Plays the table with `choose` (`best`: the card with the most points, `worst`: the least) until the result shows. */
async function playTable(page, choose, shot, tag) {
  const cards = page.locator('.sl-card')
  for (let turn = 0; turn < 9; turn += 1) {
    if (await page.locator('.sl-result').count()) return
    const labels = await cards.evaluateAll((els) => els.map((el, i) => ({ i, pts: Number((el.querySelector('i')?.textContent ?? '').replace(/[^0-9]/g, '')) || 0, counter: el.classList.contains('is-counter') })))
    if (choose === 'last') labels.reverse()
    const sorted = choose === 'last' ? labels : [...labels].sort((a, b) => (choose === 'best' ? (Number(b.counter) - Number(a.counter)) || (b.pts - a.pts) : (a.pts - b.pts) || (Number(a.counter) - Number(b.counter))))
    await cards.nth(sorted[0].i).click()
    await frames(page)
    if (turn === 1 && shot) await shot(`${tag}-mid`)
    await page.locator('.sl-play').click()
    await frames(page)
  }
}

const SCENARIOS = [
  { name: 'floor1-empty', query: 'scenario=5&stop=midMonth', run: async ({ page, shot }) => {
    await patch(page, "return { ...s, portfolio: { ...s.portfolio, offerIds: [], sales: undefined } }")
    await openFunnel(page); await shot('empty')
  } },
  { name: 'floor1-quick', query: 'scenario=5&stop=midMonth', run: async ({ page, shot, check }) => {
    await patch(page, `${PICK}; return { ...s, portfolio: { ...pf, offerIds: [...pf.offerIds, ...pick(3)] } }`)
    await openFunnel(page); await shot('funnel')
    const before = await game(page, () => window.GAME.state.portfolio.clients.length)
    await page.locator('.sl-lead').first().getByRole('button', { name: /Hızlı kabul/ }).click(); await frames(page)
    check((await game(page, () => window.GAME.state.portfolio.clients.length)) === before + 1, 'quick accept signs the client with one tap')
    await shot('after-quick')
  } },
  { name: 'floor2-funnel', query: 'scenario=20&stop=monthStart&kase=300', run: async ({ page, shot }) => {
    await patch(page, `${PICK}; const [a, b, c] = pick(3); const now = lib.weekIndex(s.month, pf.week)
      const leads = { ...pf.sales?.leads, [a]: { source: 'gossip', until: now + 3, kind: 'rival', rival: 'kartal' }, [b]: { source: 'marketing', until: now + 1 }, [c]: { source: 'referral', until: now + 3, prep: true } }
      return { ...s, portfolio: { ...pf, tekir: true, offerIds: [...pf.offerIds, a, b, c], sales: { ...pf.sales, leads } } }`)
    await openFunnel(page); await shot('top')
    await scrollTo(page, '.sl-group'); await shot('list')
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await frames(page); await shot('bottom')
  } },
  { name: 'floor2-services', query: 'scenario=20&stop=monthStart&kase=5', run: async ({ page, shot }) => {
    await openFunnel(page)
    await page.locator('.sl-lead').first().getByRole('button', { name: /Dosya hazırla/ }).click(); await frames(page); await shot('prep-short')
    await page.locator('.kase-sheet, .sheet').last().waitFor().catch(() => {})
    await frames(page); await shot('kase-sheet')
  } },
  { name: 'floor2-prep', query: 'scenario=20&stop=monthStart&kase=300', run: async ({ page, shot, check }) => {
    await openFunnel(page)
    await page.locator('.sl-lead').first().getByRole('button', { name: /Dosya hazırla/ }).click(); await frames(page)
    check((await page.locator('.sl-prep').count()) === 1, 'the preparation file shows the client personality')
    await shot('prep-bought')
  } },
  { name: 'floor2-table-deal', query: 'scenario=20&stop=monthStart&kase=300', run: async ({ page, shot, check }) => {
    await openFunnel(page)
    await page.locator('.sl-lead').first().getByRole('button', { name: 'Masaya otur' }).click()
    await page.locator('.sl-table').waitFor(); await waitForScreen(page, 'table'); await shot('start')
    await playTable(page, 'best', shot, 'deal')
    await page.locator('.sl-result').waitFor(); await shot('result')
    check(/anlaştı|kalktı/.test(await page.locator('.sl-result h3').innerText()), 'the table ends with a result screen')
    await page.getByRole('button', { name: 'Tamam' }).click(); await frames(page)
  } },
  { name: 'floor2-table-walk', query: 'scenario=20&stop=monthStart&kase=300', run: async ({ page, shot, check }) => {
    await openFunnel(page)
    await page.locator('.sl-lead').first().getByRole('button', { name: 'Masaya otur' }).click()
    await page.locator('.sl-table').waitFor(); await waitForScreen(page, 'table')
    await closeSheet(page)
    // a short fuse: the talk gets 4 rounds fewer, so the same weak play ends in a walk-away
    await patch(page, "const t = s.portfolio.sales.table; return { ...s, portfolio: { ...s.portfolio, sales: { ...s.portfolio.sales, table: { ...t, extra: -4 } } } }")
    check((await page.locator('.sl-seated').count()) === 1, 'a table left open shows up on the funnel')
    await page.locator('.sl-seated').getByRole('button', { name: 'Masaya dön' }).click(); await page.locator('.sl-table').waitFor(); await frames(page)
    await playTable(page, 'last', shot, 'walk')
    await page.locator('.sl-result').waitFor(); await shot('result')
    check(await page.locator('.sl-result.is-walked').count() === 1, 'the weakest cards end in a walk-away')
    // the dev build has no ad provider: the second chance is hidden unless VIP (covered in adsView.test.ts)
    check((await page.getByRole('button', { name: /bir tur daha/ }).count()) === 0, 'the second chance stays hidden without an ad provider')
  } },
]


// A floor: staff, sales corner and a mix of leads (rival, tender, expiring, prepared).
const STAFF_AT = `const level = %L; const staff = ['nermin', 'cem', 'elif', 'derya'].filter((id) => ({ nermin: 2, cem: 3, elif: 3, derya: 4 })[id] <= level)`
const withLevel = (level, extra = '') => `${STAFF_AT.replace('%L', level)}
  return { ...s, portfolio: { ...s.portfolio, level, tekir: true, koksal: level >= 4, staff, perks: [...new Set([...s.portfolio.perks, 'sales'])], employees: s.portfolio.employees.slice(0, 8), board: undefined } }${extra}`
const MIXED = (level) => `${STAFF_AT.replace('%L', level)}; const pf0 = { ...s.portfolio, level, tekir: true, koksal: level >= 4, staff, perks: [...new Set([...s.portfolio.perks, 'sales'])], employees: s.portfolio.employees.slice(0, 8), board: undefined }
  const pf = pf0; ${PICK.replace('const pf = s.portfolio; ', '')}
  const [a, b, c, d] = pick(4); const now = lib.weekIndex(s.month, pf.week)
  const leads = { ...pf.sales?.leads, [a]: { source: 'gossip', until: now + 3, kind: 'rival', rival: 'kartal' }, [b]: { source: 'marketing', until: now + 1 }, [c]: { source: 'referral', until: now + 3, prep: true }, [d]: { source: 'marketing', until: now + 3, kind: 'tender', rival: 'kartal' } }
  return { ...s, portfolio: { ...pf, offerIds: [...pf.offerIds, a, b, c, d], sales: { ...pf.sales, leads } } }`

SCENARIOS.push(
  { name: 'floor3-funnel', query: 'scenario=30&stop=monthStart&kase=300', run: async ({ page, shot }) => {
    await patch(page, MIXED(3)); await openFunnel(page); await shot('top')
    await scrollTo(page, '.sl-group'); await shot('list')
  } },
  { name: 'floor4-funnel', query: 'scenario=40&stop=monthStart&kase=300', run: async ({ page, shot }) => {
    await patch(page, MIXED(4)); await openFunnel(page); await shot('top')
    await scrollTo(page, '.sl-group'); await shot('list')
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await frames(page); await shot('bottom')
  } },
  { name: 'floor4-rival-table', query: 'scenario=40&stop=monthStart&kase=300', run: async ({ page, shot, check }) => {
    await patch(page, MIXED(4)); await openFunnel(page)
    await page.locator('.sl-lead', { hasText: /rakip|Rakip/ }).first().getByRole('button', { name: 'Masaya otur' }).click()
    await page.locator('.sl-table').waitFor(); await waitForScreen(page, 'table'); await shot('start')
    check((await page.locator('.sl-table').count()) === 1, 'a rival client reaches the table')
    await closeSheet(page)
  } },
  { name: 'floor4-tender', query: 'scenario=40&stop=monthStart&kase=300', run: async ({ page, shot, check }) => {
    await patch(page, MIXED(4)); await openFunnel(page)
    await page.locator('.sl-lead', { hasText: /ihale|İhale|Zarf/ }).first().getByRole('button', { name: /Zarfı hazırla/ }).click()
    await page.locator('.sl-tender').waitFor(); await waitForScreen(page, 'tender'); await shot('form')
    const before = await page.locator('.sl-score-total b').innerText()
    await page.locator('.sl-tender .stepper button, .sl-tender [role=button]').first().click().catch(() => {}); await frames(page)
    check((await page.locator('.sl-score').count()) === 1, 'the tender form shows a live score')
    await page.getByRole('button', { name: /Zarfı ver/ }).click(); await frames(page)
    await page.locator('.sl-result').waitFor(); await shot('report')
    check(before.length > 0, 'the score has a value')
    await page.getByRole('button', { name: 'Tamam' }).click(); await frames(page)
  } },
  { name: 'floor4-tender-default', query: 'scenario=40&stop=monthStart&kase=300', run: async ({ page, shot, check }) => {
    await patch(page, MIXED(4)); await openFunnel(page)
    await page.locator('.sl-lead', { hasText: /ihale|İhale|Zarf/ }).first().getByRole('button', { name: /Zarf ver/ }).click(); await frames(page)
    await page.locator('.sl-result').waitFor(); await shot('report')
    check((await page.locator('.sl-result').count()) === 1, 'the default envelope goes out in one tap and shows the report')
  } },
  { name: 'floor3-fair', query: 'scenario=30&stop=monthStart&kase=300', run: async ({ page, shot, check }) => {
    await patch(page, `${STAFF_AT.replace('%L', 3)}; const month = s.month; return { ...s, cash: Math.max(s.cash, 900_000_000), portfolio: { ...s.portfolio, level: 3, tekir: true, staff, perks: [...new Set([...s.portfolio.perks, 'sales'])], board: undefined, late: { ...s.portfolio.late, last: { ...s.portfolio.late.last, 'ik-zirvesi': month } }, sales: { ...s.portfolio.sales, stand: undefined } } }`)
    await openFunnel(page); await shot('top')
    await page.locator('.sl-funnel .sl-row', { hasText: /stant/ }).first().click(); await page.locator('.sl-fair').waitFor(); await waitForScreen(page, 'fair'); await shot('choose')
    await page.getByRole('button', { name: /Standı aç/ }).last().click(); await page.locator('.sl-visitor').waitFor(); await waitForScreen(page, 'fair'); await shot('play')
    for (let i = 0; i < 12 && !(await page.locator('.sl-result').count()); i += 1) {
      if (await page.locator('.sl-give').isEnabled().catch(() => false)) await page.locator('.sl-give').click()
      await page.waitForTimeout(1500)
    }
    await page.locator('.sl-result').waitFor({ timeout: 30000 }); await shot('result')
    check((await page.locator('.sl-result').count()) === 1, 'the fair stand ends in a result')
    await page.getByRole('button', { name: 'Tamam' }).click(); await frames(page)
  } },
  { name: 'floor4-team', query: 'scenario=40&stop=monthStart&kase=300', run: async ({ page, shot, check }) => {
    await patch(page, MIXED(4)); await openFunnel(page)
    await page.locator('.sl-funnel .sl-row', { hasText: /Satış ekibi/ }).first().click(); await page.locator('.sl-team').waitFor(); await waitForScreen(page, 'team'); await shot('team')
    await page.locator('.sl-team [role=switch]').first().click(); await frames(page); await shot('assigned')
    check((await page.locator('.sl-team [role=switch][aria-checked=true]').count()) >= 1, 'a person can be put in the sales team')
  } },
  { name: 'floor2-orders', query: 'scenario=20&stop=midMonth&tab=profile', run: async ({ page, shot, check }) => {
    await page.getByRole('button', { name: /Talimatlar/ }).click(); await page.locator('.sheet').waitFor(); await frames(page)
    await scrollTo(page, '.order-sales'); await shot('orders')
    check((await page.locator('.order-sales li').count()) > 0, 'standing orders list the sales rows')
  } },
  { name: 'january-talk', query: 'scenario=24&stop=monthStart&kase=300', run: async ({ page, shot, check }) => {
    await patch(page, "const m = s.month % 12 === 1 ? s.month : s.month + ((13 - (s.month % 12)) % 12); return { ...s, month: m, portfolio: { ...s.portfolio, clients: s.portfolio.clients.map((c) => ({ ...c, asked: false, settled: false })) } }")
    await dismissSheets(page); await openTab(page, 'Müşteriler')
    await page.locator('.january-link').click(); await frames(page); await shot('raises')
    await page.getByRole('button', { name: /Masada pazarlık et/ }).first().click(); await page.locator('.sl-table').waitFor(); await waitForScreen(page, 'table'); await shot('start')
    check((await page.locator('.sl-table').count()) === 1, 'a January raise talk opens the table')
    await closeSheet(page)
  } },
)


mkdirSync(OUT, { recursive: true })
for (const sc of SCENARIOS.filter((s) => !FILTER || s.name.includes(FILTER))) {
  for (const width of WIDTHS) {
    if (THEME && width !== 390 && !process.env.WIDTHS) continue
    const context = await browser.newContext({ viewport: { width, height: HEIGHT }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
    const page = guardPage(await context.newPage(), `${sc.name}@${width}`)
    const tag = `${sc.name}@${width}`
    page.on('pageerror', (e) => problems.push(`${tag}: page error ${e.message}`))
    await useTheme(context, THEME)
    await page.goto(url(sc.query))
    await waitForGame(page)
    await settle(page)
    await expectTheme(page, THEME)
    const dir = `${OUT}/${THEME ?? 'default'}/${width}`
    mkdirSync(dir, { recursive: true })
    const shot = async (name) => {
      await page.waitForSelector('.toast', { state: 'detached', timeout: 15000 }).catch(() => {})
      await waitForScreen(page, name); await frames(page); await audit(page, `${tag}/${name}`)
      await page.screenshot({ path: `${dir}/${sc.name}-${name}.png` })
    }
    const check = (ok, message) => { if (!ok) problems.push(`${tag}: check failed: ${message}`) }
    try { await sc.run({ page, shot, check }) } catch (e) { problems.push(`${tag}: ${String(e.message).split('\n').slice(0, 3).join(' | ')}`); await page.screenshot({ path: `${dir}/${sc.name}-failed.png` }).catch(() => {}) }
    await context.close()
  }
}
await browser.close()
server?.kill()
console.log(problems.length ? `Problems (${problems.length}):\n${[...new Set(problems)].join('\n')}` : 'No overflow, small target, small text, loading note or page error.')
console.log(`Screenshots: ${OUT}/`)
process.exit(problems.length ? 1 : 0)
