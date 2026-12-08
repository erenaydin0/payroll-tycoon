import { countText, goalTl, sbText } from './format'
import { describe, expect, it } from 'vitest'
import {
  createInitialState,
  gameReducer,
  validateGameState,
  type GameAction,
  type GameState,
} from './game'
import { incentiveNet } from './portfolio/incentives'
import { EVENT_IDS, GOAL_IDS, GOAL_REWARD, goalCashTarget, goalRewardFor, revenueShare, type PendingEvent } from './events'
import { resolveEvent, rollEvent, rivalLossPercent, LEGAL_COST, OUTAGE_REPAIR_COST, RUSH_COST } from './eventRules'
import { describeEvent } from './eventView'
import {
  closeMonth,
  createPortfolio,
  employeeErrorRate,
  errorPenalty,
  errorRisk,
  founderErrorRate,
  goalsFor,
  catalogEntry,
  newClient,
  teamErrorRate,
  type Employee,
  type Portfolio,
} from './portfolio'

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((c, a) => gameReducer(c, a), state)

function portfolioStart(): GameState {
  return run(
    createInitialState(),
    { type: 'ACCEPT_CLIENT' },
  )
}

const emp = (over: Partial<Employee> = {}): Employee => ({ id: 'e1', name: 'Test Kişi', archetype: 'steady', born: -300, capacity: 34, salary: 120_000, tenure: 0, trainings: 0, trait: 'steady', morale: 60, level: 2, gear: { computer: 'new' as const, pieces: {} }, ...over })

/** A portfolio in month 3, week 2 with history, two clients and one employee, no event yet. */
function base(): Portfolio {
  const pf = createPortfolio(11, 3, 3_000_000)
  return {
    ...pf,
    level: 2,
    week: 2,
    clients: [{ ...newClient(catalogEntry('mavi-firin')!), remaining: 0, settled: true, paid: 150_000 }, newClient(catalogEntry('deniz-kafe')!)],
    offerIds: [],
    employees: [emp()],
    history: [
      {
        month: 2, lines: [], departed: [], income: 0, rent: 100_000, founder: 45_000, salary: 0, sgk: 0, licences: 0, moveCost: 0, expenses: 145_000,
        eventNet: 0, goalBonus: 0, goals: [], penalty: 0, interest: 0, tax: 0, net: -145_000, startingCash: 3_000_000, endingCash: 2_855_000, capacity: 48, workload: 0, staff: 0,
      },
    ],
  }
}

const event = (id: PendingEvent['id'], over: Partial<PendingEvent> = {}): PendingEvent => ({ id, clientId: null, employeeId: null, amount: 0, ...over })

describe('error rate and experience', () => {
  it('falls with experience and rises with load', () => {
    expect(founderErrorRate(0)).toBeGreaterThan(founderErrorRate(6))
    expect(founderErrorRate(100)).toBe(2)
    expect(employeeErrorRate(emp({ archetype: 'junior', tenure: 0 }), false)).toBeGreaterThan(employeeErrorRate(emp({ archetype: 'junior', tenure: 6 }), false))
    expect(employeeErrorRate(emp({ archetype: 'expert' }), false)).toBeLessThan(employeeErrorRate(emp({ archetype: 'junior' }), false))
    expect(employeeErrorRate(emp({ archetype: 'tired' }), true)).toBe(employeeErrorRate(emp({ archetype: 'tired' }), false) + 4)

    const pf = base()
    const lighter = teamErrorRate({ ...pf, clients: pf.clients.slice(0, 1) })
    const full = teamErrorRate({ ...pf, clients: [...pf.clients, newClient(catalogEntry('kuzey-market')!), newClient(catalogEntry('lale-eczanesi')!), newClient(catalogEntry('mor-dershane')!)] })
    expect(full).toBeGreaterThan(lighter)
    expect(errorRisk({ ...pf, riskBoost: 8 })).toBe(errorRisk(pf) + 8)
  })

  it('at close, a failing roll charges a penalty of a quarter of the fee and the report adds up', () => {
    let pf: Portfolio = { ...base(), week: 4, riskBoost: 40 }
    pf = { ...pf, clients: pf.clients.map((c) => ({ ...c, remaining: 0, settled: true, paid: 150_000 })), collected: 300_000 }
    const results = []
    for (let month = 3; month < 40; month += 1) results.push(closeMonth(pf, month, 1_000_000).report)
    const withError = results.filter((r) => r.penalty > 0)
    expect(withError.length).toBeGreaterThan(0)
    expect(results.some((r) => r.penalty === 0)).toBe(true)
    for (const r of results) {
      expect(r.net).toBe(r.income + r.eventNet + r.goalBonus + r.interest - r.penalty - r.expenses + incentiveNet(r.incentives) - r.tax)
      for (const line of r.lines) if (line.penalty > 0) expect(line.penalty).toBe(errorPenalty(line.fee))
    }
    expect(closeMonth(pf, 5, 0)).toEqual(closeMonth(pf, 5, 0))
  })
})

describe('goals', () => {
  it('rounds cash targets upward and displays Turkish whole sb and grouped counts', () => {
    const target = goalCashTarget(4, 5_564_744_100)
    expect(target).toBe(5_610_000_000)
    expect(goalTl(target)).toBe('56.100.000 TL')
    expect(sbText(31_518.84)).toBe('31.519 sb')
    expect(countText(2_624)).toBe('2.624')
    expect(goalRewardFor(4, 'cash')).toBe(8_910_000)
  })

  it('draws three distinct goals deterministically', () => {
    const a = goalsFor(3, 4, 2, 1_000_000)
    expect(goalsFor(3, 4, 2, 1_000_000)).toEqual(a)
    expect(a).toHaveLength(3)
    expect(new Set(a.map((g) => g.id)).size).toBe(3)
    const seen = new Set<string>()
    for (let month = 2; month < 60; month += 1) for (const g of goalsFor(3, month, 2, 1_000_000)) seen.add(g.id)
    expect(seen.size).toBe(GOAL_IDS.length)
  })

  it('pays a bonus for each met goal at close', () => {
    const pf: Portfolio = {
      ...base(),
      week: 4,
      goals: [{ id: 'ontime', target: 0 }, { id: 'noerror', target: 0 }, { id: 'clients', target: 2 }],
      clients: base().clients.map((c) => ({ ...c, remaining: 0, settled: true, paid: 100_000 })),
      collected: 200_000,
    }
    const report = closeMonth({ ...pf, riskBoost: 0 }, 3, 1_000_000).report
    const met = report.goals.filter((g) => g.met)
    expect(report.goalBonus).toBe(met.reduce((sum, g) => sum + GOAL_REWARD[g.id], 0))
    expect(report.goals.find((g) => g.id === 'ontime')!.met).toBe(true)
    expect(report.goals.find((g) => g.id === 'clients')!.met).toBe(true)
  })
})

describe('event cards', () => {
  it('keeps the first portfolio month quiet and schedules one document choice at the third month start', () => {
    const fresh = createPortfolio(5, 2, 0)
    for (let week = 1; week <= 4; week += 1) expect(rollEvent(fresh, 2, week)).toBeNull()
    const pf = base()
    // The month-start agenda is an occasional card (about one month in five), never every month.
    let agendas = 0
    for (let month = 3; month < 80; month += 1) {
      if (month !== 4 && rollEvent(pf, month, 1)) agendas += 1
    }
    expect(agendas).toBeGreaterThan(0)
    expect(agendas).toBeLessThan(40)
    const documentDelay = rollEvent(pf, 4, 1)!
    expect(documentDelay.id).toBe('outage')
    expect(describeEvent(documentDelay, pf, 4).title).toBe('Bordro belgeleri gecikti')
    expect(describeEvent(documentDelay, pf, 4).choices.map((choice) => choice.label)).toEqual(['Hızlı aktarım al', 'Bir hafta bekle'])
    expect(rollEvent({ ...pf, eventsThisMonth: 1 }, 3, 2)).toBeNull()
    expect(rollEvent({ ...pf, event: event('outage') }, 3, 2)).toBeNull()
  })

  it('resolves the document-delay choice through the existing outage capacity effects', () => {
    const pf = { ...base(), event: event('outage') }
    const waited = resolveEvent(pf, 'b', 4)!
    expect(waited.portfolio.weekMod).toBe(-3)
    expect(waited.portfolio.riskBoost).toBeGreaterThan(0)
    expect(waited.message).toContain('Belge aktarımı bekletildi')
    expect(waited.message).not.toContain('Arıza')
  })

  it('is deterministic, covers every event and only draws eligible ones', () => {
    const b0 = base()
    const pf = { ...b0, level: 3 as const, tekir: true, employees: b0.employees.map((e) => ({ ...e, tenure: 12, morale: 70 })) }
    const seen = new Set<string>()
    let drawn = 0
    for (let seed = 0; seed < 400; seed += 1) {
      for (let week = 2; week <= 4; week += 1) {
        const p = { ...pf, seed }
        const ev = rollEvent(p, 3, week)
        expect(rollEvent(p, 3, week)).toEqual(ev)
        if (!ev) continue
        drawn += 1
        seen.add(ev.id)
        if (ev.clientId) expect(catalogEntry(ev.clientId)).toBeTruthy()
        if (ev.employeeId) expect(p.employees.some((e) => e.id === ev.employeeId)).toBe(true)
        expect(describeEvent(ev, p).choices).toHaveLength(2)
      }
    }
    expect([...seen].sort()).toEqual(EVENT_IDS.filter((id) => id !== 'story' && id !== 'rival-attack' && id !== 'headhunt' && id !== 'interim' && id !== 'opportunity').sort())
    expect(drawn / 1200).toBeGreaterThan(0.2)
    // The yearly uninsured-trial card (E3) comes on top of the random draw at week 3.
    expect(drawn / 1200).toBeLessThan(0.42)
    // no employees: sick/raise never come up
    const solo = { ...pf, employees: [] }
    for (let seed = 0; seed < 200; seed += 1) {
      const ev = rollEvent({ ...solo, seed }, 3, 2)
      if (ev) expect(['sick', 'raise', 'wedding', 'birthday', 'idea', 'promotion']).not.toContain(ev.id)
    }
  })

  it('urgent job: money now, less capacity and more risk', () => {
    const pf = { ...base(), event: event('urgent', { clientId: 'mavi-firin', amount: 30_000 }) }
    const accepted = resolveEvent(pf, 'a', 3)!
    expect(accepted.money).toBe(30_000)
    expect(accepted.portfolio.eventNet).toBe(30_000)
    expect(accepted.portfolio.weekMod).toBe(-4)
    expect(accepted.portfolio.riskBoost).toBe(8)
    expect(accepted.portfolio.event).toBeNull()
    expect(accepted.portfolio.eventsThisMonth).toBe(1)
    const declined = resolveEvent(pf, 'b', 3)!
    expect(declined.money).toBe(0)
    expect(declined.portfolio.weekMod).toBe(0)
  })

  it('scales a floor-four idea cost and crisis loss with office size', () => {
    const small = base()
    const large = { ...small, level: 4 as const, employees: Array.from({ length: 70 }, (_, i) => emp({ id: `e${i}`, capacity: 180 })) }
    const crisis = event('outage')
    const resolveCrisis = (pf: Portfolio) => resolveEvent({ ...pf, event: crisis }, 'b', 3)!.portfolio
    expect(resolveCrisis(large).weekMod).toBeLessThan(10 * resolveCrisis(small).weekMod)

    const idea = Array.from({ length: 200 }, (_, seed) => rollEvent({ ...large, seed }, 3, 2))
      .find((card) => card?.id === 'idea')!
    expect(idea.amount).toBe(revenueShare(4, 10))
    const accepted = resolveEvent({ ...large, event: idea }, 'a', 3)!
    expect(accepted.portfolio.eventNet).toBe(-idea.amount)
    expect(accepted.portfolio.weekMod).toBeGreaterThan(15)
    expect(accepted.message).toContain(`+${sbText(accepted.portfolio.weekMod)}`)
  })

  it('collection, rush and tea cards', () => {
    const pf = base()
    const col = event('collection', { clientId: 'mavi-firin', amount: 150_000 })
    expect(resolveEvent({ ...pf, event: col }, 'b', 3)!.money).toBe(-38_000)
    let fixed = 0
    for (let seed = 0; seed < 400; seed += 1) {
      const out = resolveEvent({ ...pf, seed, event: col }, 'a', 3)!
      expect([-LEGAL_COST, -LEGAL_COST - 75_000]).toContain(out.money)
      if (out.money === -LEGAL_COST) fixed += 1
    }
    expect(fixed / 400).toBeGreaterThan(0.45)
    expect(fixed / 400).toBeLessThan(0.65)

    const rush = event('rush', { amount: 4 })
    const worked = resolveEvent({ ...pf, event: rush }, 'a', 3)!
    expect([worked.money, worked.portfolio.weekMod, worked.portfolio.riskBoost]).toEqual([-RUSH_COST, 4, 5])
    expect(resolveEvent({ ...pf, event: rush }, 'b', 3)!.money).toBe(0)

    const tea = event('tea')
    for (const c of ['a', 'b'] as const) {
      const out = resolveEvent({ ...pf, event: tea }, c, 3)!
      expect([out.money, out.portfolio.weekMod, out.portfolio.riskBoost]).toEqual([0, 0, 0])
      expect(out.portfolio.clients).toEqual(pf.clients)
    }
    expect(rollEvent({ ...pf, level: 1 }, 3, 2)?.id).not.toBe('tea')
  })

  it('sick, outage, rival, referral and raise follow their cards', () => {
    const pf = base()
    const sick = event('sick', { employeeId: 'e1', amount: 8 })
    expect(resolveEvent({ ...pf, event: sick }, 'a', 3)!.portfolio.weekMod).toBe(-8)
    expect(resolveEvent({ ...pf, event: sick }, 'b', 3)!.portfolio.riskBoost).toBe(6)

    const outage = event('outage', { amount: OUTAGE_REPAIR_COST })
    expect(resolveEvent({ ...pf, event: outage }, 'a', 3)!.money).toBe(-OUTAGE_REPAIR_COST)
    const waited = resolveEvent({ ...pf, event: outage }, 'b', 3)!.portfolio
    expect([waited.weekMod, waited.riskBoost]).toEqual([-3, 3])

    const rival = event('rival', { clientId: 'deniz-kafe', amount: 25_000 })
    expect(resolveEvent({ ...pf, event: rival }, 'a', 3)!.money).toBe(-25_000)
    let lost = 0
    for (let seed = 0; seed < 400; seed += 1) {
      const out = resolveEvent({ ...pf, seed, event: rival }, 'b', 3)!
      if (!out.portfolio.clients.some((c) => c.id === 'deniz-kafe')) lost += 1
    }
    expect(lost / 400).toBeGreaterThan(0.25)
    expect(lost / 400).toBeLessThan(0.45)
    expect(rivalLossPercent({ ...pf, clients: pf.clients.map((c) => ({ ...c, lateStreak: 1 })) }, 'deniz-kafe')).toBeGreaterThan(rivalLossPercent(pf, 'deniz-kafe'))

    const referral = event('referral', { clientId: 'yildiz-kuafor', amount: 50_000 })
    const taken = resolveEvent({ ...pf, event: referral }, 'a', 3)!
    expect(taken.portfolio.clients.map((c) => c.id)).toContain('yildiz-kuafor')
    expect(taken.money).toBe(50_000)
    const withOffer = resolveEvent({ ...pf, offerIds: ['yildiz-kuafor'], event: referral }, 'a', 3)!
    expect(withOffer.portfolio.offerIds).toEqual([])
    expect(resolveEvent({ ...pf, event: referral }, 'b', 3)!.portfolio.clients).toHaveLength(2)

    const raise = event('raise', { employeeId: 'e1', amount: 130_000 })
    expect(resolveEvent({ ...pf, event: raise }, 'a', 3)!.portfolio.employees[0].salary).toBe(130_000)
    let left = 0
    for (let seed = 0; seed < 400; seed += 1) {
      if (resolveEvent({ ...pf, seed, event: raise }, 'b', 3)!.portfolio.employees.length === 0) left += 1
    }
    expect(left / 400).toBeGreaterThan(0.3)
    expect(left / 400).toBeLessThan(0.5)
  })
})

describe('events in the game loop', () => {
  /** Plays portfolio months until a card is waiting. */
  function untilEvent(): GameState {
    let state = portfolioStart()
    for (let i = 0; i < 80; i += 1) {
      if (state.portfolio!.event) return state
      state = state.phase === 'monthReport'
        ? run(state, { type: 'NEXT_MONTH' })
        : run(state, { type: 'WORK_WEEK' })
    }
    throw new Error('no event drawn')
  }

  it('blocks the week until answered, then keeps cash and save rules consistent', () => {
    const waiting = untilEvent()
    expect(validateGameState(waiting).ok).toBe(true)
    expect(waiting.feedback?.message).toContain('olay kartı')
    const blocked = run(waiting, { type: 'WORK_WEEK' })
    expect(blocked.feedback).toMatchObject({ code: 'EVENT_PENDING' })
    expect(blocked.portfolio!.week).toBe(waiting.portfolio!.week)

    const answered = run(waiting, { type: 'RESOLVE_EVENT', choice: 'a' })
    expect(answered.portfolio!.event).toBeNull()
    expect(answered.cash).toBe(waiting.cash) // event money waits for month end
    expect(validateGameState(answered).ok).toBe(true)
    expect(run(answered, { type: 'RESOLVE_EVENT', choice: 'a' }).feedback).toMatchObject({ code: 'NO_EVENT' })
  })

  it('a month with answered events closes with an exact report', () => {
    let state = portfolioStart()
    for (let month = 0; month < 12; month += 1) {
      for (let i = 0; i < 4; i += 1) {
        if (state.portfolio!.event) state = run(state, { type: 'RESOLVE_EVENT', choice: month % 2 === 0 ? 'a' : 'b' })
        state = run(state, { type: 'WORK_WEEK' })
      }
      const r = state.portfolio!.history.at(-1)!
      expect(r.net).toBe(r.income + r.eventNet + r.goalBonus + r.interest - r.penalty - r.expenses + incentiveNet(r.incentives) - r.tax)
      expect(state.cash).toBe(r.endingCash)
      expect(validateGameState(state).ok).toBe(true)
      state = run(state, { type: 'NEXT_MONTH' })
    }
  })
})

describe('stale event targets', () => {
  it('a referral for a client already in the portfolio changes nothing', () => {
    const pf = base()
    const dup = event('referral', { clientId: 'deniz-kafe', amount: 50_000 })
    const out = resolveEvent({ ...pf, event: dup }, 'a', 3)!
    expect(out.portfolio.clients.filter((c) => c.id === 'deniz-kafe')).toHaveLength(1)
    expect(out.money).toBe(0)
  })

  it('a referral is accepted however many clients the office already has', () => {
    const pf = base()
    const ids = ['mavi-firin', 'cicek-atolyesi', 'yildiz-kuafor', 'yesil-oto', 'ege-kirtasiye', 'mert-nalbur', 'deniz-kafe']
    const full = { ...pf, level: 1 as const, clients: ids.map((id) => newClient(catalogEntry(id)!)) }
    const out = resolveEvent({ ...full, event: event('referral', { clientId: 'mor-dershane', amount: 50_000 }) }, 'a', 3)!
    expect(out.portfolio.clients).toHaveLength(ids.length + 1)
    expect(out.money).toBe(50_000)
  })

  it('cards naming an employee who is gone resolve harmlessly', () => {
    const pf = base()
    for (const id of ['sick', 'wedding', 'birthday', 'idea'] as const) {
      for (const choice of ['a', 'b'] as const) {
        const out = resolveEvent({ ...pf, event: event(id, { employeeId: 'ghost', amount: 80_000 }) }, choice, 3)!
        expect(out.money).toBe(0)
        expect(out.portfolio.weekMod).toBe(0)
        expect(out.portfolio.riskBoost).toBe(0)
        expect(out.portfolio.event).toBeNull()
      }
    }
  })
})
