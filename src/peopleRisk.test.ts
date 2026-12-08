/** E1 part 3: resignation risk, rival offers and their default answer. */
import { describe, expect, it } from 'vitest'
import { grossSalary, minimumWage } from './economy'
import { defaultEventChoice } from './defaultChoices'
import { priceIndex, MONTHS_PER_YEAR } from './inflation'
import { createPortfolio, type Employee, type Portfolio } from './portfolio'
import { cardOf, type PersonCard } from './portfolio/card'
import { MAX_RESIGN_SCORE, RESIGN_SCORE_PER_PERCENT, poachScore, resignRisk, resignStaff } from './portfolio/peopleRisk'

const MONTH = 60
const SEED = 3
const card = (over: Partial<PersonCard> = {}): PersonCard => ({ rarity: 'common', skills: { speed: 7, accuracy: 7, stamina: 7, communication: 7, regulation: 7, leadership: 7 }, traits: [], ...over })

function person(id: string, over: Partial<Employee> = {}): Employee {
  const level = over.level ?? 2
  return {
    id, name: `Ali ${id}`, archetype: 'steady', born: MONTH - 35 * MONTHS_PER_YEAR, capacity: 180,
    salary: Math.round(grossSalary(level, 0, minimumWage(priceIndex(SEED, MONTH))) * 1.3), trait: 'steady', tenure: 12, trainings: 0, morale: 70, level,
    gear: { computer: 'new', pieces: {} }, card: card(), ...over,
  }
}
const office = (employees: Employee[], over: Partial<Portfolio> = {}): Portfolio => ({ ...createPortfolio(SEED, MONTH, 0), level: 3, employees, ...over })

describe('resignRisk', () => {
  it('is zero for a content, fairly paid person and grows as morale falls', () => {
    const pf = office([])
    expect(resignRisk(pf, person('a'), MONTH).score).toBe(0)
    const scores = [55, 45, 35, 25, 15].map((morale) => resignRisk(pf, person('a', { morale }), MONTH).score)
    for (let i = 1; i < scores.length; i += 1) expect(scores[i]).toBeGreaterThan(scores[i - 1])
    expect(scores.at(-1)).toBeLessThanOrEqual(MAX_RESIGN_SCORE)
  })

  it('names every reason, and the chance is the score over RESIGN_SCORE_PER_PERCENT', () => {
    const risk = resignRisk(office([]), person('a', { morale: 25, card: card({ traits: ['restless'] }) }), MONTH)
    expect(risk.reasons.length).toBeGreaterThanOrEqual(2)
    expect(risk.chance).toBe(risk.score / RESIGN_SCORE_PER_PERCENT)
  })

  it('a stale wage and a wanted card raise it; benefits lower it; a loyal person never resigns', () => {
    const pf = office([])
    const low = grossSalary(2, 25, minimumWage(priceIndex(SEED, MONTH)))
    const plain = resignRisk(pf, person('a', { morale: 45 }), MONTH).score
    expect(resignRisk(pf, person('a', { morale: 45, tenure: 48, salary: grossSalary(2, 0, minimumWage(priceIndex(SEED, MONTH))) }), MONTH).score).toBeGreaterThan(plain)
    expect(resignRisk(pf, person('a', { morale: 45, salary: low, card: card({ rarity: 'epic' }) }), MONTH).score).toBeGreaterThan(plain)
    const kept = office([], { benefits: { health: MONTH - 3, meal: MONTH - 3 } } as Partial<Portfolio>)
    expect(resignRisk(kept, person('a', { morale: 45 }), MONTH).score).toBeLessThan(plain)
    expect(resignRisk(pf, person('a', { morale: 5, card: card({ rarity: 'rare', loyal: true, created: true }) }), MONTH)).toMatchObject({ score: 0, chance: 0 })
  })
})

describe('resignStaff', () => {
  it('is deterministic, removes leavers with a reason line and pays no severance', () => {
    const team = Array.from({ length: 40 }, (_, i) => person(`p${i}`, { morale: 10 }))
    const pf = office(team)
    const a = resignStaff(pf, MONTH)
    const b = resignStaff(pf, MONTH)
    expect(a.leavers).toEqual(b.leavers)
    expect(a.leavers.length).toBeGreaterThan(0)
    expect(a.leavers.length).toBeLessThan(team.length)
    for (const leaver of a.leavers) {
      expect(leaver).toMatchObject({ reason: 'resigned', severance: 0, month: MONTH })
      expect(leaver.text).toMatch(/istifa etti: .+\./)
    }
    expect(a.portfolio.employees).toHaveLength(team.length - a.leavers.length)
    expect(a.portfolio.oneOff).toBe(pf.oneOff)
  })

  it('nobody leaves a happy office', () => {
    const pf = office(Array.from({ length: 30 }, (_, i) => person(`p${i}`)))
    expect(resignStaff(pf, MONTH).leavers).toEqual([])
  })
})

describe('rival offers', () => {
  it('court rarer, higher-graded people more, and never a loyal one', () => {
    expect(poachScore(person('a', { card: card({ rarity: 'epic' }) }))).toBeGreaterThan(poachScore(person('a')))
    expect(poachScore(person('a', { level: 4 }))).toBeGreaterThan(poachScore(person('a')))
    expect(poachScore(person('a', { card: card({ rarity: 'rare', loyal: true, created: true }) }))).toBe(0)
    expect(cardOf(person('a')).rarity).toBe('common')
  })

  it('unanswered, the counter order decides: keep a rare or better card (on, the default) or let go', () => {
    const offer = (e: Employee) => ({ ...office([e]), event: { id: 'headhunt' as const, clientId: null, employeeId: e.id, amount: Math.round(e.salary * 1.2) } })
    const rare = offer(person('a', { card: card({ rarity: 'rare' }) }))
    expect(defaultEventChoice({ portfolio: rare, month: MONTH })).toBe('a')
    expect(defaultEventChoice({ portfolio: rare, month: MONTH, orders: { counter: true } })).toBe('a')
    expect(defaultEventChoice({ portfolio: rare, month: MONTH, orders: { counter: false } })).toBe('b')
    // H1: a common card leaves with a reference even with the order on (an agency hire costs less than the raise).
    expect(defaultEventChoice({ portfolio: offer(person('b')), month: MONTH, orders: { counter: true } })).toBe('b')
  })
})
