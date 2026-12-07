import { describe, expect, it } from 'vitest'
import { FILING_CAPACITY_PERCENT } from './calendar'
import { TEA_BREAK_MORALE } from './crew'
import { describeEvent, resolveEvent, rollEvent } from './eventRules'
import { anniversaryHeadline, finaleDue, finaleSummary } from './finale'
import { createInitialState, gameReducer, validateGameState, type GameState } from './game'
import { RIVAL_ATTACK_INTERVAL, restoreRivalFirms, rivalFirms } from './rivals'
import {
  applyWeek, assignmentTeams, autoAssign, boardLoads, catalogEntry, clientRisk, clientTalentBonus,
  closeMonth, effectiveCapacity, journeyStats, newClient, nextEmployees, protectedCrisisLoss,
  startMonth, teamErrorRate, validatePortfolio, weekBudget, weekPlan, type Employee, type Portfolio,
} from './portfolio'

const big = 'kos-holding'
const coffee = 'ahmet-efendi-kahveci'
const client = (id: string, month = 2) => newClient(catalogEntry(id)!, month)

function headquarters(): GameState {
  const state = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  const pf = state.portfolio!
  const employees: Employee[] = pf.candidates.map((candidate, i) => ({
    ...candidate, archetype: 'expert', capacity: 42, salary: 175_000, specialty: 'corporate', level: 4 - i, tenure: 12, trainings: 0, trait: 'cheerful', morale: 60, gear: { computer: 'new' as const, pieces: {} },
  }))
  return {
    ...state,
    portfolio: { ...pf, level: 5, clients: [client(big), client('karakoy-gulluoglan')], employees, desks: 2, offerIds: [] },
  }
}

describe('office strategy', () => {
  it('spends both staff shares on one large file and preserves it through auto-assignment and save validation', () => {
    const state = headquarters()
    const [senior, specialist] = state.portfolio!.employees
    const single = gameReducer(state, { type: 'ASSIGN_CLIENT', clientId: big, personId: senior.id })
    const joint = gameReducer(single, { type: 'ASSIGN_CLIENT', clientId: big, personId: senior.id, partnerId: specialist.id })
    const pf = joint.portfolio!
    expect(boardLoads(pf).filter((row) => row.clients.includes(big))).toHaveLength(2)
    expect(applyWeek(pf).done.find((row) => row.id === big)!.points).toBeGreaterThan(applyWeek(single.portfolio!).done.find((row) => row.id === big)!.points)
    expect(autoAssign(pf)[big]).toEqual([senior.id, specialist.id])
    expect(validateGameState(JSON.parse(JSON.stringify(joint)))).toMatchObject({ ok: true })
    const fired = gameReducer(joint, { type: 'FIRE_EMPLOYEE', employeeId: senior.id })
    expect(assignmentTeams(fired.portfolio!).get(big)).toEqual([specialist.id])
  })

  it('automatically schedules old and new portfolios by deadline in the live week and forecast', () => {
    expect(FILING_CAPACITY_PERCENT).toBe(95)
    const original = headquarters().portfolio!
    const legacy = { ...original, clients: original.clients.map((c) => c.id === big ? { ...c, plannedWeek: 3 } : c) }
    const loaded = validatePortfolio(JSON.parse(JSON.stringify(legacy)))
    expect(loaded).toEqual({ ok: true, portfolio: original })
    const pf = loaded.ok ? loaded.portfolio : original
    const rows = weekPlan(pf)
    expect(rows[0].deliveries.find((row) => row.clientId === 'karakoy-gulluoglan')?.completed).toBe(true)
    expect(rows[0].deliveries.find((row) => row.clientId === big)?.points).toBeGreaterThan(0)
    expect(rows[2].budget).toBe(Math.floor(weekBudget(effectiveCapacity(pf), 3) * FILING_CAPACITY_PERCENT / 100))
    const afterFirst = applyWeek(pf).portfolio
    const afterSecond = applyWeek({ ...afterFirst, week: 2 }).portfolio
    const live = applyWeek({ ...afterSecond, week: 3 })
    expect(rows[2].deliveries.find((row) => row.clientId === big)?.points).toBe(live.done.find((row) => row.id === big)?.points ?? 0)
  })

  it('enables sector-wide delegation at headquarters and cleans up a departed manager', () => {
    const initial = headquarters()
    const [senior, , assistant] = initial.portfolio!.employees
    const action = { type: 'SET_DEPARTMENT', specialty: 'corporate', managerId: senior.id } as const
    expect(gameReducer({ ...initial, portfolio: { ...initial.portfolio!, level: 4 } }, action).feedback?.code).toBe('DEPARTMENT_LOCKED')
    const state = gameReducer(initial, action)
    const assigned = assignmentTeams(state.portfolio!)
    expect(assigned.get(big)).toHaveLength(2)
    expect(assigned.get(big)).toContain(senior.id)
    expect(state.portfolio?.assign).toEqual({})
    expect(validateGameState(state).ok).toBe(true)
    const override = gameReducer(state, { type: 'ASSIGN_CLIENT', clientId: big, personId: assistant.id })
    expect(assignmentTeams(override.portfolio!).get(big)).toEqual([assistant.id])
    const fired = gameReducer(state, { type: 'FIRE_EMPLOYEE', employeeId: senior.id })
    expect(fired.portfolio?.departments).toEqual({})
  })

  it('applies desk leadership, personality, crisis protection, client care and the holding audit shield', () => {
    const state = headquarters()
    const [leader, expert, junior] = state.portfolio!.employees
    const pf: Portfolio = { ...state.portfolio!, employees: [leader, expert, { ...junior, archetype: 'junior', tenure: 0, level: 1, trait: 'fast' }], assign: { [big]: leader.id } }
    const switched = gameReducer({ ...state, portfolio: pf }, { type: 'SWAP_SEATS', personId: expert.id, otherId: junior.id }).portfolio!
    expect(teamErrorRate(switched)).toBeLessThan(teamErrorRate(pf))
    expect(nextEmployees(pf, false, 80)[0].morale).toBe(nextEmployees(switched, false, 80)[0].morale + 2)
    expect(protectedCrisisLoss(pf, 4)).toBeLessThan(4)
    expect(clientTalentBonus(pf, big)).toBe(1)
    expect(clientRisk({ ...pf, goksel: true }, big, 20)).toBe(clientRisk(pf, big, 20) - 6)
    const rested = applyWeek({ ...pf, tekin: true, week: 2 }).portfolio
    expect(rested.employees[0].morale).toBe(leader.morale + TEA_BREAK_MORALE)
  })
})

describe('career milestones', () => {
  it('raises a specific rival offer with three distinct outcomes and a cooldown', () => {
    const pf = headquarters().portfolio!
    const history = [closeMonth(pf, 23, 2_000_000).report]
    const high = { ...pf, history, late: { last: {}, rival: 51 } }
    const event = rollEvent(high, 24, 1)!
    expect(event).toMatchObject({ id: 'rival-attack', clientId: big })
    expect(rollEvent({ ...high, late: { last: {}, rival: 50 } }, 24, 1)?.id).not.toBe('rival-attack')
    expect(describeEvent(event, high).choices.map((choice) => choice.label)).toEqual(['Fiyat kır', 'Ek değer sun', 'Müşteriyi bırak'])
    const discount = resolveEvent({ ...high, event }, 'a', 24)!
    const service = resolveEvent({ ...high, event }, 'b', 24)!
    const departure = resolveEvent({ ...high, event }, 'c', 24)!
    expect(discount.portfolio.eventNet).toBe(-event.amount)
    expect(service.portfolio.weekMod).toBe(-4)
    expect(rivalFirms(departure.portfolio.late).kartal.clients).toBe(restoreRivalFirms(high.late, high.seed, 24).kartal.clients + 1)
    expect(closeMonth(departure.portfolio, 24, 2_000_000).report.departed).toContain(big)
    expect(validatePortfolio(departure.portfolio).ok).toBe(true)
    expect(rollEvent({ ...discount.portfolio, eventsThisMonth: 0 }, 24 + RIVAL_ATTACK_INTERVAL - 1, 1)?.id).not.toBe('rival-attack')
    expect(rollEvent({ ...discount.portfolio, eventsThisMonth: 0 }, 24 + RIVAL_ATTACK_INTERVAL, 1)?.id).toBe('rival-attack')
    const firms = rivalFirms(discount.portfolio.late)
    const contested = { ...discount.portfolio, clients: [...discount.portfolio.clients, client('beyman')], eventsThisMonth: 0, late: { last: {}, firms: { ...firms, pusula: { ...firms.pusula, pressure: 51 } } } }
    expect(rollEvent(contested, 24 + RIVAL_ATTACK_INTERVAL, 1)).toMatchObject({ rivalId: 'pusula', clientId: 'beyman' })
  })

  it('grows Ahmet Efendi from three payrolls to 25 across years and reloads the expanded roster', () => {
    const base = headquarters().portfolio!
    let pf = { ...base, clients: [client(coffee)], history: [closeMonth(base, 2, 10_000_000).report] }
    expect(pf.clients[0].payrolls).toBe(3)
    for (const [month, payrolls] of [[14, 8], [32, 15], [56, 25]]) {
      pf = startMonth(pf, month, 10_000_000).portfolio
      const event = rollEvent(pf, month, 1)!
      expect(event.story?.id).toBe('ahmet-efendi-subeler')
      pf = resolveEvent({ ...pf, event }, 'a', month)!.portfolio
      expect(pf.clients[0].payrolls).toBe(payrolls)
      expect(validatePortfolio(JSON.parse(JSON.stringify(pf))).ok).toBe(true)
    }
  })

  it('keeps career statistics beyond the rolling reports and advances the final report into endless play', () => {
    const base = headquarters()
    const pf = { ...base.portfolio!, clients: [client(coffee)], level: 1 as const, employees: [], desks: 0 }
    let state = { ...base, month: 108, cash: 50_000_000, monthStartingCash: 50_000_000, portfolio: pf }
    for (let month = 108; month <= 120; month += 1) {
      for (let week = 1; week <= 4; week += 1) {
        if (state.portfolio?.event) state = gameReducer(state, { type: 'RESOLVE_EVENT', choice: 'a' }) as typeof state
        state = gameReducer(state, { type: 'WORK_WEEK' }) as typeof state
      }
      if (month < 120) state = gameReducer({ ...state, portfolio: { ...state.portfolio, clients: state.portfolio.clients.map((c) => ({ ...c, loyalty: 100 })) } }, { type: 'NEXT_MONTH' }) as typeof state
    }
    expect(state.portfolio.history).toHaveLength(12)
    expect(finaleDue(state)).toBe(true)
    expect(journeyStats(state.portfolio).longest).toEqual({ clientId: coffee, months: 119 })
    const { journey: _old, ...legacy } = state.portfolio
    expect(journeyStats(legacy).complete).toBe(false)
    expect(journeyStats(state.portfolio).payrolls).toBeGreaterThan(journeyStats(legacy).payrolls)
    expect(finaleSummary(state, String)?.facts.some((fact) => fact.label === 'Tahmini şirket değerlemesi')).toBe(true)
    expect([12, 36, 60, 120].every((m) => anniversaryHeadline(m))).toBe(true)
    expect(gameReducer(state, { type: 'NEXT_MONTH' }).month).toBe(121)
  })
})
