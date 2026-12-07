import { grossSalary } from './economy'
import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, validateGameState, type GameAction, type GameState } from './game'
import {
  CLIENT_CATALOG,
  FOUNDER_ID,
  MATCH_ERROR,
  MATCH_SPEED_PERCENT,
  MISMATCH_ERROR,
  SECTOR_SPECIALTY,
  applyWeek,
  autoAssign,
  boardLoads,
  boardOpen,
  lateDeliveries,
  boardPeople,
  personShare,
  shareBase,
  candidatesFor,
  catalogEntry,
  clientRisk,
  clientSpecialty,
  createPortfolio,
  effectiveCapacity,
  isSpecialtyId,
  newClient,
  personWork,
  weekBudget,
  weekPlan,
  type Employee,
  type Portfolio,
} from './portfolio'

const person = (id: string, specialty: Employee['specialty']): Employee => ({
  id, name: `Kişi ${id}`, archetype: 'junior', born: -300, capacity: 100, salary: grossSalary(1), trait: 'steady', tenure: 0, trainings: 0, morale: 60, level: 1, gear: { computer: 'new' as const, pieces: {} }, specialty,
})

/** Level 2 office: the founder (food, from Mavi Fırın) plus a retail and a service specialist. */
function office(): Portfolio {
  const pf = createPortfolio(7, 3, 0, 'mavi-firin')
  return {
    ...pf,
    level: 2,
    employees: [person('e1', 'retail'), person('e2', 'service')],
    offerIds: [],
    clients: ['mavi-firin', 'ege-kirtasiye', 'yildiz-kuafor', 'mert-nalbur'].map((id) => newClient(catalogEntry(id)!)),
  }
}

/** A week's outcome without the board field itself, so differently spelled empty boards compare equal. */
const outcome = (pf: Portfolio) => {
  const r = applyWeek(pf)
  return { done: r.done, collectedNow: r.collectedNow, newlyLate: r.newlyLate, clients: r.portfolio.clients, collected: r.portfolio.collected }
}
const done = (pf: Portfolio) => new Map(applyWeek(pf).done.map((row) => [row.id, row.points]))
const total = (pf: Portfolio) => applyWeek(pf).done.reduce((sum, row) => sum + row.points, 0)

describe('sector specialties', () => {
  it('cover every catalog sector', () => {
    for (const entry of CLIENT_CATALOG) expect(SECTOR_SPECIALTY[entry.sector], entry.sector).toBeDefined()
  })

  it('come with every candidate and leave the other candidate draws alone', () => {
    const pool = candidatesFor(11, 5, [])
    for (const c of pool) expect(isSpecialtyId(c.specialty)).toBe(true)
    // Same seed, same people: the specialty uses its own random stream.
    expect(candidatesFor(11, 5, []).map((c) => c.name)).toEqual(pool.map((c) => c.name))
  })

  it('the founder knows the first client’s sector', () => {
    expect(createPortfolio(3, 2, 0, 'yildiz-kuafor').founderSpecialty).toBe('service')
    expect(createPortfolio(3, 2, 0, 'mavi-firin').founderSpecialty).toBe('food')
  })
})

describe('work allocation with the board', () => {
  it('an empty board allocates exactly like the shared pool', () => {
    const pf = office()
    const bare: Portfolio = { ...pf }
    delete bare.assign
    for (const week of [1, 2, 3, 4]) {
      expect(outcome({ ...pf, week, assign: {} })).toEqual(outcome({ ...bare, week }))
    }
    expect(weekPlan({ ...pf, assign: {} })).toEqual(weekPlan(bare))
    expect(outcome({ ...pf, assign: {} })).toEqual(outcome({ ...pf, assign: { 'mavi-firin': 'e9' } }))
  })

  it('a matched specialist finishes 15% more on their client; a mismatch is neutral', () => {
    const base = office()
    const pf = { ...base, employees: [{ ...base.employees[0], specialty: 'industry' as const }, base.employees[1]], clients: [newClient(catalogEntry('mavi-firin')!), newClient(catalogEntry('demir-celik')!)] }
    const pool = total(pf)
    const matched = total({ ...pf, assign: { 'demir-celik': 'e1' } }) // retail specialist on a market
    const mismatched = total({ ...pf, assign: { 'demir-celik': 'e2' } }) // service specialist on a market
    expect(mismatched).toBe(pool)
    expect(matched).toBeGreaterThan(pool)
    // Exactly the speed bonus on e1's weekly slice: the week is full either way, e1's points just go further.
    const people = boardPeople(pf)
    const slice = personShare(weekBudget(effectiveCapacity(pf), 1), people.find((p) => p.id === 'e1')!.nominal, shareBase(pf, people))
    expect(slice).toBeGreaterThan(0)
    expect(matched - pool).toBe(Math.floor((slice * MATCH_SPEED_PERCENT) / 100) - slice)
  })

  it('personWork converts capacity at the match rate and never overspends', () => {
    expect(personWork(20, 100, false)).toEqual({ work: 20, cost: 20 })
    expect(personWork(20, 100, true)).toEqual({ work: 23, cost: 20 })
    expect(personWork(20, 10, true)).toEqual({ work: 10, cost: 9 })
    for (let left = 0; left < 60; left += 1) for (const rem of [0, 1, 7, 40, 200]) {
      const r = personWork(left, rem, true)
      expect(r.cost).toBeLessThanOrEqual(left)
      expect(r.work).toBeLessThanOrEqual(rem)
    }
  })

  it('leftover capacity of an assigned person flows back to the pool the same week', () => {
    const pf = office()
    const small = 'yildiz-kuafor' // a small service client for e2
    const unassigned = done(pf)
    const assigned = done({ ...pf, assign: { [small]: 'e2' } })
    // The small client is finished either way, and the week's total output only grows (matched work is faster).
    const all = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0)
    expect(all(assigned)).toBeGreaterThanOrEqual(all(unassigned))
    expect(all(assigned)).toBeLessThanOrEqual(weekBudget(effectiveCapacity(pf), 1) + 10)
  })

  it('the pool still helps an assigned client its person cannot finish', () => {
    const pf = { ...office(), clients: [newClient(catalogEntry('mikros')!)] } // a market chain far bigger than one week
    const week = weekBudget(effectiveCapacity(pf), 1)
    const got = done({ ...pf, assign: { mikros: 'e1' } }).get('mikros')!
    // Everyone's capacity ends up on the only client, plus e1's speed bonus.
    expect(got).toBeGreaterThan(week)
  })

  it('clientRisk lowers risk on a match and raises it a little on a mismatch', () => {
    const pf = office()
    expect(clientRisk({ ...pf, assign: {} }, 'ege-kirtasiye', 10)).toBe(10)
    expect(clientRisk({ ...pf, assign: { 'ege-kirtasiye': 'e1' } }, 'ege-kirtasiye', 10)).toBe(10 - MATCH_ERROR)
    expect(clientRisk({ ...pf, assign: { 'ege-kirtasiye': 'e2' } }, 'ege-kirtasiye', 10)).toBe(10 + MISMATCH_ERROR)
    expect(clientRisk({ ...pf, assign: { 'mavi-firin': FOUNDER_ID } }, 'mavi-firin', 2)).toBe(0)
  })
})

describe('auto-assign', () => {
  it('gives each client to a matching specialist and leaves the rest in the pool', () => {
    const pf = office()
    const assign = autoAssign(pf)
    expect(assign['mavi-firin']).toBe(FOUNDER_ID) // food → founder
    expect(assign['yildiz-kuafor']).toBe('e2') // service
    expect(['e1', undefined]).toContain(assign['ege-kirtasiye']) // retail
    for (const [clientId, who] of Object.entries(assign)) {
      const spec = who === FOUNDER_ID ? 'food' : pf.employees.find((e) => e.id === who)!.specialty
      expect(clientSpecialty(clientId)).toBe(spec)
    }
  })

  it('respects capacity: a person takes more than their room only as their first file', () => {
    const pf = { ...office(), clients: ['kuzey-market', 'ege-kirtasiye', 'mert-nalbur', 'tekzan-kirtasiye'].map((id) => newClient(catalogEntry(id)!)) }
    const assign = autoAssign(pf)
    const rows = boardLoads({ ...pf, assign })
    const e1 = rows.find((r) => r.person.id === 'e1')!
    expect(e1.clients.length).toBeGreaterThan(0)
    if (e1.clients.length > 1) expect(e1.used).toBeLessThanOrEqual(e1.capacity + Math.max(...e1.clients.map((id) => pf.clients.find((c) => c.id === id)!.remaining)))
    // Nobody unmatched is ever picked.
    expect(Object.values(assign)).not.toContain('e2')
  })

  it('finishes more work than the pool alone over a month', () => {
    let pooled: Portfolio = office()
    let boarded: Portfolio = { ...office(), assign: autoAssign(office()) }
    let a = 0
    let b = 0
    for (let week = 1; week <= 4; week += 1) {
      const ra = applyWeek({ ...pooled, week })
      const rb = applyWeek({ ...boarded, week })
      a += ra.done.reduce((s, r) => s + r.points, 0)
      b += rb.done.reduce((s, r) => s + r.points, 0)
      pooled = ra.portfolio
      boarded = rb.portfolio
    }
    expect(b).toBeGreaterThanOrEqual(a)
  })

  it('never makes the month forecast later than the shared pool', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const pf = { ...office(), seed, clients: ['kuzey-market', 'ege-kirtasiye', 'mavi-firin', 'cicek-atolyesi', 'deniz-kafe', 'yildiz-kuafor'].map((id) => newClient(catalogEntry(id)!)) }
      expect(lateDeliveries({ ...pf, assign: autoAssign(pf) })).toBeLessThanOrEqual(lateDeliveries({ ...pf, assign: {} }))
    }
  })

  it('stays shut while the founder works alone', () => {
    const solo = { ...office(), employees: [] }
    expect(boardOpen(solo)).toBe(false)
    expect(outcome({ ...solo, assign: { 'mavi-firin': FOUNDER_ID } })).toEqual(outcome({ ...solo, assign: {} }))
  })
})

describe('board actions', () => {
  const run = (s: GameState, ...actions: GameAction[]) => actions.reduce((x, a) => gameReducer(x, a), s)
  const begin = (): GameState => {
    const s = run(createInitialState(), { type: 'ACCEPT_CLIENT' })
    return { ...s, portfolio: { ...office(), event: null } }
  }

  it('assigns, auto-assigns and clears in week 1, and the save stays valid', () => {
    const s = begin()
    const one = run(s, { type: 'ASSIGN_CLIENT', clientId: 'ege-kirtasiye', personId: 'e1' })
    expect(one.portfolio!.assign).toEqual({ 'ege-kirtasiye': 'e1' })
    expect(validateGameState(one).ok).toBe(true)
    const back = run(one, { type: 'ASSIGN_CLIENT', clientId: 'ege-kirtasiye', personId: null })
    expect(back.portfolio!.assign).toEqual({})
    const auto = run(s, { type: 'AUTO_ASSIGN' })
    expect(Object.keys(auto.portfolio!.assign!).length).toBeGreaterThan(0)
    expect(validateGameState(auto).ok).toBe(true)
    expect(run(auto, { type: 'CLEAR_ASSIGN' }).portfolio!.assign).toEqual({})
  })

  it('stays open during the month and rejects strangers', () => {
    const s = begin()
    const later = run(s, { type: 'WORK_WEEK' })
    expect(run(later, { type: 'AUTO_ASSIGN' }).feedback?.code).toBe('AUTO_ASSIGNED')
    expect(run(s, { type: 'ASSIGN_CLIENT', clientId: 'ege-kirtasiye', personId: 'nobody' }).feedback?.code).toBe('UNKNOWN_EMPLOYEE')
    expect(run(s, { type: 'ASSIGN_CLIENT', clientId: 'kuzey-market', personId: 'e1' }).feedback?.code).toBe('UNKNOWN_CLIENT')
  })

  it('drops assignments when the client or the person leaves', () => {
    const s = run(begin(), { type: 'ASSIGN_CLIENT', clientId: 'ege-kirtasiye', personId: 'e1' }, { type: 'ASSIGN_CLIENT', clientId: 'mavi-firin', personId: FOUNDER_ID })
    const fired = run(s, { type: 'FIRE_EMPLOYEE', employeeId: 'e1' })
    expect(fired.portfolio!.assign).toEqual({ 'mavi-firin': FOUNDER_ID })
    expect(validateGameState(fired).ok).toBe(true)
    const dropped = run(fired, { type: 'DROP_CLIENT', clientId: 'mavi-firin' })
    expect(dropped.portfolio!.assign).toEqual({})
  })

  it('the validator accepts saves without the board fields and rejects broken ones', () => {
    const s = begin()
    const pf = { ...s.portfolio! }
    delete pf.assign
    delete pf.founderSpecialty
    const employees = pf.employees.map(({ specialty: _drop, ...rest }) => rest)
    expect(validateGameState({ ...s, portfolio: { ...pf, employees } }).ok).toBe(true)
    expect(validateGameState({ ...s, portfolio: { ...s.portfolio!, assign: { 'ege-kirtasiye': 'nobody' } } }).ok).toBe(false)
    expect(validateGameState({ ...s, portfolio: { ...s.portfolio!, assign: { 'demir-celik': 'e1' } } }).ok).toBe(false)
    expect(validateGameState({ ...s, portfolio: { ...s.portfolio!, founderSpecialty: 'space' } }).ok).toBe(false)
  })
})

describe('board after event cards', () => {
  it('drops assignments of a client an event card took away', async () => {
    const { resolveEvent } = await import('./eventRules')
    const pf: Portfolio = {
      ...office(),
      assign: { 'mavi-firin': 'e1', 'gone-client': 'e2' },
      event: { id: 'urgent', clientId: 'mavi-firin', employeeId: null, amount: 10_000 },
    }
    const out = resolveEvent(pf, 'b', 5)!
    expect(out.portfolio.assign).toEqual({ 'mavi-firin': 'e1' })
  })
})

describe('auto assign keeps existing specialists', () => {
  it('never moves a client off the matching specialist it already had', () => {
    const pf = office()
    const first = autoAssign(pf)
    const kept = Object.entries(first)
    expect(kept.length).toBeGreaterThan(0)
    const again = autoAssign({ ...pf, assign: first })
    for (const [clientId, personId] of kept) expect(again[clientId]).toBe(personId)
  })
})
