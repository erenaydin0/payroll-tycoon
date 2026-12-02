import { describe, expect, it } from 'vitest'
import { FINALE_MONTH, FINALE_TITLES, finaleDue, finaleScore, finaleTitle, journeyYear } from './finale'
import { createInitialState, gameReducer, type GameState } from './game'

function started(): GameState {
  let s = gameReducer(createInitialState(), { type: 'SET_PROFILE', companyName: 'Test', founderName: 'Eren', style: 'm', skin: 1 })
  s = gameReducer(s, { type: 'ACCEPT_CLIENT' })
  return s
}

describe('ten-year finale', () => {
  it('counts the journey in years and ends after month 120', () => {
    expect(journeyYear(1)).toBe(1)
    expect(journeyYear(12)).toBe(1)
    expect(journeyYear(13)).toBe(2)
    expect(journeyYear(FINALE_MONTH)).toBe(10)
    expect(journeyYear(FINALE_MONTH + 1)).toBeNull()
  })

  it('titles go from the garage to the payroll giant', () => {
    expect(finaleTitle(0).title).toBe('Garajın inatçısı')
    expect(finaleTitle(200).title).toBe('Bordro devi')
    for (const t of FINALE_TITLES) expect(finaleTitle(t.min).min).toBe(t.min)
  })

  it('a bigger company scores higher', () => {
    const pf = started().portfolio!
    const small = finaleScore(pf, 0)
    const big = finaleScore({ ...pf, level: 5, reputation: 100, achievements: ['a', 'b', 'c'] }, 200_000_000)
    expect(big).toBeGreaterThan(small)
  })

  it('shows only on the report of month 120', () => {
    const s = started()
    expect(finaleDue(s)).toBe(false)
    const report = { ...(s.portfolio!.history.at(-1) ?? {}), month: FINALE_MONTH } as never
    const at120 = { ...s, phase: 'monthReport', month: FINALE_MONTH, portfolio: { ...s.portfolio!, history: [report] } } as GameState
    expect(finaleDue(at120)).toBe(true)
    expect(finaleDue({ ...at120, phase: 'week' } as GameState)).toBe(false)
    expect(finaleDue({ ...at120, month: FINALE_MONTH + 1 } as GameState)).toBe(false)
  })
})
