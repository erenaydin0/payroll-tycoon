import { describe, expect, it } from 'vitest'
import {
  CORRECT_DOCUMENT_ISSUE_ID,
  CORRECT_NET,
  MONTHLY_EXPENSES,
  createInitialState,
  gameReducer,
  validateGameState,
  type GameAction,
  type GameState,
} from './game'
import {
  CLIENT_CATALOG,
  FOUNDER_CAPACITY,
  LATE_DISCOUNT_PERCENT,
  MAX_ACTIVE_CLIENTS,
  SPECIALIST_CAPACITY,
  SPECIALIST_SALARY,
  catalogEntry,
  latePay,
  loadBand,
  offersFor,
  utilizationPercent,
} from './portfolio'
import { loadGame, saveGame, type SaveStorage } from './save'

const run = (state: GameState, ...actions: GameAction[]) =>
  actions.reduce((current, action) => gameReducer(current, action), state)

/** Plays the guided first month and enters the portfolio loop (month 2, week 1). */
function portfolioStart(): GameState {
  return run(
    createInitialState(),
    { type: 'ACCEPT_CLIENT' },
    { type: 'CHECK_DOCUMENTS', issueId: CORRECT_DOCUMENT_ISSUE_ID },
    { type: 'CALCULATE', net: CORRECT_NET },
    { type: 'APPROVE_PAYROLL' },
    { type: 'COLLECT_PAYMENT' },
    { type: 'CLOSE_MONTH' },
    { type: 'NEXT_MONTH' },
  )
}

const weeks = (state: GameState, count: number) =>
  run(state, ...Array.from({ length: count }, (): GameAction => ({ type: 'WORK_WEEK' })))

describe('portfolio start', () => {
  it('enters week 1 with Mavi Fırın and three deterministic offers', () => {
    const state = portfolioStart()
    const pf = state.portfolio!
    expect(state.phase).toBe('week')
    expect(pf.clients).toEqual([{ id: 'mavi-firin', remaining: 12, lateStreak: 0 }])
    expect(pf.offerIds).toHaveLength(3)
    expect(pf.offerIds).not.toContain('mavi-firin')
    expect(portfolioStart().portfolio).toEqual(pf)
    expect(offersFor(pf.seed, 2, ['mavi-firin'])).toEqual(pf.offerIds)
  })
})

describe('offers, hiring and priority', () => {
  it('accepts an offer once and only in week 1', () => {
    let state = portfolioStart()
    const id = state.portfolio!.offerIds[0]
    state = run(state, { type: 'ACCEPT_OFFER', offerId: id })
    expect(state.portfolio!.clients.map((c) => c.id)).toContain(id)
    expect(state.portfolio!.offerIds).not.toContain(id)
    const again = run(state, { type: 'ACCEPT_OFFER', offerId: id })
    expect(again.feedback).toMatchObject({ code: 'UNKNOWN_OFFER' })
    const late = weeks(state, 1)
    const other = late.portfolio!.offerIds[0]
    expect(run(late, { type: 'ACCEPT_OFFER', offerId: other }).feedback).toMatchObject({ code: 'OFFERS_CLOSED' })
  })

  it('caps the number of active clients', () => {
    let state = portfolioStart()
    for (let i = 0; i < 12; i += 1) {
      const id = state.portfolio!.offerIds[0]
      if (!id) break
      state = run(state, { type: 'ACCEPT_OFFER', offerId: id })
    }
    expect(state.portfolio!.clients.length).toBeLessThanOrEqual(MAX_ACTIVE_CLIENTS)
    expect(validateGameState(state).ok).toBe(true)
  })

  it('hires one specialist: more capacity, salary in the month report', () => {
    const base = portfolioStart()
    const hired = run(base, { type: 'HIRE_SPECIALIST' })
    expect(hired.portfolio!.staff).toBe(1)
    expect(run(hired, { type: 'HIRE_SPECIALIST' }).feedback).toMatchObject({ code: 'ALREADY_HIRED' })
    const closed = weeks(hired, 4)
    const report = closed.portfolio!.history[0]
    expect(report.capacity).toBe(FOUNDER_CAPACITY + SPECIALIST_CAPACITY)
    expect(report.expenses).toBe(MONTHLY_EXPENSES + SPECIALIST_SALARY)
  })

  it('priority decides who finishes when capacity is short', () => {
    let state = portfolioStart()
    for (const id of ['kuzey-market', 'lale-eczanesi']) {
      state = { ...state, portfolio: { ...state.portfolio!, offerIds: [id, ...state.portfolio!.offerIds.filter((o) => o !== id)] } }
      state = run(state, { type: 'ACCEPT_OFFER', offerId: id })
    }
    // workload 12 + 30 + 24 = 66 > 40
    state = run(state, { type: 'SET_PRIORITY', clientId: 'lale-eczanesi' })
    const closed = weeks(state, 4)
    const lines = closed.portfolio!.history[0].lines
    expect(lines.find((l) => l.clientId === 'lale-eczanesi')!.late).toBe(false)
    expect(lines.filter((l) => l.late).length).toBeGreaterThan(0)
    expect(run(state, { type: 'SET_PRIORITY', clientId: 'nope' }).feedback).toMatchObject({ code: 'UNKNOWN_CLIENT' })
  })
})

describe('month close', () => {
  it('closes exactly once and cannot be worked again', () => {
    const closed = weeks(portfolioStart(), 4)
    expect(closed.phase).toBe('monthReport')
    const cash = closed.cash
    const again = run(closed, { type: 'WORK_WEEK' })
    expect(again.cash).toBe(cash)
    expect(again.portfolio!.history).toHaveLength(1)
    expect(again.feedback).toMatchObject({ code: 'INVALID_PHASE' })
  })

  it('on-time month pays the full fee; late month pays 75% and a second late month ends the contract', () => {
    expect(latePay(240_000)).toBe(240_000 - (240_000 * LATE_DISCOUNT_PERCENT) / 100)
    let state = portfolioStart()
    for (const id of ['kuzey-market', 'lale-eczanesi']) {
      state = { ...state, portfolio: { ...state.portfolio!, offerIds: [id] } }
      state = run(state, { type: 'ACCEPT_OFFER', offerId: id })
    }
    state = weeks(state, 4)
    const first = state.portfolio!.history[0]
    expect(first.lines.some((l) => l.late)).toBe(true)
    const lateIds = first.lines.filter((l) => l.late).map((l) => l.clientId)
    expect(first.departed).toEqual([])
    state = run(state, { type: 'NEXT_MONTH' })
    state = weeks(state, 4)
    const second = state.portfolio!.history[1]
    expect(second.departed.length).toBeGreaterThan(0)
    for (const id of second.departed) {
      expect(lateIds).toContain(id)
      expect(state.portfolio!.clients.some((c) => c.id === id)).toBe(false)
    }
    expect(validateGameState(state).ok).toBe(true)
  })

  it('drops a client in week 1 and the load follows', () => {
    const state = run(portfolioStart(), { type: 'DROP_CLIENT', clientId: 'mavi-firin' })
    expect(state.portfolio!.clients).toEqual([])
    const closed = weeks(state, 4)
    expect(closed.portfolio!.history[0].income).toBe(0)
    expect(closed.cash).toBe(state.cash - MONTHLY_EXPENSES)
  })

  it('load bands follow the 85 / 100 thresholds', () => {
    expect(loadBand(utilizationPercent(30, 40))).toBe('ok')
    expect(loadBand(utilizationPercent(34, 40))).toBe('tight')
    expect(loadBand(utilizationPercent(40, 40))).toBe('tight')
    expect(loadBand(utilizationPercent(41, 40))).toBe('over')
  })
})

describe('portfolio saves', () => {
  it('round-trips through the save module and rejects corrupt portfolios', () => {
    const store: Record<string, string> = {}
    const storage: SaveStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v } }
    const state = weeks(portfolioStart(), 4)
    expect(saveGame(storage, state).ok).toBe(true)
    const loaded = loadGame(storage)
    expect(loaded.ok && loaded.state).toEqual(state)

    const corrupt = (mutate: (s: GameState) => void) => {
      const copy = JSON.parse(JSON.stringify(state)) as GameState
      mutate(copy)
      return validateGameState(copy).ok
    }
    expect(corrupt((s) => { s.portfolio!.week = 9 })).toBe(false)
    expect(corrupt((s) => { s.portfolio!.clients[0].id = 'x' })).toBe(false)
    expect(corrupt((s) => { s.cash += 1 })).toBe(false)
    expect(corrupt((s) => { s.portfolio!.history[0].income += 1 })).toBe(false)
    expect(corrupt((s) => { s.phase = 'offer' })).toBe(false)
  })
})

describe('24-month policy simulation', () => {
  it('never produces an invalid state and keeps money arithmetic exact', () => {
    const policies: Record<string, (s: GameState) => GameAction[]> = {
      idle: () => [],
      greedy: (s) => [
        ...s.portfolio!.offerIds.map((offerId): GameAction => ({ type: 'ACCEPT_OFFER', offerId })),
        { type: 'HIRE_SPECIALIST' },
      ],
      careful: (s) => {
        const pf = s.portfolio!
        const load = pf.clients.reduce((n, c) => n + catalogEntry(c.id)!.workload, 0)
        const cap = FOUNDER_CAPACITY + (pf.staff ? SPECIALIST_CAPACITY : 0)
        const pick = pf.offerIds.find((id) => load + catalogEntry(id)!.workload <= cap * 0.9)
        return pick ? [{ type: 'ACCEPT_OFFER', offerId: pick }] : []
      },
    }
    for (const [name, policy] of Object.entries(policies)) {
      let state = portfolioStart()
      for (let month = 0; month < 24; month += 1) {
        state = run(state, ...policy(state))
        state = weeks(state, 4)
        expect(validateGameState(state).ok, `${name} month ${month}`).toBe(true)
        const report = state.portfolio!.history.at(-1)!
        expect(report.endingCash).toBe(report.startingCash + report.income - report.expenses)
        state = run(state, { type: 'NEXT_MONTH' })
      }
      expect(state.portfolio!.history.length).toBeLessThanOrEqual(12)
      expect(CLIENT_CATALOG.length).toBeGreaterThan(0)
    }
  })
})

describe('balance guard', () => {
  const play = (policy: (s: GameState) => GameAction[], months: number) => {
    let state = portfolioStart()
    for (let m = 0; m < months; m += 1) {
      state = weeks(run(state, ...policy(state)), 4)
      state = run(state, { type: 'NEXT_MONTH' })
    }
    return state.cash
  }
  const careful = (s: GameState): GameAction[] => {
    const pf = s.portfolio!
    const load = pf.clients.reduce((n, c) => n + catalogEntry(c.id)!.workload, 0)
    const cap = FOUNDER_CAPACITY + (pf.staff ? SPECIALIST_CAPACITY : 0)
    const pick = pf.offerIds.find((id) => load + catalogEntry(id)!.workload <= cap * 0.95)
    return pick ? [{ type: 'ACCEPT_OFFER', offerId: pick }] : []
  }
  const reckless = (s: GameState): GameAction[] =>
    s.portfolio!.offerIds.map((offerId): GameAction => ({ type: 'ACCEPT_OFFER', offerId }))

  it('chronic overload does not beat filling the team to about 95%', () => {
    expect(play(careful, 12)).toBeGreaterThan(play(reckless, 12))
  })
})
