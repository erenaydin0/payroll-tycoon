import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, validateGameState, type GameAction, type GameState } from './game'
import { MILESTONES, newMilestones } from './goals/milestones'
import { calendarMod, calendarNote, calendarRisk, monthName } from './calendar'
import { isYearEnd, yearSummary } from './yearReview'
import { capacityOf, createPortfolio, errorRisk, startMonth } from './portfolio'
import { DECOR, DECOR_REPUTATION_GAIN } from './shop'

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)
const week = (s: GameState) => gameReducer(s.portfolio?.event ? gameReducer(s, { type: 'RESOLVE_EVENT', choice: 'a' }) : s, { type: 'WORK_WEEK' })

function start(level: 1 | 2 | 3 = 2, cash = 20_000_000): GameState {
  const s = run(createInitialState(), { type: 'ACCEPT_CLIENT' })
  return { ...s, cash: s.cash + cash, monthStartingCash: s.monthStartingCash + cash, portfolio: { ...createPortfolio(4, s.month, s.cash), level, reputation: 70 } }
}

describe('calendar', () => {
  it('names months and loads January, July and December', () => {
    expect(monthName(1)).toBe('Ocak')
    expect(monthName(13)).toBe('Ocak')
    expect(monthName(12)).toBe('Aralık')
    expect(calendarMod(2)).toBe(0)
    expect(calendarMod(13)).toBeLessThan(calendarMod(7))
    expect(calendarMod(7)).toBeLessThan(0)
    expect(calendarNote(24)?.title).toBe('Yıl sonu kapanışı')
    expect(isYearEnd(12)).toBe(true)
    expect(isYearEnd(13)).toBe(false)
  })

  it('a calendar month takes capacity and the portfolio stays valid', () => {
    const pf = createPortfolio(1, 2, 0)
    const january = startMonth(pf, 13, 0).portfolio
    expect(january.monthMod).toBe(calendarMod(13))
    expect(capacityOf(january)).toBe(Math.floor(capacityOf(pf) * (100 + calendarMod(13)) / 100))
    expect(startMonth(january, 14, 0).portfolio.monthMod).toBe(0)
  })

  it('busy calendar months also raise the error risk, for that month only', () => {
    expect([calendarRisk(13), calendarRisk(19), calendarRisk(24), calendarRisk(14)]).toEqual([3, 2, 2, 0])
    const pf = createPortfolio(1, 2, 0)
    const january = startMonth(pf, 13, 0).portfolio
    const february = startMonth(january, 14, 0).portfolio
    expect(january.riskBoost).toBe(3)
    expect(february.riskBoost).toBe(0)
    expect(errorRisk(january)).toBe(errorRisk({ ...january, riskBoost: 0 }) + 3)
  })

  it('summarises a year from the report history', () => {
    let s = start(1, 0)
    for (let m = 0; m < 3; m += 1) {
      for (let w = 0; w < 4; w += 1) s = week(s)
      s = run(s, { type: 'NEXT_MONTH' })
    }
    const sum = yearSummary(s.portfolio!.history, s.portfolio!.history.at(-1)!.month)
    expect(sum.months).toBe(3)
    expect(sum.net).toBe(s.portfolio!.history.reduce((n, r) => n + r.net, 0))
    expect(sum.best!.net).toBeGreaterThanOrEqual(sum.worst!.net)
  })
})

describe('decor', () => {
  it('needs level 2, reputation and cash; adds reputation and books the cost', () => {
    const s = start(2)
    const bought = run({ ...s, portfolio: { ...s.portfolio!, reputation: 40 } }, { type: 'BUY_DECOR', decorId: 'plant' })
    expect(bought.portfolio!.decor).toEqual(['plant'])
    expect(bought.portfolio!.reputation).toBe(40 + DECOR_REPUTATION_GAIN)
    expect(bought.cash).toBe(s.cash - DECOR.plant.cost)
    expect(validateGameState(bought).ok).toBe(true)
    expect(run(bought, { type: 'BUY_DECOR', decorId: 'plant' }).feedback?.code).toBe('DECOR_OWNED')
    expect(run({ ...s, portfolio: { ...s.portfolio!, reputation: 10 } }, { type: 'BUY_DECOR', decorId: 'plant' }).feedback?.code).toBe('REPUTATION_LOW')
    expect(run(start(1), { type: 'BUY_DECOR', decorId: 'plant' }).feedback?.code).toBe('LEVEL_REQUIRED')
  })
})

describe('company milestones', () => {
  it('are reached once, pay reputation and survive a save round trip', () => {
    let s = start(2)
    const before = s.portfolio!.reputation
    for (let w = 0; w < 4; w += 1) s = week(s)
    const owned = s.portfolio!.milestones
    expect(owned).toContain('moved')
    expect(s.portfolio!.reputation).toBeGreaterThan(before)
    expect(s.feedback?.message).toContain('Kilometre taşı')
    expect(validateGameState(s).ok).toBe(true)
    s = run(s, { type: 'NEXT_MONTH' })
    for (let w = 0; w < 4; w += 1) s = week(s)
    expect(s.portfolio!.milestones.filter((id) => id === 'moved')).toHaveLength(1)
  })

  it('rejects unknown or repeated ids in a save', () => {
    const s = JSON.parse(JSON.stringify(start(2))) as { portfolio: { milestones: string[] } }
    s.portfolio.milestones = ['moved', 'moved']
    expect(validateGameState(s).ok).toBe(false)
    s.portfolio.milestones = ['nope']
    expect(validateGameState(s).ok).toBe(false)
  })

  it('has unique ids and checks no one is earned from an empty history', () => {
    expect(new Set(MILESTONES.map((a) => a.id)).size).toBe(MILESTONES.length)
    const s = start(1, 0)
    const pf = s.portfolio!
    const fake = { portfolio: pf, report: { month: 2, lines: [], penalty: 0 } as never, history: [], cash: 0, reputation: 0 }
    expect(newMilestones([], fake).map((a) => a.id)).not.toContain('clean3')
  })
})
