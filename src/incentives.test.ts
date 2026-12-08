/** E3: SGK and state incentives (src/portfolio/incentives.ts), the candidate guarantees and the new save fields. */
import { afterEach, describe, expect, it } from 'vitest'
import { SGK_EMPLOYER_PERCENT, corporateTax, grossSalary, minimumWage } from './economy'
import { depositInterest } from './bank'
import { createInitialState, gameReducer, validateGameState, type GameState } from './game'
import { resolveEvent, rollEvent } from './eventRules'
import { describeEvent } from './eventView'
import { forecast } from './forecast'
import { priceIndex, priced } from './inflation'
import {
  DISABLED_QUOTA, EXTRA, INFORMAL, ISKUR_HIRE_MONTHS, LATE_PREMIUM_PERCENT, MIN_WAGE_SUPPORT, OWN_PAYROLL_SB, QUOTA_FINE, SGK_DISCOUNT_POINTS, WOMEN, YOUTH,
  ageAt, candidatesFor, closeMonth, createPortfolio, disabledQuota, genderOf, incentiveNet, incentiveStatus, incentiveSwitch, incentivesOpenedOn, inspectionHits,
  insuredHeadcount, salaryTotal, startMonth, validatePortfolio, type Employee, type OfficeLevel, type Portfolio, type PortfolioReport,
} from './portfolio'
import { MONTHS_PER_YEAR } from './inflation'

const MONTH = 30
const premium = (gross: number, points: number) => Math.round(gross * points / 100)

/** An employee born so that they are `age` in MONTH (names decide gender: Ayşe is a woman, Mehmet a man). */
function person(id: string, name: string, age: number, over: Partial<Employee> = {}): Employee {
  const level = over.level ?? 2
  return {
    id, name, archetype: 'steady', born: MONTH - age * MONTHS_PER_YEAR - 1, capacity: 180, salary: grossSalary(level, 0, minimumWage(priceIndex(7, MONTH))),
    trait: 'steady', tenure: 20, trainings: 0, morale: 70, level, gear: { computer: 'new', pieces: {} }, ...over,
  }
}

const report = (month: number, over: Partial<PortfolioReport> = {}): PortfolioReport => ({
  month, lines: [], departed: [], income: 0, rent: 0, founder: 0, salary: 0, sgk: 0, licences: 0, moveCost: 0, expenses: 0, eventNet: 0, goalBonus: 0,
  goals: [], penalty: 0, interest: 0, tax: 0, net: 0, startingCash: 0, endingCash: 1_000_000, capacity: 0, workload: 0, staff: 4, ...over,
})

function office(level: OfficeLevel, employees: Employee[], over: Partial<Portfolio> = {}): Portfolio {
  return { ...createPortfolio(7, MONTH, 0), level, employees, history: [report(MONTH - 1)], ...over }
}
const row = (pf: Portfolio, id: string, options = {}) => incentiveStatus(pf, MONTH, options).rows.find((r) => r.id === id)!

afterEach(() => { incentiveSwitch.on = true })

describe('incentives: floors and the two-point discount', () => {
  const team = [person('a', 'Mehmet Demir', 40), person('b', 'Burak Çelik', 35)]

  it('the garage has none; the second and third floors open them', () => {
    const status = incentiveStatus(office(1, []), MONTH)
    expect(status.rows.every((r) => !r.unlocked && !r.active && r.amount === 0)).toBe(true)
    expect(status.lines).toEqual({})
    expect(incentivesOpenedOn(2)).toEqual(['discount', 'women', 'youth', 'kosgeb'])
    expect(incentivesOpenedOn(3)).toEqual(['minWage', 'disabled', 'iskur', 'extra'])
  })

  it('saves two points of every gross wage, support staff included', () => {
    const pf = office(2, team, { tekir: true })
    const salary = salaryTotal(pf, priceIndex(7, MONTH))
    const discount = row(pf, 'discount')
    expect(discount.active).toBe(true)
    expect(discount.amount).toBe(premium(salary, SGK_DISCOUNT_POINTS))
    expect(incentiveStatus(pf, MONTH).lines.discount).toBe(discount.amount)
  })

  it('is lost for the month while the own payroll is open, and comes back once it is done', () => {
    const needed = insuredHeadcount(office(2, team)) * OWN_PAYROLL_SB
    const open = office(2, team, { ownPayroll: 1 })
    const own = row(open, 'discount').conditions.find((c) => c.id === 'ownPayroll')!
    expect(own).toMatchObject({ value: needed - 1, target: needed, met: false })
    expect(row(open, 'discount').active).toBe(false)
    expect(row(office(2, team, { ownPayroll: undefined }), 'discount').active).toBe(true)
  })

  it('a premium paid late loses the discount and adds the surcharge', () => {
    const pf = office(2, team)
    const late = row(pf, 'discount', { cashAtClose: -1 })
    expect(late.active).toBe(false)
    const sgk = premium(salaryTotal(pf, priceIndex(7, MONTH)), SGK_EMPLOYER_PERCENT)
    expect(late.fine).toBe(premium(sgk, LATE_PREMIUM_PERCENT))
    expect(incentiveStatus(pf, MONTH, { cashAtClose: -1 }).lines).toEqual({ lateFee: late.fine })
    expect(row(pf, 'discount', { cashAtClose: 0 }).active).toBe(true)
  })

  it('overdue SGK debt stops every incentive until it is paid, small debts and restructured ones excepted', () => {
    const tolerance = Math.round(minimumWage(priceIndex(7, MONTH)) / 10)
    const owing = office(2, team, { history: [report(MONTH - 1, { endingCash: -tolerance - 1 })] })
    expect(incentiveStatus(owing, MONTH).prerequisites).toBe(false)
    expect(incentiveStatus(owing, MONTH).net).toBe(0)
    expect(incentiveStatus(office(2, team, { history: [report(MONTH - 1, { endingCash: -tolerance })] }), MONTH).prerequisites).toBe(true)
    const restructured = { ...owing, restructuring: { month: MONTH - 1, count: 1, debt: 100, instalment: 10 } }
    expect(incentiveStatus(restructured, MONTH).prerequisites).toBe(true)
    // Paid back: the next close ends in the black and the discount returns.
    expect(row(office(2, team, { history: [...owing.history, report(MONTH, { endingCash: 5 })] }), 'discount').active).toBe(true)
  })

  it('the test switch turns the whole money flow off', () => {
    incentiveSwitch.on = false
    expect(incentiveStatus(office(2, team), MONTH, { cashAtClose: -1 }).net).toBe(0)
  })
})

describe('incentives: women and youth (second floor)', () => {
  it('women: at least 40% of the team and at least two women; two more points on their wages', () => {
    const two = [person('a', 'Ayşe Kaya', 40), person('b', 'Elif Şahin', 40), person('c', 'Mehmet Demir', 40), person('d', 'Can Yıldız', 40), person('e', 'Emre Aydın', 40)]
    const women = row(office(2, two), 'women')
    expect(women.active).toBe(true)
    expect(women.amount).toBe(2 * premium(two[0].salary, WOMEN.points))
    expect(women.conditions.map((c) => [c.value, c.target])).toEqual([[40, 40], [2, 2], [0, Math.round(minimumWage(priceIndex(7, MONTH)) / 10)], [1, 1]])
    expect(row(office(2, [...two, person('f', 'Onur Güneş', 40)]), 'women').active).toBe(false) // 2 of 6
    expect(row(office(2, [person('a', 'Ayşe Kaya', 40)]), 'women').active).toBe(false) // 100%, but one woman
  })

  it('youth: one person aged 18–29 is enough (H1, was three); each young one in their first 12 months has the minimum-wage premium paid', () => {
    const wage = minimumWage(priceIndex(7, MONTH))
    const team = [person('a', 'Mehmet Demir', 22, { tenure: 0 }), person('b', 'Can Yıldız', 29, { tenure: 11 }), person('c', 'Burak Çelik', 25, { tenure: 12 })]
    const youth = row(office(2, team), 'youth')
    expect(youth.active).toBe(true)
    expect(youth.people).toBe(2)
    expect(youth.amount).toBe(2 * premium(wage, SGK_EMPLOYER_PERCENT))
    expect(youth.endsMonth).toBe(MONTH) // the one in their twelfth month ends now
    expect(row(office(2, [person('d', 'Onur Güneş', 41)]), 'youth').active).toBe(false)
  })

  it('ages grow with the game years: the 29-year-old leaves the youth count a year later', () => {
    const member = person('b', 'Can Yıldız', 29)
    expect(ageAt(member, MONTH)).toBe(29)
    expect(ageAt(member, MONTH + MONTHS_PER_YEAR)).toBe(30)
  })

  it('the state pays at most the premium left after the rate cuts', () => {
    const team = [person('a', 'Ayşe Kaya', 22, { tenure: 0, level: 1, salary: grossSalary(1, 0, minimumWage(priceIndex(7, MONTH))) }), person('b', 'Elif Şahin', 22, { tenure: 0 }), person('c', 'Zeynep Arslan', 22, { tenure: 0 })]
    const status = incentiveStatus(office(2, team), MONTH)
    const left = team.reduce((sum, e) => sum + premium(e.salary, SGK_EMPLOYER_PERCENT - SGK_DISCOUNT_POINTS - WOMEN.points), 0)
    expect(status.lines.youth).toBeLessThanOrEqual(left)
    expect(status.lines.youth).toBe(team.reduce((sum, e) => sum + Math.min(premium(e.salary, SGK_EMPLOYER_PERCENT - SGK_DISCOUNT_POINTS - WOMEN.points), premium(Math.min(e.salary, minimumWage(priceIndex(7, MONTH))), SGK_EMPLOYER_PERCENT)), 0))
  })
})

describe('incentives: third floor', () => {
  it('minimum wage support per Asistan, at the year’s price: it steps up in January', () => {
    const team = [person('a', 'Mehmet Demir', 40, { level: 1 }), person('b', 'Burak Çelik', 40, { level: 1 }), person('c', 'Can Yıldız', 40)]
    expect(row(office(3, team), 'minWage').amount).toBe(2 * priced(MIN_WAGE_SUPPORT, priceIndex(7, MONTH)))
    expect(row(office(2, team), 'minWage').amount).toBe(0)
    const december = 36
    const january = 37
    const pf = office(3, team)
    const at = (month: number) => incentiveStatus(pf, month).rows.find((r) => r.id === 'minWage')!.amount
    expect(at(january)).toBe(2 * priced(MIN_WAGE_SUPPORT, priceIndex(7, january)))
    expect(at(january)).toBeGreaterThan(at(december))
  })

  it('the disabled quota: 3% from 50 people, half rounds up; the fine per missing person follows the price level', () => {
    expect([49, 50, 60, 83, 84, 200].map(disabledQuota)).toEqual([0, 2, 2, 2, 3, 6])
    const crowd = (n: number, disabled: number) => Array.from({ length: n }, (_, i) => person(`p${i}`, 'Mehmet Demir', 40, i < disabled ? { disabled: true } : {}))
    const short = row(office(4, crowd(DISABLED_QUOTA.from, 1)), 'disabled')
    expect(short.fine).toBe(priced(QUOTA_FINE, priceIndex(7, MONTH)))
    expect(row(office(4, crowd(DISABLED_QUOTA.from, 2)), 'disabled').fine).toBe(0)
    expect(row(office(4, crowd(DISABLED_QUOTA.from - 1, 0)), 'disabled').fine).toBe(0)
    // A disabled employee's whole employer premium (after the rate cuts) is paid by the state.
    const one = crowd(3, 1)
    const after = premium(one[0].salary, SGK_EMPLOYER_PERCENT - SGK_DISCOUNT_POINTS)
    expect(row(office(3, one), 'disabled')).toMatchObject({ active: true, amount: after, people: 1 })
    // The fine is an obligation: it stays even while incentives are stopped.
    expect(row(office(4, crowd(DISABLED_QUOTA.from, 0), { incentiveBan: MONTH + 3 }), 'disabled').fine).toBe(2 * priced(QUOTA_FINE, priceIndex(7, MONTH)))
  })

  it('İŞKUR: the intern costs nothing while the programme runs; the graduate who stays has 12 months of premium support', () => {
    const wage = minimumWage(priceIndex(7, MONTH))
    const pay = Math.round(wage * 0.3)
    const pf = office(3, [person('a', 'Mehmet Demir', 40)], { intern: 2 })
    const iskur = row(pf, 'iskur')
    expect(iskur.amount).toBe(pay + premium(pay, SGK_EMPLOYER_PERCENT))
    expect(iskur.endsMonth).toBe(MONTH + 1)
    // Older than the youth age so the larger youth support does not take the person's line (supports do not stack).
    const graduate = person('g', 'Selin Koç', 31, { iskur: true, tenure: ISKUR_HIRE_MONTHS - 1, level: 1, salary: grossSalary(1, 0, wage) })
    expect(row(office(3, [graduate]), 'iskur').amount).toBeGreaterThan(0)
    expect(row(office(3, [{ ...graduate, tenure: ISKUR_HIRE_MONTHS }]), 'iskur').amount).toBe(0)
  })

  it('additional employment: 12 months, 18 for women and the young', () => {
    const man = person('m', 'Mehmet Demir', 40, { extra: true, tenure: EXTRA.months - 1 })
    const woman = person('w', 'Ayşe Kaya', 40, { extra: true, tenure: EXTRA.months })
    expect(row(office(3, [man]), 'extra').people).toBe(1)
    expect(row(office(3, [{ ...man, tenure: EXTRA.months }]), 'extra').people).toBe(0)
    expect(row(office(3, [woman]), 'extra')).toMatchObject({ people: 1, endsMonth: MONTH + EXTRA.longMonths - EXTRA.months - 1 })
    expect(row(office(3, [{ ...woman, tenure: EXTRA.longMonths }]), 'extra').people).toBe(0)
  })

  it('supports do not stack: a young additional hire is booked once, under youth', () => {
    const team = [person('a', 'Mehmet Demir', 22, { extra: true, tenure: 2 }), person('b', 'Can Yıldız', 23), person('c', 'Burak Çelik', 24)]
    const status = incentiveStatus(office(3, team), MONTH)
    expect(status.rows.find((r) => r.id === 'youth')!.people).toBe(1)
    expect(status.rows.find((r) => r.id === 'extra')!.people).toBe(0)
    expect(status.lines.youth).toBe(premium(Math.min(team[0].salary, minimumWage(priceIndex(7, MONTH))), SGK_EMPLOYER_PERCENT))
  })

  it('a hire above the last 12 closes’ average team is marked as additional, a replacement is not', () => {
    const start = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
    const team = [person('a', 'Mehmet Demir', 40), person('b', 'Burak Çelik', 40)]
    const base: GameState = { ...start, cash: 1_000_000_000_00, portfolio: { ...start.portfolio!, level: 3, employees: team, history: Array.from({ length: 12 }, (_, i) => report(i + 1, { staff: 2 })) } }
    const hired = gameReducer(base, { type: 'HIRE_BULK', level: 2, count: 2 })
    expect(hired.portfolio!.employees.slice(2).map((e) => e.extra)).toEqual([true, true])
    const replacing = gameReducer({ ...base, portfolio: { ...base.portfolio!, employees: team.slice(0, 1) } }, { type: 'HIRE_BULK', level: 2, count: 1 })
    expect(replacing.portfolio!.employees[1].extra).toBeUndefined()
    const second = gameReducer({ ...base, portfolio: { ...base.portfolio!, level: 2 } }, { type: 'HIRE_EMPLOYEE', candidateId: base.portfolio!.candidates[0].id })
    expect(second.portfolio!.employees.at(-1)!.extra).toBeUndefined() // the second floor has no additional-employment support
  })

  it('KOSGEB is a credit product from the second floor: the row says whether a KOSGEB loan runs', () => {
    expect(row(office(2, []), 'kosgeb')).toMatchObject({ unlocked: true, kind: 'loan', available: true, active: false, amount: 0 })
    const loan = { id: 'L1', product: 'kosgeb' as const, taken: MONTH, amount: 50_000_000, balance: 50_000_000, months: 18, grace: 6, rate: 0, instalment: 2_777_778 }
    expect(row(office(3, [], { credit: { score: 1_100, loans: [loan], next: 2 } }), 'kosgeb')).toMatchObject({ active: true, amount: 0 })
  })
})

describe('incentives: the uninsured trial period and the SGK inspection', () => {
  /** A month and seed whose close inspection hits, and one where it does not. */
  const hit = Array.from({ length: 200 }, (_, m) => m + 20).find((m) => inspectionHits(7, m))!
  const miss = Array.from({ length: 200 }, (_, m) => m + 20).find((m) => !inspectionHits(7, m))!

  it('the card comes once a year on the second floor and tempts with three months of premium', () => {
    const pf = office(2, [person('a', 'Mehmet Demir', 40)])
    const months = Array.from({ length: 24 }, (_, i) => 25 + i).filter((m) => rollEvent({ ...pf, history: [report(m - 1)] }, m, 3)?.id === 'informal')
    expect(months).toHaveLength(2)
    const ev = rollEvent({ ...pf, history: [report(months[0] - 1)] }, months[0], 3)!
    expect(ev.amount).toBe(premium(pf.employees[0].salary, SGK_EMPLOYER_PERCENT) * INFORMAL.months)
    expect(describeEvent(ev, pf).choices).toHaveLength(2)
    const taken = resolveEvent({ ...pf, event: ev }, 'a', months[0])!
    expect(taken.portfolio.informal).toBe(months[0] + INFORMAL.months - 1)
    expect(taken.portfolio.eventNet).toBe(ev.amount)
    expect(rollEvent({ ...taken.portfolio, event: null, eventsThisMonth: 0, history: [report(months[1] - 1)] }, months[1], 3)?.id).not.toBe('informal')
    expect(resolveEvent({ ...pf, event: ev }, 'b', months[0])!.portfolio.informal).toBeUndefined()
  })

  it('caught: incentives stop for 12 months, last year’s support is paid back and reputation drops', () => {
    const team = [person('a', 'Ayşe Kaya', 40), person('b', 'Elif Şahin', 40)]
    const history = [report(hit - 2, { incentives: { discount: 1_000, women: 500, quota: 300 } }), report(hit - 1, { incentives: { youth: 200 } })]
    const pf: Portfolio = { ...createPortfolio(7, hit, 0), level: 2, employees: team, history, informal: hit + 1 }
    const status = incentiveStatus(pf, hit, { inspect: true })
    expect(status.caught).toBe(true)
    expect(status.banUntil).toBe(hit + INFORMAL.banMonths)
    expect(status.clawback).toBe(1_700)
    expect(status.lines).toEqual({ clawback: 1_700 })
    expect(incentiveStatus(pf, hit).caught).toBe(false) // the forecast does not roll the inspection
    const closed = closeMonth(pf, hit, 10_000_000)
    expect(closed.incentiveBan).toBe(hit + INFORMAL.banMonths)
    expect(closed.reputation).toBeLessThan(closeMonth({ ...pf, informal: undefined }, hit, 10_000_000).reputation)
    // A month without the inspection: nothing happens yet.
    expect(incentiveStatus({ ...pf, history: history.map((r) => ({ ...r, month: r.month - hit + miss })), informal: miss + 1 }, miss, { inspect: true }).caught).toBe(false)
  })

  it('the ban runs out after 12 months and the incentives come back', () => {
    const team = [person('a', 'Ayşe Kaya', 40), person('b', 'Elif Şahin', 40)]
    expect(row(office(2, team, { incentiveBan: MONTH }), 'women').active).toBe(false)
    expect(row(office(2, team, { incentiveBan: MONTH - 1 }), 'women').active).toBe(true)
    const started = startMonth(office(2, team, { incentiveBan: MONTH - 1, informal: MONTH - 1 }), MONTH, 0).portfolio
    expect(started.incentiveBan).toBeUndefined()
    expect(started.informal).toBeUndefined()
  })
})

describe('candidate pool guarantees', () => {
  it('every month has a woman and someone aged 18–29; from the third floor exactly one disabled job seeker', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      for (const month of [2, 14, 37, 90, 200]) {
        const level = (1 + (seed % 5)) as OfficeLevel
        const pool = candidatesFor(seed, month, [], level)
        expect(pool.some((c) => genderOf(c) === 'f'), `seed ${seed} month ${month}`).toBe(true)
        expect(pool.some((c) => ageAt(c, month) >= YOUTH.minAge && ageAt(c, month) <= YOUTH.maxAge)).toBe(true)
        expect(pool.filter((c) => c.disabled).length).toBe(level >= 3 ? 1 : 0)
        expect(new Set(pool.map((c) => c.name)).size).toBe(pool.length)
        expect(candidatesFor(seed, month, [], level)).toEqual(pool)
      }
    }
  })

  it('the guarantees keep the names, kinds and pay of the pool as before', () => {
    const plain = candidatesFor(11, 5, [], 1)
    const third = candidatesFor(11, 5, [], 3)
    // The card's rarity odds and hidden trait follow the floor (card.ts), so the asking pay can differ with the rarity.
    const plainOf = ({ disabled: _d, card: _c, salary: _s, ...c }: (typeof third)[number]) => c
    expect(third.map(plainOf)).toEqual(plain.map(plainOf))
  })

  it('the intern whose programme ends asks to stay: a fourth, young candidate from İŞKUR', () => {
    const pf = office(3, [person('a', 'Mehmet Demir', 40)], { intern: 1 })
    const next = startMonth(pf, MONTH + 1, 0).portfolio
    const graduate = next.candidates.find((c) => c.iskur)!
    expect(next.candidates).toHaveLength(4)
    expect(graduate.archetype).toBe('junior')
    expect(ageAt(graduate, MONTH + 1)).toBeLessThanOrEqual(24)
    expect(startMonth({ ...pf, intern: 2 }, MONTH + 1, 0).portfolio.candidates.some((c) => c.iskur)).toBe(false)
  })
})

describe('incentives in the month report, the forecast and the save', () => {
  function playedFloor2(): GameState {
    const start = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
    let s: GameState = { ...start, cash: 50_000_000_00, monthStartingCash: 50_000_000_00, portfolio: { ...start.portfolio!, level: 2 } }
    for (const c of s.portfolio!.candidates) s = gameReducer(s, { type: 'HIRE_EMPLOYEE', candidateId: c.id, computer: 'new' })
    s = { ...s, monthStartingCash: s.cash + s.portfolio!.oneOff, portfolio: { ...s.portfolio!, oneOff: s.portfolio!.oneOff } }
    return s
  }

  it('the close books the same incentives the forecast shows, and the report adds up', () => {
    let s = playedFloor2()
    s = gameReducer(s, { type: 'NEXT_MONTH' } as never) // no-op outside the report phase
    for (let i = 0; i < 3; i += 1) s = gameReducer(s, { type: 'WORK_WEEK' })
    if (s.portfolio!.event) s = gameReducer(s, { type: 'RESOLVE_EVENT', choice: 'b' })
    const expected = forecast(s).incentives!
    s = gameReducer(s, { type: 'WORK_WEEK' })
    const closed = s.portfolio!.history.at(-1)!
    expect(closed.incentives ?? {}).toEqual(expected.lines)
    expect(incentiveNet(closed.incentives)).toBeGreaterThan(0)
    expect(closed.staff).toBe(s.portfolio!.employees.length)
    expect(validateGameState(s).ok).toBe(true)
  })

  it('the validator rejects unknown incentive fields and impossible values', () => {
    let s = playedFloor2()
    for (let i = 0; i < 4; i += 1) s = gameReducer(s.portfolio!.event ? gameReducer(s, { type: 'RESOLVE_EVENT', choice: 'b' }) : s, { type: 'WORK_WEEK' })
    expect(validateGameState(s).ok).toBe(true)
    const json = () => JSON.parse(JSON.stringify(s)) as { portfolio: Record<string, unknown> & { history: Record<string, unknown>[]; employees: Record<string, unknown>[]; candidates: Record<string, unknown>[] } }
    const broken = [
      (x: ReturnType<typeof json>) => { x.portfolio.history.at(-1)!.incentives = { ...(x.portfolio.history.at(-1)!.incentives as object), bonus: 5 } },
      (x: ReturnType<typeof json>) => { x.portfolio.history.at(-1)!.incentives = { discount: -5 } },
      (x: ReturnType<typeof json>) => { x.portfolio.history.at(-1)!.incentives = { discount: 99 } }, // breaks the report arithmetic
      (x: ReturnType<typeof json>) => { delete x.portfolio.history.at(-1)!.staff },
      (x: ReturnType<typeof json>) => { x.portfolio.employees[0].born = 1_000 },
      (x: ReturnType<typeof json>) => { delete x.portfolio.employees[0].born },
      (x: ReturnType<typeof json>) => { x.portfolio.employees[0].disabled = true }, // second floor: no İŞKUR list yet
      (x: ReturnType<typeof json>) => { x.portfolio.employees[0].incentive = 'youth' },
      (x: ReturnType<typeof json>) => { x.portfolio.incentives = {} },
      (x: ReturnType<typeof json>) => { x.portfolio.ownPayroll = -1 },
      (x: ReturnType<typeof json>) => { x.portfolio.informal = 9_999 },
    ]
    for (const [i, change] of broken.entries()) {
      const copy = json()
      change(copy)
      expect(validateGameState(copy as unknown as GameState).ok, `change ${i}`).toBe(false)
    }
    const third = json()
    third.portfolio.level = 3
    third.portfolio.employees[0].disabled = true
    expect(validatePortfolio(third.portfolio, s.month).ok).toBe(true)
  })
})

describe('incentives per person and the shared prerequisites (for the screens)', () => {
  it('supports name the one programme that pays for each person, with its amount and last month', () => {
    const young = person('y', 'Mehmet Demir', 22, { extra: true, tenure: 2 })
    const assistant = person('a', 'Burak Çelik', 40, { level: 1 })
    const team = [young, assistant, person('b', 'Can Yıldız', 24), person('c', 'Ali Kaya', 25)]
    const status = incentiveStatus(office(3, team), MONTH)
    const of = (id: string) => status.supports.filter((s) => s.employeeId === id)
    expect(of('y')).toEqual([{ employeeId: 'y', id: 'youth', amount: premium(Math.min(young.salary, minimumWage(priceIndex(7, MONTH))), SGK_EMPLOYER_PERCENT), endsMonth: MONTH + YOUTH.months - 2 - 1 }])
    expect(of('a')).toEqual([{ employeeId: 'a', id: 'minWage', amount: priced(MIN_WAGE_SUPPORT, priceIndex(7, MONTH)), endsMonth: null }])
    // Per programme the people add up to the report line.
    for (const id of ['youth', 'iskur', 'extra', 'disabled', 'minWage'] as const) {
      expect(status.supports.filter((s) => s.id === id).reduce((n, s) => n + s.amount, 0)).toBe(status.lines[id] ?? 0)
    }
  })

  it('no support is listed while the prerequisites fail', () => {
    const team = [person('y', 'Mehmet Demir', 22, { tenure: 2 }), person('b', 'Burak Çelik', 40, { level: 1 })]
    const banned = incentiveStatus(office(3, team, { incentiveBan: MONTH + 3 }), MONTH)
    expect(banned.prerequisites).toBe(false)
    expect(banned.supports).toEqual([])
  })

  it('the two shared prerequisites are listed once, and every row still carries them', () => {
    const status = incentiveStatus(office(3, [person('a', 'Mehmet Demir', 40)]), MONTH)
    expect(status.shared.map((c) => c.id)).toEqual(['debt', 'audit'])
    expect(status.shared.every((c) => c.met)).toBe(true)
    for (const r of status.rows) expect(r.conditions.slice(-2)).toEqual(status.shared)
  })
})

describe('the forecast estimates the deposit interest and the corporate tax', () => {
  it('profit, tax and the result after tax follow the close rules; the cash change is after tax', () => {
    const start = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
    const rich = 50_000_000_00
    const s: GameState = { ...start, cash: rich, monthStartingCash: rich, portfolio: { ...start.portfolio!, level: 4 } }
    const f = forecast(s)
    expect(f.interest).toBe(depositInterest(s.portfolio!.seed, s.month, rich))
    expect(f.interest).toBeGreaterThan(0)
    expect(f.profit).toBe(f.net + f.interest)
    expect(f.tax).toBe(corporateTax(4, f.profit))
    expect(f.afterTax).toBe(f.profit - f.tax)
    expect(f.cashChange - f.afterTax + f.debt).toBe(0) // no advances, no windfall
    expect(forecast({ ...s, portfolio: { ...s.portfolio!, level: 1 } }).tax).toBe(0) // below the tax floor
    expect(corporateTax(4, -100)).toBe(0) // a loss is never taxed
  })

  it('the close books the interest the forecast showed', () => {
    const start = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
    let s: GameState = { ...start, cash: 50_000_000_00, monthStartingCash: 50_000_000_00 }
    for (let i = 0; i < 3; i += 1) s = gameReducer(s.portfolio!.event ? gameReducer(s, { type: 'RESOLVE_EVENT', choice: 'b' }) : s, { type: 'WORK_WEEK' })
    if (s.portfolio!.event) s = gameReducer(s, { type: 'RESOLVE_EVENT', choice: 'b' })
    const expected = forecast(s)
    s = gameReducer(s, { type: 'WORK_WEEK' })
    expect(s.portfolio!.history.at(-1)!.interest).toBe(expected.interest)
  })
})
