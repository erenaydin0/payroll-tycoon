import { describe, expect, it } from 'vitest'
import { LAYOUT, depthOf, pixelOffset } from './layout'
import { SEATS, deskPieces } from './portfolio'

describe('office layouts', () => {
  it('every office has a seat for each allowed employee', () => {
    expect(LAYOUT[1].seats).toHaveLength(SEATS[1])
    expect(LAYOUT[2].seats).toHaveLength(SEATS[2])
    expect(LAYOUT[3].seats).toHaveLength(SEATS[3])
    expect(LAYOUT[4].seats).toHaveLength(SEATS[4])
  })

  it('seats that pair up for a shared desk sit next to each other along u', () => {
    for (const level of [2, 3, 4] as const) {
      const seats = LAYOUT[level].seats
      for (let i = 0; i + 1 < seats.length; i += 2) {
        expect(seats[i + 1].dv).toBe(seats[i].dv)
        expect(seats[i + 1].du - seats[i].du).toBeCloseTo(1.7)
      }
    }
  })

  it('shared desks always start on a pair boundary', () => {
    for (let employees = 0; employees <= 4; employees += 1) {
      for (let desks = Math.ceil(employees / 2); desks <= 4; desks += 1) {
        let seat = 0
        for (const piece of deskPieces(employees, desks)) {
          if (piece.span === 2) expect(seat % 2).toBe(0)
          seat += piece.span
        }
      }
    }
  })

  it('the top floor seats Goksel Bey and the founder apart from the team', () => {
    expect(LAYOUT[4].goksel).toBeDefined()
    const taken = [LAYOUT[4].founder, LAYOUT[4].goksel!, ...LAYOUT[4].seats].map((p) => `${p.du},${p.dv}`)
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
