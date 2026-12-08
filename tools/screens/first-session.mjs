// The first session, end to end, on a fresh game: company name, first client, month 1 closing by itself with the
// celebration (no tap), months 2 and 3, the coffee break, the hour-long months after that; then a simulated long
// absence (background, return, return summary, standing orders) and the 12-hour closed office.
// Time is Playwright's fake clock (page.clock): `runFor` plays the page's own timers, `fastForward` jumps a gap
// (an absence). `--real` instead waits the real 3 minutes of the first month and stops after its close.
// Usage: node tools/screens/first-session.mjs [--real]
//   SCREENS_OUT=<dir>   where the screenshots go (default shots/first-session)
//   SCREENS_WIDTH=390 SCREENS_HEIGHT=740 SCREENS_DPR=2   the phone (390x763@3, 360x740@3 and 390x740@2 are the checked ones)
//   SCREENS_THEME=gece  play it in another theme
//   SCREENS_URL=<url>   use a running dev server instead of starting one
// Exit code 1 on any failed check or page error.
import { spawn } from 'node:child_process'
import { assertPortFree } from './server.mjs'
import { expectTheme, useTheme } from './theme.mjs'
import { guardPage, waitForGame, waitForScreen } from './ready.mjs'
import { mkdirSync, rmSync } from 'node:fs'
import { chromium } from '@playwright/test'

const REAL = process.argv.includes('--real')
const PORT = Number(process.env.SCREENS_PORT ?? 5183)
const OUT = process.env.SCREENS_OUT ?? 'shots/first-session'
const WIDTH = Number(process.env.SCREENS_WIDTH ?? 390)
const HEIGHT = Number(process.env.SCREENS_HEIGHT ?? 740)
const DPR = Number(process.env.SCREENS_DPR ?? 2)
const THEME = process.env.SCREENS_THEME ?? ''
const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE

let server = null
let base = process.env.SCREENS_URL
if (!base) {
  base = `http://localhost:${PORT}`
  await assertPortFree(PORT)
  server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe' })
  process.on('exit', () => server.kill())
  await new Promise((resolve, reject) => {
    let log = ''
    const timer = setTimeout(() => reject(new Error(`vite did not start:\n${log}`)), 30000)
    server.stdout.on('data', (d) => { log += String(d); if (String(d).includes('Local')) { clearTimeout(timer); resolve() } })
    server.stderr.on('data', (d) => { log += String(d) })
  })
}

rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))
const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: DPR, isMobile: true, hasTouch: true })
const page = guardPage(await context.newPage(), `first-session@${WIDTH}`)
const failures = []
const fail = (message) => { failures.push(message); console.log(`FAIL  ${message}`) }
const check = (condition, message) => { if (!condition) fail(message); else console.log(`ok    ${message}`) }
page.on('pageerror', (error) => fail(`page error: ${error.message}`))

// The office picture must not change size with the game state: its device scale and its stage box depend on the
// floor and the screen only. Every beat records them; any change on the same floor fails the run.
const stageSeen = new Map() // level -> first { scale, rect }
const stageNow = () => page.evaluate(() => {
  const stage = document.querySelector('.office-scene__stage')
  const box = document.querySelector('.home-stage')
  if (!stage || !box || box.closest('[hidden]')) return null
  const r = stage.getBoundingClientRect()
  const b = box.getBoundingClientRect()
  return { level: window.GAME.state.portfolio?.level ?? 0, scale: stage.dataset.deviceScale, scene: [Math.round(r.width), Math.round(r.height)], box: [Math.round(b.width), Math.round(b.height)] }
})
const scales = new Set()
async function checkStage(name) {
  const now = await stageNow()
  if (process.env.DEBUG_STAGE) console.log("stage", name, JSON.stringify(now))
  if (!now || now.level === 0) return
  scales.add(`floor ${now.level}: scale ${now.scale}, scene ${now.scene.join('x')}, stage ${now.box.join('x')}`)
  const first = stageSeen.get(now.level)
  if (!first) { stageSeen.set(now.level, { ...now, at: name }); return }
  if (first.scale !== now.scale || first.box.join() !== now.box.join() || first.scene.join() !== now.scene.join()) fail(`the office picture changed with the game state at "${name}": scale ${first.scale} -> ${now.scale}, scene ${first.scene.join('x')} -> ${now.scene.join('x')}, stage ${first.box.join('x')} -> ${now.box.join('x')} (first seen at "${first.at}")`)
}
let shots = 0
const beat = async (name) => {
  await checkStage(name)
  shots += 1
  await page.screenshot({ path: `${OUT}/${String(shots).padStart(2, '0')}-${name}.png` })
  console.log(`shot  ${String(shots).padStart(2, '0')}-${name}`)
}
const game = () => page.evaluate(() => { const s = window.GAME.state; return { month: s.month, week: s.portfolio?.week, level: s.portfolio?.level, cash: s.cash, weekMs: s.clock?.weekMs, closesAt: s.clock?.closesAt, lastTickAt: s.clock?.lastTickAt, away: !!s.away, orders: s.orders } })
const dialogs = () => page.locator('[role="dialog"]:visible, [role="alertdialog"]:visible').count()
// Waiting for the page to settle means waiting for frames, not for a number of milliseconds (with the fake clock, whose
// requestAnimationFrame is faked too, the clock runs the frames).
const frames = (count = 3) => (!REAL && fakeClockOn ? page.clock.runFor(16 * count) : page.evaluate((n) => new Promise((done) => { const step = (left) => (left <= 0 ? done() : requestAnimationFrame(() => step(left - 1))); step(n) }), count))
let fakeClockOn = false
const settle = (ms = 60) => frames(ms >= 300 ? 12 : ms >= 150 ? 6 : 3)
// React reveals a lazily loaded view after a short timer of its own: on a stopped fake clock that timer needs a nudge.
const reveal = async () => { if (!REAL) await page.clock.runFor(400); await settle(150) }

// The page's own timers run on the fake clock; React renders on real time, so each step yields a moment.
async function advance(ms, { step = 5 * SECOND, each } = {}) {
  for (let left = ms; left > 0; left -= step) {
    await page.clock.runFor(Math.min(step, left))
    await settle()
    if (each) await each()
  }
}
const noModals = (where) => async () => { const n = await dialogs(); if (n > 0) fail(`a dialog opened by itself ${where} (${n})`) }

async function setVisible(visible) {
  await page.evaluate((v) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (v ? 'visible' : 'hidden') })
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => !v })
    document.dispatchEvent(new Event('visibilitychange'))
  }, visible)
  await settle(150)
}

if (!REAL) { await page.clock.install({ time: new Date('2026-12-07T09:00:00Z') }); fakeClockOn = true }
await useTheme(context, THEME)
await page.goto(base)
await page.waitForSelector('.wizard')
await expectTheme(page, THEME)
await beat('wizard-welcome')

// --- the contract ---
await page.getByRole('button', { name: 'Başla', exact: true }).click()
const inputs = page.locator('.wizard input')
await inputs.nth(0).fill('Aydın Bordro')
await inputs.nth(1).fill('Eren')
await beat('wizard-names')
await page.locator('.wizard-foot .primary-button').click() // names
await page.locator('.wizard-foot .primary-button').click() // character
await page.locator('.wizard-foot .primary-button').click() // background: opens the office
await page.getByRole('button', { name: 'İlk müşteriyi seç' }).click()
await page.waitForSelector('.starter-list')
await beat('first-client')
await page.locator('.task-footer .primary-button').click()
const signedAt = Date.now()
await page.waitForFunction(() => window.GAME?.state?.clock || document.querySelector('.coach-backdrop'))
await waitForGame(page, 'after the first client')
await settle(150)
// The opening tips follow the player's own contract; skip them like a player in a hurry would. The tip card is a lazy
// chunk (H3b), so give it a moment to arrive before deciding there is none.
await page.locator('.coach-backdrop').first().waitFor({ timeout: 3000 }).catch(() => {})
const skip = page.locator('.coach-skip')
if (await skip.count()) { await beat('opening-tip'); await skip.click() }
for (let i = 0; i < 8 && (await page.locator('.coach-backdrop').count()); i += 1) { await page.locator('.coach-card .primary-button').click(); await settle(100) }
// From here the fake clock stands still until the script moves it: the run is the same on any machine.
if (!REAL) { await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 4 * SECOND); page.__fakeClock = true }
let g = await game()
check(g.month === 2 && g.weekMs === 3 * MINUTE / 4, `month 2 starts with a 3-minute month (week ${g.weekMs} ms)`)
await beat('month-1-start')
check((await dialogs()) === 0, 'no dialog after the contract')
check((await page.locator('.month-strip-head').innerText()).includes('Ay sonuna'), 'the month strip says how long the month still runs')

if (REAL) {
  // One real-speed run of the first month: nothing is tapped; the card must appear at about 3 minutes.
  let seen = null
  while (!seen && Date.now() - signedAt < 4 * MINUTE) {
    await page.waitForTimeout(2000)
    if (await page.locator('.close-banner').count()) seen = Date.now() - signedAt
    const n = await dialogs(); if (n > 0) fail('a dialog opened by itself during the real-speed month')
  }
  console.log(`close card after ${Math.round((seen ?? 0) / 1000)} s of real time`)
  check(seen !== null && seen >= 170 * SECOND && seen <= 200 * SECOND, 'the first month closed at about 3 minutes of real time with the celebration, no tap')
  await beat('real-speed-month-1-closed')
  await browser.close()
  server?.kill()
  process.exit(failures.length ? 1 : 0)
}

// --- month 1 closes by itself (3 minutes) ---
await advance(90 * SECOND, { each: noModals('in month 1') })
await beat('month-1-midway')
await advance(80 * SECOND, { step: 5 * SECOND })
// Close in on the moment in one-second steps, so the card (it stays 9 s) is still there when it is checked.
for (let i = 0; i < 30 && (await game()).month < 3; i += 1) { await page.clock.runFor(SECOND); await settle(80) }
g = await game()
check(g.month === 3, `month 1 closed on its own at ~3 minutes (now month ${g.month})`)
check((await page.locator('.close-banner').count()) === 1, 'the close card with the figures appeared by itself')
check((await dialogs()) === 0, 'the close was a card, not a dialog')
await beat('month-1-closed')
await page.getByRole('button', { name: 'Raporu gör' }).click()
await reveal()
await page.waitForSelector('.sheet-full')
await beat('month-report')
await page.locator('.sheet-actions .primary-button').click()
await settle(200)

// --- coffee break (garage) ---
const week = (await game()).week
const speedButton = page.getByRole('button', { name: /Hızlandır/ })
check((await speedButton.count()) === 1, 'the dock has its Hızlandır slot')
await speedButton.click()
await reveal()
await beat('speed-up-sheet')
await page.locator('.speed-row', { hasText: 'Kahve molası' }).getByRole('button', { name: '1 hafta ileri' }).click()
await settle(200)
await page.locator('.sheet-head .sheet-close').click()
await settle(200)
g = await game()
check(g.week !== week, `the coffee break moved the clock a week (week ${week} -> ${g.week})`)
await beat('coffee-break')

// --- months 2 and 3 close by themselves, nothing modal in between ---
let announced = false
await advance(6 * MINUTE, {
  step: 15 * SECOND,
  each: async () => {
    await noModals('while months 2 and 3 ran')()
    if (!announced && (await page.locator('.attention-chip').count())) { announced = true; await beat('waiting-badge') }
  },
})
g = await game()
if (g.month < 4) await advance(10 * MINUTE, { step: 15 * SECOND, each: noModals('in month 2') })
g = await game()
check(g.month >= 4, `month 2 closed on its own (month ${g.month})`)
await beat('month-2-closed')
await advance(14 * MINUTE, { step: 15 * SECOND, each: noModals('in month 3') })
g = await game()
check(g.month >= 5, `month 3 closed on its own (month ${g.month})`)
check(g.weekMs === 15 * MINUTE, `after month 3 a month lasts an hour (week ${g.weekMs / MINUTE} min)`)
await beat('month-3-closed')

// --- the feed ---
await page.getByRole('button', { name: /Gelişmeler/ }).click()
await reveal()
await page.waitForSelector('.feed-list')
check((await page.locator('.feed-item').count()) >= 3, 'the feed lists what happened')
await beat('feed')
await page.keyboard.press('Escape')
await settle(200)

const clientCount = () => page.evaluate(() => window.GAME.state.portfolio.clients.length)
// --- the sales funnel: one tap signs a client, a table on the next one plays to its end ---
await page.locator('.bottom-nav button', { hasText: 'Müşteriler' }).click()
await reveal()
await page.locator('.head-action', { hasText: 'Yeni müşteri' }).click()
await reveal()
await page.waitForSelector('.sl-funnel')
await waitForScreen(page, 'funnel', { expect: '.sl-lead, .empty-state' })
await beat('funnel')
const leadCount = await page.locator('.sl-lead').count()
check(leadCount >= 1, `the funnel lists the leads (${leadCount})`)
if (leadCount >= 1) {
  const clientsBefore = (await clientCount())
  await page.locator('.sl-lead').first().getByRole('button', { name: /Hızlı kabul/ }).click()
  await settle(200)
  check((await clientCount()) === clientsBefore + 1, 'quick accept signs the client with one tap')
  await beat('quick-accepted')
}
// The garage offers one client at a time: put one more lead on the list (a test setup) so a table can follow the quick signing.
await page.evaluate(async () => {
  const { CLIENT_CATALOG } = await import('/src/portfolio/catalog.ts')
  const s = window.GAME.state
  const pf = s.portfolio
  const next = CLIENT_CATALOG.find((e) => !pf.clients.some((c) => c.id === e.id) && !pf.offerIds.includes(e.id) && (e.minLevel ?? 1) <= pf.level && e.deadline >= pf.week)
  if (next) window.GAME.dispatch({ type: 'LOAD_STATE', state: { ...s, portfolio: { ...pf, offerIds: [...pf.offerIds, next.id] } } })
})
await settle(200)
const seatable = page.locator('.sl-lead').filter({ has: page.getByRole('button', { name: 'Masaya otur' }) })
if (await seatable.count()) {
  await seatable.first().getByRole('button', { name: 'Masaya otur' }).click()
  await reveal()
  await page.waitForSelector('.sl-table')
  await waitForScreen(page, 'table')
  await beat('table')
  for (let turn = 0; turn < 9 && !(await page.locator('.sl-result').count()); turn += 1) {
    await page.locator('.sl-card').first().click()
    await settle(100)
    await page.locator('.sl-play').click()
    await settle(150)
  }
  check((await page.locator('.sl-result').count()) === 1, 'a table on a later client plays to its end')
  await beat('table-result')
  await page.getByRole('button', { name: 'Tamam' }).click()
  await settle(200)
  check(!(await page.evaluate(() => window.GAME.state.portfolio?.sales?.table)), 'the table is gone after the result')
} else console.log('skip  no second lead to sit down with')
await page.locator('.bottom-nav button', { hasText: 'Ofis' }).click()
await settle(200)

// --- an absence of five hours, through the real lifecycle events ---
const before = await game()
await setVisible(false)
await page.clock.fastForward(5 * HOUR)
await setVisible(true)
await reveal()
await page.waitForSelector('.away-summary', { timeout: 8000 }).catch(async () => fail(`no return summary: ${JSON.stringify(await game())}`))
g = await game()
check(g.month >= before.month + 5, `five hours away closed five months (month ${before.month} -> ${g.month})`)
check((await page.locator('.away-hero').count()) === 1, 'the return summary shows the big number first')
check((await page.getByRole('button', { name: /2× al/ }).count()) === 0, 'no 2× offer in the garage (no ads on floor 1)')
check((await page.locator('.away-closed').count()) === 0, 'the office had not closed after five hours')
await beat('return-summary')
await page.getByRole('button', { name: 'Talimatları düzenle' }).click()
await reveal()
await page.waitForSelector('.order-row')
await beat('orders')
const orderSwitch = page.getByRole('switch', { name: 'Mesai' })
const wasOn = (await orderSwitch.getAttribute('aria-checked')) === 'true'
await orderSwitch.click()
await settle(100)
check((await page.evaluate(() => window.GAME.state.orders.overtime)) === !wasOn, 'a switch sends SET_ORDERS at once')
await page.getByRole('button', { name: 'En çok iş yükü: azalt' }).click()
await page.waitForFunction(() => window.GAME.state.orders.maxLoad === 80, null, { timeout: 5000 }).catch(() => {})
check((await game()).orders.maxLoad === 80, 'the stepper changes the threshold by 5')
await page.locator('.sheet-head .sheet-close').click()
await settle(200)
await page.getByRole('button', { name: 'Ofise dön' }).click()
await settle(200)
check((await dialogs()) === 0 && !(await game()).away, 'the summary is acknowledged and gone')

// --- the office left open for 13 hours closes by itself ---
// The page stays open and visible: its timer fires once at the end of the jump and records the closing.
await page.clock.fastForward(13 * HOUR)
await advance(3 * SECOND, { step: SECOND })
await page.waitForSelector('.office-closed', { timeout: 5000 }).catch(() => fail('the closed-office sign did not appear'))
check((await page.locator('.office-closed').count()) === 1, 'the office shows "Ofis kapalı" after 12 hours without a tap')
await beat('office-closed')
await page.getByRole('button', { name: 'Ofisi aç' }).click()
await settle(300)
check((await page.locator('.office-closed').count()) === 0, 'one tap opens the office again')
await beat('office-reopened')

// --- an absence longer than the limit says so on return ---
await setVisible(false)
await page.clock.fastForward(20 * HOUR)
await setVisible(true)
await reveal()
await page.waitForSelector('.away-summary')
check((await page.locator('.away-closed').count()) === 1, 'after 20 hours away the summary says the office closed')
await beat('return-after-closed')

console.log(`\nScene per floor at ${WIDTH}x${HEIGHT}@${DPR}:\n  ${[...scales].join('\n  ')}`)
console.log(failures.length ? `\n${failures.length} problem(s)` : '\nFirst session passed.')
await browser.close()
server?.kill()
process.exit(failures.length ? 1 : 0)
