/** The incentive hints and tags the people screens show (src/game/incentiveView.ts). */
import { describe, expect, it } from 'vitest'
import { grossSalary, minimumWage } from '../economy'
import { MONTHS_PER_YEAR, priceIndex } from '../inflation'
import { createPortfolio, incentiveStatus, type Employee, type OfficeLevel, type Portfolio, type PortfolioReport } from '../portfolio'
import { PREREQUISITE_CONDITIONS, hireHint, hireHints, personSupports, personTags } from './incentiveView'

const MONTH = 30

/** A person born so that they are `age` in MONTH (the name decides the gender: Ayşe is a woman, Mehmet a man). */
function person(id: string, name: string, age: number, over: Partial<Employee> = {}): Employee {
  const level = over.level ?? 2
  return {
    id, name, archetype: 'steady', born: MONTH - age * MONTHS_PER_YEAR - 1, capacity: 180, salary: grossSalary(level, 0, minimumWage(priceIndex(7, MONTH))),
    trait: 'steady', tenure: 20, trainings: 0, morale: 70, level, gear: { computer: 'new', pieces: {} }, ...over,
  }
}

const closed = (over: Partial<PortfolioReport> = {}): PortfolioReport => ({
  month: MONTH - 1, lines: [], departed: [], income: 0, rent: 0, founder: 0, salary: 0, sgk: 0, licences: 0, moveCost: 0, expenses: 0, eventNet: 0, goalBonus: 0,
  goals: [], penalty: 0, interest: 0, tax: 0, net: 0, startingCash: 0, endingCash: 1_000_000, capacity: 0, workload: 0, staff: 4, ...over,
})

const office = (level: OfficeLevel, employees: Employee[], over: Partial<Portfolio> = {}): Portfolio =>
  ({ ...createPortfolio(7, MONTH, 0), level, employees, history: [closed()], ...over })

describe('hireHint', () => {
  it('says nothing in the garage', () => {
    expect(hireHint(office(1, []), person('x', 'Ayşe Kaya', 25), MONTH)).toBeNull()
  })

  it('a woman completes the women condition when it is unmet', () => {
    const team = [person('a', 'Ayşe Kaya', 40), person('b', 'Mehmet Demir', 40), person('c', 'Burak Çelik', 40)]
    const pf = office(2, team)
    expect(hireHint(pf, person('n', 'Elif Şahin', 40), MONTH)).toBe('Bu işe alım kadın istihdamı şartını tamamlar')
    expect(hireHint(pf, person('m', 'Can Yıldız', 40), MONTH)).toBeNull()
  })

  it('the third young person completes the youth condition; the fourth starts their support', () => {
    const two = [person('a', 'Mehmet Demir', 24), person('b', 'Burak Çelik', 26), person('c', 'Can Yıldız', 45)]
    expect(hireHint(office(2, two), person('n', 'Emre Aydın', 22), MONTH)).toBe('Bu işe alım genç istihdamı şartını tamamlar')
    expect(hireHint(office(2, two), person('o', 'Onur Güneş', 41), MONTH)).toBeNull()
    const three = [...two.slice(0, 2), person('d', 'Kaan Polat', 23, { tenure: 20 })]
    expect(hireHint(office(2, three), person('n', 'Emre Aydın', 22), MONTH)).toBe('Bu işe alım genç istihdamı desteğini başlatır')
  })

  it('a disabled candidate completes the disabled condition on the third floor, never below it', () => {
    const team = [person('a', 'Mehmet Demir', 40), person('b', 'Burak Çelik', 40)]
    const candidate = person('n', 'Can Yıldız', 40, { disabled: true })
    expect(hireHint(office(3, team), candidate, MONTH)).toBe('Bu işe alım engelli istihdamı şartını tamamlar')
    expect(hireHint(office(2, team), candidate, MONTH)).toBeNull()
  })

  it('a hire above the recent average completes additional employment on the third floor', () => {
    const four = ['Mehmet Demir', 'Burak Çelik', 'Can Yıldız', 'Emre Aydın'].map((name, i) => person(`p${i}`, name, 40))
    expect(hireHint(office(3, four), person('n', 'Kaan Polat', 40), MONTH)).toBe('Bu işe alım ilave istihdam şartını tamamlar')
  })

  it('says nothing while overdue SGK debt stops every incentive', () => {
    const team = [person('a', 'Ayşe Kaya', 40), person('b', 'Mehmet Demir', 40), person('c', 'Burak Çelik', 40)]
    const owing = office(2, team, { history: [closed({ endingCash: -50_000_000 })] })
    expect(incentiveStatus(owing, MONTH).prerequisites).toBe(false)
    expect(hireHint(owing, person('n', 'Elif Şahin', 40), MONTH)).toBeNull()
  })

  it('hireHints answers for every candidate id', () => {
    const pf = office(2, [person('a', 'Ayşe Kaya', 40), person('b', 'Mehmet Demir', 40)])
    const hints = hireHints(pf, [person('n', 'Elif Şahin', 40), person('m', 'Can Yıldız', 40)], MONTH)
    expect(Object.keys(hints)).toEqual(['n', 'm'])
    expect(hints.n).toContain('kadın')
    expect(hints.m).toBeNull()
  })
})

describe('personTags and personSupports', () => {
  it('tags the young, the disabled and the İŞKUR graduates and gives the age', () => {
    expect(personTags(person('a', 'Mehmet Demir', 24), MONTH)).toEqual({ age: 24, tags: ['Genç'] })
    expect(personTags(person('b', 'Burak Çelik', 41, { disabled: true, iskur: true }), MONTH)).toEqual({ age: 41, tags: ['Engelli', 'İŞKUR'] })
    expect(personTags(person('c', 'Can Yıldız', 30), MONTH).tags).toEqual([])
  })

  it('lists the running per-person supports with the months they have left', () => {
    const young = [person('a', 'Mehmet Demir', 22, { tenure: 4 }), person('b', 'Burak Çelik', 25, { tenure: 0 }), person('c', 'Can Yıldız', 28, { tenure: 12 })]
    const pf = office(3, young)
    const status = incentiveStatus(pf, MONTH)
    const [youth] = personSupports(young[0], MONTH, status)
    expect(youth).toMatchObject({ id: 'youth', label: 'Genç desteği', monthsLeft: 8, endsMonth: MONTH + 7 })
    expect(youth.amount).toBeGreaterThan(0)
    expect(personSupports(young[2], MONTH, status)).toEqual([])
    const graduate = person('d', 'Emre Aydın', 35, { tenure: 3, iskur: true })
    const withGraduate = incentiveStatus(office(3, [...young, graduate]), MONTH)
    expect(personSupports(graduate, MONTH, withGraduate).map((s) => [s.id, s.monthsLeft])).toContainEqual(['iskur', 9])
  })

  it('reads the status\' per-person lines, so the minimum wage grant shows beside the premium support', () => {
    const team = [person('a', 'Mehmet Demir', 22, { tenure: 4, level: 1 }), person('b', 'Burak Çelik', 40), person('c', 'Can Yıldız', 40)]
    const status = incentiveStatus(office(3, team), MONTH)
    expect(personSupports(team[0], MONTH, status).map((s) => s.id).sort()).toEqual(status.supports.filter((s) => s.employeeId === 'a').map((s) => s.id).sort())
    expect(personSupports(team[0], MONTH, status).some((s) => s.id === 'minWage' && s.endsMonth === null && s.monthsLeft === null)).toBe(true)
    expect(personSupports(team[1], MONTH, status)).toEqual([])
  })

  it('the shared prerequisites are the conditions the rows leave out', () => {
    const status = incentiveStatus(office(2, [person('a', 'Mehmet Demir', 30)]), MONTH)
    expect(status.shared.map((c) => c.id)).toEqual([...PREREQUISITE_CONDITIONS])
  })
})
