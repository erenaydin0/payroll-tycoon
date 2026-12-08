import { priceIndex, priced } from './inflation'
import { atPrices } from './testing/atPrices'
import { TRAINING_CAPACITY } from './shop'
import { grossSalary, severancePay } from './economy'
import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, validateGameState } from './game'
import { resolveEvent, rollEvent } from './eventRules'
import { forecast } from './forecast'
import { INSURANCE_PREMIUM_PER_CLIENT, SYSTEMS_CAPACITY, TRANSFER_CHANCE, TRANSFER_COOLDOWN, insurancePremium } from './management'
import { capacityOf, catalogEntry, clientTalentBonus, closeMonth, employeeErrorRate, founderCapacity, newClient, startMonth, validatePortfolio, type Employee, type Portfolio } from './portfolio'

const employee: Employee = {
  id: 'operator', name: 'Ayşe Koç', archetype: 'steady', born: -300, capacity: 180, salary: grossSalary(2), tenure: 14, trainings: 0, trait: 'steady', morale: 70, level: 2, gear: { computer: 'new' as const, pieces: {} },
}

function team(month = 18) {
  const state = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  return { ...state, month, cash: 20_000_000, monthStartingCash: 20_000_000, portfolio: atPrices({
    ...state.portfolio!, level: 2 as const, employees: [employee], assign: { 'mavi-firin': employee.id },
  }, month) }
}

describe('personnel and financial management', () => {
  it('separates all three course effects and validates each resulting save', () => {
    const state = team()
    const law = gameReducer(state, { type: 'TRAIN', target: employee.id, course: 'law' })
    const automation = gameReducer(state, { type: 'TRAIN', target: employee.id, course: 'automation' })
    const relations = gameReducer(state, { type: 'TRAIN', target: employee.id, course: 'relations' })
    expect(law.portfolio!.employees[0].capacity).toBe(employee.capacity)
    expect(employeeErrorRate(law.portfolio!.employees[0], false)).toBeLessThan(employeeErrorRate(employee, false))
    expect(automation.portfolio!.employees[0].capacity).toBe(employee.capacity + TRAINING_CAPACITY)
    expect(clientTalentBonus(relations.portfolio!, 'mavi-firin')).toBe(clientTalentBonus(state.portfolio, 'mavi-firin') + 2)
    for (const snapshot of [law, automation, relations]) expect(validateGameState(snapshot).ok).toBe(true)
  })

  it('offers summer leave once and applies its capacity cost in the booked month and the next', () => {
    const state = team(18)
    const june = startMonth(state.portfolio, 18, state.cash).portfolio
    expect(june.employees[0].leave).toEqual({ month: 20, active: false })
    const planned = gameReducer({ ...state, portfolio: june }, { type: 'PLAN_LEAVE', employeeId: employee.id, month: 19 })
    const july = startMonth(planned.portfolio!, 19, state.cash).portfolio
    expect(july.employees[0].leave).toEqual({ month: 19, active: true })
    expect(capacityOf(july)).toBeLessThan(capacityOf(june))
    expect(startMonth(july, 20, state.cash).portfolio.employees[0].leave).toEqual({ month: 19, active: true })
    expect(startMonth(july, 21, state.cash).portfolio.employees[0].leave).toBeUndefined()
  })

  it('gives the systems founder extra monthly capacity', () => {
    const initial = createInitialState()
    const customized = gameReducer(initial, { type: 'SET_PROFILE', companyName: 'Bordro', founderName: 'Ayşe', style: 'f', skin: 2, archetype: 'systems' })
    const started = gameReducer(customized, { type: 'ACCEPT_CLIENT' })
    expect(founderCapacity(started.portfolio!)).toBe(founderCapacity(team().portfolio) + SYSTEMS_CAPACITY)
    expect(validateGameState(started).ok).toBe(true)
  })

  it('draws a fourth-week transfer that shares the existing event slot and cooldown', () => {
    const state = team(30)
    const base = { ...state.portfolio, week: 4, history: [closeMonth(state.portfolio, 29, state.cash).report] }
    const fixtures = Array.from({ length: 500 }, (_, seed) => ({ ...base, seed }))
    const eligible = fixtures.filter((pf) => rollEvent(pf, 30, 4)?.id === 'headhunt')
    expect(eligible.length).toBeGreaterThan(0)
    // About TRANSFER_CHANCE percent of the seeds draw it when nothing else took the month's event slot.
    expect(eligible.length).toBeLessThan(500 * (TRANSFER_CHANCE + 5) / 100)
    const pf = eligible[0]
    const event = rollEvent(pf, 30, 4)!
    expect(rollEvent({ ...pf, eventsThisMonth: 1 }, 30, 4)).toBeNull()
    expect(rollEvent({ ...pf, lastTransferMonth: 30 - TRANSFER_COOLDOWN + 1 }, 30, 4)?.id).not.toBe('headhunt')
    const salary = pf.employees[0].salary // this year's pay
    expect(resolveEvent({ ...pf, event }, 'a', 30)?.portfolio.employees[0].salary).toBe(Math.round(salary * 1.2))
    const outgoing = resolveEvent({ ...pf, event }, 'b', 30)!
    expect(outgoing.money).toBe(-severancePay(salary, employee.tenure)) // 14 months: one salary and two twelfths
    expect(outgoing.portfolio.assign).toEqual({})
  })

  it('charges the recurring premium and covers part of a rare fine without changing the error roll', () => {
    const base = team(25).portfolio
    const portfolio: Portfolio = { ...base, riskBoost: 40, clients: base.clients.map((client) => ({ ...client, remaining: 0 })) }
    const seeds = Array.from({ length: 1000 }, (_, seed) => seed)
    const seed = seeds.find((value) => closeMonth({ ...portfolio, seed: value }, 25, 0).report.insurance?.fine)!
    const bare = closeMonth({ ...portfolio, seed }, 25, 0).report
    const covered = closeMonth({ ...portfolio, seed, insured: true }, 25, 0).report
    expect(covered.penalty).toBe(bare.penalty)
    const premium = priced(INSURANCE_PREMIUM_PER_CLIENT, priceIndex(seed, 25)) // the premium follows the price level
    expect(covered.insurance?.premium).toBe(premium)
    expect(covered.insurance?.covered).toBe(Math.round(covered.insurance!.fine * 0.8))
    expect(covered.net - bare.net).toBe(covered.insurance!.covered - premium - (covered.tax - bare.tax))
  })

  it('charges for reported clients, including departures, and rejects legacy premiums in new reports', () => {
    const state = team()
    const departing = { ...newClient(catalogEntry('ege-kirtasiye')!, state.month), lateStreak: 1 }
    const portfolio = {
      ...state.portfolio,
      insured: true,
      clients: [...state.portfolio.clients, departing],
      offerIds: state.portfolio.offerIds.filter((id) => id !== departing.id),
    }
    const index = priceIndex(portfolio.seed, state.month)
    expect(forecast({ ...state, portfolio }).premium).toBe(insurancePremium(2, index))
    const { report, survivors } = closeMonth(portfolio, state.month, state.cash)
    expect(report.departed).toContain(departing.id)
    expect(survivors).toHaveLength(1)
    expect(report.insurance?.premium).toBe(insurancePremium(2, index))
    expect(validatePortfolio({ ...portfolio, history: [report] }).ok).toBe(true)

    for (const [premium, valid] of [[18_000, false], [4_000, false]] as const) {
      const delta = premium - report.insurance!.premium
      const savedReport = {
        ...report,
        insurance: { ...report.insurance!, premium },
        expenses: report.expenses + delta,
        net: report.net - delta,
        endingCash: report.endingCash - delta,
      }
      expect(validatePortfolio({ ...portfolio, history: [savedReport] }).ok).toBe(valid)
    }

    const empty = { ...portfolio, clients: [] }
    expect(forecast({ ...state, portfolio: empty }).premium).toBe(0)
    expect(closeMonth(empty, state.month, state.cash).report.insurance).toBeUndefined()
  })
})
