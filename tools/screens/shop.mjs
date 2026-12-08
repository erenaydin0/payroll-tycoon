// Shop, VIP and rewarded-ad screens against the dev test store (test ads, test purchase sheet): the shop in the Kaşe
// sheet (loading, prices, a pack, a cancelled purchase, the starter pack, VIP, restore), the Hızlandır ad row before
// and after a watched ad and at the daily cap, the return summary 2×, the Profile group; and a run without any
// provider (`?providers=none`, how production boots today) proving the shop and the ad rows are absent.
// Usage: node tools/screens/shop.mjs [out folder]   (default shots/shop); starts its own dev server.
// THEME=gece shoots under that palette theme. Devices: WIDTHS=360,390,430 (default). Problems print as lines, exit code 1.
import { spawn } from 'node:child_process'
import { assertPortFree } from './server.mjs'
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { expectTheme, useTheme } from './theme.mjs'
import { guardPage, waitForGame, waitForScreen } from './ready.mjs'

const PORT = Number(process.env.SCREENS_PORT ?? 5207)
const OUT = process.argv[2] ?? 'shots/shop'
const WIDTHS = (process.env.WIDTHS ?? '360,390,430').split(',').map(Number)
const THEME = process.env.THEME
const MIN = 44
let failed = false
let tag = ''
const check = (ok, message) => { if (!ok) { console.log(`  PROBLEM [${tag}] ${message}`); failed = true } }

const frames = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))

/** Clears what time or the scenario put in the way (notices, event cards, sheets) and waits for a still office. */
async function settle(page) {
  await page.waitForFunction(() => {
    const game = window.GAME
    if (!game?.state) return false
    const dirty = () => { window.__settled = 0; return false }
    if (game.state.payrollNotice) { game.dispatch({ type: 'ACK_PAYROLL_NOTICE' }); return dirty() }
    if (game.state.portfolio?.event) { game.dispatch({ type: 'RESOLVE_EVENT', choice: 'a' }); return dirty() }
    const close = document.querySelector('.sheet-close, .coach-backdrop button')
    if (close) { close.click(); return dirty() }
    if (document.querySelector('.sheet-backdrop, .event-backdrop, .coach-backdrop, .toast')) return dirty()
    window.__settled = (window.__settled ?? 0) + 1
    return window.__settled >= 3
  }, null, { polling: 'raf', timeout: 30000 })
  await page.evaluate(() => document.fonts.ready)
}

/** Sideways overflow of the page and of the open sheet or dialog, and every visible control of the top layer under 44 px. */
async function audit(page, label) {
  const problems = await page.evaluate((min) => {
    const out = []
    if (document.documentElement.scrollWidth > window.innerWidth) out.push('the page scrolls sideways')
    for (const box of document.querySelectorAll('.sheet, .sheet-body, .away-summary, .screen')) {
      if (box.scrollWidth > box.clientWidth + 1) out.push(`${box.className} overflows sideways (${box.scrollWidth} > ${box.clientWidth})`)
    }
    // Only the layer the player can touch: an open sheet or dialog covers the office behind it.
    const layer = document.querySelector('[data-test-ad], [data-test-purchase], .away-summary, .sheet') ?? document
    for (const el of layer.querySelectorAll('button, a[href], select, input:not([type="hidden"]), [role="switch"]')) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0 || el.closest('[hidden]')) continue
      const style = getComputedStyle(el)
      if (style.visibility === 'hidden' || style.display === 'none' || style.pointerEvents === 'none') continue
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
  for (const problem of problems) check(false, `${label}: ${problem}`)
}

const shoot = async (page, name) => { await waitForScreen(page, name); await frames(page); await audit(page, name); await page.screenshot({ path: `${OUT}/${name}-${tag}.png` }) }
const scrollSheet = (page, selector) => page.evaluate((sel) => { document.querySelector(sel)?.scrollIntoView({ block: 'start' }); }, selector)

await assertPortFree(PORT)

const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe' })
process.on('exit', () => server.kill())
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('vite did not start')), 30000)
  server.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(timer); resolve() } })
})
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))
mkdirSync(OUT, { recursive: true })

/** A garage-free office (floor 2) with a running clock; `kase` Kaşe; the test store gets the game's catalogue. */
async function open(width, query = '') {
  const context = await browser.newContext({ viewport: { width, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce', timezoneId: 'Europe/Istanbul' })
  const page = guardPage(await context.newPage(), tag)
  page.on('pageerror', (e) => { console.log(`  PAGE ERROR [${tag}] ${e.message}`); failed = true })
  await useTheme(page, THEME)
  await page.goto(`http://localhost:${PORT}/?scenario=24&stop=monthStart&speed=1&tips=off&kase=40${query}`)
  await waitForGame(page, 'after goto')
  await settle(page)
  await expectTheme(page, THEME)
  await page.evaluate(async () => {
    const app = await import('/src/app/storeApp.ts')
    window.__platformTest?.setTestCatalogue(app.testCatalogue())
  })
  return { context, page }
}

const balance = async (page) => Number((await page.locator('.kase-balance strong').first().innerText()).match(/\d+/)[0])
const noteText = (page) => page.locator('.sheet-note-toast').first().innerText()
const openKase = async (page) => { await page.locator('.kase-chip').click(); await page.locator('.kase-balance').waitFor() }
const closeSheet = async (page) => { await page.locator('.sheet-close').click(); await page.locator('.sheet').waitFor({ state: 'detached' }) }

/** Taps a shop button and answers the test store's own sheet. */
async function buy(page, name, answer) {
  await page.getByRole('button', { name }).click()
  const sheet = page.locator('[data-test-purchase]')
  await sheet.waitFor()
  await sheet.getByRole('button', { name: answer }).click()
  await sheet.waitFor({ state: 'detached' })
}

/** The test ad: close it early, or wait out the countdown and take the reward. */
async function playAd(page, reward) {
  const ad = page.locator('[data-test-ad]')
  await ad.waitFor()
  if (!reward) { await ad.getByRole('button', { name: /ödül yok/ }).click(); await ad.waitFor({ state: 'detached' }); return }
  await ad.getByRole('button', { name: 'Ödülü al' }).waitFor({ timeout: 9000 })
  await ad.getByRole('button', { name: 'Ödülü al' }).click()
  await ad.waitFor({ state: 'detached' })
}

/** Away for three hours: the return summary opens by itself (the app's own rule). */
async function goAway(page) {
  await page.evaluate(() => {
    const at = Date.now()
    window.GAME.dispatch({ type: 'APP_PAUSE', now: at })
    window.GAME.dispatch({ type: 'APP_RESUME', now: at + 3 * 3600_000, utcOffset: -new Date().getTimezoneOffset() })
  })
  await page.locator('.away-summary').waitFor({ timeout: 10000 })
  await frames(page)
}

const skipsLeft = (page) => page.evaluate(() => 4 - (window.GAME.state.clock?.ads?.skips ?? 0))

for (const width of WIDTHS) {
  // ---- 1. The test store and the test ads, a free account ----
  tag = `${width}${THEME ? `-${THEME}` : ''}`
  console.log(`== ${tag}`)
  const { context, page } = await open(width)

  // Prices are still on their way: "Fiyatlar yükleniyor." rows with disabled buttons.
  await page.evaluate(() => {
    const store = window.__platformTest.purchases
    const original = store.products.bind(store)
    window.__releasePrices = () => { store.products = original; window.dispatchEvent(new Event('prices-ready')) }
    store.products = (ids) => new Promise((resolve) => { window.addEventListener('prices-ready', () => original(ids).then(resolve), { once: true }) })
  })
  await openKase(page)
  await page.locator('.shop-row').first().waitFor()
  check((await page.getByText('Fiyatlar yükleniyor.').count()) >= 5, 'the loading rows say "Fiyatlar yükleniyor."')
  check((await page.locator('.shop-buy:disabled').count()) === (await page.locator('.shop-buy').count()), 'every buy button is disabled while prices load')
  await scrollSheet(page, '.shop-list')
  await shoot(page, 'shop-loading')
  await page.evaluate(() => window.__releasePrices())
  await page.waitForFunction(() => document.querySelectorAll('.shop-buy:not(:disabled)').length >= 5)
  check((await page.getByText('Fiyatlar yükleniyor.').count()) === 0, 'the loading text is gone once prices are in')
  const labels = await page.locator('.shop-buy').allInnerTexts()
  check(labels.every((text) => /^₺\d/.test(text.trim())), `every button shows the store's price (${labels.join(' | ')})`)
  check((await page.getByText('+30 bonus').count()) === 1 && (await page.getByText('+200 bonus').count()) === 1, 'the pack bonus is shown as "+N bonus"')
  check((await page.getByRole('button', { name: 'Satın alımları geri yükle' }).count()) === 1, 'the restore button is in the shop')
  check((await page.getByText('Reklamsız Ofis VIP').count()) === 1 && (await page.locator('.shop-perks li').count()) === 4, 'the VIP card lists its four perks')
  await scrollSheet(page, '.shop-list')
  await shoot(page, 'shop-prices')
  await page.locator('.shop-vip').scrollIntoViewIfNeeded()
  await page.locator('.shop-restore').scrollIntoViewIfNeeded()
  await shoot(page, 'shop-vip-restore')

  // Restore with nothing to restore.
  await page.getByRole('button', { name: 'Satın alımları geri yükle' }).click()
  await page.locator('.sheet-note-toast').waitFor()
  check((await noteText(page)).includes('Geri yüklenecek yeni satın alma bulunamadı'), 'restore with nothing says so')
  await shoot(page, 'shop-restore-none')

  // A cancelled purchase changes nothing.
  const before = await balance(page)
  await buy(page, /Bir Avuç Kaşe/, 'Vazgeç')
  await page.locator('.sheet-note-toast').waitFor()
  check((await noteText(page)) === 'Satın alma iptal edildi.', 'a cancelled purchase says so')
  check((await balance(page)) === before, 'a cancelled purchase leaves the balance')
  await shoot(page, 'shop-cancelled')

  // A pack: balance up by the pack plus its bonus, toast.
  await buy(page, /Kaşe Kesesi/, 'Satın al')
  await page.waitForFunction((was) => Number(document.querySelector('.kase-balance strong').innerText.match(/\d+/)[0]) > was, before)
  check((await balance(page)) === before + 330, `the 300 + 30 pack paid 330 Kaşe (${before} -> ${await balance(page)})`)
  check((await noteText(page)).includes('+330 Kaşe'), 'the purchase is told in the sheet')
  await shoot(page, 'shop-pack-bought')

  // The starter pack is offered until bought, then it is gone.
  check((await page.getByText('Çaycı Başlangıç Paketi').count()) === 1, 'the starter pack is offered')
  await buy(page, /Çaycı Başlangıç Paketi/, 'Satın al')
  await page.waitForFunction(() => !document.body.innerText.includes('Çaycı Başlangıç Paketi'))
  check((await page.getByText('Çaycı Başlangıç Paketi').count()) === 0, 'the starter pack is gone once owned')
  await shoot(page, 'shop-starter-gone')

  // Restore after buying the starter pack: nothing new (the receipt is known).
  await page.getByRole('button', { name: 'Satın alımları geri yükle' }).click()
  await page.waitForFunction(() => document.querySelector('.sheet-note-toast')?.textContent?.includes('Geri yüklenecek'))
  await closeSheet(page)

  // ---- the Hızlandır sheet: the ad row ----
  await page.locator('.month-speed').click()
  await page.locator('.speed-list').waitFor()
  const adRow = page.locator('.speed-row', { hasText: 'Reklam izle' })
  check((await adRow.count()) === 1, 'the Hızlandır sheet has the ad row')
  check((await adRow.innerText()).includes('4/4 hak bugün') && (await adRow.innerText()).includes('+1 Kaşe'), 'the ad row shows uses left and the Kaşe')
  await shoot(page, 'speedups-before')
  // An ad closed early gives nothing and costs no allowance.
  await adRow.getByRole('button').click()
  await playAd(page, false)
  await page.locator('.sheet-note-toast').waitFor()
  check((await noteText(page)).includes('Reklam yarıda kaldı'), 'a dismissed ad says nothing was given')
  check((await skipsLeft(page)) === 4, 'a dismissed ad did not use the daily allowance')
  await shoot(page, 'speedups-dismissed')
  // A watched ad pays: one week and one Kaşe.
  await adRow.getByRole('button').click()
  await playAd(page, true)
  await page.waitForFunction(() => (window.GAME.state.clock?.ads?.skips ?? 0) === 1)
  check((await page.locator('.sheet-note-toast').innerText()).includes('Hafta ileri alındı'), 'a watched ad says the week moved')
  check((await adRow.innerText()).includes('3/4 hak bugün'), 'the row counts the use (3/4)')
  await shoot(page, 'speedups-after')
  // At the daily cap the row waits, off, with its reason.
  await page.evaluate(() => { for (let i = 0; i < 3; i += 1) window.GAME.dispatch({ type: 'AD_REWARD', placement: 'week-skip', now: Date.now(), utcOffset: -new Date().getTimezoneOffset() }) })
  await page.waitForFunction(() => (window.GAME.state.clock?.ads?.skips ?? 0) === 4 || !document.querySelector('.speed-row'))
  const capRow = page.locator('.speed-row', { hasText: 'yarın yenilenir' })
  if (await capRow.count()) {
    check(await capRow.getByRole('button').isDisabled(), 'at the cap the ad button is disabled')
    await shoot(page, 'speedups-cap')
  } else {
    console.log(`  note [${tag}]: the fourth skip closed the month, the row is hidden while the month report runs`)
  }
  await page.locator('.sheet-close').click()
  await context.close()

  // ---- 2. The return summary 2× and the Profile group ----
  {
    const { context: ctx, page: p2 } = await open(width)
    await goAway(p2)
    const double = p2.getByRole('button', { name: /2× al/ })
    check((await double.count()) === 1, 'the return summary offers 2× (floor 2)')
    check((await double.innerText()).includes('reklam'), 'the 2× button says it is an ad')
    await shoot(p2, 'away-double')
    await double.click()
    await playAd(p2, false)
    await p2.locator('.sheet-note-toast').waitFor()
    check((await noteText(p2)).includes('Reklam yarıda kaldı'), 'a dismissed 2× ad says nothing was given')
    check(await double.isEnabled(), 'the 2× button is back after a dismissed ad')
    await shoot(p2, 'away-dismissed')
    await double.click()
    await playAd(p2, true)
    await p2.getByText('2× ödülü kasaya eklendi.').waitFor()
    check((await double.count()) === 0, 'the 2× button is gone once the reward is in')
    await shoot(p2, 'away-doubled')
    await p2.getByRole('button', { name: 'Ofise dön' }).click()
    await p2.locator('.away-summary').waitFor({ state: 'detached' })

    await p2.getByRole('button', { name: 'Profil' }).click()
    await p2.locator('.purchases-group').waitFor()
    await p2.locator('.purchases-group').scrollIntoViewIfNeeded()
    const sw = p2.getByRole('switch', { name: /Reklam tercihi/ })
    check((await sw.getAttribute('aria-checked')) === 'false' && (await sw.innerText()).includes('Henüz sorulmadı'), 'the ad preference starts off with its explanation')
    await shoot(p2, 'profile-purchases')
    await sw.click()
    check((await sw.getAttribute('aria-checked')) === 'true' && (await sw.innerText()).includes('Açık'), 'the switch turns personalised ads on')
    await shoot(p2, 'profile-ads-on')
    await sw.click()
    check((await sw.getAttribute('aria-checked')) === 'false' && (await sw.innerText()).includes('Kapalı'), 'the switch turns it off again')
    await p2.getByRole('button', { name: 'Satın alımları geri yükle' }).click()
    await p2.locator('.sheet-note-toast').waitFor()
    check((await noteText(p2)).includes('Geri yüklenecek'), 'restore works from the Profile')
    await shoot(p2, 'profile-restore')
    await ctx.close()
  }

  // ---- 3. VIP: bought in the shop, then the owned card and the "Reklamsız" rows ----
  {
    const { context: ctx, page: p3 } = await open(width)
    await openKase(p3)
    const was = await balance(p3)
    await buy(p3, /Reklamsız Ofis VIP/, 'Satın al')
    await p3.waitForFunction(() => document.querySelector('.vip-mark'))
    check((await balance(p3)) === was + 450, `VIP paid its 450 Kaşe once (${was} -> ${await balance(p3)})`)
    check((await p3.getByText('Sende var. Süresi dolmaz.').count()) === 1, 'the VIP card shows as owned')
    check((await p3.locator('.shop-vip .shop-buy').count()) === 0, 'an owned VIP has no buy button')
    check((await p3.locator('.kase-balance .vip-mark').count()) === 1, 'the VIP mark sits next to the balance')
    await p3.locator('.kase-balance').scrollIntoViewIfNeeded()
    await shoot(p3, 'vip-balance')
    await p3.locator('.shop-vip').scrollIntoViewIfNeeded()
    await shoot(p3, 'vip-owned')
    await closeSheet(p3)
    await p3.locator('.month-speed').click()
    const vipRow = p3.locator('.speed-row', { hasText: 'Reklamsız' })
    check((await vipRow.count()) === 1, 'the ad row is labelled "Reklamsız" for VIP')
    await shoot(p3, 'vip-speedups')
    await vipRow.getByRole('button').click()
    await p3.waitForFunction(() => (window.GAME.state.clock?.ads?.skips ?? 0) === 1)
    check((await p3.locator('[data-test-ad]').count()) === 0, 'VIP gets the reward without an ad')
    await p3.locator('.sheet-close').click()
    await goAway(p3)
    check((await p3.getByRole('button', { name: /2× al \(reklamsız\)/ }).count()) === 1, 'the return summary 2× says "reklamsız" for VIP')
    await shoot(p3, 'vip-away')
    await ctx.close()
  }

  // ---- 4. No providers (production's default): no shop, no restore, no ad rows ----
  {
    const { context: ctx, page: p4 } = await open(width, '&providers=none')
    await openKase(p4)
    check((await p4.getByText('MAĞAZA').count()) === 0, 'without a store the Kaşe sheet has no shop')
    check((await p4.getByRole('button', { name: 'Satın alımları geri yükle' }).count()) === 0, 'without a store there is no restore button')
    check((await p4.locator('.kase-row', { hasText: 'Reklam' }).count()) === 0, 'without an ad network the Kaşe sheet has no ad line')
    await shoot(p4, 'none-kase')
    await closeSheet(p4)
    await p4.locator('.month-speed').click()
    await p4.locator('.speed-list').waitFor()
    check((await p4.getByText('Reklam izle').count()) === 0, 'without an ad network the Hızlandır sheet has no ad row')
    await shoot(p4, 'none-speedups')
    await p4.locator('.sheet-close').click()
    await goAway(p4)
    check((await p4.getByRole('button', { name: /2× al/ }).count()) === 0, 'without an ad network the return summary has no 2×')
    await shoot(p4, 'none-away')
    await p4.getByRole('button', { name: 'Ofise dön' }).click()
    await p4.locator('.away-summary').waitFor({ state: 'detached' })
    await p4.getByRole('button', { name: 'Profil' }).click()
    await p4.locator('.screen').waitFor()
    check((await p4.locator('.purchases-group').count()) === 0 && (await p4.getByText('SATIN ALIMLAR').count()) === 0, 'without providers the Profile has no purchases group')
    await shoot(p4, 'none-profile')
    await ctx.close()
  }

  // ---- 5. A VIP owner without any ad network still sees the reward rows (VIP skips the ad) ----
  {
    const { context: ctx, page: p5 } = await open(width, '&providers=none')
    await p5.evaluate(() => window.GAME.dispatch({ type: 'GRANT_PURCHASE', receipt: { productId: 'vip', transactionId: 'script-vip', purchasedAt: Date.now() }, mode: 'purchase' }))
    await p5.locator('.kase-chip strong').filter({ hasText: '490' }).waitFor({ timeout: 5000 })
    await p5.locator('.month-speed').click()
    await p5.locator('.speed-list').waitFor()
    check((await p5.locator('.speed-row', { hasText: 'Reklamsız' }).count()) === 1, 'a VIP owner without an ad network still sees the reward row')
    await shoot(p5, 'none-vip-speedups')
    await p5.locator('.sheet-close').click()
    await goAway(p5)
    check((await p5.getByRole('button', { name: /2× al \(reklamsız\)/ }).count()) === 1, 'a VIP owner without an ad network still sees the 2× row')
    await shoot(p5, 'none-vip-away')
    await ctx.close()
  }
}
await browser.close()
console.log(failed ? 'shop.mjs: PROBLEMS FOUND' : 'shop.mjs: all checks passed')
process.exit(failed ? 1 : 0)
