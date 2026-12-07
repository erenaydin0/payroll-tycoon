import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, validateGameState, type GameAction, type GameState } from './game'
import { FOUNDER_CAPACITY, brokenLaptops, capacityOf, closeMonth, createPortfolio, employeeCapacity, laptopBroken, nextEmployees, teamErrorRate, validatePortfolio, type Employee, type Portfolio, type PortfolioReport } from './portfolio'
import {
  COMPLETE_DISCOUNT_PERCENT, COMPUTERS, FULL_SET, GEAR_WEAR_MONTHS, NO_PERSON_GEAR, PIECES, PIECE_IDS,
  completeCost, computerState, gearEffect, hasFullSet, isValidPersonGear, missingGear, paybackMonths, pieceState, recommendedItem, usedComputerPayback,
  type PersonGear,
} from './shop'

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)

const NEW: PersonGear = { computer: 'new', pieces: {} }
const person = (id: string, gear: PersonGear = NEW, over: Partial<Employee> = {}): Employee => ({
  id, name: `Kişi ${id}`, archetype: 'steady', capacity: 34, salary: 120_000, tenure: 0, trainings: 0, trait: 'steady', morale: 60, level: 2, gear, ...over,
})
const FULL: PersonGear = { computer: 'new', computerMonth: 2, pieces: { keyboard: 2, monitor: 2, headset: 2, chair: 2, standing: 2 } }

/** A level-2 game in month 2 with the given cash, a desk and the given employees. */
function office(cash: number, employees: Employee[] = [person('e1')], desks = 1): GameState {
  const s = run(createInitialState(), { type: 'ACCEPT_CLIENT' })
  const portfolio: Portfolio = { ...createPortfolio(7, s.month, s.cash), level: 2, desks, employees }
  return { ...s, cash, monthStartingCash: cash, portfolio }
}

/** The same portfolio, but sitting in `month` (the history decides the month). */
const inMonth = (pf: Portfolio, month: number): Portfolio => ({ ...pf, history: [{ month: month - 1 } as PortfolioReport] })

describe('piece rules', () => {
  it('each piece reports missing, active and worn by its purchase month', () => {
    const gear: PersonGear = { computer: 'used', computerMonth: 2, pieces: { chair: 2 } }
    expect(pieceState(gear, 'keyboard', 5)).toBe('missing')
    expect(pieceState(gear, 'chair', 2 + GEAR_WEAR_MONTHS - 1)).toBe('active')
    expect(pieceState(gear, 'chair', 2 + GEAR_WEAR_MONTHS)).toBe('worn')
    expect(computerState(NO_PERSON_GEAR, 5)).toBe('missing')
    expect(computerState(gear, 5)).toBe('used')
    expect(computerState(gear, 2 + GEAR_WEAR_MONTHS)).toBe('worn')
    expect(computerState({ computer: 'new', pieces: {} }, 500)).toBe('new') // no purchase month: never wears (the founder)
  })

  it('sums the active pieces and adds the full set bonus only on a new laptop with all five pieces', () => {
    expect(gearEffect({ computer: 'none', pieces: { monitor: 2, headset: 2, standing: 2 } }, 3)).toEqual({ capacityPercent: 6, error: 1, morale: PIECES.standing.morale })
    expect(hasFullSet(FULL, 3)).toBe(true)
    expect(gearEffect(FULL, 3)).toEqual({ capacityPercent: 1 + 4 + 2 + 3 + FULL_SET.capacityPercent, error: 1, morale: PIECES.standing.morale + FULL_SET.morale })
    expect(hasFullSet({ ...FULL, computer: 'used' }, 3)).toBe(false)
    expect(hasFullSet({ ...FULL, pieces: { ...FULL.pieces, chair: undefined } }, 3)).toBe(false)
    expect(gearEffect(FULL, 2 + GEAR_WEAR_MONTHS)).toEqual({ capacityPercent: 0, error: 0, morale: 0 }) // everything worn: no effect, no set bonus
  })

  it('lists what is missing or worn (a new laptop for the computer) and discounts the total', () => {
    expect(missingGear(FULL, 3)).toEqual([])
    const items = missingGear({ computer: 'none', pieces: { chair: 2 } }, 3)
    expect(items.map((i) => i.item)).toEqual(['computer', 'keyboard', 'monitor', 'headset', 'standing'])
    const total = items.reduce((n, i) => n + i.cost, 0)
    expect(total).toBe(COMPUTERS.new.cost + PIECES.keyboard.cost + PIECES.monitor.cost + PIECES.headset.cost + PIECES.standing.cost)
    expect(completeCost(items)).toBe(Math.round((total * (100 - COMPLETE_DISCOUNT_PERCENT)) / 10_000) * 100)
    expect(missingGear(FULL, 2 + GEAR_WEAR_MONTHS).map((i) => i.item)).toEqual(['computer', ...PIECE_IDS]) // worn counts as missing
  })

  it('pays itself back in the planned months for a balanced specialist (34 points)', () => {
    expect(paybackMonths('keyboard', 34)).toBeCloseTo(3.7, 1)
    expect(paybackMonths('monitor', 34)).toBeCloseTo(4.0, 1)
    expect(paybackMonths('headset', 34)).toBeCloseTo(4.9, 1)
    expect(paybackMonths('chair', 34)).toBeCloseTo(6.9, 1)
    expect(usedComputerPayback(34)!).toBeLessThan(1) // the laptop is the must-have piece: back within the first month
    expect(paybackMonths('computer', 34)! / usedComputerPayback(34)!).toBeCloseTo(2, 5) // a new laptop costs twice the used one
    expect(paybackMonths('standing', 34)).toBeNull()
    expect(paybackMonths('monitor', 0)).toBeNull()
  })

  it('recommends the affordable piece that pays back fastest, and a computer first', () => {
    expect(recommendedItem(NO_PERSON_GEAR, 34, 50_000, 3)).toBeNull() // cannot afford even a used laptop
    expect(recommendedItem(NO_PERSON_GEAR, 34, 20_000_000, 3)).toBe('computer')
    expect(recommendedItem(NEW, 34, 100_000, 3)).toBe('keyboard') // 1% for 200 TL beats the others in months (the monitor costs 800 TL)
    expect(recommendedItem(NEW, 34, 10_000, 3)).toBeNull()
    expect(recommendedItem({ computer: 'new', pieces: { keyboard: 2, monitor: 2 } }, 34, 20_000_000, 3)).toBe('headset')
    expect(recommendedItem(FULL, 34, 20_000_000, 3)).toBeNull()
  })
})

describe('what the equipment does', () => {
  it('no computer leaves 30% of the capacity; a worn one too', () => {
    const none = inMonth({ ...createPortfolio(7, 2, 0), level: 2, desks: 1, employees: [person('e1', NO_PERSON_GEAR)] }, 3)
    expect(employeeCapacity(none, none.employees[0])).toBe(Math.floor(34 * 0.3))
    expect(capacityOf(none)).toBe(FOUNDER_CAPACITY + 10)
    const worn = inMonth({ ...none, employees: [person('e1', { computer: 'new', computerMonth: 2, pieces: {} })] }, 2 + GEAR_WEAR_MONTHS)
    expect(employeeCapacity(worn, worn.employees[0])).toBe(10)
  })

  it('piece percents scale the employee before the morale factor, without losing the small ones to rounding', () => {
    const base = { ...createPortfolio(7, 2, 0), level: 2 as const, desks: 1 }
    const cap = (gear: PersonGear, morale = 60) => capacityOf({ ...base, employees: [person('e1', gear, { morale })] })
    expect(cap(NEW)).toBe(FOUNDER_CAPACITY + 34)
    expect(cap({ ...NEW, pieces: { monitor: 2 } })).toBe(FOUNDER_CAPACITY + 35) // 34 × 1.04 = 35.36
    expect(cap(FULL)).toBe(FOUNDER_CAPACITY + 38) // 34 × 1.13 = 38.42
    expect(cap(FULL, 80)).toBe(FOUNDER_CAPACITY + 40) // morale 75+ delivers 105%: 38.42 × 1.05 = 40.34
    const team = { ...base, desks: 3, employees: [person('a', { ...NEW, pieces: { keyboard: 2 } }), person('b', { ...NEW, pieces: { keyboard: 2 } }), person('c', { ...NEW, pieces: { keyboard: 2 } })] }
    // Three keyboards at +0.34 points each add one whole point together, though no single one does.
    expect(capacityOf(team)).toBeGreaterThan(capacityOf({ ...team, employees: team.employees.map((e) => ({ ...e, gear: NEW })) }))
  })

  it('the headset lowers the error rate by one point', () => {
    const base = { ...createPortfolio(7, 2, 0), level: 2 as const, desks: 1, employees: [person('e1', NEW, { archetype: 'expert' })] }
    const without = teamErrorRate({ ...base, clients: [] })
    const withSet = teamErrorRate({ ...base, clients: [], employees: [person('e1', { ...NEW, pieces: { headset: 2 } }, { archetype: 'expert' })] })
    expect(withSet).toBeLessThanOrEqual(without)
    const many = { ...base, clients: [], employees: [person('a', NEW), person('b', NEW), person('c', NEW)], desks: 2 }
    const set: PersonGear = { ...NEW, pieces: { headset: 2 } }
    const all = { ...many, founderGear: set, employees: many.employees.map((e) => ({ ...e, gear: set })) }
    expect(teamErrorRate(many) - teamErrorRate(all)).toBe(1)
  })

  it('standing desk and a full set each add a little morale at month end', () => {
    const pf = { ...createPortfolio(7, 2, 0), level: 2 as const, desks: 1 }
    const moraleOf = (gear: PersonGear) => nextEmployees({ ...pf, employees: [person('e1', gear)] }, false, 60)[0].morale
    const plain = moraleOf(NEW)
    expect(moraleOf({ ...NEW, pieces: { standing: 2 } })).toBe(plain + PIECES.standing.morale)
    expect(moraleOf({ ...FULL, pieces: { ...FULL.pieces } })).toBe(plain + PIECES.standing.morale + FULL_SET.morale)
    expect(moraleOf({ ...NEW, pieces: { standing: 2 - GEAR_WEAR_MONTHS - 5 } })).toBe(plain) // worn
  })

  it('worn pieces stop counting 36 months after purchase', () => {
    const base = { ...createPortfolio(7, 2, 0), level: 2 as const, desks: 1, employees: [person('e1', { computer: 'new', pieces: { monitor: 2 } })] }
    expect(capacityOf(inMonth(base, 2 + GEAR_WEAR_MONTHS - 1))).toBe(FOUNDER_CAPACITY + 35)
    expect(capacityOf(inMonth(base, 2 + GEAR_WEAR_MONTHS))).toBe(FOUNDER_CAPACITY + 34)
  })

  it('the founder has pieces too: percents apply to the founder capacity and the computer counts as new', () => {
    const pf = { ...createPortfolio(7, 2, 0), level: 2 as const, founderGear: { computer: 'none' as const, pieces: { monitor: 2, chair: 2 } } }
    expect(capacityOf(pf)).toBe(Math.floor(FOUNDER_CAPACITY * 1.07)) // 48 × 1.07 = 51.36
    expect(capacityOf(inMonth(pf, 2 + GEAR_WEAR_MONTHS + 50))).toBe(FOUNDER_CAPACITY) // pieces wear, the computer never does
    expect(createPortfolio(7, 2, 0).founderGear).toEqual({ computer: 'new', pieces: {} })
  })
})

describe('used laptop breakdowns', () => {
  const used: PersonGear = { computer: 'used', computerMonth: 2, pieces: {} }

  it('is seeded: the same seed breaks the same laptops in the same months, about 4% of the time', () => {
    const e = person('e1', used)
    const rolls = Array.from({ length: 2000 }, (_, i) => laptopBroken(7, 3 + i % 30, { ...e, id: `x${Math.floor(i / 30)}` }))
    expect(rolls).toEqual(Array.from({ length: 2000 }, (_, i) => laptopBroken(7, 3 + i % 30, { ...e, id: `x${Math.floor(i / 30)}` })))
    const share = rolls.filter(Boolean).length / rolls.length
    expect(share).toBeGreaterThan(0.02)
    expect(share).toBeLessThan(0.07)
    expect(laptopBroken(7, 3, person('e1', NEW))).toBe(false) // new laptops never break
    expect(laptopBroken(7, 3, person('e1', NO_PERSON_GEAR))).toBe(false)
  })

  it('a broken month costs that person 1/8 of the output and the repair shows in the report expenses', () => {
    const e = person('e1', used)
    let month = 3
    while (!laptopBroken(7, month, e)) month += 1
    const pf = inMonth({ ...createPortfolio(7, 2, 0), level: 2, desks: 1, employees: [e] }, month)
    expect(brokenLaptops(pf).map((b) => b.id)).toEqual(['e1'])
    const fine = inMonth({ ...pf, employees: [person('e1', NEW)] }, month)
    expect(employeeCapacity(pf, e)).toBe(Math.floor((34 * 7) / 8))
    expect(employeeCapacity(fine, fine.employees[0])).toBe(34)
    const closed = closeMonth(pf, month, 10_000_000).report
    const clean = closeMonth(fine, month, 10_000_000).report
    expect(closed.repair).toBe(COMPUTERS.used.repairCost)
    expect(closed.repairs).toEqual(['Kişi e1'])
    expect(closed.expenses - clean.expenses).toBe(COMPUTERS.used.repairCost + (clean.salary === closed.salary ? 0 : 1))
    expect(closed.net).toBeLessThan(clean.net + 1) // repair makes the month cost more
    expect(clean.repair).toBeUndefined()
  })

  it('never breaks once it is worn: the effect stops with the laptop', () => {
    expect(laptopBroken(7, 2 + GEAR_WEAR_MONTHS, person('e1', used))).toBe(false)
  })
})

describe('buying equipment', () => {
  it('messages name the person, and the founder is "Kurucu"', () => {
    const s = office(5_000_000)
    expect(run(s, { type: 'BUY_PIECE', person: 'founder', piece: 'chair' }).feedback?.message).toBe('Kurucu: Ergonomik koltuk alındı (1.050 TL).')
    expect(run(s, { type: 'BUY_PIECE', person: 'ghost', piece: 'chair' }).feedback?.code).toBe('UNKNOWN_EMPLOYEE')
    expect(run(s, { type: 'BUY_COMPUTER', person: 'founder', computer: 'new' }).feedback?.message).toMatch(/^Kurucunun bilgisayarı/)
    expect(run(s, { type: 'COMPLETE_GEAR', person: 'founder' }).feedback?.message).toMatch(/^Kurucu: eksik ekipman tamamlandı/)
    expect(run(s, { type: 'COMPLETE_GEAR', person: 'e1' }).feedback?.message).toMatch(/^Kişi e1: eksik ekipman tamamlandı/)
  })

  it('BUY_PIECE costs cash, counts as a one-off expense and works from the next capacity read', () => {
    const s = office(5_000_000)
    const bought = run(s, { type: 'BUY_PIECE', person: 'e1', piece: 'monitor' })
    expect(bought.cash).toBe(s.cash - PIECES.monitor.cost)
    expect(bought.portfolio!.oneOff).toBe(PIECES.monitor.cost)
    expect(bought.portfolio!.employees[0].gear.pieces).toEqual({ monitor: 2 })
    expect(bought.feedback?.message).toBe('Kişi e1: İkinci monitör alındı (650 TL).')
    expect(capacityOf(bought.portfolio!)).toBe(capacityOf(s.portfolio!) + 1)
    expect(validateGameState(bought).ok).toBe(true)
    const closed = run(bought, ...(Array(4).fill({ type: 'WORK_WEEK' }) as GameAction[]))
    expect(closed.portfolio!.history.at(-1)!.moveCost).toBe(PIECES.monitor.cost)
  })

  it('the founder buys pieces under the id "founder"', () => {
    const bought = run(office(5_000_000), { type: 'BUY_PIECE', person: 'founder', piece: 'chair' })
    expect(bought.portfolio!.founderGear.pieces).toEqual({ chair: 2 })
    expect(bought.feedback?.message).toContain('Ergonomik koltuk alındı')
    expect(validateGameState(bought).ok).toBe(true)
  })

  it('refuses when poor, owned, unknown, in the garage or after week one; a worn piece can be renewed', () => {
    const rich = office(5_000_000)
    const buy = (s: GameState, piece = 'monitor' as const, personId = 'e1') => run(s, { type: 'BUY_PIECE', person: personId, piece })
    expect(buy(office(1_000)).feedback?.code).toBe('INSUFFICIENT_CASH')
    expect(buy({ ...rich, portfolio: { ...rich.portfolio!, level: 1 } }).feedback?.code).toBe('LEVEL_REQUIRED')
    expect(buy(rich, 'monitor', 'nobody').feedback?.code).toBe('UNKNOWN_EMPLOYEE')
    expect(run(rich, { type: 'BUY_PIECE', person: 'e1', piece: 'sofa' as never }).feedback?.code).toBe('UNKNOWN_GEAR')
    const owned = buy(rich)
    expect(buy(owned).feedback?.code).toBe('GEAR_OWNED')
    expect(buy(run(rich, { type: 'WORK_WEEK' })).feedback?.code).toBe('SHOP_CLOSED')
    const later = { ...owned, month: 2 + GEAR_WEAR_MONTHS, portfolio: inMonth(owned.portfolio!, 2 + GEAR_WEAR_MONTHS) }
    const renewed = buy(later)
    expect(renewed.feedback?.message).toContain('yenilendi')
    expect(renewed.portfolio!.employees[0].gear.pieces.monitor).toBe(2 + GEAR_WEAR_MONTHS)
  })

  it('BUY_COMPUTER buys used or new, upgrades used to new, and the founder needs none', () => {
    const s = office(30_000_000, [person('e1', NO_PERSON_GEAR)])
    const used = run(s, { type: 'BUY_COMPUTER', person: 'e1', computer: 'used' })
    expect(used.cash).toBe(s.cash - COMPUTERS.used.cost)
    expect(used.portfolio!.employees[0].gear).toEqual({ computer: 'used', computerMonth: 2, pieces: {} })
    expect(capacityOf(used.portfolio!)).toBe(FOUNDER_CAPACITY + 34)
    expect(run(used, { type: 'BUY_COMPUTER', person: 'e1', computer: 'used' }).feedback?.code).toBe('GEAR_OWNED')
    const upgraded = run(used, { type: 'BUY_COMPUTER', person: 'e1', computer: 'new' })
    expect(upgraded.portfolio!.employees[0].gear.computer).toBe('new')
    expect(run(upgraded, { type: 'BUY_COMPUTER', person: 'e1', computer: 'used' }).feedback?.code).toBe('GEAR_OWNED')
    expect(run(s, { type: 'BUY_COMPUTER', person: 'founder', computer: 'new' }).feedback?.code).toBe('FOUNDER_COMPUTER')
    expect(run(office(50_000, [person('e1', NO_PERSON_GEAR)]), { type: 'BUY_COMPUTER', person: 'e1', computer: 'used' }).feedback?.code).toBe('INSUFFICIENT_CASH')
    expect(validateGameState(upgraded).ok).toBe(true)
  })

  it('COMPLETE_GEAR buys everything missing with a 10% discount, for one person or the whole office, atomically', () => {
    const s = office(50_000_000, [person('e1', NO_PERSON_GEAR), person('e2', { ...NEW, pieces: { chair: 2 } })], 1)
    const mine = missingGear(NO_PERSON_GEAR, 2)
    const one = run(s, { type: 'COMPLETE_GEAR', person: 'e1' })
    expect(one.cash).toBe(s.cash - completeCost(mine))
    expect(one.portfolio!.oneOff).toBe(completeCost(mine))
    expect(hasFullSet(one.portfolio!.employees[0].gear, 2)).toBe(true)
    expect(one.portfolio!.employees[1]).toBe(s.portfolio!.employees[1])
    expect(run(one, { type: 'COMPLETE_GEAR', person: 'e1' }).feedback?.code).toBe('GEAR_COMPLETE')

    const everyone = [...mine, ...missingGear({ ...NEW, pieces: { chair: 2 } }, 2), ...missingGear({ computer: 'new', pieces: {} }, 2)]
    const all = run(s, { type: 'COMPLETE_GEAR' })
    expect(all.cash).toBe(s.cash - completeCost(everyone))
    const pf = all.portfolio!
    expect([...pf.employees.map((e) => e.gear), pf.founderGear].map((g) => hasFullSet(g, 2) || g === pf.founderGear)).toEqual([true, true, true])
    expect(PIECE_IDS.every((id) => pieceState(pf.founderGear, id, 2) === 'active')).toBe(true)
    expect(validateGameState(all).ok).toBe(true)
    expect(completeCost(everyone)).toBeLessThan(everyone.reduce((n, i) => n + i.cost, 0))

    const poor = { ...s, cash: completeCost(everyone) - 100 }
    const refused = run(poor, { type: 'COMPLETE_GEAR' })
    expect(refused.feedback?.code).toBe('INSUFFICIENT_CASH')
    expect(refused.portfolio).toBe(poor.portfolio)
    expect(run(s, { type: 'COMPLETE_GEAR', person: 'zed' }).feedback?.code).toBe('UNKNOWN_EMPLOYEE')
  })

  it('COMPLETE_GEAR renews worn pieces and a worn laptop', () => {
    const s = office(50_000_000, [person('e1', { computer: 'new', computerMonth: 2, pieces: { chair: 2 } })])
    const later = { ...s, portfolio: inMonth(s.portfolio!, 2 + GEAR_WEAR_MONTHS) }
    const done = run(later, { type: 'COMPLETE_GEAR', person: 'e1' })
    const gear = done.portfolio!.employees[0].gear
    expect(gear.computerMonth).toBe(2 + GEAR_WEAR_MONTHS)
    expect(gear.pieces.chair).toBe(2 + GEAR_WEAR_MONTHS)
    expect(hasFullSet(gear, 2 + GEAR_WEAR_MONTHS)).toBe(true)
  })
})

describe('hiring with a computer', () => {
  const hire = (s: GameState, computer?: 'none' | 'used' | 'new') => run(s, { type: 'HIRE_EMPLOYEE', candidateId: s.portfolio!.candidates[0].id, ...(computer && { computer }) })

  it('defaults to no computer, and the person delivers 30% until one is bought', () => {
    const s = office(20_000_000, [])
    const hired = hire(s)
    const e = hired.portfolio!.employees[0]
    expect(e.gear).toEqual({ computer: 'none', pieces: {} })
    expect(hired.cash).toBe(s.cash)
    expect(employeeCapacity(hired.portfolio!, e)).toBeLessThan(e.capacity / 2)
    expect(hired.feedback?.message).toContain('%30')
    expect(validateGameState(hired).ok).toBe(true)
  })

  it('charges the chosen laptop at hire time and records the month', () => {
    const s = office(20_000_000, [])
    const used = hire(s, 'used')
    expect(used.cash).toBe(s.cash - COMPUTERS.used.cost)
    expect(used.portfolio!.oneOff).toBe(COMPUTERS.used.cost)
    expect(used.portfolio!.employees[0].gear).toEqual({ computer: 'used', computerMonth: 2, pieces: {} })
    const fresh = hire(s, 'new')
    expect(fresh.cash).toBe(s.cash - COMPUTERS.new.cost)
    expect(employeeCapacity(fresh.portfolio!, fresh.portfolio!.employees[0])).toBeGreaterThanOrEqual(fresh.portfolio!.employees[0].capacity)
    expect(fresh.feedback?.message).toContain('Yeni dizüstü alındı')
  })

  it('rejects when the cash cannot cover the laptop, and for an unknown laptop', () => {
    const s = office(COMPUTERS.new.cost - 1, [])
    const refused = hire(s, 'new')
    expect(refused.feedback?.code).toBe('INSUFFICIENT_CASH')
    expect(refused.portfolio).toBe(s.portfolio)
    expect(hire(s, 'used').portfolio!.employees).toHaveLength(1)
    expect(hire(s, 'free' as never).feedback?.code).toBe('UNKNOWN_GEAR')
  })
})

describe('saves', () => {
  /** A game saved before per-person equipment: desk levels in `gear`, employees without `gear`. */
  function legacy(): Record<string, unknown> {
    const s = office(5_000_000, [person('a'), person('b'), person('c')], 2)
    const clone = JSON.parse(JSON.stringify(s)) as { portfolio: Record<string, unknown> & { employees: Record<string, unknown>[] } }
    delete clone.portfolio.founderGear
    for (const e of clone.portfolio.employees) delete e.gear
    clone.portfolio.gear = { founder: 1, d1: 2, d2: 1, d3: 0, d4: 0, d5: 0, d6: 0 }
    return clone as unknown as Record<string, unknown>
  }

  it('converts desk gear: shared desk people both get it, singles get theirs, the founder desk goes to the founder', () => {
    const result = validateGameState(legacy())
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const pf = result.state.portfolio!
    // 3 people on 2 desks: a and b share desk 1 (chair and monitor), c sits alone at desk 2 (chair).
    expect(pf.employees.map((e) => e.gear)).toEqual([
      { computer: 'new', computerMonth: 2, pieces: { chair: 2, monitor: 2 } },
      { computer: 'new', computerMonth: 2, pieces: { chair: 2, monitor: 2 } },
      { computer: 'new', computerMonth: 2, pieces: { chair: 2 } },
    ])
    expect(pf.founderGear).toEqual({ computer: 'new', pieces: { chair: 2 } })
    expect('gear' in pf).toBe(false)
    expect(validateGameState(result.state).ok).toBe(true) // the migrated state is a valid new-shape save
  })

  it('migrates at the save month: bought months follow the history, and new-shape saves pass through unchanged', () => {
    const raw = legacy() as { portfolio: Record<string, unknown> }
    raw.portfolio.history = []
    const migrated = validatePortfolio(raw.portfolio)
    expect(migrated.ok).toBe(true)
    const plain = JSON.parse(JSON.stringify(office(0, [person('a', { ...NEW, computerMonth: 2, pieces: { keyboard: 2 } })]).portfolio)) as unknown
    const again = validatePortfolio(plain)
    expect(again.ok && again.portfolio.employees[0].gear).toEqual({ computer: 'new', computerMonth: 2, pieces: { keyboard: 2 } })
  })

  it('a legacy save with impossible desk gear is still rejected', () => {
    const raw = legacy() as { portfolio: Record<string, unknown> }
    raw.portfolio.gear = { founder: 3, d1: 0, d2: 0, d3: 0, d4: 0, d5: 0, d6: 0 }
    expect(validateGameState(raw).ok).toBe(false)
    raw.portfolio.gear = { founder: 0, d1: 1, d2: 0, d3: 0, d4: 0, d5: 0, d6: 0 }
    expect(validateGameState({ ...raw, portfolio: { ...raw.portfolio, desks: 0, employees: [] } }).ok).toBe(false)
  })

  it('rejects bad per-person gear', () => {
    const base = JSON.parse(JSON.stringify(office(0, [person('a', { computer: 'used', computerMonth: 2, pieces: { chair: 2 } })]))) as { portfolio: Record<string, any> }
    const bad = (mutate: (p: Record<string, any>) => void) => { const c = JSON.parse(JSON.stringify(base)); mutate(c.portfolio); return validateGameState(c).ok }
    expect(bad(() => undefined)).toBe(true)
    expect(bad((p) => { p.employees[0].gear.computer = 'quantum' })).toBe(false)
    expect(bad((p) => { p.employees[0].gear.pieces.sofa = 2 })).toBe(false)
    expect(bad((p) => { p.employees[0].gear.pieces.chair = 99 })).toBe(false) // bought in the future
    expect(bad((p) => { p.employees[0].gear.pieces.chair = -1 })).toBe(false)
    expect(bad((p) => { p.employees[0].gear.pieces.chair = 1.5 })).toBe(false)
    expect(bad((p) => { p.employees[0].gear = { computer: 'none', computerMonth: 2, pieces: {} } })).toBe(false)
    expect(bad((p) => { p.employees[0].gear.extra = true })).toBe(false)
    expect(bad((p) => { delete p.employees[0].gear.pieces })).toBe(false)
    expect(bad((p) => { p.founderGear = 'none' })).toBe(false)
    expect(bad((p) => { delete p.founderGear })).toBe(true) // only legacy-looking saves lacking it are migrated
    expect(bad((p) => { p.founderGear = { computer: 'new', pieces: { chair: 2 } }; p.level = 1; p.employees = []; p.desks = 0 })).toBe(false) // no equipment in the garage
    expect(isValidPersonGear({ computer: 'new', pieces: {} }, 5)).toBe(true)
    expect(isValidPersonGear(null, 5)).toBe(false)
    expect(isValidPersonGear([], 5)).toBe(false)
  })

  it('validates a month report with a repair line and rejects inconsistent repair data', () => {
    const e = person('e1', { computer: 'used', computerMonth: 2, pieces: {} })
    let month = 3
    while (!laptopBroken(7, month, e)) month += 1
    const pf = inMonth({ ...createPortfolio(7, 2, 0), level: 2, desks: 1, employees: [e] }, month)
    const report = closeMonth(pf, month, 10_000_000).report
    expect(validatePortfolio({ ...pf, history: [report] }).ok).toBe(true)
    expect(validatePortfolio({ ...pf, history: [{ ...report, repair: report.repair! + 100 }] }).ok).toBe(false)
    expect(validatePortfolio({ ...pf, history: [{ ...report, repairs: undefined }] }).ok).toBe(false)
  })

  it('a game played for a year with equipment bought along the way keeps validating', () => {
    let s = office(60_000_000, [], 2)
    s = run(s, { type: 'HIRE_EMPLOYEE', candidateId: s.portfolio!.candidates[0].id, computer: 'used' }, { type: 'COMPLETE_GEAR', person: 'founder' })
    for (let m = 0; m < 14; m += 1) {
      s = run(s, ...(Array(4).fill({ type: 'WORK_WEEK' }) as GameAction[]))
      expect(validateGameState(s).ok).toBe(true)
      s = run(s, { type: 'NEXT_MONTH' })
    }
    expect(validateGameState(s).ok).toBe(true)
  })
})
