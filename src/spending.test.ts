/**
 * E5 spending places (MOBIL_GECIS.md 4.13): benefits, certificates, the marketing budget, reputation investments,
 * documents and the opportunity card. Every rule and action, the selector the screens read and the save checks.
 */
import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, validateGameState, type GameAction, type GameState } from './game'
import { startClock } from './game/clockActions'
import { HOUR_MS } from './game/clock'
import { priceIndex } from './inflation'
import { grossSalary, revenueShare } from './economy'
import {
  CLIENT_CATALOG, capacityOf, catalogEntry, closeMonth, createPortfolio, employeeErrorRate, feeFor, newClient, startMonth, validatePortfolio,
  type Employee, type OfficeLevel, type Portfolio,
} from './portfolio'
import { serviceFee } from './portfolio/prepayment'
import {
  BENEFITS, BENEFIT_RAMP_MONTHS, CERTIFICATES, DOCUMENTS, DOC_DISCOUNT_PERCENT, DOC_RENEW_MONTHS, MARKETING_STEPS, MAX_MARKETING, OPPORTUNITY,
  benefitPrice, certPrice, docPrice, docsRequired, marketingPrice, opportunityMonth,
} from './portfolio/spendingRules'
import { OFFER_TAKE_PERCENT, SPENDING_LINE_LABELS, clientPayback, offerDocTerms, rampPayback, spendingStatus } from './portfolio/spending'
import { resolveEvent } from './eventRules'
import { describeEvent } from './eventView'
import { opportunityCard } from './opportunity'
import { defaultEventChoice } from './defaultChoices'
import { fairBonus, lateItem } from './lateGame'
import { latePrice } from './prices'
import { offerLimitFor } from './shop'
import { forecast } from './forecast'
import { applyOrders } from './game/orderRules'
import { stepReducer } from './game/stepReducer'
import { atPrices } from './testing/atPrices'

const SEED = 7
const MONTH = 51
const RICH = 1_000_000_000_000

const person = (id: string, over: Partial<Employee> = {}): Employee => ({
  id, name: `Kişi ${id}`, archetype: 'steady', born: -300, capacity: 260, salary: grossSalary(3), tenure: 20, trainings: 0, trait: 'steady', morale: 70, level: 3,
  gear: { computer: 'new', pieces: {} }, ...over,
})

/** A year-5 office on `level`, first week of the month, with two employees and plenty of cash. */
function office(level: OfficeLevel, over: Partial<Portfolio> = {}, cash = RICH): GameState {
  const start = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  const base = createPortfolio(SEED, MONTH - 1, 0)
  const report = { ...closeMonth(base, MONTH - 1, 0).report, month: MONTH - 1 }
  const employees = level === 1 ? [] : [person('e1'), person('e2')]
  const pf = atPrices({ ...base, level, reputation: 60, tekir: level >= 2, employees, history: [report], week: 1, ...over }, MONTH)
  return { ...start, phase: 'week', month: MONTH, cash, monthStartingCash: cash, portfolio: pf }
}

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)
const code = (s: GameState) => s.feedback?.code
const index = priceIndex(SEED, MONTH)
const valid = (s: GameState) => {
  const checked = validateGameState(s)
  if (!checked.ok) throw new Error(checked.reason)
}

describe('benefits', () => {
  it('switch on and off for the whole team, from the second floor and with a team', () => {
    expect(code(run(office(1), { type: 'SET_BENEFIT', benefit: 'meal', on: true }))).toBe('LEVEL_REQUIRED')
    expect(code(run(office(2, { employees: [] }), { type: 'SET_BENEFIT', benefit: 'meal', on: true }))).toBe('NO_TEAM')
    const on = run(office(2), { type: 'SET_BENEFIT', benefit: 'meal', on: true })
    expect(code(on)).toBe('BENEFIT_CHANGED')
    expect(on.portfolio!.benefits).toEqual({ meal: MONTH })
    expect(on.cash).toBe(RICH) // billed at the close, not now
    expect(code(run(on, { type: 'SET_BENEFIT', benefit: 'meal', on: true }))).toBe('BENEFIT_ON')
    const off = run(on, { type: 'SET_BENEFIT', benefit: 'meal', on: false })
    expect(off.portfolio!.benefits).toBeUndefined()
    expect(code(run(off, { type: 'SET_BENEFIT', benefit: 'meal', on: false }))).toBe('BENEFIT_OFF')
    expect(code(run(office(2), { type: 'SET_BENEFIT', benefit: 'gym' as never, on: true }))).toBe('UNKNOWN_BENEFIT')
    valid(on)
    valid(off)
  })

  it('build up output over six months, add morale at the close and are billed per person for every week they ran', () => {
    const s = run(office(3), { type: 'SET_BENEFIT', benefit: 'meal', on: true })
    const pf = s.portfolio!
    const without = capacityOf({ ...pf, benefits: undefined })
    const first = capacityOf(pf)
    const full = capacityOf({ ...pf, benefits: { meal: MONTH - BENEFIT_RAMP_MONTHS } })
    expect(first).toBeGreaterThan(without)
    expect(full).toBeGreaterThan(first)
    expect(capacityOf({ ...pf, benefits: { meal: MONTH - BENEFIT_RAMP_MONTHS + 1 } })).toBe(full) // full from the BENEFIT_RAMP_MONTHS-th month
    // A week worked with the benefit, then switched off: the month still bills it.
    const worked = run(s, { type: 'WORK_WEEK' }, { type: 'SET_BENEFIT', benefit: 'meal', on: false })
    expect(worked.portfolio!.monthUse?.benefits).toEqual(['meal'])
    const close = closeMonth(worked.portfolio!, MONTH, worked.monthStartingCash)
    expect(close.report.benefits).toBe(benefitPrice('meal', index) * 2)
    expect(forecast(worked).benefits).toBe(benefitPrice('meal', index) * 2)
    const plain = closeMonth({ ...pf, benefits: undefined }, MONTH, RICH)
    expect(close.report.expenses - plain.report.expenses).toBe(benefitPrice('meal', index) * 2)
    // +1 morale from the meal card at the month end.
    const moodWith = closeMonth(pf, MONTH, RICH).employees[0].morale
    const moodWithout = plain.employees[0].morale
    expect(moodWith - moodWithout).toBe(BENEFITS.meal.morale)
  })

  it('private health insurance lowers the chance that a refused raise walks away', () => {
    const pf = { ...office(3).portfolio!, event: { id: 'raise' as const, clientId: null, employeeId: 'e1', amount: 100 } }
    const before = describeEvent(pf.event, pf, MONTH)!.choices[1].effects[0].text
    const after = describeEvent(pf.event, { ...pf, benefits: { health: MONTH } }, MONTH)!.choices[1].effects[0].text
    expect(before).not.toBe(after)
    expect(after).toContain(`%${Number(before.match(/%(\d+)/)![1]) - BENEFITS.health.retention}`)
  })
})

describe('certificates', () => {
  it('cost once per person, last for good and are refused when owned, too early, unaffordable or for someone else', () => {
    const s = office(2)
    expect(code(run(s, { type: 'BUY_CERTIFICATE', employeeId: 'e1', cert: 'kvkk' }))).toBe('LEVEL_REQUIRED') // third floor
    expect(code(run(s, { type: 'BUY_CERTIFICATE', employeeId: 'zz', cert: 'sgk' }))).toBe('UNKNOWN_EMPLOYEE')
    expect(code(run({ ...s, cash: 1 }, { type: 'BUY_CERTIFICATE', employeeId: 'e1', cert: 'sgk' }))).toBe('INSUFFICIENT_CASH')
    const bought = run(s, { type: 'BUY_CERTIFICATE', employeeId: 'e1', cert: 'payroll' })
    expect(code(bought)).toBe('CERT_BOUGHT')
    expect(RICH - bought.cash).toBe(certPrice('payroll', index))
    expect(bought.portfolio!.oneOff - s.portfolio!.oneOff).toBe(certPrice('payroll', index))
    expect(bought.portfolio!.employees[0].certs).toEqual(['payroll'])
    expect(capacityOf(bought.portfolio!)).toBeGreaterThan(capacityOf(s.portfolio!))
    expect(code(run(bought, { type: 'BUY_CERTIFICATE', employeeId: 'e1', cert: 'payroll' }))).toBe('CERT_OWNED')
    valid(bought)
  })

  it('the SGK certificate also lowers the person\'s error rate', () => {
    const e = person('e1', { tenure: 0 }) // well above the 2% floor
    expect(employeeErrorRate(e, false) - employeeErrorRate({ ...e, certs: ['sgk'] }, false)).toBe(CERTIFICATES.sgk.error)
  })
})

describe('marketing budget', () => {
  it('steps from zero, billed at the close, more offers from the next month even above the offer limit', () => {
    expect(code(run(office(1), { type: 'SET_MARKETING', step: 1 }))).toBe('LEVEL_REQUIRED')
    expect(code(run(office(2), { type: 'SET_MARKETING', step: MAX_MARKETING + 1 }))).toBe('BAD_MARKETING')
    expect(code(run(office(2), { type: 'SET_MARKETING', step: 0 }))).toBe('MARKETING_SAME')
    const s = run(office(2), { type: 'SET_MARKETING', step: MAX_MARKETING })
    expect(s.portfolio!.marketing).toBe(MAX_MARKETING)
    expect(s.cash).toBe(RICH)
    expect(closeMonth(s.portfolio!, MONTH, RICH).report.marketing).toBe(marketingPrice(MAX_MARKETING, 2, index))
    expect(marketingPrice(1, 2, index)).toBe(revenueShare(2, MARKETING_STEPS[1].share, index))
    expect(run(s, { type: 'SET_MARKETING', step: 0 }).portfolio!.marketing).toBeUndefined()
    // Over many seeds the budget brings more offers, and some months more than the floor's usual limit.
    let plain = 0
    let boosted = 0
    let above = false
    for (let seed = 1; seed <= 40; seed += 1) {
      const pf = { ...s.portfolio!, seed, reputation: 100 }
      plain += startMonth({ ...pf, marketing: undefined }, MONTH + 1, RICH).portfolio.offerIds.length
      const ids = startMonth(pf, MONTH + 1, RICH).portfolio.offerIds
      boosted += ids.length
      above ||= ids.length > offerLimitFor(2)
    }
    expect(boosted).toBeGreaterThan(plain)
    expect(above).toBe(true)
    valid(s)
  })
})

describe('reputation investments', () => {
  it('cost a share of the floor\'s turnover, wait out their cooldown and bring offers for their offer months', () => {
    const s = office(2)
    const press = lateItem('press')!
    const price = latePrice(s.portfolio!, MONTH, press)
    expect(price).toBe(revenueShare(2, press.share!, index))
    expect(latePrice(office(4).portfolio!, MONTH, press)).toBeGreaterThan(price) // scales with the floor
    const bought = run(s, { type: 'BUY_LATE', itemId: 'press' })
    expect(code(bought)).toBe('LATE_BOUGHT')
    expect(RICH - bought.cash).toBe(price)
    expect(bought.portfolio!.reputation - s.portfolio!.reputation).toBe(press.reputation)
    expect(code(run(bought, { type: 'BUY_LATE', itemId: 'press' }))).toBe('COOLDOWN')
    const late = bought.portfolio!.late
    expect([MONTH, MONTH + 1, MONTH + 2, MONTH + 3].map((m) => fairBonus(late, m))).toEqual([0, 1, 1, 0])
    expect(code(run(office(2), { type: 'BUY_LATE', itemId: 'award' }))).toBe('LEVEL_REQUIRED')
  })
})

describe('documents', () => {
  const asking = CLIENT_CATALOG.find((entry) => docsRequired(entry.payrolls).includes('kvkk'))!
  const client = newClient(asking, MONTH - 2, false, index)

  it('are no hard gate: a client that asks for one signs without it and pays less until the office has it', () => {
    const pf = office(4, { clients: [client] }).portfolio!
    const full = feeFor(asking, client.payrolls, 0, client.feeIndex)
    const missing = docsRequired(client.payrolls).length
    expect(serviceFee(pf, client)).toBe(Math.round(full * (100 - missing * DOC_DISCOUNT_PERCENT) / 100))
    const terms = offerDocTerms(pf, asking.id, MONTH)!
    expect(terms.missing).toContain('kvkk')
    expect(terms.text).toContain(DOCUMENTS.kvkk.label)
    expect(terms.text).toContain(`%${terms.discountPercent}`)
    const held = { ...pf, documents: { kvkk: { from: MONTH, until: MONTH + 35 }, iso: { from: MONTH, until: MONTH + 35 } } }
    expect(serviceFee(held, client)).toBe(full)
    expect(offerDocTerms(held, asking.id, MONTH)!.text).toBeNull()
  })

  it('count from the next month, can be renewed in their last months and are refused too early, too soon or without cash', () => {
    expect(code(run(office(3), { type: 'BUY_DOCUMENT', doc: 'kvkk' }))).toBe('LEVEL_REQUIRED')
    expect(code(run({ ...office(4), cash: 1 }, { type: 'BUY_DOCUMENT', doc: 'kvkk' }))).toBe('INSUFFICIENT_CASH')
    const s = run(office(4, { clients: [client] }), { type: 'BUY_DOCUMENT', doc: 'kvkk' })
    expect(code(s)).toBe('DOC_BOUGHT')
    expect(RICH - s.cash).toBe(docPrice('kvkk', 4, index))
    expect(s.portfolio!.documents).toEqual({ kvkk: { from: MONTH + 1, until: MONTH + DOCUMENTS.kvkk.months } })
    // This month's line still has the discount: the close and the save agree.
    const report = closeMonth(s.portfolio!, MONTH, s.monthStartingCash).report
    expect(report.lines[0].discount).toBe(docsRequired(client.payrolls).length * DOC_DISCOUNT_PERCENT)
    valid(s)
    expect(code(run(s, { type: 'BUY_DOCUMENT', doc: 'kvkk' }))).toBe('DOC_VALID')
    const until = MONTH + DOCUMENTS.kvkk.months
    const due = { ...s, portfolio: { ...s.portfolio!, history: [...s.portfolio!.history, { ...s.portfolio!.history[0], month: until - DOC_RENEW_MONTHS }] } }
    const renewed = run(due, { type: 'BUY_DOCUMENT', doc: 'kvkk' })
    expect(code(renewed)).toBe('DOC_BOUGHT')
    expect(renewed.portfolio!.documents!.kvkk).toEqual({ from: MONTH + 1, until: until + DOCUMENTS.kvkk.months })
  })
})

describe('opportunity card', () => {
  const month = Array.from({ length: 6 }, (_, i) => MONTH + i).find((m) => opportunityMonth(SEED, m))!

  it('comes in week one of one month in six from the second floor and fits the team', () => {
    const pf = office(3).portfolio!
    expect(opportunityCard(pf, month, 2)).toBeNull()
    expect(opportunityCard({ ...pf, level: 1 }, month, 1)).toBeNull()
    expect(opportunityCard(pf, month + 1, 1)).toBeNull()
    const card = opportunityCard(pf, month, 1)!
    expect(card.id).toBe('opportunity')
    expect(card.clients!.length).toBeGreaterThan(0)
    expect(card.clients!.length).toBeLessThanOrEqual(OPPORTUNITY.maxClients)
    const view = describeEvent(card, pf, month)!
    expect(view.title).toBe('Rakip ofis kapanıyor')
    expect(view.choices.map((choice) => choice.id)).toEqual(['a', 'b'])
  })

  it('unanswered it lapses; taken, the clients join and the price leaves the cash as a one-off', () => {
    const base = office(3)
    const card = opportunityCard(base.portfolio!, month, 1)!
    const s = { ...base, month, portfolio: { ...base.portfolio!, event: card } }
    expect(defaultEventChoice(s)).toBe('b')
    const passed = run(s, { type: 'RESOLVE_EVENT', choice: 'b' })
    expect(passed.cash).toBe(RICH)
    expect(passed.portfolio!.clients).toHaveLength(base.portfolio!.clients.length)
    const taken = run(s, { type: 'RESOLVE_EVENT', choice: 'a' })
    expect(RICH - taken.cash).toBe(card.amount)
    expect(taken.portfolio!.oneOff - base.portfolio!.oneOff).toBe(card.amount)
    expect(taken.portfolio!.clients.map((c) => c.id)).toEqual([...base.portfolio!.clients.map((c) => c.id), ...card.clients!])
    expect(code(run({ ...s, cash: 1 }, { type: 'RESOLVE_EVENT', choice: 'a' }))).toBe('INSUFFICIENT_CASH')
    // A client of the bundle signed meanwhile: the card has nothing left to sell.
    const gone = resolveEvent({ ...s.portfolio!, clients: [...s.portfolio!.clients, newClient(catalogEntry(card.clients![0])!, month, false, index)] }, 'a', month)!
    expect(gone.message).toContain('Fırsat kaçtı')
  })
})

describe('spendingStatus', () => {
  it('gives every price, effect, reason and payback as fields, and the same object for the same office', () => {
    const s = office(3)
    const status = spendingStatus(s.portfolio!, MONTH, s.cash)
    expect(spendingStatus(s.portfolio!, MONTH, s.cash)).toBe(status)
    const meal = status.rows.find((row) => row.id === 'meal')!
    expect(meal).toMatchObject({ category: 'benefit', unitPrice: benefitPrice('meal', index), monthly: benefitPrice('meal', index) * 2, active: false, available: true, reason: null })
    expect(meal.payback).not.toBeNull()
    const kvkk = status.rows.find((row) => row.id === 'kvkk' && row.category === 'document')!
    expect(kvkk.available).toBe(false)
    expect(kvkk.reason).toContain('4. seviye')
    expect(status.certificates).toHaveLength(2 * 3)
    expect(status.marketing.map((step) => step.monthly)).toEqual(MARKETING_STEPS.map((_, i) => marketingPrice(i, 3, index)))
    expect(status.opportunity.nextMonth).toBeGreaterThanOrEqual(MONTH)
    expect(SPENDING_LINE_LABELS).toEqual({ benefits: 'Yan haklar', marketing: 'Pazarlama bütçesi' })
    const poor = spendingStatus(s.portfolio!, MONTH, 1)
    expect(poor.rows.find((row) => row.id === 'press')!.reason).toContain('Kasada')
    expect(poor.certificates[0].available).toBe(false)
  })

  it('payback rules: a ramping benefit and offers that turn into clients', () => {
    expect(rampPayback(300, 100)).toBe(2) // 75 − 100, then 150 − 100: even in the second month with a 4-month ramp
    expect(rampPayback(100, 100)).toBeNull()
    expect(clientPayback(1_000, 2, 100)).toBe(7)
    expect(OFFER_TAKE_PERCENT).toBe(50)
  })
})

describe('save checks', () => {
  const pf = office(4).portfolio!
  const check = (over: Record<string, unknown>) => validatePortfolio({ ...pf, ...over }, MONTH).ok

  it('accept the spending fields and reject broken ones', () => {
    expect(check({ benefits: { meal: MONTH }, marketing: 2, documents: { kvkk: { from: MONTH, until: MONTH + 35 } } })).toBe(true)
    expect(check({ benefits: { gym: MONTH } })).toBe(false)
    expect(check({ benefits: { meal: MONTH + 1 } })).toBe(false)
    expect(check({ benefits: {} })).toBe(false)
    expect(check({ marketing: 0 })).toBe(false)
    expect(check({ marketing: MAX_MARKETING + 1 })).toBe(false)
    expect(check({ documents: { kvkk: { from: MONTH, until: MONTH + 10 } } })).toBe(false)
    expect(check({ documents: { iso: { from: MONTH, until: MONTH + 35 } } })).toBe(false) // fifth floor
    expect(check({ monthUse: { overtime: 0, program: false, benefits: ['gym'] } })).toBe(false)
    expect(check({ employees: [{ ...pf.employees[0], certs: ['sgk', 'sgk'] }, pf.employees[1]] })).toBe(false)
    expect(check({ employees: [{ ...pf.employees[0], certs: ['sgk'] }, pf.employees[1]] })).toBe(true)
    expect(validatePortfolio({ ...office(2).portfolio!, benefits: { meal: MONTH }, marketing: 1 }, MONTH).ok).toBe(true)
    expect(validatePortfolio({ ...office(1).portfolio!, marketing: 1 }, MONTH).ok).toBe(false)
  })

  it('reject a report whose spending lines do not add up and an opportunity card that names no clients', () => {
    const report = pf.history[0]
    expect(check({ history: [{ ...report, benefits: 100 }] })).toBe(false) // not in the expenses
    expect(check({ history: [{ ...report, marketing: -5 }] })).toBe(false)
    expect(check({ history: [{ ...report, lines: report.lines.map((line) => ({ ...line, discount: 7 })) }] })).toBe(false)
    expect(check({ event: { id: 'opportunity', clientId: null, employeeId: null, amount: 100 } })).toBe(false)
    expect(check({ event: { id: 'opportunity', clientId: null, employeeId: null, amount: 100, clients: ['no-such-client'] } })).toBe(false)
    expect(check({ event: { id: 'raise', clientId: null, employeeId: 'e1', amount: 100, clients: [CLIENT_CATALOG[0].id] } })).toBe(false)
  })
})

describe('unattended play with the new costs', () => {
  it('the cash guard cuts the marketing budget when the month would end below zero', () => {
    const s = run(office(2, {}, 1_000), { type: 'SET_MARKETING', step: MAX_MARKETING })
    const { state, decisions } = applyOrders({ ...s, monthStartingCash: 1_000 }, stepReducer)
    expect(state.portfolio!.marketing).toBeUndefined()
    expect(decisions.some((d) => d.kind === 'cash' && d.text.includes('pazarlama'))).toBe(true)
  })

  it('120 months of TICK with benefits and marketing switched on: no stall, a valid state every month', () => {
    for (const seed of [3, 11, 29]) {
      const signed = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
      const T0 = Date.UTC(2026, 0, 5, 9, 0, 0)
      let s = startClock({ ...signed, portfolio: { ...createPortfolio(seed, signed.month, signed.cash), level: 2, employees: [person('e1'), person('e2')] } }, T0)
      s = run(s, { type: 'SET_BENEFIT', benefit: 'meal', on: true }, { type: 'SET_BENEFIT', benefit: 'health', on: true }, { type: 'SET_MARKETING', step: 2 })
      expect(s.portfolio!.benefits).toBeDefined()
      s = gameReducer(s, { type: 'APP_PAUSE', now: T0 })
      let now = T0
      let last = s.month
      while (s.month < 122) {
        now += HOUR_MS
        s = now % (10 * HOUR_MS) === T0 % (10 * HOUR_MS) ? gameReducer(gameReducer(s, { type: 'APP_RESUME', now }), { type: 'APP_PAUSE', now }) : gameReducer(s, { type: 'TICK', now })
        expect(s.month, `seed ${seed}`).toBeGreaterThan(last)
        last = s.month
        valid(s)
      }
    }
  }, 120_000)
})

