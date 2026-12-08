// Screens for the people UI (stage E2): the employee card (floor 2, a Legendary, a hidden trait), the hiring sheet (top, sources,
// odds table, short of Kaşe), the create form, the cast section ("Kadro") on floors 2 and 4, Derya Hanım's list, the standing orders
// with the two people rows, the team news strip with a leaver, the feed, and the floor 4 and 5 scenes with the named cast, at 360/390/430 px.
// E3: the cast cards with their Kaşe services (a purchase and its note), Nermin Hanım's warning on her card and in the feed,
// Derya Hanım's department hints on floor 5, and Tekir's cat in the office.
// Usage: SCREENS_PORT=5218 node tools/screens/people.mjs [out folder] [filter]   (default shots/people)
// THEME=gece shoots under that palette theme. WIDTHS=360,390 limits the widths.
// Besides the pictures it checks horizontal overflow, touch targets under 44 px, text under 14 px in the people UI and page errors
// (printed, exit code 1). Every picture waits for waitForScreen (tools/screens/ready.mjs) and the loader counter is printed at the end.
import { spawn } from 'node:child_process'
import { assertPortFree } from './server.mjs'
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { expectTheme, useTheme } from './theme.mjs'
import { guardPage, waitForGame, waitForScreen } from './ready.mjs'

const PORT = Number(process.env.SCREENS_PORT ?? 5218)
const OUT = process.argv[2] ?? 'shots/people'
const FILTER = process.argv[3]
const THEME = process.env.THEME
const WIDTHS = process.env.WIDTHS ? process.env.WIDTHS.split(',').map(Number) : [360, 390, 430]
const HEIGHT = Number(process.env.SCREENS_HEIGHT ?? 740)
const problems = []

const frames = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))

/** Clears the notices in front of a scenario and waits until the page stays calm and nothing is loading. */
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

const PEOPLE_SELECTORS = '.pp-profile *, .pp-hiring *, .pp-create *, .pp-cast-section *, .pp-news *, .order-row *, .pp-source *, .pp-candidate *'

/** Horizontal overflow, touch targets under 44 px and text under 14 px in the people UI. */
async function audit(page, tag) {
  const found = await page.evaluate((selectors) => {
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
    for (const el of document.querySelectorAll('.sheet button, .sheet select, .sheet input, .sheet summary, .team-screen button, .team-screen select, .team-screen summary')) {
      const r = el.getBoundingClientRect()
      const s = getComputedStyle(el)
      if (r.width === 0 || r.height === 0 || s.visibility === 'hidden' || s.display === 'none' || s.pointerEvents === 'none') continue
      if (el.closest('.help-button, .sheet-backdrop[aria-hidden]')) continue
      if (r.width < 43.5 || r.height < 43.5) out.push(`target ${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`)
    }
    for (const el of document.querySelectorAll(selectors)) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      const size = parseFloat(getComputedStyle(el).fontSize)
      if (size < ([...el.classList].some((c) => c === 'gear-state' || c === 'gear-reco') ? 11.99 : 13.99)) out.push(`text ${el.tagName.toLowerCase()}.${[...el.classList].join('.')} ${size}px "${el.textContent.trim().slice(0, 30)}"`)
    }
    return out
  }, PEOPLE_SELECTORS)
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

/** Changes the running game: `body` is a function body of (s, lib) returning the next state. */
async function patch(page, body, opts) {
  await page.evaluate(async (code) => {
    const lib = { ...(await import('/src/portfolio.ts')), ...(await import('/src/portfolio/traits.ts')) }
    window.GAME.dispatch({ type: 'LOAD_STATE', state: new Function('s', 'lib', code)(window.GAME.state, lib) })
  }, body)
  await settle(page, opts)
}
const STAFF_AT = `const level = %L; const staff = ['nermin', 'cem', 'elif', 'derya'].filter((id) => ({ nermin: 2, cem: 3, elif: 3, derya: 4 })[id] <= level)`
const withLevel = (level, extra = '') => `${STAFF_AT.replace('%L', level)}
  return { ...s, portfolio: { ...s.portfolio, level, tekir: true, koksal: level >= 4, staff, employees: s.portfolio.employees.slice(0, 8), board: undefined } }${extra}`

const openTab = async (page, label) => { await page.locator('.bottom-nav button', { hasText: label }).click(); await frames(page) }
const scrollSheet = async (page, selector) => {
  await page.evaluate((sel) => { const el = document.querySelector(`.sheet ${sel}`); const body = document.querySelector('.sheet .sheet-body'); if (el && body) body.scrollTop += el.getBoundingClientRect().top - body.getBoundingClientRect().top - 8 }, selector); await frames(page)
}
const scrollPage = async (page, selector) => { await page.evaluate((sel) => { document.querySelector(sel)?.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70) }, selector); await frames(page) }
const openFirstCard = async (page) => { await page.locator('[id^="emp-"]').first().click(); await page.locator('.sheet .pp-profile').waitFor(); await frames(page) }
const closeSheet = async (page) => { await page.locator('.sheet-close').last().click(); await frames(page) }

const SCENARIOS = [
  { name: 'floor2-card', query: 'scenario=20&stop=midMonth&kase=300', run: async ({ page, shot }) => {
    await openTab(page, 'Ekip'); await shot('team')
    await openFirstCard(page); await shot('card-top')
    await scrollSheet(page, '.pp-section[aria-label="Beceriler"]'); await shot('card-skills')
    await page.locator('.sheet .sheet-body').evaluate((el) => el.scrollTo(0, el.scrollHeight)); await frames(page); await shot('card-bottom')
  } },
  { name: 'floor2-hire', query: 'scenario=20&stop=midMonth&kase=300', run: async ({ page, shot }) => {
    await patch(page, 'return { ...s, portfolio: { ...s.portfolio, employees: s.portfolio.employees.slice(0, -1) } }')
    await openTab(page, 'Ekip')
    await page.locator('.head-action').click(); await page.locator('.sheet .pp-hiring').waitFor(); await waitForScreen(page, 'hiring sheet', { expect: '.pp-hiring' }); await frames(page); await shot('hire-top')
    await scrollSheet(page, '.pp-sources'); await shot('hire-sources')
    await scrollSheet(page, '.pp-odds'); await shot('hire-odds')
    await page.locator('.pp-source', { hasText: 'Aday listesini yenile' }).getByRole('button').click(); await frames(page)
    await page.locator('.sheet .sheet-body').evaluate((el) => el.scrollTo(0, 0)); await frames(page); await shot('hire-refreshed')
    await scrollSheet(page, '.pp-sources')
    await page.locator('.pp-source', { hasText: 'Çalışan oluştur: Nadir' }).getByRole('button').click(); await page.locator('.pp-create').waitFor(); await frames(page); await shot('create')
    await page.locator('.pp-create input').fill('Deniz Aksoy'); await frames(page)
    await page.locator('.pp-create').scrollIntoViewIfNeeded(); await shot('create-filled')
  } },
  { name: 'floor2-short', query: 'scenario=20&stop=midMonth', run: async ({ page, shot }) => {
    await openTab(page, 'Ekip')
    await page.locator('.head-action').click(); await page.locator('.sheet .pp-hiring').waitFor(); await waitForScreen(page, 'hiring sheet', { expect: '.pp-hiring' }); await frames(page)
    await scrollSheet(page, '.pp-sources'); await shot('hire-short')
    await page.locator('.pp-source', { hasText: 'Aday listesini yenile' }).getByRole('button').click(); await frames(page); await shot('kase-sheet')
  } },
  { name: 'floor4-legend', query: 'scenario=120&stop=midMonth&kase=300', run: async ({ page, shot }) => {
    await patch(page, withLevel(4, '').replace('return { ...s,', `const ids = lib.CARD_TRAIT_IDS; const tier = (t) => ids.filter((i) => lib.CARD_TRAITS[i].tier === t)
      const card = { rarity: 'legendary', skills: { speed: 19, accuracy: 18, stamina: 17, communication: 16, regulation: 15, leadership: 14 }, traits: [tier('legendary')[0], tier('epic')[0], tier('rare')[0]], hidden: tier('rare')[1], loyal: true, created: true, specialty2: 'retail' }
      const employees = s.portfolio.employees.slice(0, 8).map((e, i) => (i === 0 ? { ...e, card, level: 5 } : i === 1 ? { ...e, morale: 8 } : e))
      return { ...s,`).replace('employees: s.portfolio.employees.slice(0, 8), board', 'employees, board'))
    await openTab(page, 'Ekip'); await shot('team')
    await openFirstCard(page); await shot('card-top')
    await scrollSheet(page, '.pp-section[aria-label="Beceriler"]'); await shot('card-skills')
    await scrollSheet(page, '.pp-section[aria-label="Özellikler"]'); await shot('card-traits')
    await closeSheet(page)
    await scrollPage(page, '.pp-cast-section'); await shot('cast')
    await page.evaluate(() => window.scrollBy(0, 520)); await frames(page); await shot('cast-more')
  } },
  { name: 'floor2-cast', query: 'scenario=20&stop=midMonth&kase=300', run: async ({ page, shot }) => {
    await openTab(page, 'Ekip'); await scrollPage(page, '.pp-cast-section'); await shot('cast')
    await page.evaluate(() => window.scrollBy(0, 560)); await frames(page); await shot('cast-more')
  } },
  { name: 'floor2-orders', query: 'scenario=20&stop=midMonth&tab=profile', run: async ({ page, shot }) => {
    await page.getByRole('button', { name: /Talimatlar/ }).click(); await page.locator('.sheet').waitFor(); await frames(page)
    await page.evaluate(() => [...document.querySelectorAll('.order-row')].find((el) => el.textContent.includes('Boşalan masayı'))?.scrollIntoView({ block: 'start' })); await frames(page)
    await shot('orders')
    await page.getByRole('switch', { name: 'Boşalan masayı doldur' }).click(); await page.getByRole('switch', { name: 'Rakip teklifine karşı zam' }).click(); await frames(page); await shot('orders-off')
  } },
  { name: 'floor4-news', query: 'scenario=120&stop=midMonth', run: async ({ page, shot }) => {
    await patch(page, withLevel(4).replace('return { ...s,', `const leavers = [{ id: 'zz1', name: 'Selma Kaya', level: 3, reason: 'retired', severance: 0, month: s.month, text: 'Selma Kaya emekli oldu; sekiz yıl bizimleydi.' }, { id: 'zz2', name: 'Murat Er', level: 2, reason: 'poached', severance: 0, month: s.month, text: 'Murat Er rakip bir ofisin teklifini kabul etti.' }]
      return { ...s,`).replace('board: undefined }', 'board: undefined, leavers }'))
    await openTab(page, 'Ekip'); await shot('team-news')
    await page.getByRole('button', { name: /Gelişmeler/ }).click({ timeout: 5000 }).catch(() => {}); await frames(page); await shot('feed')
  } },
  { name: 'floor3-intern', query: 'scenario=120&stop=midMonth&kase=300', run: async ({ page, shot }) => {
    await patch(page, 'return { ...s, portfolio: { ...s.portfolio, level: 3, intern: 6, secondIntern: false, staff: [], koksal: false, employees: s.portfolio.employees.slice(0, 4), board: undefined } }')
    await openTab(page, 'Ekip')
    await page.locator('.head-action').click(); await page.locator('.sheet .pp-hiring').waitFor(); await waitForScreen(page, 'hiring sheet', { expect: '.pp-hiring' }); await frames(page)
    await page.locator('.pp-source', { hasText: 'İkinci stajyer' }).scrollIntoViewIfNeeded(); await frames(page); await shot('second-intern')
    await page.locator('.pp-source', { hasText: 'İkinci stajyer' }).getByRole('button').click(); await frames(page); await shot('second-intern-bought')
  } },
  { name: 'floor4-away', query: 'scenario=120&stop=midMonth', run: async ({ page, shot }) => {
    const leavers = "const leavers = [{ id: 'zz1', name: 'Selma Kaya', level: 3, reason: 'retired', severance: 0, month: s.month, text: 'Selma Kaya emekli oldu; sekiz yıl bizimleydi.' }]"
    const away = "away: { since: 1, fromMonth: s.month - 2, weeks: 8, months: 2, net: 12_345_600, delivered: 9, late: 0, gained: [], lost: [], bonus: false, decisions: [{ month: s.month, week: 2, kind: 'people', text: 'Selma Kaya yerine Deniz Aksoy işe alındı.' }] }"
    await patch(page, withLevel(4).replace('return { ...s,', leavers + '\n      return { ...s, ' + away + ',').replace('board: undefined }', 'board: undefined, leavers }'), { keepDialog: true })
    await page.locator('.away-summary').waitFor(); await frames(page); await shot('away')
  } },
  { name: 'floor4-report', query: 'scenario=115&stop=report', run: async ({ page, shot }) => {
    await patch(page, "const leavers = [{ id: 'zz1', name: 'Selma Kaya', level: 3, reason: 'retired', severance: 0, month: s.month, text: 'Selma Kaya emekli oldu; sekiz yıl bizimleydi.' }]; return { ...s, portfolio: { ...s.portfolio, leavers } }")
    await page.locator('.sheet-full').waitFor(); await frames(page)
    await page.evaluate(() => document.querySelector('.feedback-warning')?.scrollIntoView({ block: 'center' })); await frames(page); await shot('report')
  } },
  { name: 'e3-services', query: 'scenario=120&stop=midMonth&kase=300', run: async ({ page, shot }) => {
    await patch(page, withLevel(4).replace('board: undefined }', 'board: undefined, week: 2, ownPayroll: 1_000_000, nightCare: undefined, brew: undefined, cat: undefined }'))
    await openTab(page, 'Ekip'); await page.locator('.pp-cast-section').waitFor()
    for (const name of ['Tekir Abi', 'Nermin Hanım', 'Cem', 'Elif', 'Derya Hanım', 'Köksal Bey']) {
      await page.locator('.pp-cast', { has: page.locator('strong', { hasText: new RegExp(`^${name}$`) }) }).evaluate((el) => { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70) }); await frames(page)
      await shot(`card-${name.split(' ')[0].toLowerCase()}`)
    }
    const cem = page.locator('.pp-cast', { has: page.locator('strong', { hasText: /^Cem$/ }) })
    await cem.locator('.pp-cast-services button').first().click(); await frames(page)
    await cem.evaluate((el) => { el.scrollIntoView({ block: 'end' }); window.scrollBy(0, 70) }); await frames(page); await shot('cem-bought')
    const tekir = page.locator('.pp-cast', { has: page.locator('strong', { hasText: /^Tekir Abi$/ }) })
    await tekir.locator('.pp-cast-services button').last().click(); await frames(page)
    await openTab(page, 'Ofis'); await page.locator('.office-scene__cat').waitFor()
    await page.getByRole('button', { name: 'Kediyi sev' }).click(); await frames(page); await shot('cat')
  } },
  { name: 'e3-nermin-feed', query: 'scenario=120&stop=midMonth', run: async ({ page, shot }) => {
    await patch(page, withLevel(4).replace('board: undefined }', 'board: undefined, week: 2, ownPayroll: 1_000_000 }'))
    await page.evaluate(() => window.GAME.dispatch({ type: 'WORK_WEEK' }))
    await settle(page)
    await page.locator('.feed-chip').click(); await page.locator('.sheet').waitFor(); await frames(page)
    await page.evaluate(() => [...document.querySelectorAll('.sheet li, .sheet article')].find((el) => el.textContent.includes('Nermin Hanım'))?.scrollIntoView({ block: 'center' })); await frames(page)
    await shot('feed')
  } },
  { name: 'e3-derya', query: 'scenario=120&stop=midMonth&kase=300', run: async ({ page, shot }) => {
    await patch(page, withLevel(5).replace('employees: s.portfolio.employees.slice(0, 8)', 'employees: s.portfolio.employees.slice(0, 8).map((e) => ({ ...e, level: Math.max(e.level, 4) })), departments: undefined'))
    await page.getByRole('button', { name: 'Tamam' }).click({ timeout: 5000 }).catch(() => {})
    await openTab(page, 'Ekip'); await page.locator('.pp-hints').waitFor(); await scrollPage(page, '.pp-hints'); await shot('hints')
  } },
  { name: 'scene4', query: 'scenario=120&stop=midMonth', run: async ({ page, shot }) => { await patch(page, withLevel(4)); await page.addStyleTag({ content: '.office-scene__figure.is-walking, .office-scene__figure.is-walking * { animation: none !important }' }); await shot('scene') } },
  { name: 'scene5', query: 'scenario=120&stop=midMonth', run: async ({ page, shot }) => { await patch(page, withLevel(5)); await page.getByRole('button', { name: 'Tamam' }).click({ timeout: 5000 }).catch(() => {}); await frames(page); await page.addStyleTag({ content: '.office-scene__figure.is-walking, .office-scene__figure.is-walking * { animation: none !important }' }); await shot('scene') } },
]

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
    await waitForGame(page, 'after goto')
    await settle(page)
    await expectTheme(page, THEME)
    const dir = `${OUT}/${THEME ?? 'default'}/${width}`
    mkdirSync(dir, { recursive: true })
    const shot = async (name) => {
      await page.waitForSelector('.toast', { state: 'detached', timeout: 15000 }).catch(() => {})
      await waitForScreen(page, name); await frames(page); await audit(page, `${tag}/${name}`)
      await page.screenshot({ path: `${dir}/${sc.name}-${name}.png` })
    }
    try { await sc.run({ page, shot }) } catch (e) { problems.push(`${tag}: ${String(e.message).split('\n')[0]}`); await page.screenshot({ path: `${dir}/${sc.name}-failed.png` }).catch(() => {}) }
    await context.close()
  }
}
await browser.close()
server.kill()
console.log(problems.length ? `Problems (${problems.length}):\n${[...new Set(problems)].join('\n')}` : 'No overflow, small target, small text or page error.')
console.log(`Screenshots: ${OUT}/`)
process.exit(problems.length ? 1 : 0)
