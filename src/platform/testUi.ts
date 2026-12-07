/**
 * Plain-DOM screens of the test providers: a full-screen test ad and a test purchase sheet. No React, so they work
 * before and outside the app tree. Colours come from the game's CSS variables; the overlays respect the safe areas
 * and every button is at least --control-size (48 px) high. Only loaded through testProviders.ts.
 */
import { startCountdown, TEST_AD_SECONDS } from './testAds'
import type { Product } from './purchases'

const LAYER = 'position:fixed;inset:0;z-index:2000;display:flex;flex-direction:column;box-sizing:border-box;'
  + 'padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));'
  + 'font-family:system-ui,-apple-system,sans-serif;'
const BUTTON = 'min-height:var(--control-size,48px);min-width:var(--control-size,48px);padding:0 20px;border-radius:12px;'
  + 'font:inherit;font-weight:700;font-size:16px;cursor:pointer;border:2px solid var(--navy);'
const BADGE = 'align-self:flex-start;padding:4px 10px;border-radius:999px;background:var(--warn);color:var(--navy);font-weight:800;font-size:13px;letter-spacing:.04em;'

function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document, tag: K, style: string, text?: string, attrs: Record<string, string> = {},
): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag)
  node.style.cssText = style
  if (text !== undefined) node.textContent = text
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value)
  return node
}

const countdownText = (remaining: number) => `Ödül için ${remaining} saniye`

/** Full-screen test ad. Closing before the countdown ends dismisses without a reward; after it, the button rewards. */
export function presentTestAd(doc: Document, placement: string): Promise<'rewarded' | 'dismissed'> {
  return new Promise((resolve) => {
    const layer = el(doc, 'div', `${LAYER}background:var(--navy);color:var(--cream);align-items:center;`, undefined, {
      role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Test reklamı', 'data-test-ad': placement,
    })
    const badge = el(doc, 'div', BADGE, 'TEST')
    const middle = el(doc, 'div', 'flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;max-width:320px;')
    const title = el(doc, 'h2', 'margin:0;font-size:28px;', 'Test reklamı')
    const note = el(doc, 'p', 'margin:0;font-size:16px;line-height:1.4;', 'Bu gerçek bir reklam değildir. Yalnızca geliştirme ve test sürümlerinde görünür.')
    const where = el(doc, 'p', 'margin:0;font-size:13px;opacity:.75;', `Yer: ${placement}`)
    const timer = el(doc, 'p', 'margin:8px 0 0;font-size:20px;font-weight:700;', countdownText(TEST_AD_SECONDS), { 'aria-live': 'polite' })
    middle.append(title, note, where, timer)
    const close = el(doc, 'button', `${BUTTON}align-self:stretch;background:var(--cream);color:var(--navy);`, 'Kapat (ödül yok)', { type: 'button' })
    layer.append(badge, middle, close)

    let earned = false
    const finish = (result: 'rewarded' | 'dismissed') => {
      stop()
      layer.remove()
      resolve(result)
    }
    const stop = startCountdown(
      TEST_AD_SECONDS,
      (tick, ms) => { const id = window.setInterval(tick, ms); return () => window.clearInterval(id) },
      (remaining) => { if (remaining > 0) timer.textContent = countdownText(remaining) },
      () => {
        earned = true
        timer.textContent = 'Ödül hazır'
        close.textContent = 'Ödülü al'
        close.style.background = 'var(--sage)'
      },
    )
    close.addEventListener('click', () => finish(earned ? 'rewarded' : 'dismissed'))
    doc.body.append(layer)
    close.focus()
  })
}

/** Test purchase confirmation sheet; resolves true on "Satın al" and false on "Vazgeç". */
export function confirmTestPurchase(doc: Document, product: Product): Promise<boolean> {
  return new Promise((resolve) => {
    const layer = el(doc, 'div', `${LAYER}background:var(--black-a18,rgba(0,0,0,.5));justify-content:flex-end;`, undefined, {
      'data-test-purchase': product.id,
    })
    const sheet = el(doc, 'div', 'display:flex;flex-direction:column;gap:10px;padding:20px;border-radius:16px;background:var(--cream);color:var(--navy);'
      + 'max-width:var(--column-width,480px);width:100%;box-sizing:border-box;margin:0 auto;', undefined, {
      role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Test satın alma',
    })
    const badge = el(doc, 'div', BADGE, 'TEST')
    const heading = el(doc, 'h2', 'margin:0;font-size:22px;', 'Test satın alma')
    const name = el(doc, 'p', 'margin:0;font-size:18px;font-weight:700;', product.title)
    const description = el(doc, 'p', 'margin:0;font-size:15px;line-height:1.4;', product.description)
    const price = el(doc, 'p', 'margin:0;font-size:20px;font-weight:800;', product.priceText)
    const note = el(doc, 'p', 'margin:0;font-size:13px;opacity:.75;', 'Gerçek ödeme alınmaz. Yalnızca geliştirme ve test sürümlerinde görünür.')
    const row = el(doc, 'div', 'display:flex;gap:10px;margin-top:6px;')
    const cancel = el(doc, 'button', `${BUTTON}flex:1;background:var(--surface);color:var(--navy);`, 'Vazgeç', { type: 'button' })
    const buy = el(doc, 'button', `${BUTTON}flex:1;background:var(--sage);color:var(--navy);`, 'Satın al', { type: 'button' })
    row.append(cancel, buy)
    sheet.append(badge, heading, name, description, price, note, row)
    layer.append(sheet)
    const done = (answer: boolean) => { layer.remove(); resolve(answer) }
    cancel.addEventListener('click', () => done(false))
    buy.addEventListener('click', () => done(true))
    doc.body.append(layer)
    buy.focus()
  })
}
