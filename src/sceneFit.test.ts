import { describe, expect, it } from 'vitest'
import { CANVAS, STORED, VIEW, sceneFit, spriteScale, type ArtLevel } from './sceneFit'

const LEVELS: ArtLevel[] = [1, 2, 3, 4, 5]

const DPRS = [1, 2, 2.625, 3, 3.5]
const near = (value: number, to: number) => Math.abs(value - to) < 1e-9

describe('sceneFit', () => {
  it('always uses a whole number of device pixels per art pixel, at least 1 CSS pixel', () => {
    for (const level of LEVELS) {
      for (const dpr of DPRS) {
        for (let width = 200; width <= 1400; width += 7) {
          const fit = sceneFit(level, width, 600, dpr)
          expect(Number.isInteger(fit.deviceScale)).toBe(true)
          expect(fit.deviceScale).toBeGreaterThanOrEqual(1)
          expect(fit.scale).toBeCloseTo(fit.deviceScale / dpr, 12)
          expect(fit.scale).toBeGreaterThanOrEqual(Math.min(1, 1 / dpr))
          // the stage and its offset are whole device pixels, and the stage fits the box
          expect(near(fit.w * fit.deviceScale, Math.round(fit.w * fit.deviceScale))).toBe(true)
          expect(near(fit.offset * dpr, Math.round(fit.offset * dpr))).toBe(true)
          expect(fit.offset + fit.w * fit.scale).toBeLessThanOrEqual(Math.max(width, fit.scale) + 1e-9)
        }
      }
    }
  })

  it('is the old CSS-pixel rule at DPR 1', () => {
    for (const level of [1, 3, 4, 5] as ArtLevel[]) {
      for (let width = 300; width <= 900; width += 11) {
        const old = Math.max(1, Math.min(Math.floor(width / VIEW[level].minW), Math.floor(600 / VIEW[level].h)))
        expect(sceneFit(level, width, 600, 1).scale).toBe(old)
      }
    }
  })

  it('draws a phone room at 4 device pixels per art pixel on a DPR 3 screen where 1 CSS pixel left it small', () => {
    const fit = sceneFit(2, 390, 700, 3)
    expect(fit.deviceScale).toBe(4)
    expect(fit.scale).toBeCloseTo(4 / 3, 12)
    expect(fit.w).toBe(VIEW[2].w) // nothing cropped
    expect(sceneFit(2, 412, 700, 2.625).deviceScale).toBe(4)
    for (const [width, dpr] of [[390, 3], [360, 3], [412, 2.625]]) {
      const phone = sceneFit(2, width, 700, dpr)
      expect((phone.w * phone.scale) / width).toBeGreaterThanOrEqual(0.9) // the real phones of floor 2
    }
  })

  it('keeps double-resolution art on whole device pixels: floor 2 only takes even scales when it can', () => {
    expect(STORED[2]).toBe(2)
    for (const dpr of DPRS) {
      for (let width = 320; width <= 430; width += 1) {
        const fit = sceneFit(2, width, 700, dpr)
        if (Math.ceil(dpr) >= 2) expect(fit.deviceScale % 2).toBe(0)
        for (const level of [1, 3, 4, 5] as ArtLevel[]) expect(STORED[level]).toBe(1)
      }
    }
    expect(sceneFit(2, 390, 700, 2).deviceScale).toBe(2) // 3 would fit but is odd
    expect(sceneFit(2, 390, 700, 1).deviceScale).toBe(1) // the only case left: a 1x screen
  })

  // Floor 2 only needs 60%: its stored 2x art only takes even scales, which at some widths (DPR 2, 3.5)
  // leaves a gap the next even scale would crop into the essential slice to close.
  it('fills the box on phones (320 to 430 px wide) whenever a larger device scale would need a crop below the essential slice', () => {
    const rows: string[] = []
    for (const level of LEVELS) {
      for (const dpr of DPRS) {
        for (let width = 320; width <= 430; width += 1) {
          const fit = sceneFit(level, width, 700, dpr)
          const share = (fit.w * fit.scale) / width
          const step = STORED[level] > 1 && fit.deviceScale >= 2 ? STORED[level] : 1
          const larger = fit.deviceScale + step
          // a larger scale is only refused when it no longer shows the essential slice
          const largerFits = Math.floor(width * dpr + 1e-6) / larger >= VIEW[level].minW
          if (largerFits) rows.push(`floor ${level} @${width}/${dpr}: ${larger} fits but ${fit.deviceScale} chosen`)
          if (!largerFits && dpr >= 2 && width >= 360) expect(share, `floor ${level} @${width}/${dpr}`).toBeGreaterThanOrEqual(level === 2 ? 0.6 : 0.75)
        }
      }
    }
    expect(rows).toEqual([])
  })

  it('never shows less than the essential slice unless the screen is narrower than it', () => {
    for (const level of LEVELS) {
      for (const dpr of DPRS) {
        for (let width = 320; width <= 430; width += 1) {
          const fit = sceneFit(level, width, 700, dpr)
          const slice = Math.min(VIEW[level].minW, Math.floor((width * dpr) / fit.deviceScale))
          expect(fit.w).toBeGreaterThanOrEqual(slice)
        }
      }
    }
  })

  it('keeps the view window inside the canvas', () => {
    for (const level of LEVELS) {
      for (const width of [320, 360, 390, 430, 800]) {
        const fit = sceneFit(level, width)
        expect(fit.x).toBeGreaterThanOrEqual(0)
        expect(fit.x + fit.w).toBeLessThanOrEqual(CANVAS[level].w)
        expect(fit.y + fit.h).toBeLessThanOrEqual(CANVAS[level].h)
      }
    }
  })

  it('crops the top floor symmetrically on a 360 px phone instead of shrinking it', () => {
    const fit = sceneFit(4, 360, 500)
    expect(fit.scale).toBe(1)
    expect(fit.w).toBe(360)
    expect(fit.x - VIEW[4].x).toBe(VIEW[4].x + VIEW[4].w - (fit.x + fit.w))
  })

  it('shows the garage at 2x on phones and 1x when the height is short', () => {
    expect(sceneFit(1, 360, 400).scale).toBe(2)
    expect(sceneFit(1, 390, 400).scale).toBe(2)
    expect(sceneFit(1, 390, 250).scale).toBe(1)
  })

  it('grows with the box on wide screens', () => {
    expect(sceneFit(4, 800, 600).scale).toBe(2)
    expect(sceneFit(4, 800, 600).w).toBe(VIEW[4].w)
  })

  it('snaps portrait sprites to whole device pixels', () => {
    for (const dpr of DPRS) {
      for (const requested of [0.9, 1, 1.25, 2, 4]) {
        for (const stored of [1, 2]) {
          const device = spriteScale(requested, dpr, stored) * dpr
          expect(near(device, Math.round(device))).toBe(true)
          if (stored === 2) expect(Math.round(device) % 2).toBe(0)
          expect(Math.abs(device - requested * dpr)).toBeLessThanOrEqual(stored)
        }
      }
    }
    expect(spriteScale(2, 3)).toBe(2)
    expect(spriteScale(2, 2.625)).toBeCloseTo(5 / 2.625, 12)
    expect(spriteScale(1.25, 3)).toBeCloseTo(4 / 3, 12)
  })
})
