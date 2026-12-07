import { describe, expect, it } from 'vitest'
import { LAYOUT, depthOf, pixelOffset } from './layout'

describe('office layouts', () => {
  it('has a fixed number of drawn seats per office', () => {
    expect(Object.values(LAYOUT).map((layout) => layout.seats.length)).toEqual([0, 2, 4, 6, 6])
  })

  it('floor 5 seats everyone exactly like floor 4', () => {
    expect(LAYOUT[5]).toBe(LAYOUT[4])
  })

  it('the top floor seats Köksal Bey and the founder apart from the team', () => {
    expect(LAYOUT[4].koksal).toBeDefined()
    const taken = [LAYOUT[4].founder, LAYOUT[4].koksal!, ...LAYOUT[4].seats].map((p) => `${p.du},${p.dv}`)
    expect(new Set(taken).size).toBe(taken.length)
    expect(LAYOUT[4].founderDesk).toBe('Exec')
  })

  it('the modern office seats the founder apart, with a front row behind nobody', () => {
    expect(LAYOUT[3].founderDesk).toBe('Exec')
    expect(depthOf(LAYOUT[3].founder)).toBeGreaterThan(depthOf(LAYOUT[3].seats[0]))
    expect(Math.max(...LAYOUT[3].seats.map((s) => s.dv))).toBeGreaterThan(0)
    expect(pixelOffset({ du: 3, dv: 3 })).toEqual({ x: 0, y: 60 })
    expect(pixelOffset({ du: 1.7, dv: 0 })).toEqual({ x: 34, y: 17 })
  })
})

describe('the intern', () => {
  it('walks in the aisle between the desk rows and stays inside the room', async () => {
    const { INTERN_PATH, offsetFromDoor, DOOR_SPOT } = await import('./layout')
    for (const level of [3, 4, 5] as const) {
      const { base, far } = INTERN_PATH[level]
      const rows = [...LAYOUT[level].seats, LAYOUT[level].founder].map((s) => s.dv)
      const aisle = base.dv
      // the aisle lies between the back row (dv 0 desks end at 2.75) and the front row (desks start at 1.75 + dv)
      expect(aisle).toBeGreaterThan(2.75)
      expect(aisle).toBeLessThan(1.75 + Math.max(...rows))
      expect(far.du).toBeGreaterThan(base.du)
      expect(far.dv).toBe(base.dv)
      const there = offsetFromDoor(level, base)
      const further = offsetFromDoor(level, far)
      expect(further.x).toBeGreaterThan(there.x)
      expect(further.y).toBeGreaterThan(there.y)
      expect(DOOR_SPOT[level].du).toBe(0.6)
    }
  })
})
