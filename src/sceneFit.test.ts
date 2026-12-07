import { describe, expect, it } from 'vitest'
import { CANVAS, VIEW, sceneFit, type ArtLevel } from './sceneFit'

const LEVELS: ArtLevel[] = [1, 2, 3, 4, 5]

describe('sceneFit', () => {
  it('always uses a whole-number scale of at least 1', () => {
    for (const level of LEVELS) {
      for (let width = 200; width <= 1400; width += 7) {
        const fit = sceneFit(level, width, 600)
        expect(Number.isInteger(fit.scale)).toBe(true)
        expect(fit.scale).toBeGreaterThanOrEqual(1)
        expect(fit.w * fit.scale).toBeLessThanOrEqual(Math.max(width, fit.scale))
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
})
