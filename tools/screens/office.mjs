// Clean office-scene shots (no notices, cards or sheets) for checking the pixel grid, one per floor and width.
// Usage: node tools/screens/office.mjs [out folder]   (default shots/office); needs no running server.
// THEME=gece (a src/theme/themes.ts id) shoots under that palette theme. A profile screen shot is added when THEME is set.
// Devices are WIDTHxHEIGHT@DPR (DEVICES="390x844@3,412x915@2.625"; default: iPhone 390@3, small iPhone 360@3, Android 412@2.625, 390@2).
// EXTRA_CSS=".home-stage__box{padding-top:50.5px}" injects a stylesheet (to prove the stage snaps back onto the device grid).
// WIDTHS=360,390 (with SCREENS_DPR, default 2, and SCREENS_HEIGHT, default 740) is the older way to ask for plain widths.
// Besides the picture, each shot checks that the stage and the room image sit on whole device pixels (getBoundingClientRect x dpr),
// that name tags stay inside the stage and that the stage clears the month strip and the bottom nav. It also checks the art set:
// every scene layer's file is its rect (public/assets/manifest.json, art px) x the set the scene chose (data-art-res), and that set
// divides the scene's device px per art px, so one stored pixel covers a whole number of device pixels (RES lines).
// Problems are printed as ALIGN/TAG/OVERLAP/RES lines and the exit code is 1.
import { spawn } from 'node:child_process'
import { assertPortFree } from './server.mjs'
import { expectTheme, useTheme } from './theme.mjs'
import { guardPage } from './ready.mjs'
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const PORT = Number(process.env.SCREENS_PORT ?? 5198)
const OUT = process.argv[2] ?? 'shots/office'
const DEVICES = (process.env.WIDTHS
  ? process.env.WIDTHS.split(',').map((w) => ({ width: Number(w), height: Number(process.env.SCREENS_HEIGHT ?? 740), dpr: Number(process.env.SCREENS_DPR ?? 2) }))
  : (process.env.DEVICES ?? '390x844@3,360x780@3,412x915@2.625,390x844@2').split(',').map((d) => {
    const [, width, height, dpr] = d.match(/^(\d+)x(\d+)@([\d.]+)$/) ?? []
    return { width: Number(width), height: Number(height), dpr: Number(dpr) }
  }))
// Alignment tolerance (in the page): layout keeps lengths in 1/64 CSS px; an edge is a sum of up to four such lengths (offset, nudge, size, container): 4/64 x dpr
let failed = false
const RECTS = Object.fromEntries(Object.entries(JSON.parse(readFileSync('public/assets/manifest.json', 'utf8')).layers).map(([file, r]) => [file.replace(/^PT_PIX_|_v001\.png$/g, ''), r]))
const THEME = process.env.THEME
// Months played by the screenshot bot to reach each floor (tools/screens/scenario.ts).
// floor3 and floor5 are drawn from the floor 4 save (the debug page's &level=N; the rules still see floor 4).
const FLOORS = [{ name: 'floor1', months: 3 }, { name: 'floor2', months: 20, tekir: true }, { name: 'floor3', months: 90, level: 3 }, { name: 'floor4', months: 90 }, { name: 'floor5', months: 90, level: 5 }]
const ONLY = process.env.FLOORS?.split(',') // FLOORS=floor2,floor5 limits the floors

/** Two animation frames: whatever was just changed has been laid out and painted. */
const frames = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))

/**
 * Clears everything that can stand between the player and a bare office, then waits until the office is ready to shoot.
 * No sleeps: the page itself is polled every frame and its own controls close each card (month-start notice, event card,
 * contract-renewal sheet, coach card, any sheet), then the toast the last action left behind is waited out (it removes
 * itself). The page must stay clean for three frames in a row, so a sheet that opens a moment after another closed
 * (renewals follow the payroll notice) is still caught. With a palette theme the scene layers must have been painted too.
 */
async function settleOffice(page, theme) {
  await page.waitForFunction((themed) => {
    const game = window.GAME
    if (!game?.state) return false
    const state = game.state
    const dirty = () => { window.__settledFrames = 0; return false }
    if (state.payrollNotice) { game.dispatch({ type: 'ACK_PAYROLL_NOTICE' }); return dirty() }
    if (state.portfolio?.event) { game.dispatch({ type: 'RESOLVE_EVENT', choice: 'a' }); return dirty() }
    const renew = [...document.querySelectorAll('.event-choice')].find((b) => b.textContent.includes('Bu yılın fiyatıyla yenile'))
    if (renew) { renew.click(); return dirty() }
    const close = document.querySelector('.sheet-close, .coach-backdrop button')
    if (close) { close.click(); return dirty() }
    if (document.querySelector('.sheet-backdrop, .event-backdrop, .coach-backdrop, .toast')) return dirty()
    const layers = [...document.querySelectorAll('.office-scene__stage img.office-scene__layer')]
    if (layers.some((img) => !img.complete || img.naturalWidth === 0)) return dirty()
    if (themed && layers[0] && !/^(blob|data):/.test(layers[0].src)) return dirty() // the room is still its unpainted art file
    window.__settledFrames = (window.__settledFrames ?? 0) + 1
    return window.__settledFrames >= 3
  }, Boolean(theme), { polling: 'raf', timeout: 30000 })
  await page.evaluate(() => document.fonts.ready)
}

await assertPortFree(PORT)

const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe' })
process.on('exit', () => server.kill())
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('vite did not start')), 30000)
  server.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(timer); resolve() } })
})
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))
mkdirSync(OUT, { recursive: true })
for (const floor of FLOORS.filter((f) => !ONLY || ONLY.includes(f.name))) {
  for (const { width, height, dpr } of DEVICES) {
    const tag = `${width}-dpr${dpr}`
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
    const page = guardPage(await context.newPage(), tag)
    page.on('console', (m) => { if (m.text().startsWith('nudge')) console.log(m.text()) })
    page.on('pageerror', (e) => { console.log(`  PAGE ERROR ${e.message}`); failed = true })
    await useTheme(page, THEME)
    if (process.env.EXTRA_CSS) await page.addInitScript((css) => document.addEventListener('DOMContentLoaded', () => { const el = document.createElement('style'); el.textContent = css; document.head.append(el) }), process.env.EXTRA_CSS)
    await page.goto(`http://localhost:${PORT}/?scenario=${floor.months}&tips=off${floor.level ? `&level=${floor.level}` : ''}`)
    await settleOffice(page, THEME)
    await expectTheme(page, THEME)
    // tekir: hire Tekir Abi first (the bot does not always), so he is in the picture; the hiring toast is waited out again.
    if (floor.tekir) {
      await page.evaluate(() => { if (!window.GAME?.state.portfolio?.tekir) window.GAME.dispatch({ type: 'LOAD_STATE', state: { ...window.GAME.state, portfolio: { ...window.GAME.state.portfolio, tekir: true } } }) })
      await settleOffice(page, THEME)
    }
    const fit = await page.evaluate((rects) => {
      const stage = document.querySelector('.home-stage .office-scene__stage')
      if (!stage) return null
      const dpr = window.devicePixelRatio
      const tolerance = (4 / 64) * dpr + 0.005 // see the note above DEVICES
      const r = stage.getBoundingClientRect()
      const off = (v) => Math.abs(v * dpr - Math.round(v * dpr))
      const problems = []
      // Every edge of the stage and of one sprite per kind must be a whole device pixel.
      const edges = (name, el) => {
        const b = el.getBoundingClientRect()
        for (const [k, v] of [['left', b.left], ['top', b.top], ['right', b.right], ['bottom', b.bottom]]) if (off(v) > tolerance) problems.push(`ALIGN ${name}.${k} = ${(v * dpr).toFixed(3)} device px`)
      }
      edges('stage', stage)
      const layers = [...stage.querySelectorAll('img.office-scene__layer')]
      if (layers[0]) edges('room', layers[0])
      const sprite = layers.find((img) => /Desk_|Laptop_|Chair/.test(img.src))
      if (sprite) edges('sprite', sprite)
      for (const t of stage.querySelectorAll('.name-tag')) {
        const b = t.getBoundingClientRect()
        edges(`tag "${t.textContent}"`, t) // box edges (and so the text box) on whole device pixels
        if (b.left < r.left - 0.5 || b.right > r.right + 0.5 || b.top < r.top - 0.5) problems.push(`TAG "${t.textContent}" outside the stage (${b.left.toFixed(1)}..${b.right.toFixed(1)} vs ${r.left.toFixed(1)}..${r.right.toFixed(1)})`)
      }
      for (const sel of ['.month-strip', '.bottom-nav']) {
        const el = document.querySelector(sel)
        if (!el) continue
        const b = el.getBoundingClientRect()
        if (b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top) problems.push(`OVERLAP stage and ${sel}`)
      }
      // The art set: each file is rect x res stored pixels, drawn at deviceScale / res device px each (a whole number).
      const deviceScale = Number(stage.dataset.deviceScale)
      const res = Number(stage.querySelector('[data-art-res]')?.dataset.artRes)
      if (![1, 2, 3, 5, 7].includes(res) || deviceScale % res !== 0) problems.push(`RES set ${res} does not divide ${deviceScale} device px per art px`)
      if (res === 1 && deviceScale > 1) problems.push(`RES the 1x set at ${deviceScale} device px per art px`)
      for (const [res2, set] of [[7, 'x7/'], [5, 'x5/'], [3, 'x3/'], [2, 'x2/']]) if (res !== res2 && [...stage.querySelectorAll('img')].some((img) => img.src.includes(`/assets/${set}`))) problems.push(`RES a ${set} file in a ${res}x scene`)
      let checked = 0
      for (const img of stage.querySelectorAll('img[data-art]')) {
        const rect = rects[img.dataset.art]
        if (!rect) { problems.push(`RES ${img.dataset.art} has no rect in the manifest`); continue }
        if (!img.naturalWidth) { problems.push(`RES ${img.dataset.art} not loaded`); continue }
        checked += 1
        if (img.naturalWidth !== rect.w * res || img.naturalHeight !== rect.h * res) problems.push(`RES ${img.dataset.art} is ${img.naturalWidth}x${img.naturalHeight}, wanted ${rect.w * res}x${rect.h * res}`)
        const b = img.getBoundingClientRect()
        const per = (b.width * dpr) / img.naturalWidth
        if (Math.abs(per - deviceScale / res) > 0.01 || Math.abs((b.height * dpr) / img.naturalHeight - per) > 0.01) problems.push(`RES ${img.dataset.art} drawn at ${per.toFixed(3)} device px per stored px, wanted ${deviceScale / res}`)
      }
      if (checked < 5) problems.push(`RES only ${checked} art layers found`)
      const scene = stage.closest('.office-scene')?.getBoundingClientRect()
      return { dpr, deviceScale, res, layers: checked, devicePxPerStored: deviceScale / res, cssWidth: r.width, share: scene ? r.width / scene.width : null, screenShare: r.width / window.innerWidth, left: r.left, top: r.top, problems }
    }, RECTS)
    console.log(`${floor.name}@${tag}: ${JSON.stringify({ ...fit, problems: undefined })}`)
    if (process.env.DUMP) console.log((await page.evaluate(() => [...document.querySelectorAll('.office-scene__stage img.office-scene__layer')].map((img) => { const b = img.getBoundingClientRect(); const d = window.devicePixelRatio; return `${(img.src.split('PT_PIX_')[1] ?? 'blob').slice(0, 24).padEnd(24)} x ${(b.left * d).toFixed(3)} y ${(b.top * d).toFixed(3)} w ${(b.width * d).toFixed(3)} h ${(b.height * d).toFixed(3)}` }))).join('\n'))
    for (const problem of fit?.problems ?? []) { console.log(`  ${problem}`); failed = true }
    await page.screenshot({ path: `${OUT}/${floor.name}-${tag}.png` })
    if (THEME && floor.name === 'floor2') {
      await page.getByRole('button', { name: 'Profil' }).click()
      await page.locator('.screen').waitFor()
      await frames(page)
      await page.screenshot({ path: `${OUT}/profile-${tag}.png` })
      await page.locator('.screen').evaluate((el) => { el.scrollTop = el.scrollHeight })
      await frames(page)
      await page.screenshot({ path: `${OUT}/profile-end-${tag}.png` })
    }
    await context.close()
  }
}
await browser.close()
process.exit(failed ? 1 : 0)
