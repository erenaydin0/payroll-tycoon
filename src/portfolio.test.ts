import { FOUNDER_DRAW, LICENCE, OFFICES, employerCost, grossSalary } from './economy'
import { cardCapacityPercent } from './portfolio/card'
import { TRAITS, START_LEVEL } from './crew'
import { describe, expect, it } from 'vitest'
import {
  createInitialState,
  gameReducer,
  validateGameState,
  type GameAction,
  type GameState,
} from './game'
import {
  CLIENT_CATALOG,
  FOUNDER_CAPACITY,
  JUNIOR_GROWTH,
  ARCHETYPES,
  CANDIDATE_NAMES,
  candidatesFor,
  capacityOf,
  capacityOutlook,
  effectiveCapacity,
  salaryTotal,
  type Employee,
  applyWeek,
  catalogEntry,
  clientFee,
  clientWorkload,
  closeMonth,
  createPortfolio,
  feeFor,
  latePay,
  loadBand,
  newClient,
  offersFor,
  payrollRange,
  startMonth,
  upgradeStatus,
  utilizationPercent,
  weekBudget,
  weekPlan,
  workloadFor,
  type Portfolio,
} from './portfolio'
import { loadGame, saveGame, type SaveStorage } from './save'
import { incentiveNet } from './portfolio/incentives'

const run = (state: GameState, ...actions: GameAction[]) =>
  actions.reduce((current, action) => gameReducer(current, action), state)

/** Plays the guided first month and enters the portfolio loop (month 2, week 1). */
function portfolioStart(): GameState {
  return run(
    createInitialState(),
    { type: 'ACCEPT_CLIENT' },
  )
}

/** Works `count` weeks, answering any event card with its first choice. */
const weeks = (state: GameState, count: number) => {
  let current = state
  for (let i = 0; i < count; i += 1) {
    if (current.portfolio?.event) current = gameReducer(current, { type: 'RESOLVE_EVENT', choice: 'a' })
    current = gameReducer(current, { type: 'WORK_WEEK' })
  }
  return current
}

const withClients = (pf: Portfolio, ids: string[]): Portfolio => ({
  ...pf,
  clients: ids.map((id) => newClient(catalogEntry(id)!)),
  offerIds: [],
})

describe('client terms', () => {
  it('fee and workload follow payroll count and complexity', () => {
    const mavi = catalogEntry('mavi-firin')!
    expect(feeFor(mavi, 12)).toBe(660_000)
    expect(workloadFor(mavi, 12)).toBe(13.2)
    expect(feeFor(mavi, 7)).toBeGreaterThan(feeFor(mavi, 6))
    expect(workloadFor(mavi, 7)).toBeGreaterThanOrEqual(workloadFor(mavi, 6))
    for (const entry of CLIENT_CATALOG) {
      expect([2, 3, 4]).toContain(entry.deadline)
      const { min, max } = payrollRange(entry)
      expect(min).toBeLessThanOrEqual(entry.payrolls)
      expect(max).toBeGreaterThanOrEqual(entry.payrolls)
    }
  })

  it('weekly budgets add up to the monthly total', () => {
    for (const total of [38, 45, 48, 84]) {
      expect([1, 2, 3, 4].reduce((sum, week) => sum + weekBudget(total, week), 0)).toBe(total)
    }
  })
})

describe('portfolio start', () => {
  it('enters week 1 at level 1 with Mavi Fırın and a few deterministic offers', () => {
    const state = portfolioStart()
    const pf = state.portfolio!
    expect(state.phase).toBe('week')
    expect(pf.level).toBe(1)
    expect(pf.clients.map((c) => [c.id, c.payrolls])).toEqual([['mavi-firin', 12]])
    expect(pf.offerIds.length).toBeGreaterThanOrEqual(1)
    expect(pf.offerIds.length).toBeLessThanOrEqual(3)
    expect(portfolioStart().portfolio).toEqual(pf)
    expect(offersFor(pf.seed, 2, ['mavi-firin'], 12, [], 1)).toEqual(pf.offerIds)
  })
})

describe('offers and limits', () => {
  it('accepts an offer once, mid-month only while its payday is still ahead', () => {
    let state = portfolioStart()
    const id = state.portfolio!.offerIds[0]
    state = run(state, { type: 'ACCEPT_OFFER', offerId: id })
    expect(state.portfolio!.clients.map((c) => c.id)).toContain(id)
    expect(run(state, { type: 'ACCEPT_OFFER', offerId: id }).feedback).toMatchObject({ code: 'UNKNOWN_OFFER' })
    const later = weeks(state, 1)
    for (const offerId of later.portfolio!.offerIds) {
      const entry = catalogEntry(offerId)!
      const after = run(later, { type: 'ACCEPT_OFFER', offerId })
      expect(after.feedback?.code, offerId).toBe(entry.deadline >= later.portfolio!.week ? 'OFFER_ACCEPTED' : 'OFFER_PAYDAY_PASSED')
      expect(validateGameState(after).ok).toBe(true)
    }
  })

  it('has no client cap by office level', () => {
    const base = portfolioStart()
    const ids = ['mavi-firin', 'cicek-atolyesi', 'yildiz-kuafor', 'ege-kirtasiye', 'yesil-oto', 'mert-nalbur']
    const full: GameState = { ...base, portfolio: { ...withClients(base.portfolio!, ids), offerIds: ['deniz-kafe'] } }
    expect(validateGameState(full).ok).toBe(true)
    const after = run(full, { type: 'ACCEPT_OFFER', offerId: 'deniz-kafe' })
    expect(after.portfolio!.clients).toHaveLength(ids.length + 1)
    expect(validateGameState(after).ok).toBe(true)
  })

  it('hiring needs level 2', () => {
    const start = portfolioStart()
    const id = start.portfolio!.candidates[0].id
    expect(run(start, { type: 'HIRE_EMPLOYEE', candidateId: id }).feedback).toMatchObject({ code: 'LEVEL_REQUIRED' })
  })
})

describe('weekly work and collection', () => {
  it('collects a finished invoice in the week it is delivered', () => {
    const start = portfolioStart()
    const after = weeks(start, 1) // Mavi: 13.2 sb, 30 a week
    const mavi = after.portfolio!.clients[0]
    expect(mavi.settled).toBe(true)
    expect(mavi.paid).toBe(660_000)
    expect(after.cash).toBe(start.cash) // payments are booked at month end
    expect(after.portfolio!.collected).toBe(660_000)
    expect(validateGameState(after).ok).toBe(true)
    const closed = weeks(after, 3)
    const only = closed.portfolio!.history[0]
    expect(only.income).toBe(660_000)
    expect(closed.cash).toBe(start.cash + 660_000 + only.goalBonus + only.interest - only.penalty - (OFFICES[1].rent + FOUNDER_DRAW[1] + LICENCE.excel))
    expect(closed.portfolio!.history[0].income).toBe(660_000)
    expect(validateGameState(closed).ok).toBe(true)
  })

  it('works the nearest pay day first and flags a missed deadline', () => {
    const base = createPortfolio(1, 2, 0)
    // Çiçek (d2, 8) + Ege (d2, 11) + Mavi (d3, 10) + Kuaför (d4, 7): 36 points
    let pf = withClients(base, ['kuzey-market', 'cicek-atolyesi', 'ege-kirtasiye'])
    // Kuzey Market (d4) is listed first but Çiçek/Ege fall due earlier.
    let result = applyWeek(pf)
    expect(result.collectedNow[0].id).not.toBe('kuzey-market')
    pf = result.portfolio
    pf = { ...pf, week: 2 }
    result = applyWeek(pf)
    const late = result.portfolio.clients.filter((c) => c.late).map((c) => c.id)
    for (const id of late) expect(catalogEntry(id)!.deadline).toBeLessThanOrEqual(2)
  })

  it('late delivery pays the discounted fee once it is finished', () => {
    const pf = withClients(createPortfolio(1, 2, 0), ['cicek-atolyesi']) // pay day: week 2
    const miss = applyWeek({ ...pf, week: 2, clients: [{ ...pf.clients[0], remaining: 5 }] })
    // 5 points left and 12 available: it is finished in the deadline week, so on time
    expect(miss.portfolio.clients[0]).toMatchObject({ settled: true, late: false, paid: 312_000 })

    const crowded = withClients({ ...createPortfolio(1, 2, 0), weekMod: -15 }, ['ege-kirtasiye', 'cicek-atolyesi', 'yesil-oto'])
    const week2 = applyWeek({ ...crowded, week: 2, clients: crowded.clients.map((c) => ({ ...c, remaining: 9 })) })
    expect(week2.newlyLate.length).toBeGreaterThan(0)
    const lateOne = week2.portfolio.clients.find((c) => c.late)!
    const week3 = applyWeek({ ...week2.portfolio, week: 3, weekMod: 0, clients: week2.portfolio.clients.map((c) => (c.late ? { ...c, remaining: 2 } : c)) })
    const done = week3.portfolio.clients.find((c) => c.id === lateOne.id)!
    expect(done.settled).toBe(true)
    expect(done.paid).toBe(latePay(feeFor(catalogEntry(done.id)!, done.payrolls)))
  })

  it('counts late work that will consume the remaining capacity', () => {
    const pf = withClients(createPortfolio(1, 2, 0), ['kuzey-market'])
    const lastWeek = { ...pf, week: 4, clients: [{ ...pf.clients[0], late: true }] }
    const outlook = capacityOutlook(lastWeek)
    expect(outlook.workLeft).toBe(lastWeek.clients[0].remaining)
    expect(outlook.workLeft).toBeGreaterThan(outlook.capacityLeft)
    expect(applyWeek(lastWeek).done[0].points).toBe(outlook.capacityLeft)
  })

  it('pays only the finished share when the month ends unfinished', () => {
    const base = createPortfolio(1, 2, 0)
    const pf = withClients(base, ['kuzey-market'])
    const half = { ...pf.clients[0], remaining: Math.floor(clientWorkload(pf.clients[0]) / 2), late: true }
    const result = closeMonth({ ...pf, clients: [half] }, 2, 0)
    const line = result.report.lines[0]
    expect(line.late).toBe(true)
    expect(line.paid).toBeLessThan(latePay(clientFee(half)))
    expect(line.paid).toBeGreaterThan(0)
    expect(result.report.endingCash).toBe(line.paid + result.report.goalBonus - result.report.penalty - result.report.expenses)
  })

  it('a second late month ends the contract', () => {
    let pf = withClients(createPortfolio(1, 2, 0), ['kuzey-market'])
    pf = { ...pf, clients: pf.clients.map((c) => ({ ...c, remaining: c.remaining, late: true })) }
    const first = closeMonth(pf, 2, 0)
    expect(first.report.departed).toEqual([])
    const next = startMonth({ ...pf, clients: first.survivors }, 3, 0).portfolio
    const lateAgain = { ...next, clients: next.clients.map((c) => ({ ...c, late: true })) }
    expect(closeMonth(lateAgain, 3, 0).report.departed).toEqual(['kuzey-market'])
  })

  it('closes exactly once and cannot be worked again', () => {
    const closed = weeks(portfolioStart(), 4)
    expect(closed.phase).toBe('monthReport')
    const again = run(closed, { type: 'WORK_WEEK' })
    expect(again.cash).toBe(closed.cash)
    expect(again.portfolio!.history).toHaveLength(1)
    expect(again.feedback).toMatchObject({ code: 'INVALID_PHASE' })
  })

  it('weekPlan flags a pay day that cannot be reached', () => {
    const pf = withClients({ ...createPortfolio(1, 2, 0), weekMod: -45 }, ['ege-kirtasiye', 'cicek-atolyesi', 'yesil-oto', 'yakamoz-cicek', 'kofteci-yasuf'])
    const plan = weekPlan(pf)
    expect(plan.find((row) => row.week === 2)!.risk).toBe(true)
    expect(plan.find((row) => row.week === 3)!.risk).toBe(false)
    expect(weekPlan(withClients(createPortfolio(1, 2, 0), ['mavi-firin'])).every((row) => !row.risk)).toBe(true)
  })

  it('uses the same allocation in the forecast and worked week (earliest pay day first)', () => {
    const pf = withClients(createPortfolio(31, 2, 0), ['mavi-firin', 'ege-kirtasiye'])
    const forecast = weekPlan(pf)[0]
    const worked = applyWeek(pf)
    for (const client of pf.clients) {
      expect(forecast.deliveries.find((item) => item.clientId === client.id)?.points)
        .toBe(worked.done.find((item) => item.id === client.id)?.points ?? 0)
    }
  })

  it('offers two different delivery dates for the second portfolio month', () => {
    const started = startMonth(createPortfolio(19, 2, 0), 3, 0).portfolio
    expect(started.offerIds.length).toBeGreaterThanOrEqual(2)
    expect(catalogEntry(started.offerIds[0])!.deadline).not.toBe(catalogEntry(started.offerIds[1])!.deadline)
  })

  it('keeps the week feedback after working a week', () => {
    const worked = gameReducer(portfolioStart(), { type: 'WORK_WEEK' })
    expect(worked.portfolio?.week).toBe(2)
    expect(worked.feedback?.code).toBe('WEEK_DONE')
  })

  it('load bands follow the 85 / 100 thresholds', () => {
    expect(loadBand(utilizationPercent(30, 48))).toBe('ok')
    expect(loadBand(utilizationPercent(42, 48))).toBe('tight')
    expect(loadBand(utilizationPercent(49, 48))).toBe('over')
  })
})

describe('payroll count drift', () => {
  it('is deterministic, bounded and reported', () => {
    const base = withClients(createPortfolio(77, 2, 0), [...CLIENT_CATALOG.slice(0, 6).map((c) => c.id), 'ada-finans'])
    let pf = base
    let sawChange = false
    for (let month = 3; month < 40; month += 1) {
      const a = startMonth(pf, month, 0)
      expect(startMonth(pf, month, 0)).toEqual(a)
      for (const change of a.changes) {
        sawChange = true
        expect(Math.abs(change.to - change.from)).toBeLessThanOrEqual(Math.max(1, Math.round(change.from * 0.05)))
      }
      for (const client of a.portfolio.clients) {
        const { min, max } = payrollRange(catalogEntry(client.id)!)
        expect(client.payrolls).toBeGreaterThanOrEqual(min)
        expect(client.payrolls).toBeLessThanOrEqual(max)
        expect(client.remaining).toBe(clientWorkload(client))
      }
      pf = a.portfolio
    }
    expect(sawChange).toBe(true)
  })
})

describe('office upgrade and hiring', () => {
  /** Month 3, week 1 with eight clients, plenty of cash, enough reputation and a punctual previous month. */
  function readyToMove(): GameState {
    const closed = weeks(portfolioStart(), 4)
    const next = run(closed, { type: 'NEXT_MONTH' })
    const cash = OFFICES[2].terms.cash + 100_000
    return {
      ...next,
      cash,
      monthStartingCash: cash,
      portfolio: { ...withClients(next.portfolio!, ['mavi-firin', 'cicek-atolyesi', 'yildiz-kuafor', 'deniz-kafe', 'yesil-oto', 'ege-kirtasiye', 'mert-nalbur', 'sahil-pansiyon']), reputation: OFFICES[2].terms.reputation },
    }
  }

  it('needs eight clients, the move cash, reputation and an on-time month', () => {
    const ready = readyToMove()
    expect(validateGameState(ready).ok).toBe(true)
    expect(upgradeStatus(ready.portfolio!, ready.cash).ready).toBe(true)
    expect(upgradeStatus({ ...ready.portfolio!, clients: ready.portfolio!.clients.slice(0, 7) }, ready.cash).clientsOk).toBe(false)
    expect(upgradeStatus(ready.portfolio!, OFFICES[2].terms.cash - 1).cashOk).toBe(false)
    expect(upgradeStatus({ ...ready.portfolio!, reputation: OFFICES[2].terms.reputation - 1 }, ready.cash).reputationOk).toBe(false)
    const lateHistory = ready.portfolio!.history.map((r) => ({ ...r, lines: r.lines.map((l) => ({ ...l, late: true })) }))
    expect(upgradeStatus({ ...ready.portfolio!, history: lateHistory }, ready.cash).onTimeOk).toBe(false)
    const refused = run({ ...ready, cash: 10, monthStartingCash: 10 }, { type: 'UPGRADE_OFFICE' })
    expect(refused.feedback).toMatchObject({ code: 'UPGRADE_NOT_READY' })
    expect(refused.portfolio!.level).toBe(1)
  })

  it('moving costs money once, raises rent, unlocks hiring and shows in the report', () => {
    const ready = readyToMove()
    const moved = run(ready, { type: 'UPGRADE_OFFICE' })
    expect(moved.portfolio!.level).toBe(2)
    expect(moved.cash).toBe(ready.cash - OFFICES[2].moveCost)
    expect(validateGameState(moved).ok).toBe(true)
    expect(run(moved, { type: 'UPGRADE_OFFICE' }).feedback).toMatchObject({ code: 'UPGRADE_NOT_READY' }) // level 3 needs more

    const candidate = moved.portfolio!.candidates[0]
    const hired = run(moved, { type: 'HIRE_EMPLOYEE', candidateId: candidate.id })
    expect(hired.portfolio!.employees.map((e) => e.name)).toEqual([candidate.name])
    expect(hired.portfolio!.candidates.some((c) => c.id === candidate.id)).toBe(false)
    expect(validateGameState(hired).ok).toBe(true)
    const closed = weeks(hired, 4)
    const report = closed.portfolio!.history.at(-1)!
    expect(report.rent).toBe(OFFICES[2].rent)
    expect(report.moveCost).toBe(OFFICES[2].moveCost)
    expect(report.salary).toBe(candidate.salary)
    expect(report.sgk).toBe(employerCost(candidate.salary) - candidate.salary)
    expect(report.licences).toBe(LICENCE.excel * 2)
    expect(report.capacity).toBe(capacityOf(hired.portfolio!))
    expect(report.endingCash).toBe(ready.cash + report.income + report.eventNet + report.goalBonus + report.interest + incentiveNet(report.incentives) - report.tax - report.penalty - (OFFICES[2].rent + FOUNDER_DRAW[2] + employerCost(candidate.salary) + LICENCE.excel * 2 + OFFICES[2].moveCost))
    expect(validateGameState(closed).ok).toBe(true)

    const nextMonth = run(closed, { type: 'NEXT_MONTH' })
    expect(nextMonth.portfolio!.oneOff).toBe(0)
    expect(nextMonth.portfolio!.level).toBe(2)
    expect(validateGameState(nextMonth).ok).toBe(true)
  })
})

describe('employees', () => {
  const l2 = (): GameState => {
    const base = portfolioStart()
    const cash = OFFICES[2].terms.cash + 100_000
    const ready: GameState = {
      ...base,
      month: base.month + 1,
      cash,
      monthStartingCash: cash,
      portfolio: {
        ...withClients(base.portfolio!, ['mavi-firin', 'cicek-atolyesi', 'yildiz-kuafor', 'deniz-kafe', 'yesil-oto', 'ege-kirtasiye', 'mert-nalbur', 'sahil-pansiyon']),
        history: weeks(base, 4).portfolio!.history,
        reputation: OFFICES[2].terms.reputation,
      },
    }
    return run(ready, { type: 'UPGRADE_OFFICE' })
  }

  it('candidates differ in type, capacity and salary, deterministically', () => {
    const a = candidatesFor(5, 3, [])
    expect(candidatesFor(5, 3, [])).toEqual(a)
    expect(a).toHaveLength(3)
    expect(new Set(a.map((c) => c.name)).size).toBe(3)
    const seen = new Set<string>()
    for (let month = 2; month < 40; month += 1) {
      for (const c of candidatesFor(9, month, [])) {
        seen.add(c.archetype)
        expect(CANDIDATE_NAMES).toContain(c.name)
        expect(c.salary).toBeGreaterThan(0)
      }
    }
    expect(seen.size).toBe(Object.keys(ARCHETYPES).length)
  })

  it('adds each hire independently while the office has room', () => {
    const rich = l2()
    let state = { ...rich, cash: rich.cash + 10_000_000, monthStartingCash: rich.monthStartingCash + 10_000_000 }
    const [a, b, c] = state.portfolio!.candidates
    state = run(state, { type: 'HIRE_EMPLOYEE', candidateId: a.id, computer: 'new' }, { type: 'HIRE_EMPLOYEE', candidateId: b.id, computer: 'new' })
    // Each person's base scales with their card's Hız and capacity traits (card.ts).
    const own = (c: typeof a) => ((c.capacity + TRAITS[c.trait].capacity) * (100 + cardCapacityPercent({ ...c, level: START_LEVEL[c.archetype] }, false))) / 100
    expect(capacityOf(state.portfolio!)).toBe(Math.floor(FOUNDER_CAPACITY + own(a) + own(b) + 1e-9))
    expect(salaryTotal(state.portfolio!)).toBe(a.salary + b.salary)
    expect(run(state, { type: 'HIRE_EMPLOYEE', candidateId: c.id }).feedback?.code).toBe('EMPLOYEE_HIRED')
    expect(validateGameState(state).ok).toBe(true)
  })

  it('firing pays severance by years worked (none in the first year) once and shows in the report', () => {
    let state = l2()
    state = run(state, { type: 'HIRE_EMPLOYEE', candidateId: state.portfolio!.candidates[0].id })
    const hired = state.portfolio!.employees[0]
    expect(run(state, { type: 'FIRE_EMPLOYEE', employeeId: hired.id }).cash).toBe(state.cash) // under a year: nothing owed
    state = { ...state, portfolio: { ...state.portfolio!, employees: [{ ...hired, tenure: 30 }] } }
    const person = state.portfolio!.employees[0]
    const severance = Math.round(person.salary * 30 / 12)
    const before = state.cash
    state = run(state, { type: 'FIRE_EMPLOYEE', employeeId: person.id })
    expect(state.portfolio!.employees).toEqual([])
    expect(state.cash).toBe(before - severance)
    expect(validateGameState(state).ok).toBe(true)
    const closed = weeks(state, 4)
    expect(closed.portfolio!.history.at(-1)!.moveCost).toBe(OFFICES[2].moveCost + severance)
    expect(validateGameState(closed).ok).toBe(true)
    expect(run(state, { type: 'FIRE_EMPLOYEE', employeeId: 'zzz' }).feedback).toMatchObject({ code: 'UNKNOWN_EMPLOYEE' })
  })

  it('a junior grows in months 2 and 4; a tired one loses capacity when the team is full', () => {
    const junior: Employee = { id: 'j', name: 'Test Junior', archetype: 'junior', born: -300, capacity: 100, salary: grossSalary(1), tenure: 0, trainings: 0, trait: 'steady', morale: 60, level: 2, gear: { computer: 'new' as const, pieces: {} } }
    let pf: Portfolio = { ...withClients(createPortfolio(1, 2, 0), ['mavi-firin']), level: 2, employees: [junior] }
    const caps: number[] = []
    for (let month = 3; month < 8; month += 1) {
      pf = startMonth(pf, month, 0).portfolio
      caps.push(pf.employees[0].capacity)
    }
    expect(caps).toEqual([100, 100 + JUNIOR_GROWTH, 100 + JUNIOR_GROWTH, 100 + JUNIOR_GROWTH * 2, 100 + JUNIOR_GROWTH * 2])

    const tired: Employee = { id: 't', name: 'Test Tired', archetype: 'tired', born: -300, capacity: 180, salary: grossSalary(2), tenure: 0, trainings: 0, trait: 'steady', morale: 60, level: 2, gear: { computer: 'new' as const, pieces: {} } }
    const light = { ...withClients(createPortfolio(1, 2, 0), ['mavi-firin']), level: 2 as const, employees: [tired] }
    const full = { ...withClients(createPortfolio(1, 2, 0), ['kuzey-market', 'lale-eczanesi', 'mor-dershane', 'anka-nakliyat', 'bogaz-otel']), level: 2 as const, employees: [tired] }
    expect(effectiveCapacity(light)).toBe(capacityOf(light))
    expect(effectiveCapacity(full)).toBeLessThan(capacityOf(full) * 0.95)
  })
})

describe('portfolio saves', () => {
  it('round-trips and rejects corrupt portfolios', () => {
    const store: Record<string, string> = {}
    const storage: SaveStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v } }
    const state = weeks(portfolioStart(), 4)
    expect(saveGame(storage, state).ok).toBe(true)
    const loaded = loadGame(storage)
    expect(loaded.ok && loaded.state).toEqual(state)

    const corrupt = (mutate: (s: GameState) => void, from: GameState = state) => {
      const copy = JSON.parse(JSON.stringify(from)) as GameState
      mutate(copy)
      return validateGameState(copy).ok
    }
    expect(corrupt((s) => { s.portfolio!.week = 9 })).toBe(false)
    expect(corrupt((s) => { s.portfolio!.clients[0].id = 'x' })).toBe(false)
    expect(corrupt((s) => { s.cash += 1 })).toBe(false)
    expect(corrupt((s) => { s.portfolio!.history[0].income += 1 })).toBe(false)
    expect(corrupt((s) => { s.phase = 'offer' })).toBe(false)
    const withEmployee = (s: GameState) => { s.portfolio!.employees = [{ id: 'x', name: 'Test Kişi', archetype: 'steady', born: -300, capacity: 180, salary: grossSalary(2), tenure: 0, trainings: 0, trait: 'steady', morale: 60, level: 2, gear: { computer: 'new' as const, pieces: {} } }] }
    expect(corrupt((s) => { s.portfolio!.level = 2; withEmployee(s) }, weeks(portfolioStart(), 1))).toBe(true)
    expect(corrupt(withEmployee, weeks(portfolioStart(), 1))).toBe(false)
    expect(corrupt((s) => { s.portfolio!.level = 2; withEmployee(s); s.portfolio!.employees[0].capacity = 99 }, weeks(portfolioStart(), 1))).toBe(false)
    expect(corrupt((s) => { s.portfolio!.collected += 100 }, weeks(portfolioStart(), 1))).toBe(false)
  })
})

describe('policy simulation', () => {
  const policies: Record<string, (s: GameState) => GameAction[]> = {
    idle: () => [],
    reckless: (s) => [
      { type: 'UPGRADE_OFFICE' },
      ...s.portfolio!.candidates.slice(0, 1).map((c): GameAction => ({ type: 'HIRE_EMPLOYEE', candidateId: c.id })),
      ...s.portfolio!.offerIds.map((offerId): GameAction => ({ type: 'ACCEPT_OFFER', offerId })),
    ],
    careful: (s) => {
      const pf = s.portfolio!
      const load = pf.clients.reduce((n, c) => n + clientWorkload(c), 0)
      const cap = capacityOf(pf)
      let room = cap * 0.95 - load
      const picks: GameAction[] = []
      for (const id of pf.offerIds) {
        const w = workloadFor(catalogEntry(id)!, catalogEntry(id)!.payrolls)
        if (w <= room) { picks.push({ type: 'ACCEPT_OFFER', offerId: id }); room -= w }
      }
      const best = [...pf.candidates].sort((a, b) => b.capacity / b.salary - a.capacity / a.salary)[0]
      return [{ type: 'UPGRADE_OFFICE' }, ...(best ? [{ type: 'HIRE_EMPLOYEE', candidateId: best.id } as GameAction] : []), ...picks]
    },
  }

  const play = (policy: (s: GameState) => GameAction[], months: number) => {
    let state = portfolioStart()
    for (let m = 0; m < months; m += 1) {
      state = weeks(run(state, ...policy(state)), 4)
      const report = state.portfolio!.history.at(-1)!
      expect(validateGameState(state).ok).toBe(true)
      const c = report.credit!
      const credit = -c.kmh - c.interest - c.late + c.unpaid - c.principal + c.drawn - c.repaid - c.property
      expect(report.endingCash).toBe(report.startingCash - (report.debtPayment ?? 0) + (report.windfall ?? 0) + report.income + report.eventNet + report.goalBonus + report.interest + incentiveNet(report.incentives) - report.tax - report.penalty - report.expenses - (report.insurance?.fine ?? 0) + (report.insurance?.covered ?? 0) + credit)
      state = run(state, { type: 'NEXT_MONTH' })
    }
    return state
  }

  it('never produces an invalid state over 24 months', () => {
    for (const policy of Object.values(policies)) {
      expect(play(policy, 24).portfolio!.history.length).toBeLessThanOrEqual(12)
    }
  })

  it('chronic overload does not clearly beat filling the team to about 95%', () => {
    // With the big catalog the client cap binds before capacity does, so cramming in every offer buys little; it must not win by much.
    // Both stay in the garage: the comparison is about the client load, not about when a move pays back.
    const garage = (policy: (s: GameState) => GameAction[]) => (s: GameState) => policy(s).filter((a) => a.type === 'ACCEPT_OFFER')
    expect(play(garage(policies.careful), 12).cash).toBeGreaterThan(play(garage(policies.reckless), 12).cash * 0.9)
  })

})
