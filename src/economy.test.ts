import { describe, expect, it } from 'vitest'
import { FOUNDER_CAPACITY, LEVEL_CAPACITY, LICENCE, MINIMUM_WAGE, SIZE_BANDS, clientFee, employerCost, grossSalary, headcountLimit, programMultiplier, sizeOf, workloadSb } from './economy'
import { createInitialState, gameReducer, validateGameState, type GameAction } from './game'
import { CLIENT_CATALOG, capacityOf, catalogEntry, closeMonth, newClient, teamErrorRate } from './portfolio'
import { COMPUTERS } from './shop'
import { TRAITS } from './crew'

describe('economy scale', () => {
  it('uses the right size at both edges of every band and derives catalog access', () => {
    for (const [id, band] of Object.entries(SIZE_BANDS)) {
      expect(sizeOf(band.min)).toBe(id)
      expect(sizeOf(band.max)).toBe(id)
    }
    for (const entry of CLIENT_CATALOG) expect(entry.minLevel).toBe(SIZE_BANDS[sizeOf(entry.payrolls)].level)
    expect(catalogEntry('yildiz-kuafor')?.payrolls).toBe(4)
    expect(catalogEntry('mikros')?.payrolls).toBe(3_500)
    expect(catalogEntry('kos-holding')?.payrolls).toBe(27_000)
  })

  it('prices fractional workload in kuruş with sector complexity and the negotiated raise', () => {
    const salon = catalogEntry('yildiz-kuafor')!
    expect(workloadSb(salon, 4)).toBe(6.76)
    expect(clientFee(salon, 4)).toBe(338_000)
    expect(clientFee(salon, 4, 15)).toBe(388_700)
    expect(workloadSb(catalogEntry('kos-holding')!, 25_000)).toBe(18_000)
  })

  it('carries fractional sb across weeks and validates the closed report', () => {
    const state = start(1)
    const client = newClient(catalogEntry('kuzey-market')!)
    let game = { ...state, portfolio: { ...state.portfolio, clients: [client], offerIds: [] } }
    game = gameReducer(game, { type: 'WORK_WEEK' }) as typeof game
    expect(game.portfolio.clients[0].remaining).toBe(19.5)
    expect(validateGameState(game).ok).toBe(true)
    for (let week = 2; week <= 4; week += 1) {
      if (game.portfolio.event) game = gameReducer(game, { type: 'RESOLVE_EVENT', choice: 'b' }) as typeof game
      game = gameReducer(game, { type: 'WORK_WEEK' }) as typeof game
    }
    expect(game.portfolio.history[0].lines[0]).toMatchObject({ done: 49.5, paid: 2_475_000 })
    expect(validateGameState(game).ok).toBe(true)
    const report = { ...game.portfolio.history[0], sgk: undefined }
    expect(validateGameState({ ...game, portfolio: { ...game.portfolio, history: [report] } }).ok).toBe(false)
  })

  it('derives gross wages and rounds the employer contribution to a kuruş', () => {
    expect([1, 2, 3, 4, 5].map((level) => grossSalary(level))).toEqual([3_303_000, 6_606_000, 9_248_400, 11_890_800, 14_863_500])
    expect(grossSalary(2, 10)).toBe(7_266_600)
    expect(grossSalary(2, -10)).toBe(5_945_400)
    expect(employerCost(MINIMUM_WAGE)).toBe(4_021_403)
  })

  it('adds hot-desk space from floor 3 and applies a single software multiplier', () => {
    expect([1, 2, 3, 4, 5].map((level) => headcountLimit(level as 1 | 2 | 3 | 4 | 5))).toEqual([1, 5, 24, 72, 240])
    expect(programMultiplier(false, false)).toBe(1)
    expect(programMultiplier(true, false)).toBe(1.5)
    expect(programMultiplier(true, true)).toBe(2)
    expect(programMultiplier(false, true, 3)).toBe(2.3)
  })
})

const start = (level: 1 | 2 | 3 | 4 | 5, cash = 20_000_000) => {
  const state = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  return { ...state, cash, monthStartingCash: cash, portfolio: { ...state.portfolio!, level } }
}

describe('bulk hiring', () => {
  it('hires the requested level deterministically and buys one laptop per employee', () => {
    const state = start(3)
    const action = { type: 'HIRE_BULK', level: 4, count: 5, computer: 'new' } as const
    const hired = gameReducer(state, action)
    const team = hired.portfolio!.employees
    expect(hired).toEqual(gameReducer(state, action))
    expect(team).toHaveLength(5)
    expect(hired.cash).toBe(state.cash - 5 * COMPUTERS.new.cost)
    expect(hired.portfolio!.oneOff).toBe(5 * COMPUTERS.new.cost)
    for (const member of team) {
      expect(member.level).toBe(4)
      expect(member.salary).toBe(grossSalary(4, TRAITS[member.trait].salaryPercent))
      expect(member.capacity).toBeGreaterThanOrEqual(LEVEL_CAPACITY[3] * 0.9)
      expect(member.capacity).toBeLessThanOrEqual(LEVEL_CAPACITY[3] * 1.1)
      expect(member.gear).toEqual({ computer: 'new', computerMonth: state.month, pieces: {} })
    }
    expect(validateGameState(JSON.parse(JSON.stringify(hired))).ok).toBe(true)
  })

  it('fills available hot-desk places across batches and rejects the entire excess hire', () => {
    const state = start(5)
    const hire = (current: typeof state, count: number) => gameReducer(current, { type: 'HIRE_BULK', level: 5, count }) as typeof state
    const full = hire(hire(state, 200), 39)
    expect(full.portfolio.employees).toHaveLength(239)
    expect(new Set(full.portfolio.employees.map(({ id }) => id)).size).toBe(239)
    expect(new Set(full.portfolio.employees.map(({ name }) => name)).size).toBe(239)
    expect(full.cash).toBe(state.cash)
    expect(validateGameState(full).ok).toBe(true)
    const next = hire(full, 1)
    expect(next.feedback?.code).toBe('TEAM_FULL')
    expect(next.portfolio).toBe(full.portfolio)
  })

  it('rejects unaffordable, malformed, locked or late batches without spending or hiring', () => {
    const action = { type: 'HIRE_BULK', level: 2, count: 2, computer: 'used' } as const
    const poor = start(3, COMPUTERS.used.cost * 2 - 1)
    const invalid = gameReducer(poor, action)
    expect(invalid.feedback?.code).toBe('INSUFFICIENT_CASH')
    expect(invalid.cash).toBe(poor.cash)
    expect(invalid.portfolio).toBe(poor.portfolio)
    expect(gameReducer(start(2), action).feedback?.code).toBe('LEVEL_REQUIRED')
    expect(gameReducer(poor, { ...action, count: 1.5 }).feedback?.code).toBe('BAD_HIRE')
    expect(gameReducer(poor, { ...action, level: 6 }).feedback?.code).toBe('BAD_HIRE')
    // Mid-month a batch is refused for the same reasons only (hiring is open all month).
    expect(gameReducer({ ...poor, portfolio: { ...poor.portfolio, week: 2 } }, action).feedback?.code).toBe('INSUFFICIENT_CASH')
  })
})

describe('software subscription', () => {
  it('toggles at any time and bills Excel and the program per payroll user at close', () => {
    const on = { type: 'SET_PROGRAM', on: true } as const
    expect(gameReducer(start(1), on).feedback?.code).toBe('LEVEL_REQUIRED')
    const base = start(2)
    const subscribed = gameReducer(base, on)
    expect(subscribed.portfolio!.program).toBe(true)
    expect(subscribed.cash).toBe(base.cash)
    expect(capacityOf(subscribed.portfolio!)).toBe(FOUNDER_CAPACITY * 1.5)
    expect(teamErrorRate(base.portfolio) - teamErrorRate(subscribed.portfolio!)).toBe(1)
    const hired = gameReducer(subscribed, { type: 'HIRE_EMPLOYEE', candidateId: base.portfolio.candidates[0].id })
    expect(closeMonth(hired.portfolio!, base.month, base.cash).report.licences).toBe(2 * (LICENCE.excel + LICENCE.program))
    const disabled = gameReducer(hired, { type: 'SET_PROGRAM', on: false })
    expect(disabled.portfolio!.program).toBe(false)
    expect(closeMonth(disabled.portfolio!, base.month, base.cash).report.licences).toBe(2 * LICENCE.excel)
    // Switched off mid-month after a week with it: that month is still billed.
    const used = gameReducer(gameReducer(hired, { type: 'WORK_WEEK' }), { type: 'SET_PROGRAM', on: false })
    expect(used.portfolio!.program).toBe(false)
    expect(closeMonth(used.portfolio!, base.month, base.cash).report.licences).toBe(2 * (LICENCE.excel + LICENCE.program))
    expect(gameReducer(base, { ...on, on: 1 } as unknown as GameAction).feedback?.code).toBe('BAD_PROGRAM')
  })
})
