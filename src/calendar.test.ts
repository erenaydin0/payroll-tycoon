import { describe, expect, it } from 'vitest'
import { CORRECT_DOCUMENT_ISSUE_ID, CORRECT_NET, createInitialState, gameReducer, validateGameState, type GameAction, type GameState } from './game'
import { ACHIEVEMENTS, newlyEarned } from './achievements'
import { calendarMod, calendarNote, isYearEnd, monthName, yearSummary } from './calendar'
import { capacityOf, createPortfolio, startMonth } from './portfolio'
import { DECOR, DECOR_REPUTATION_GAIN } from './shop'

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)
const week = (s: GameState) => gameReducer(s.portfolio?.event ? gameReducer(s, { type: 'RESOLVE_EVENT', choice: 'a' }) : s, { type: 'WORK_WEEK' })

function start(level: 1 | 2 | 3 = 2, cash = 20_000_000): GameState {
  const s = run(createInitialState(), { type: 'ACCEPT_CLIENT' }, { type: 'CHECK_DOCUMENTS', issueId: CORRECT_DOCUMENT_ISSUE_ID }, { type: 'CALCULATE', net: CORRECT_NET }, { type: 'APPROVE_PAYROLL' }, { type: 'COLLECT_PAYMENT' }, { type: 'CLOSE_MONTH' }, { type: 'NEXT_MONTH' })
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
    expect(capacityOf(january)).toBe(capacityOf(pf) + calendarMod(13))
    expect(startMonth(january, 14, 0).portfolio.monthMod).toBe(0)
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

describe('achievements', () => {
  it('are earned once, pay reputation and survive a save round trip', () => {
    let s = start(2)
    const before = s.portfolio!.reputation
    for (let w = 0; w < 4; w += 1) s = week(s)
    const owned = s.portfolio!.achievements
    expect(owned).toContain('moved')
    expect(s.portfolio!.reputation).toBeGreaterThan(before)
    expect(s.feedback?.message).toContain('Başarım')
    expect(validateGameState(s).ok).toBe(true)
    s = run(s, { type: 'NEXT_MONTH' })
    for (let w = 0; w < 4; w += 1) s = week(s)
    expect(s.portfolio!.achievements.filter((id) => id === 'moved')).toHaveLength(1)
  })

  it('rejects unknown or repeated ids in a save', () => {
    const s = JSON.parse(JSON.stringify(start(2))) as { portfolio: { achievements: string[] } }
    s.portfolio.achievements = ['moved', 'moved']
    expect(validateGameState(s).ok).toBe(false)
    s.portfolio.achievements = ['nope']
    expect(validateGameState(s).ok).toBe(false)
  })

  it('has unique ids and checks no one is earned from an empty history', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length)
    const s = start(1, 0)
    const pf = s.portfolio!
    const fake = { portfolio: pf, report: { month: 2, lines: [], penalty: 0 } as never, history: [], cash: 0, reputation: 0 }
    expect(newlyEarned([], fake).map((a) => a.id)).not.toContain('clean3')
  })
})

describe('older saves', () => {
  it('a save without calendar fields upgrades', () => {
    const s = JSON.parse(JSON.stringify(start(2))) as { portfolio: Record<string, unknown> }
    delete s.portfolio.monthMod
    delete s.portfolio.decor
    delete s.portfolio.achievements
    const result = validateGameState(s)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.state.portfolio!.decor).toEqual([])
  })
})
