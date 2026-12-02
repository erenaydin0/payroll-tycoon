// Renders the app icon (pixel-art payslip and lira coin) to PNGs for the web app manifest.
// Usage: node tools/make-icons.mjs
import { chromium } from '@playwright/test'

// 32x32 pixel grid, scaled up crisply.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" shape-rendering="crispEdges">
  <rect width="32" height="32" fill="#24364b"/>
  <rect x="7" y="5" width="15" height="20" fill="#17273a"/>
  <rect x="6" y="4" width="15" height="20" fill="#f3eee5"/>
  <rect x="8" y="7" width="9" height="2" fill="#24364b"/>
  <rect x="8" y="11" width="11" height="1" fill="#8a97a6"/>
  <rect x="8" y="13" width="8" height="1" fill="#8a97a6"/>
  <rect x="8" y="15" width="10" height="1" fill="#8a97a6"/>
  <rect x="8" y="18" width="6" height="2" fill="#7fa37a"/>
  <rect x="17" y="17" width="10" height="10" fill="#c9653f"/>
  <rect x="18" y="16" width="8" height="12" fill="#e07b4f"/>
  <rect x="16" y="18" width="12" height="8" fill="#e07b4f"/>
  <text x="22" y="25.6" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="10" fill="#f3eee5">₺</text>
</svg>`

const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))
const page = await browser.newPage()
for (const size of [512, 192, 180]) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<style>html,body{margin:0}img{display:block;width:${size}px;height:${size}px;image-rendering:pixelated}</style><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}">`)
  await page.waitForTimeout(100)
  await page.locator("img").screenshot({ path: `public/icons/icon-${size}.png` })
}
await browser.close()
console.log('icons written')
