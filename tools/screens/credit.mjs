// Screens for credit, debt and the building (stage C4c): the Krediler tab (score bands low and high, overdraft in use and off,
// the products, a KOBİ loan taken, a KOSGEB decline and an approval, open loans with a partial and a full early payoff), the building card on
// floors 4 and 5 (offer, purchase with a loan fixed and floating, with cash, short of cash, owned, sale), the standing orders, the
// restructuring notice with loans, the return summary with credit, the Gelişmeler feed, the forecast and the month report with
// credit lines and the company value with a building, at 360/390/430 px.
// Usage: SCREENS_PORT=5209 node tools/screens/credit.mjs [out folder] [filter]   (default shots/credit)
// THEME=gece (a src/theme/themes.ts id) shoots under that palette theme. WIDTHS=360,390 limits the widths.
// Besides the pictures it checks for horizontal overflow, touch targets under 44 px, text under 14 px and page errors
// (printed, exit code 1). Like spending.mjs it never sleeps: the page is polled with requestAnimationFrame.
import { spawn } from 'node:child_process'
import { assertPortFree } from './server.mjs'
import { expectTheme, useTheme } from './theme.mjs'
import { guardPage, waitForGame, waitForScreen } from './ready.mjs'
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'

const PORT = Number(process.env.SCREENS_PORT ?? 5209)
const OUT = process.argv[2] ?? 'shots/credit'
const FILTER = process.argv[3]
const THEME = process.env.THEME
const WIDTHS = process.env.WIDTHS ? process.env.WIDTHS.split(',').map(Number) : [360, 390, 430]
const HEIGHT = Number(process.env.SCREENS_HEIGHT ?? 740)
const problems = []

const frames = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))

/** Clears the notices that stand in front of a scenario (payroll note, renewal cards, coach cards) and waits until the page stays calm. */
async function settle(page, { keepEvent = false, keepDialog = false } = {}) {
  await page.waitForFunction(([keep, dialog]) => {
    const game = window.GAME
    if (!game?.state) return false
    const dirty = () => { window.__calm = 0; return false }
    if (game.state.payrollNotice) { game.dispatch({ type: 'ACK_PAYROLL_NOTICE' }); return dirty() }
    if (!keep && game.state.portfolio?.event) { game.dispatch({ type: 'RESOLVE_EVENT', choice: 'a' }); return dirty() }
    if (!dialog && game.state.away) { game.dispatch({ type: 'ACK_AWAY_SUMMARY' }); return dirty() }
    if (!dialog && game.state.restructureNotice) { game.dispatch({ type: 'ACK_RESTRUCTURE' }); return dirty() }
    const renew = [...document.querySelectorAll('.event-choice')].find((b) => b.textContent.includes('Bu yılın fiyatıyla yenile'))
    if (renew) { renew.click(); return dirty() }
    const coach = document.querySelector('.coach-backdrop button')
    if (coach) { coach.click(); return dirty() }
    if (document.querySelector('.toast')) return dirty()
    window.__calm = (window.__calm ?? 0) + 1
    return window.__calm >= 3
  }, [keepEvent, keepDialog], { polling: 'raf', timeout: 30000 })
  await page.evaluate(() => document.fonts.ready)
}

/** Horizontal overflow, touch targets under 44 px and text under 14 px on what is on screen. */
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
    for (const el of document.querySelectorAll('button, a[href], select, input:not([type="hidden"]), summary, [role="button"], [role="tab"], [role="radio"], [role="switch"]')) {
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
    for (const el of document.querySelectorAll('.cr-panel *, .sheet .cr-card *, .sheet .cr-note, .sheet .cr-quote, .sheet .cr-warning, .sheet .cr-term, .sheet .cr-facts *, .sheet .order-stepper *, .order-row *, .finance-report *, .standing-card *, .mc-costs .mc-row *, .restructure-notice *, .away-summary *, .feed-item *')) {
      if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
      if (el.matches('.eyebrow, .section-label, .feed-item > i')) continue // tags and markers (12 px is allowed), not content text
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
 * game's own builders and the credit rules and selector, so the saves stay valid under the real rules.
 */
async function patch(page, body, opts = {}) {
  await page.evaluate(async (code) => {
    const portfolio = await import('/src/portfolio.ts')
    const rules = await import('/src/portfolio/creditRules.ts')
    const status = await import('/src/portfolio/credit.ts')
    const lib = { ...portfolio, ...rules, creditStatus: status.creditStatus }
    const state = window.GAME.state
    const next = new Function('s', 'lib', code)(state, lib)
    window.GAME.dispatch({ type: 'LOAD_STATE', state: next })
  }, body)
  await settle(page, opts)
}
const act = async (page, action) => { await page.evaluate((a) => window.GAME.dispatch(a), action); await frames(page) }
const RICH = 's.cash + 50_000_000_000'

async function openTab(page, label) {
  await page.locator('.bottom-nav button', { hasText: label }).click(); await frames(page)
}
async function openCredit(page) {
  await openTab(page, 'İşletme')
  await page.getByRole('tab', { name: 'Krediler' }).click(); await page.locator('.cr-panel').waitFor(); await frames(page)
}
async function scrollTo(page, selector, block = 'start') {
  await page.evaluate(([sel, b]) => { document.querySelector(sel)?.scrollIntoView({ block: b }); window.scrollBy(0, -70) }, [selector, block]); await frames(page)
}
async function scrollToText(page, selector, text) {
  await page.evaluate(([sel, t]) => { [...document.querySelectorAll(sel)].find((el) => el.textContent.includes(t))?.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70) }, [selector, text]); await frames(page)
}
async function sheetBottom(page) {
  await page.locator('.sheet .sheet-body').evaluate((el) => el.scrollTo(0, el.scrollHeight)); await frames(page)
}
const closeSheet = async (page) => { await page.locator('.sheet-close').click(); await frames(page) }
/** The reputation at which the seeded KOSGEB roll of this month goes the wanted way. */
/** No open loan and no earlier application (the played game may hold a KOSGEB loan), the reputation set to the wanted roll. */
const KOSGEB_REP = (approved) => `const { kosgebAt, ...old } = s.portfolio.credit ?? { score: 1100, next: 1 }
  const rep = [...Array(101).keys()].find((r) => lib.kosgebApproved(s.portfolio.seed, s.month, r) === ${approved})
  return { ...s, portfolio: { ...s.portfolio, credit: { ...old, loans: [] }, reputation: rep ?? s.portfolio.reputation } }`

/** Plays the rest of the month by weeks until the close report waits. */
async function toReport(page) {
  for (let i = 0; i < 10; i += 1) {
    const done = await page.evaluate(() => { const g = window.GAME; if (g.state.phase !== 'week') return true; g.dispatch(g.state.portfolio.event ? { type: 'RESOLVE_EVENT', choice: 'a' } : { type: 'WORK_WEEK' }); return false })
    if (done) break
    await frames(page)
  }
  await frames(page)
}

/** Scenarios: name, url query, and the steps that take the shots. */
const SCENARIOS = [
  {
    name: 'floor1', query: 'scenario=8&stop=midMonth',
    run: async ({ page, shot }) => { await openCredit(page); await shot('garage'); await scrollTo(page, '.cr-product'); await shot('garage-products') },
  },
  {
    name: 'floor2-score', query: 'scenario=20&stop=midMonth',
    run: async ({ page, shot }) => {
      await openCredit(page); await shot('panel')
      await patch(page, `const pf = s.portfolio; const last = pf.history[pf.history.length - 1]
        return { ...s, portfolio: { ...pf, credit: { ...(pf.credit ?? { loans: [], next: 1 }), score: 560 }, history: [...pf.history.slice(0, -1), { ...last, credit: { ...last.credit, paid: 0, missed: 1 }, endingCash: -Math.round((last.credit?.limit ?? 1) * 0.6) }] } }`)
      await scrollTo(page, '.cr-panel'); await shot('score-low')
      await patch(page, `const pf = s.portfolio; const last = pf.history[pf.history.length - 1]
        return { ...s, portfolio: { ...pf, credit: { ...(pf.credit ?? { loans: [], next: 1 }), score: 1750 }, history: [...pf.history.slice(0, -1), { ...last, credit: { ...last.credit, paid: 2, missed: 0 }, endingCash: Math.abs(last.endingCash) }] } }`)
      await scrollTo(page, '.cr-panel'); await shot('score-high')
      await patch(page, `const pf = s.portfolio; return { ...s, portfolio: { ...pf, credit: { ...pf.credit, score: 1100 } } }`)
      await patch(page, `const st = lib.creditStatus(s.portfolio, s.month, s.cash, true); return { ...s, cash: -Math.round(st.overdraft.limit * 0.6) }`)
      await scrollToText(page, '.section-label', 'ESNEK HESAP'); await shot('kmh-used')
      await page.getByRole('switch', { name: 'KMH kullan' }).click(); await frames(page)
      await scrollToText(page, '.section-label', 'ESNEK HESAP'); await shot('kmh-off')
      await scrollToText(page, '.section-label', 'POLİTİKA'); await shot('policy')
    },
  },
  {
    name: 'floor2-kobi', query: 'scenario=20&stop=midMonth',
    run: async ({ page, shot }) => {
      await openCredit(page)
      await scrollToText(page, '.section-label', 'KREDİ ÜRÜNLERİ'); await shot('products')
      await page.getByRole('button', { name: 'Kredi al' }).first().click(); await page.locator('.sheet').waitFor(); await frames(page)
      await shot('sheet')
      await page.getByRole('button', { name: 'Kredi tutarı: azalt' }).click()
      await page.getByRole('button', { name: 'Kredi tutarı: azalt' }).click()
      await page.getByRole('radio', { name: '24 ay' }).click(); await frames(page)
      await shot('sheet-edited')
      await page.locator('.sheet-actions button').click(); await frames(page)
      await settle(page)
      await scrollTo(page, '.cr-panel'); await shot('taken')
      await scrollToText(page, '.section-label', 'AÇIK KREDİLER'); await shot('open-loans')
      await page.locator('.cr-loan', { hasText: 'KOBİ' }).getByRole('button', { name: 'Erken kapat' }).click(); await page.locator('.sheet').waitFor(); await frames(page)
      await shot('payoff-full')
      await page.getByRole('radio', { name: 'Bir kısmını öde' }).click(); await frames(page)
      await shot('payoff-part')
      await page.locator('.sheet-actions button').click(); await frames(page); await settle(page)
      await scrollToText(page, '.section-label', 'AÇIK KREDİLER'); await shot('payoff-part-done')
      await page.locator('.cr-loan', { hasText: 'KOBİ' }).getByRole('button', { name: 'Erken kapat' }).click(); await page.locator('.sheet').waitFor(); await frames(page)
      await page.locator('.sheet-actions button').click(); await frames(page); await settle(page)
      await scrollTo(page, '.cr-panel'); await shot('payoff-done')
    },
  },
  {
    name: 'floor2-kosgeb-declined', query: 'scenario=20&stop=midMonth',
    run: async ({ page, shot }) => {
      await patch(page, KOSGEB_REP(false))
      await openCredit(page)
      await scrollToText(page, '.section-label', 'KREDİ ÜRÜNLERİ')
      await page.getByRole('button', { name: 'Başvur' }).click(); await page.locator('.sheet').waitFor(); await frames(page)
      await shot('sheet')
      await page.locator('.sheet-actions button').click(); await frames(page); await settle(page)
      await scrollTo(page, '.cr-panel'); await shot('declined')
      await scrollToText(page, '.section-label', 'KREDİ ÜRÜNLERİ'); await shot('declined-products')
    },
  },
  {
    name: 'floor2-kosgeb-approved', query: 'scenario=20&stop=midMonth',
    run: async ({ page, shot }) => {
      await patch(page, KOSGEB_REP(true))
      await openCredit(page)
      await scrollToText(page, '.section-label', 'KREDİ ÜRÜNLERİ')
      await page.getByRole('button', { name: 'Başvur' }).click(); await page.locator('.sheet').waitFor(); await frames(page)
      await page.locator('.sheet-actions button').click(); await frames(page); await settle(page)
      await scrollTo(page, '.cr-panel'); await shot('approved')
      await scrollToText(page, '.section-label', 'AÇIK KREDİLER'); await shot('grace-loan')
    },
  },
  {
    name: 'floor2-orders', query: 'scenario=20&stop=midMonth&tab=profile',
    run: async ({ page, shot }) => {
      await page.getByRole('button', { name: /Talimatlar/ }).click(); await page.locator('.sheet').waitFor(); await frames(page)
      await page.evaluate(() => [...document.querySelectorAll('.order-row')].find((el) => el.textContent.includes('Esnek hesabı kullan'))?.scrollIntoView({ block: 'start' })); await frames(page)
      await shot('orders')
      await page.getByRole('switch', { name: 'KMH kullan' }).click(); await page.getByRole('switch', { name: 'Erken kapat' }).click(); await frames(page)
      await shot('orders-off')
      await page.getByRole('switch', { name: 'Erken kapat' }).click(); await page.getByRole('button', { name: 'Kasada kalacak tutar: artır' }).last().click(); await frames(page)
      await shot('orders-reserve')
    },
  },
  {
    name: 'floor2-restructure', query: 'scenario=20&stop=midMonth',
    run: async ({ page, shot }) => {
      await patch(page, `return { ...s, restructureNotice: { month: s.month + 1, debt: 612_345_600, loans: 300_000_000, instalment: 51_028_800, clientId: null, employeeName: null } }`, { keepDialog: true })
      await page.locator('.restructure-notice').waitFor(); await frames(page); await shot('dialog')
      await sheetBottom(page); await shot('dialog-bottom')
    },
  },
  {
    name: 'floor2-away', query: 'scenario=20&stop=midMonth',
    run: async ({ page, shot }) => {
      const news = ['Ay esnek hesapla kapandı: 1.230.000 TL kullanıldı, faizi gelecek ay işler.', 'Merkez Bankası kararı: politika faizi %40 → %35. Yeni krediler yeni faizle verilir.', 'KOBİ kredisi: 6.000.000 TL erken ödendi.', '1 kredi taksiti ödenemedi: faizi ve gecikme bedeli borca eklendi, kredi notu düştü.', 'KOBİ kredisi son taksitle kapandı.', 'Ay 90.000 TL eksiyle, esnek hesap limitinin de altında kapandı: vergi ve SGK gecikti.', 'KOSGEB desteği son taksitle kapandı.']
      await patch(page, `const news = ${JSON.stringify(news)}
        return { ...s, away: { since: 1, fromMonth: s.month - 3, weeks: 12, months: 3, net: 123_456_700, delivered: 9, late: 0, gained: [], lost: [], bonus: false,
          decisions: news.map((text, i) => ({ month: s.month - 3 + Math.floor(i / 3), week: 1 + (i % 4), kind: 'credit', text })), credit: { interest: 4_560_000, overdraft: 2, paid: 3, missed: 1 } } }`, { keepDialog: true })
      await page.locator('.away-summary').waitFor(); await frames(page); await shot('dialog')
      await sheetBottom(page); await shot('dialog-bottom')
    },
  },
  {
    name: 'floor2-feed', query: 'scenario=20&stop=midMonth',
    run: async ({ page, shot }) => {
      // A month that closes in the overdraft while the player watches: the feed tells it.
      await patch(page, `const st = lib.creditStatus(s.portfolio, s.month, s.cash, true); return { ...s, monthStartingCash: 0, cash: -Math.round(st.overdraft.limit * 0.3), portfolio: { ...s.portfolio, clients: [] } }`)
      await toReport(page)
      await act(page, { type: 'NEXT_MONTH' }); await page.waitForTimeout(600); await frames(page)
      await page.getByRole('button', { name: 'Kapat' }).last().click(); await frames(page); await page.getByRole('button', { name: /Gelişmeler/ }).click({ timeout: 5000 }); await page.locator('.sheet').waitFor(); await frames(page)
      await shot('feed')
    },
  },
  {
    // (floor 4 is forced by the patch: the managed bot only reaches floor 3 by month 115 under the current rules)
    name: 'floor4-building', query: 'scenario=115&stop=midMonth',
    run: async ({ page, shot }) => {
      await patch(page, `return { ...s, cash: ${RICH}, portfolio: { ...s.portfolio, level: 4 } }`)
      await page.getByRole('button', { name: 'Tamam' }).click(); await frames(page) // the "Yönetim katı" move-in notice a forced floor 4 raises
      await openCredit(page)
      await scrollToText(page, '.section-label', 'OFİS BİNASI'); await shot('offer')
      await page.evaluate(() => window.scrollBy(0, 360)); await frames(page); await shot('offer-bottom')
      await page.getByRole('button', { name: 'Krediyle al' }).click(); await page.locator('.sheet').waitFor(); await frames(page)
      await shot('buy-loan')
      await sheetBottom(page); await shot('buy-loan-bottom')
      await page.getByRole('radio', { name: /^Değişken/ }).click(); await frames(page)
      await page.locator('.sheet .sheet-body').evaluate((el) => el.scrollTo(0, 0)); await frames(page); await shot('buy-floating')
      await page.locator('.sheet-actions button').click(); await frames(page); await settle(page)
      await scrollTo(page, '.cr-panel'); await shot('bought')
      await scrollToText(page, '.section-label', 'AÇIK KREDİLER'); await shot('invest-loan')
      await scrollToText(page, '.section-label', 'OFİS BİNASI'); await shot('owned')
      await page.getByRole('button', { name: 'Sat' }).click(); await page.locator('.sheet').waitFor(); await frames(page)
      await shot('sell')
      await page.locator('.sheet-actions button').click(); await frames(page); await settle(page)
      await scrollTo(page, '.cr-panel'); await shot('sold')
    },
  },
  {
    name: 'floor4-cash', query: 'scenario=115&stop=midMonth',
    run: async ({ page, shot }) => {
      await patch(page, `return { ...s, cash: ${RICH}, portfolio: { ...s.portfolio, level: 4 } }`)
      await page.getByRole('button', { name: 'Tamam' }).click(); await frames(page) // the "Yönetim katı" move-in notice a forced floor 4 raises
      await openCredit(page)
      await scrollToText(page, '.section-label', 'OFİS BİNASI')
      await page.getByRole('button', { name: 'Peşin al' }).click(); await page.locator('.sheet').waitFor(); await frames(page)
      await shot('buy-cash')
      await page.locator('.sheet-actions button').click(); await frames(page); await settle(page)
      await scrollToText(page, '.section-label', 'OFİS BİNASI'); await shot('owned-cash')
    },
  },
  {
    name: 'floor4-short', query: 'scenario=115&stop=midMonth',
    run: async ({ page, shot }) => {
      await patch(page, `return { ...s, cash: 400_000_000, portfolio: { ...s.portfolio, level: 4, credit: { ...s.portfolio.credit, score: 900 } } }`)
      await page.getByRole('button', { name: 'Tamam' }).click(); await frames(page) // the "Yönetim katı" move-in notice a forced floor 4 raises
      await openCredit(page)
      await scrollToText(page, '.section-label', 'OFİS BİNASI'); await shot('offer-low-score')
      await page.getByRole('button', { name: 'Peşin al' }).click(); await page.locator('.sheet').waitFor(); await frames(page)
      await shot('buy-short')
    },
  },
  {
    name: 'floor5-building', query: 'scenario=115&stop=midMonth',
    run: async ({ page, shot }) => {
      await patch(page, `return { ...s, cash: ${RICH}, portfolio: { ...s.portfolio, level: 5 } }`)
      await page.getByRole('button', { name: 'Tamam' }).click(); await frames(page) // the head-office notice
      await openCredit(page)
      await scrollToText(page, '.section-label', 'OFİS BİNASI'); await shot('offer')
    },
  },
  {
    name: 'floor4-finance', query: 'scenario=115&stop=midMonth&tab=finance',
    run: async ({ page, shot }) => {
      await patch(page, `return { ...s, cash: ${RICH}, portfolio: { ...s.portfolio, level: 4 } }`)
      await page.getByRole('button', { name: 'Tamam' }).click(); await frames(page) // the "Yönetim katı" move-in notice a forced floor 4 raises
      await act(page, { type: 'BUY_BUILDING', financing: 'loan' })
      await page.evaluate(async () => { const { creditStatus } = await import('/src/portfolio/credit.ts'); const s = window.GAME.state; const row = creditStatus(s.portfolio, s.month, s.cash, true).products[0]; window.GAME.dispatch({ type: 'TAKE_LOAN', product: 'kobi', amount: Math.round(row.limit / 3), months: 24 }) })
      await settle(page)
      await scrollTo(page, '.finance-report'); await shot('forecast')
      await page.evaluate(() => window.scrollBy(0, 420)); await frames(page); await shot('forecast-bottom')
      await scrollToText(page, '.section-label', 'ŞİRKET DEĞERİ'); await shot('company-value')
    },
  },
  {
    name: 'floor4-close', query: 'scenario=115&stop=report',
    run: async ({ page, shot }) => {
      // Layout check of the credit rows in the close card: a building owner (no rent) with interest and an instalment.
      await patch(page, `const pf = s.portfolio; const last = pf.history[pf.history.length - 1]
        const credit = { ...(last.credit ?? {}), kmh: 12_345_600, interest: 45_678_900, principal: 98_765_400 }
        return { ...s, portfolio: { ...pf, history: [...pf.history.slice(0, -1), { ...last, upkeep: 94_867_500, rent: 0, credit }] } }`)
      await page.locator('.sheet-full').waitFor()
      await page.evaluate(() => document.querySelector('.mc-costs')?.scrollIntoView({ block: 'start' })); await frames(page)
      await shot('month-close')
      await page.locator('.sheet-full .sheet-body').evaluate((el) => el.scrollTo(0, el.scrollHeight)); await frames(page); await shot('month-close-bottom')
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
    try { await sc.run({ page, shot }) } catch (e) { problems.push(`${tag}: ${String(e.message).split('\n')[0]}`); await page.screenshot({ path: `${dir}/${sc.name}-failed.png` }).catch(() => {}) }
    await context.close()
  }
}
await browser.close()
console.log(problems.length ? `Problems (${problems.length}):\n${[...new Set(problems)].join('\n')}` : 'No overflow, small target, small text or page error.')
console.log(`Screenshots: ${OUT}/`)
process.exit(problems.length ? 1 : 0)
