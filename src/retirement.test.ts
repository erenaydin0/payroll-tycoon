/** E1 part 0: retirement, leavers, the `replace` order and the validator's age bounds. */
import { describe, expect, it } from 'vitest'
import { grossSalary, minimumWage, severancePay } from './economy'
import { createInitialState, gameReducer, validateGameState, type GameState } from './game'
import { startClock } from './game/clockActions'
import { HOUR_MS } from './game/clock'
import { applyOrders } from './game/orderRules'
import { stepReducer } from './game/stepReducer'
import { agedLook, AGEING, DEFAULT_LOOK } from './look'
import { priceIndex, MONTHS_PER_YEAR } from './inflation'
import { candidatesFor, createPortfolio, validatePortfolio, type Employee, type Portfolio } from './portfolio'
import { fillVacancies, isValidLeavers, openVacancies, retireStaff } from './portfolio/leavers'
import { FOUNDER_START_AGE, MAX_HIRE_AGE, MAX_WORK_AGE, RETIREMENT_AGE, RETIREMENT_TENURE, RETIREMENT_TENURE_AGE, ageAt, founderAgeAt, retirementMonth, retires } from './portfolio/people'
import { playMonth, policies, renew, resolveAgenda, startGame } from './balanceBot'

const workMonth = (state: GameState): GameState => {
  let s = state
  for (let w = 0; w < 4; w += 1) s = gameReducer(renew(resolveAgenda(s), false), { type: 'WORK_WEEK' })
  expect(s.phase).toBe('monthReport')
  return s
}

const MONTH = 40
const SEED = 7

function person(id: string, age: number, over: Partial<Employee> = {}): Employee {
  const level = over.level ?? 2
  return {
    id, name: `Mehmet ${id}`, archetype: 'steady', born: MONTH - age * MONTHS_PER_YEAR, capacity: 180, salary: grossSalary(level, 0, minimumWage(priceIndex(SEED, MONTH))),
    trait: 'steady', tenure: 60, trainings: 0, morale: 70, level, gear: { computer: 'new', pieces: {} }, ...over,
  }
}

const office = (employees: Employee[], over: Partial<Portfolio> = {}): Portfolio => ({ ...createPortfolio(SEED, MONTH, 0), level: 3, employees, ...over })

describe('retirement rule', () => {
  it('retires at RETIREMENT_AGE, or with RETIREMENT_TENURE months of seniority from RETIREMENT_TENURE_AGE', () => {
    expect(retires(person('a', RETIREMENT_AGE - 1), MONTH)).toBe(false)
    expect(retires(person('a', RETIREMENT_AGE), MONTH)).toBe(true)
    expect(retires(person('a', RETIREMENT_TENURE_AGE, { tenure: RETIREMENT_TENURE - 1 }), MONTH)).toBe(false)
    expect(retires(person('a', RETIREMENT_TENURE_AGE, { tenure: RETIREMENT_TENURE }), MONTH)).toBe(true)
    expect(retires(person('a', RETIREMENT_TENURE_AGE - 1, { tenure: RETIREMENT_TENURE + 50 }), MONTH)).toBe(false)
  })

  it('the retirement month is the first month start the rule fires', () => {
    for (const [age, tenure] of [[30, 0], [50, 200], [60, 10], [64, 239]]) {
      const p = person('a', age, { tenure })
      const at = retirementMonth(p, MONTH)
      const later = { ...p, tenure: p.tenure + (at - MONTH) }
      expect(retires(later, at)).toBe(true)
      if (at > MONTH) expect(retires({ ...p, tenure: later.tenure - 1 }, at - 1)).toBe(false)
    }
  })

  it('the validator bound follows the rule with a year of margin; nobody is offered a job past MAX_HIRE_AGE', () => {
    expect(MAX_WORK_AGE).toBe(RETIREMENT_AGE + 1)
    for (let month = 2; month < 600; month += 37) {
      for (const c of candidatesFor(11, month, [], 3)) expect(ageAt(c, month)).toBeLessThanOrEqual(MAX_HIRE_AGE)
    }
    const old = { ...office([]), candidates: [{ ...candidatesFor(SEED, MONTH, [], 3)[0], born: MONTH - (MAX_HIRE_AGE + 1) * MONTHS_PER_YEAR }] }
    expect(validatePortfolio(old, MONTH).ok).toBe(false)
  })

  it('the founder ages in looks only: grey hair, then glasses, then white hair', () => {
    expect(founderAgeAt(2)).toBe(FOUNDER_START_AGE)
    expect(founderAgeAt(2 + 12 * 20)).toBe(FOUNDER_START_AGE + 20)
    expect(agedLook(DEFAULT_LOOK, AGEING.grey - 1)).toBe(DEFAULT_LOOK)
    expect(agedLook(DEFAULT_LOOK, AGEING.grey).hair).toBe(6)
    expect(agedLook(DEFAULT_LOOK, AGEING.glasses).glasses).toBe(true)
    expect(agedLook(DEFAULT_LOOK, AGEING.white).hair).toBe(7)
  })
})

describe('retireStaff', () => {
  it('removes retirees with severance, a farewell line and their board places', () => {
    const old = person('old', RETIREMENT_AGE, { tenure: 120 })
    const young = person('young', 30)
    const pf = office([old, young], { assign: { 'mavi-firin': 'old' } })
    const { portfolio, severance, leavers } = retireStaff(pf, MONTH)
    expect(portfolio.employees.map((e) => e.id)).toEqual(['young'])
    expect(severance).toBe(severancePay(old.salary, old.tenure))
    expect(portfolio.oneOff).toBe(pf.oneOff + severance)
    expect(leavers).toHaveLength(1)
    expect(leavers[0]).toMatchObject({ id: 'old', reason: 'retired', month: MONTH, severance })
    expect(leavers[0].text).toContain('emekli oldu')
    expect(portfolio.assign).toEqual({})
    expect(isValidLeavers(portfolio.leavers, MONTH)).toBe(true)
    expect(isValidLeavers(portfolio.leavers, MONTH + 1)).toBe(false)
  })

  it('changes nothing when nobody retires', () => {
    const pf = office([person('a', 40)])
    expect(retireStaff(pf, MONTH).portfolio).toBe(pf)
  })

  it('a hire fills the oldest open vacancy first', () => {
    const pf = retireStaff(office([person('a', 70), person('b', 70)]), MONTH).portfolio
    expect(openVacancies(pf)).toHaveLength(2)
    const filled = fillVacancies(pf.leavers, 1)!
    expect(filled.map((l) => !!l.replaced)).toEqual([true, false])
  })
})

/** A floor-3 game in step mode with one employee about to turn RETIREMENT_AGE at the next month start. */
function retiringGame(monthsAhead = 1): GameState {
  let s = startGame(SEED)
  for (let m = 0; m < 70 && s.portfolio!.level < 3; m += 1) s = playMonth(s, policies.managed)
  expect(s.portfolio!.level).toBe(3)
  s = workMonth(s)
  const pf = s.portfolio!
  const [first, ...rest] = pf.employees
  const next = s.month + monthsAhead
  return { ...s, portfolio: { ...pf, employees: [{ ...first, born: next - RETIREMENT_AGE * MONTHS_PER_YEAR, tenure: 30 }, ...rest] } }
}

describe('retirement at the month start', () => {
  it('pays severance as a one-off of the new month and keeps the cash invariant', () => {
    const s = retiringGame()
    expect(validateGameState(s).ok).toBe(true)
    const retiree = s.portfolio!.employees[0]
    const next = gameReducer(s, { type: 'NEXT_MONTH' })
    const severance = severancePay(retiree.salary, retiree.tenure + 1)
    expect(next.portfolio!.employees.some((e) => e.id === retiree.id)).toBe(false)
    expect(next.monthStartingCash).toBe(s.cash)
    expect(next.cash).toBe(s.cash - severance)
    expect(next.portfolio!.oneOff).toBe(severance)
    expect(next.portfolio!.leavers?.[0]).toMatchObject({ id: retiree.id, reason: 'retired' })
    expect(next.feedback?.message).toContain('emekli oldu')
    expect(validateGameState(next).ok).toBe(true)
    // The month after, the leaver list starts empty again.
    const after = workMonth(next)
    expect(after.portfolio!.history.at(-1)!.moveCost).toBeGreaterThanOrEqual(severance)
    expect(gameReducer(after, { type: 'NEXT_MONTH' }).portfolio!.leavers).toBeUndefined()
  }, 60_000)

  it('while away, the replace order fills the vacancy and the summary keeps the farewell line', () => {
    const s = retiringGame(2)
    const away = gameReducer(startClock(s, 0), { type: 'APP_PAUSE', now: 0 })
    const staff = away.portfolio!.employees.length
    const back = gameReducer(away, { type: 'TICK', now: 2 * HOUR_MS })
    expect(back.portfolio!.employees.length).toBeGreaterThanOrEqual(staff - 1)
    const people = back.away!.decisions.filter((d) => d.kind === 'people')
    expect(people.some((d) => d.text.includes('emekli oldu'))).toBe(true)
    expect(people.some((d) => d.text.includes('yerine'))).toBe(true)
    expect(validateGameState(back).ok).toBe(true)
  }, 60_000)

  it('with the replace order off the vacancy waits for the player', () => {
    const s = retiringGame()
    const next = gameReducer(s, { type: 'NEXT_MONTH' })
    const off = { ...next, orders: { ...next.orders, replace: false } }
    expect(applyOrders(off, stepReducer).decisions.some((d) => d.kind === 'people')).toBe(false)
    expect(applyOrders(next, stepReducer).decisions.some((d) => d.kind === 'people')).toBe(true)
  }, 60_000)
})

describe('the long game stays valid (seed 9 broke at month 424 before retirement)', () => {
  it('an unattended clock game runs 600 months on TICK alone', () => {
    const T0 = Date.UTC(2026, 0, 5, 9, 0, 0)
    for (const seed of [9, 21, 33]) {
      const signed = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
      let s: GameState = gameReducer(startClock({ ...signed, portfolio: createPortfolio(seed, signed.month, signed.cash) }, T0), { type: 'APP_PAUSE', now: T0 })
      let now = T0
      while (s.month < 602) {
        now += 6 * HOUR_MS
        s = gameReducer(gameReducer(s, { type: 'APP_RESUME', now }), { type: 'APP_PAUSE', now })
        s = gameReducer(s, { type: 'ACK_AWAY_SUMMARY' })
        const check = validateGameState(s)
        if (!check.ok) throw new Error(`seed ${seed}, month ${s.month}: ${check.reason}`)
      }
    }
  }, 120_000)
})
