import { describe, expect, it } from 'vitest'
import { sceneFit } from './sceneFit'
import { insideWindow, placeTags, tagWidth } from './sceneTags'

describe('name tags inside the visible window', () => {
  it('pushes a tag at the left edge of a cropped floor 5 scene inward, never outward', () => {
    const fit = sceneFit(5, 360, 500) // 1x, x 14..374
    const dx = insideWindow(35, tagWidth('Tekir Abi'), fit)
    expect(dx).toBeGreaterThan(0)
    expect(35 + dx - tagWidth('Tekir Abi') / 2 / fit.scale).toBeGreaterThanOrEqual(fit.x)
    expect(insideWindow(200, tagWidth('Tekir Abi'), fit)).toBe(0)
  })

  it('keeps a walker inside at both ends of its round', () => {
    const fit = sceneFit(5, 360, 500)
    const dx = insideWindow(35, tagWidth('Tekir Abi'), fit, 400)
    expect(35 + 400 + dx).toBeLessThanOrEqual(fit.x + fit.w)
  })

  it('needs no shift when the whole canvas is visible', () => {
    const fit = sceneFit(5, 800, 700)
    expect(insideWindow(35, tagWidth('Tekir Abi'), fit)).toBe(0)
  })

  it('lifts overlapping tags above each other', () => {
    const fit = sceneFit(5, 360, 500)
    const placed = placeTags({ x: 163, y: 67 }, fit, [
      { id: 'a', name: 'Ayşe', pos: { du: 0, dv: 0 }, mood: false },
      { id: 'b', name: 'Burak', pos: { du: 0, dv: 0 }, mood: true },
    ])
    expect(placed.a.dy + placed.b.dy).toBeLessThan(0)
  })
})
