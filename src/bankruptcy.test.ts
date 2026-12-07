import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, type GameState } from './game'
import { BANKRUPTCY_FROM_MONTH, BANKRUPTCY_MONTHS, createPortfolio, debtMonths, isBankrupt, type PortfolioReport } from './portfolio'

const report = (month: number, endingCash: number): PortfolioReport => ({ month, lines: [], departed: [], income: 0, rent: 0, founder: 0, salary: 0, sgk: 0, licences: 0, moveCost: 0, expenses: 0, eventNet: 0, goalBonus: 0, goals: [], penalty: 0, interest: 0, tax: 0, net: 0, startingCash: endingCash, endingCash, capacity: 0, workload: 0 })

describe('bankruptcy', () => {
  it('counts only the latest month ends in a row below zero', () => {
    expect(debtMonths([report(8, -1), report(9, 5), report(10, -1)])).toBe(1)
    expect(debtMonths([report(8, -1), report(9, -2), report(10, -3)])).toBe(3)
    expect(debtMonths([report(8, 100)])).toBe(0)
  })

  it('the first months are a learning phase', () => {
    expect(debtMonths([report(2, -1), report(3, -1), report(4, -1)])).toBe(0)
    expect(BANKRUPTCY_FROM_MONTH).toBeGreaterThan(4)
  })

  it('three red month ends end the game and every action is refused', () => {
    const base = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
    const months = Array.from({ length: BANKRUPTCY_MONTHS }, (_, i) => report(BANKRUPTCY_FROM_MONTH + i, -100))
    const pf = { ...createPortfolio(9, base.month, base.cash), history: months }
    expect(isBankrupt(pf)).toBe(true)
    const state: GameState = { ...base, portfolio: pf }
    expect(gameReducer(state, { type: 'WORK_WEEK' }).feedback?.code).toBe('BANKRUPT')
    expect(gameReducer(state, { type: 'NEXT_MONTH' }).feedback?.code).toBe('BANKRUPT')
    expect(isBankrupt({ history: months.slice(0, 2) })).toBe(false)
  })
})
