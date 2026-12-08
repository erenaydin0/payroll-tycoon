// One shared "the screen has really rendered" wait for every Playwright script in tools/screens.
// A tab or sheet is lazy (src/app/lazy.tsx): right after a click the DOM holds a PixelLoader, or nothing at all for a
// dialog, and a screenshot or audit taken then proves nothing. waitForScreen(page, step) returns only when
//   - no PixelLoader (.pixel-loader) is in the DOM,
//   - the optional `expect` selector exists (a sheet or dialog, whose stand-in is empty),
//   - every stylesheet is loaded and document.fonts is ready,
//   - every <img> has loaded and decoded,
//   - the layout holds still (page size, element count and the stage boxes equal on two polls in a row).
// If that is not reached within `timeout` ms it throws, naming the scenario/width (tagPage) and the step; it never
// lets a screenshot of a loader through. `loaderStats` counts every capture and every loader seen at capture time.
// Under Playwright's fake clock (page.__fakeClock) React's Suspense reveal throttle (a setTimeout) would never fire,
// so there the clock is advanced a little while something is still missing, and only then. page.__fakeClock = true marks a
// paused fake clock; a fake clock that runs on its own needs no help, set no flag.

export const loaderStats = { checked: 0, loaders: 0, captures: 0, captureLoaders: 0 }

/** Names the page in every wait failure: tagPage(page, `${scenario}@${width}`). */
export const tagPage = (page, tag) => { page.__tag = tag; return page }

/**
 * For scripts that screenshot directly: tags the page and makes every page.screenshot wait for the screen first and
 * count (and fail on) a loader afterwards. Scripts that audit before the screenshot also call waitForScreen themselves.
 */
export function guardPage(page, tag) {
  tagPage(page, tag)
  const screenshot = page.screenshot.bind(page)
  let shots = 0
  page.screenshot = async (options) => {
    const step = `screenshot ${(options?.path ?? `#${shots}`).split('/').pop()}`
    shots += 1
    await waitForScreen(page, step)
    const image = await screenshot(options)
    await checkCaptured(page, step)
    return image
  }
  return page
}

// The dev server may reload the page once (dependency re-optimisation on a first run): that is waited out, not an error.
const retryable = (error) => {
  if (/Execution context was destroyed|navigation/.test(String(error.message))) return 'page navigating'
  throw error
}
const where = (page, step) => `${page.__tag ?? page.url()} / ${step}`
const pause = (ms) => new Promise((done) => setTimeout(done, ms))

// Runs in the page: null when ready, else the first reason it is not.
async function probe(expectSelector) {
  if (!document.querySelector('#root > *')) return 'app not mounted'
  if (document.querySelector('.pixel-loader')) return 'PixelLoader still in the DOM'
  if (expectSelector && !document.querySelector(expectSelector)) return `no ${expectSelector} yet`
  for (const link of document.querySelectorAll('link[rel="stylesheet"]')) if (!link.sheet) return `stylesheet not loaded: ${link.getAttribute('href')}`
  await document.fonts.ready
  if (document.fonts.status !== 'loaded') return 'fonts loading'
  for (const img of document.querySelectorAll('img')) {
    if (!img.complete) return `image loading: ${img.getAttribute('src')}`
    if (img.naturalWidth > 0) await img.decode().catch(() => {})
  }
  if (document.querySelector('.pixel-loader')) return 'PixelLoader still in the DOM'
  return null
}
// Page size, element count and the width of the main boxes: a box that is still being sized (a ResizeObserver pass) moves it.
const shape = () => {
  const box = (sel) => { const b = document.querySelector(sel)?.getBoundingClientRect(); return b ? `${Math.round(b.left)}:${Math.round(b.width)}` : '-' }
  return `${document.documentElement.scrollHeight}|${document.documentElement.scrollWidth}|${document.querySelectorAll('body *').length}|${box('.home-stage__box')}|${box('.office-scene')}|${box('.scene-chips')}`
}

/** Waits until the screen on show has really rendered; throws with the scenario, width and step when it never does. */
export async function waitForScreen(page, step, { expect, timeout = 20000 } = {}) {
  const started = Date.now()
  let last = '', stable = 0, why = 'not checked'
  while (Date.now() - started < timeout) {
    await pause(30)
    why = await page.evaluate(probe, expect ?? null).catch(retryable)
    if (why) {
      stable = 0
      if (/PixelLoader/.test(why)) loaderStats.loaders += 1
      if (page.__fakeClock) await page.clock.runFor(100) // only while something is missing: a ready screen leaves a paused game alone
      continue
    }
    // A paused fake clock has no frames to wait for (and the game must not move): two readings 30 ms apart instead.
    if (!page.__fakeClock) await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
    const now = await page.evaluate(shape).catch(retryable)
    stable = now === last ? stable + 1 : 0
    last = now
    // Two equal readings in a row; a page that keeps changing for 2 s is accepted (a ticking clock must not fail a screen).
    if (stable >= 1 || Date.now() - started > 2000) { loaderStats.checked += 1; return }
  }
  throw new Error(`screen not ready after ${timeout} ms: ${why} [${where(page, step)}]`)
}

/** The dev-server GAME hook (src/devtools/debug.ts) arrives after a dynamic import; fails loudly when it never does. */
export async function waitForGame(page, step = 'GAME hook', timeout = 20000) {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    if (await page.evaluate(() => !!window.GAME?.state && typeof window.GAME.dispatch === 'function').catch((error) => { retryable(error); return false })) return
    if (page.__fakeClock) await page.clock.runFor(100)
    await pause(30)
  }
  throw new Error(`window.GAME did not appear after ${timeout} ms [${where(page, step)}]`)
}

/** Call right after a screenshot: counts it, and fails loudly when a loader was on screen while it was taken. */
export async function checkCaptured(page, step) {
  loaderStats.captures += 1
  if (await page.evaluate(() => !!document.querySelector('.pixel-loader'))) {
    loaderStats.captureLoaders += 1
    throw new Error(`a PixelLoader was on screen during the capture [${where(page, step)}]`)
  }
}

export const loaderSummary = () => `${loaderStats.captureLoaders} loader captures out of ${loaderStats.captures} captures (${loaderStats.checked} screen waits, ${loaderStats.loaders} loader polls waited out)`

// Every script that took a screenshot ends with the proof that no capture showed a loader.
process.on('exit', () => { if (loaderStats.captures > 0) console.log(`Loader check: ${loaderSummary()}`) })
