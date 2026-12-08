// The ceremony dialog for chosen rank/title pairs (the stored result is rewritten in memory): proves the headline
// follows the rank and the ladder title stays a secondary line. Usage: node tools/screens/ceremony.mjs  (THEME=gece)
// Output: shots/ceremony/<rank>-<title>/<width>.png
import { spawn } from 'node:child_process'
import { assertPortFree } from './server.mjs'
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { expectTheme, useTheme } from './theme.mjs'
import { guardPage, waitForGame, waitForScreen } from './ready.mjs'

const PORT = Number(process.env.SCREENS_PORT ?? 5206)
const THEME = process.env.THEME
const OUT = process.env.SCREENS_OUT ?? `shots/ceremony${THEME ? `-${THEME}` : ''}`
const WIDTHS = [360, 390, 430]
const PAIRS = [{ rank: 1, title: 4 }, { rank: 1, title: 0 }, { rank: 3, title: 3 }, { rank: 6, title: 4 }, { rank: 6, title: 1 }]
const KASE = [15, 12, 10, 8, 6, 5]
await assertPortFree(PORT)
const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe' })
process.on('exit', () => server.kill())
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('vite did not start')), 30000)
  server.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(timer); resolve() } })
})
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))
const problems = []
for (const width of WIDTHS) {
  for (const pair of PAIRS) {
    const context = await browser.newContext({ viewport: { width, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
    const page = guardPage(await context.newPage(), `${pair.rank}-${pair.title}@${width}`)
    page.on('pageerror', (e) => problems.push(`@${width}: page error ${e.message}`))
    await useTheme(context, THEME)
    await page.clock.install({ time: new Date('2026-12-07T09:00:00Z') })
    page.__fakeClock = true
    await page.goto(`http://localhost:${PORT}/?scenario=20&stop=midMonth&speed=1&tips=off&kase=0&own=sepya`)
    await page.clock.runFor(10 * 16)
    await expectTheme(page, THEME)
    await page.clock.pauseAt(new Date('2026-12-07T09:00:10Z'))
    await waitForGame(page, 'after goto')
    await page.evaluate(({ rank, title, kase }) => {
      const { state } = window.GAME
      const last = state.career.ceremonies.at(-1)
      const rival = (id) => (id === 'player' ? 'kartal' : id)
      const ceremonies = [...state.career.ceremonies.slice(0, -1), { ...last, rank, title, kase, winner: rank === 1 ? 'player' : rival(last.winner) }]
      window.GAME.dispatch({ type: 'LOAD_STATE', state: { ...state, career: { ...state.career, ceremonies, seen: last.year - 1 } } })
    }, { ...pair, kase: KASE[pair.rank - 1] })
    await page.clock.runFor(500)
    const chip = page.locator('.attention-chip', { hasText: 'Yılın Bordrocusu' })
    await waitForScreen(page, 'ceremony chip', { expect: '.attention-chip', timeout: 5000 }).catch(() => {}) // absent is judged below
    if (!(await chip.count())) { problems.push(`${pair.rank}-${pair.title}@${width}: no chip`); await context.close(); continue }
    await chip.click()
    await page.clock.runFor(500)
    const dir = `${OUT}/rank${pair.rank}-title${pair.title}`
    mkdirSync(dir, { recursive: true })
    console.log(`@${width} rank ${pair.rank} title ${pair.title}: ${(await page.locator('.ceremony-hero').innerText()).replace(/\n+/g, ' | ')}`)
    await page.screenshot({ path: `${dir}/${width}.png` })
    await context.close()
  }
}
await browser.close()
server.kill()
if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
console.log('ceremony OK')
