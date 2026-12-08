// The top bar with normal and extreme values at 360/390/430 px: how many characters of the company name show, the
// target sizes and the gaps between targets, and a picture of each. Usage: node tools/screens/topbar.mjs  (THEME=gece for a palette)
// Output: shots/topbar/<case>/<width>.png. Debug params: &name= &cash= (kuruş) &month= &kase= (src/devtools/debug.ts).
import { spawn } from 'node:child_process'
import { assertPortFree } from './server.mjs'
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { expectTheme, useTheme } from './theme.mjs'
import { guardPage, waitForGame, waitForScreen } from './ready.mjs'

const PORT = Number(process.env.SCREENS_PORT ?? 5205)
const THEME = process.env.THEME
const OUT = process.env.SCREENS_OUT ?? `shots/topbar${THEME ? `-${THEME}` : ''}`
const WIDTHS = [360, 390, 430]
const CASES = [
  { name: 'normal', q: 'name=Dataoffice&kase=5' },
  { name: 'cash9-kase1-12ch-m3', q: `name=${encodeURIComponent('Dataoffice12')}&cash=999999999&kase=1&month=3` },
  { name: 'cash13-kase4-20ch-m260', q: `name=${encodeURIComponent('Anadolu Mali Müşavirlik')}&cash=9999999999999&kase=1234&month=260` },
  { name: 'loss-kase6', q: `name=${encodeURIComponent('Dataoffice12')}&cash=-123456789&kase=9999&month=12` },
]
await assertPortFree(PORT)
const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe' })
process.on('exit', () => server.kill())
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('vite did not start')), 30000)
  server.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(timer); resolve() } })
})
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))
const problems = []
for (const c of CASES) {
  for (const width of WIDTHS) {
    mkdirSync(`${OUT}/${c.name}`, { recursive: true })
    const context = await browser.newContext({ viewport: { width, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
    const page = guardPage(await context.newPage(), `${c.name}@${width}`)
    page.on('pageerror', (e) => problems.push(`${c.name}@${width}: page error ${e.message}`))
    await useTheme(context, THEME)
    await page.goto(`http://localhost:${PORT}/?scenario=20&stop=midMonth&tips=off&${c.q}`)
    await page.waitForSelector('.topbar .top-title')
    await expectTheme(page, THEME)
    await page.addStyleTag({ content: '.debug-badge { display: none !important; }' })
    await waitForScreen(page, 'top bar')
    const m = await page.evaluate(() => {
      const bar = document.querySelector('.topbar')
      const fits = (el) => {
        const text = el.innerText ?? ''
        const probe = document.createElement('span')
        const style = getComputedStyle(el)
        probe.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${style.font};letter-spacing:${style.letterSpacing}`
        document.body.append(probe)
        const max = el.clientWidth
        probe.textContent = text
        if (probe.getBoundingClientRect().width <= max + 0.5) { probe.remove(); return { shown: text.length, total: text.length } }
        let n = text.length
        while (n > 0) { probe.textContent = `${text.slice(0, n)}…`; if (probe.getBoundingClientRect().width <= max + 0.5) break; n -= 1 }
        probe.remove()
        return { shown: n, total: text.length }
      }
      const targets = [...bar.querySelectorAll('button')].map((b) => { const r = b.getBoundingClientRect(); return { x: r.x, w: r.width, h: r.height } }).sort((a, b) => a.x - b.x)
      const gaps = targets.slice(1).map((t, i) => Math.round((t.x - (targets[i].x + targets[i].w)) * 10) / 10)
      return { barH: bar.getBoundingClientRect().height, title: fits(bar.querySelector('.top-title strong')), sub: fits(bar.querySelector('.top-title small')), subText: bar.querySelector('.top-title small').innerText, minH: Math.min(...targets.map((t) => t.h)), minW: Math.min(...targets.map((t) => t.w)), gaps, overflow: bar.scrollWidth > bar.clientWidth + 1 }
    })
    console.log(`${c.name} @${width}: bar ${Math.round(m.barH)}px  name ${m.title.shown}/${m.title.total}  sub "${m.subText}" ${m.sub.shown}/${m.sub.total}  targets min ${Math.round(m.minW)}x${Math.round(m.minH)}  gaps ${m.gaps.join(',')}${m.overflow ? '  OVERFLOW' : ''}`)
    if (m.minH < 44 || m.minW < 44) problems.push(`${c.name}@${width}: target under 44 px`)
    if (m.gaps.some((g) => g < 8)) problems.push(`${c.name}@${width}: gap under 8 px`)
    if (m.overflow) problems.push(`${c.name}@${width}: top bar overflows`)
    await page.screenshot({ path: `${OUT}/${c.name}/${width}.png`, clip: { x: 0, y: 0, width, height: 140 } })
    await context.close()
  }
}
await browser.close()
server.kill()
if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
console.log('top bar OK')
