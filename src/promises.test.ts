import { KOKSAL } from './portfolio/castRules'
import { FOUNDER_DRAW, LEVEL_CAPACITY, LICENCE, OFFICES, PROGRAM_MULTIPLIER, grossSalary } from './economy'
/**
 * Promise tests: every number the player reads in a tip, card or note must be what the rules really do.
 * The texts are built from the constants below; these checks make sure the constants drive the game the
 * way the texts say. When a rule changes, the failing test names the text that would now be a lie.
 */
import { describe, expect, it } from 'vitest'
import { goalReward, goalRewardFor } from './events'
import { inflationPercent, priceIndex, priced, risePercent } from './inflation'
import { createInitialState, gameReducer, type GameAction, type GameState } from './game'
import {
  BUSY_LOAD_PERCENT, KOKSAL_SALARY,
  JUNIOR_GROWTH, JUNIOR_GROWTH_MONTHS, LOYALTY_DRIFT, LOYALTY_ON_TIME,
  TEKIR_SALARY, capacityOf, closeMonth, createPortfolio, efficiencyPercent, employeeCapacity,
  employeeErrorRate, licenceTotal, loadBand, nextEmployees, officeCosts, salaryTotal, startMonth, teamErrorRate,
  upgradeStatus, type Employee, type OfficeLevel, type Portfolio,
} from './portfolio'
import { AMBITIOUS_DRIFT, CHEERFUL_LIFT, MORALE_TRAINING_GAIN, TRAITS, TRAIT_IDS, moraleShift } from './crew'
import { SOFTWARE_ERROR, offerCountFor, type PersonGear } from './shop'
import { BRANCH_LOSS_HEALTH, CITIES, PROBLEM_HEALTH_LOSS, advanceBranch, type Branch } from './branch'
import { LATE_ITEMS, lateItem } from './lateGame'
import { latePrice } from './prices'
import { RIVAL_ATTACK_THRESHOLD, RIVAL_LOSS, RIVAL_STEP, marketPressure, rivalLoss } from './rivals'
import { MILESTONES as ACHIEVEMENTS, ACH_BIG_FEE, ACH_CASH, ACH_CLIENTS, ACH_FULL_SETS_ALL_MIN, ACH_FULL_SETS_FEW, ACH_REPUTATION, type MilestoneContext as AchievementContext } from './goals/milestones'
import { calendarRisk } from './calendar'
import { riskyMonthNames } from './yearReview'
import { EXAMPLE_CLIENT } from './coach'
import { coachTip } from './coachTexts'
import { catalogEntry, newClient, workloadFor } from './portfolio'
import { sbText } from './format'

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)
/** Morale 60 works at exactly 100% and adds no error points, so the numbers below are the plain rule. */
const person = (id: string, over: Partial<Employee> = {}): Employee => ({ id, name: `Kişi ${id}`, archetype: 'steady', born: -300, capacity: LEVEL_CAPACITY[1], salary: grossSalary(2), tenure: 6, trainings: 0, trait: 'steady', morale: 60, level: 2, gear: { computer: 'new' as const, pieces: {} }, ...over })
const office = (level: OfficeLevel, over: Partial<Portfolio> = {}): Portfolio => ({ ...createPortfolio(7, 6, 0), level, ...over })

describe('team', () => {
  it(`Köksal Bey: bütün ekipte kapasite +%${KOKSAL.capacityPercent}, hata payı −${KOKSAL.error}, aylık maaş`, () => {
    const without = office(4, { employees: [person('a')] })
    const withHim = { ...without, koksal: true }
    const lifted = capacityOf(without) * (100 + KOKSAL.capacityPercent) / 100
    expect(capacityOf(withHim)).toBeGreaterThanOrEqual(Math.floor(lifted) - 1)
    expect(capacityOf(withHim)).toBeLessThanOrEqual(Math.ceil(lifted) + 1)
    // The lift is error-free capacity, so it also thins the team average; the promised −N is on top of that.
    expect(teamErrorRate(without) - teamErrorRate(withHim)).toBeGreaterThanOrEqual(KOKSAL.error)
    expect(salaryTotal(withHim) - salaryTotal(without)).toBe(KOKSAL_SALARY)
  })

  it('Tekir Abi is paid with the salaries', () => {
    const pf = office(2)
    expect(salaryTotal({ ...pf, tekir: true }) - salaryTotal(pf)).toBe(TEKIR_SALARY)
  })

  it(`traits: the capacity and error numbers in each blurb are what the person gets`, () => {
    const pf = office(2, {})
    const plain = person('a', { trait: 'steady' })
    for (const id of TRAIT_IDS) {
      const someone = person('a', { trait: id })
      expect(employeeCapacity({ ...pf, employees: [someone] }, someone) - employeeCapacity({ ...pf, employees: [plain] }, plain)).toBe(TRAITS[id].capacity)
      expect(employeeErrorRate(someone, false) - employeeErrorRate(plain, false)).toBe(TRAITS[id].error)
      const sign = (n: number) => `${n < 0 ? '−' : '+'}${Math.abs(n)}`
      if (TRAITS[id].capacity !== 0) expect(TRAITS[id].blurb).toContain(`apasite ${sign(TRAITS[id].capacity)}`)
      if (TRAITS[id].error !== 0) expect(TRAITS[id].blurb).toContain(`ata payı ${sign(TRAITS[id].error)}`)
    }
  })

  it('"Sakin: moral kayıpları yarıya iner"', () => {
    expect(moraleShift('steady', -6)).toBe(-3)
    expect(moraleShift('fast', -6)).toBe(-6)
  })

  it(`"Hırslı: aylık −${AMBITIOUS_DRIFT}" and "Neşeli: ekibe her ay +${CHEERFUL_LIFT} moral"`, () => {
    const pf = office(2, {})
    const calm = nextEmployees({ ...pf, employees: [person('a', { trait: 'meticulous' }), person('b', { trait: 'meticulous' })] }, false, 80)
    const ambitious = nextEmployees({ ...pf, employees: [person('a', { trait: 'ambitious' }), person('b', { trait: 'meticulous' })] }, false, 80)
    const cheerful = nextEmployees({ ...pf, employees: [person('a', { trait: 'cheerful' }), person('b', { trait: 'meticulous' })] }, false, 80)
    expect(ambitious[0].morale - calm[0].morale).toBe(-AMBITIOUS_DRIFT)
    expect(cheerful[1].morale - calm[1].morale).toBe(CHEERFUL_LIFT)
  })

  it(`"Hırslı: kurs sever (moral +${2 * MORALE_TRAINING_GAIN})"`, () => {
    const s = run(createInitialState(), { type: 'ACCEPT_CLIENT' })
    const base: GameState = { ...s, cash: s.cash + 20_000_000, monthStartingCash: s.monthStartingCash + 20_000_000, portfolio: { ...office(2), employees: [person('e1', { trait: 'ambitious' })] } }
    const after = run(base, { type: 'TRAIN', target: 'e1' })
    expect(after.portfolio!.employees[0].morale - 60).toBe(2 * MORALE_TRAINING_GAIN)
  })

  it(`"Yeni mezun: ${JUNIOR_GROWTH_MONTHS.join('. ve ')}. ayda +${JUNIOR_GROWTH} kapasite"`, () => {
    for (let tenure = 0; tenure < 6; tenure += 1) {
      const junior = person('a', { archetype: 'junior', capacity: LEVEL_CAPACITY[0], tenure })
      const next = startMonth({ ...office(2, {}), employees: [junior] }, 7, 0).portfolio.employees[0]
      expect(next.capacity - junior.capacity).toBe(JUNIOR_GROWTH_MONTHS.includes(tenure + 1) ? JUNIOR_GROWTH : 0)
    }
  })
})

describe('money and moving', () => {
  it(`"kurucu gideri ${FOUNDER_DRAW[1] / 100} TL’den başlar; fiyatlar her Ocak yıllık enflasyon kadar artar"`, () => {
    const seed = 11
    expect(officeCosts(1, priceIndex(seed, 2)).founder).toBe(FOUNDER_DRAW[1])
    expect(officeCosts(1, priceIndex(seed, 12)).founder).toBe(FOUNDER_DRAW[1])
    expect(officeCosts(1, priceIndex(seed, 13)).founder).toBe(priced(FOUNDER_DRAW[1], priceIndex(seed, 13)))
    expect(risePercent(FOUNDER_DRAW[1], officeCosts(1, priceIndex(seed, 13)).founder)).toBe(inflationPercent(seed, 1))
  })

  it('monthly goals keep the reward quoted when they are set on a higher floor', () => {
    const pf = startMonth(office(4), 7, 0).portfolio
    for (const goal of pf.goals) expect(goalReward(goal)).toBe(goalRewardFor(4, goal.id))
    const report = closeMonth({ ...pf, level: 5, clients: pf.clients.map((client) => ({ ...client, remaining: 0 })) }, 7, 0).report
    expect(report.goalBonus).toBe(report.goals.filter((goal) => goal.met).reduce((sum, goal) => sum + goalRewardFor(4, goal.id), 0))
  })

  it('the move cards use the stated client count or workload, cash and reputation', () => {
    for (const target of [2, 3, 4, 5] as const) {
      const { terms } = OFFICES[target]
      const firm = newClient(catalogEntry(terms.clients ? 'mavi-firin' : 'kos-holding')!)
      const history = [closeMonth({ ...office(1), clients: [{ ...newClient(catalogEntry('mavi-firin')!), remaining: 0 }], riskBoost: -100 }, 6, 0).report]
      const ready = office((target - 1) as OfficeLevel, { history, reputation: terms.reputation, clients: Array(terms.clients ?? 1).fill(firm) })
      expect(upgradeStatus(ready, terms.cash).ready).toBe(true)
      expect(upgradeStatus({ ...ready, clients: [] }, terms.cash).ready).toBe(false)
      expect(upgradeStatus(ready, terms.cash - 1).ready).toBe(false)
      if (terms.reputation > 0) expect(upgradeStatus({ ...ready, reputation: terms.reputation - 1 }, terms.cash).ready).toBe(false)
    }
  })

  it('the first tip’s bakery example is the real workload', () => {
    const s = run(createInitialState(), { type: 'ACCEPT_CLIENT' })
    const state: GameState = { ...s, month: 2, phase: 'week', portfolio: { ...s.portfolio!, week: 1 } }
    const tip = coachTip('coach-job', state)
    const bakery = catalogEntry(EXAMPLE_CLIENT)!
    expect(bakery.sector).toBe('Fırın')
    expect(tip.text).toContain(`${bakery.payrolls} bordrosu ${sbText(workloadFor(bakery, bakery.payrolls))}`)
  })
})

describe('load, risk and the calendar', () => {
  it(`"Doluluk %${BUSY_LOAD_PERCENT}'i aşınca" the team is full: slower work, more errors`, () => {
    expect(loadBand(BUSY_LOAD_PERCENT - 1)).toBe('ok')
    expect(loadBand(BUSY_LOAD_PERCENT)).toBe('tight')
    expect(efficiencyPercent(BUSY_LOAD_PERCENT)).toBe(100)
    expect(efficiencyPercent(BUSY_LOAD_PERCENT + 3)).toBeLessThan(100)
    const pf = office(2, { employees: [person('a')] })
    const loadOf = (n: number) => ({ ...pf, clients: Array.from({ length: n }, () => pf.clients[0]) })
    const cap = capacityOf(pf)
    const per = workloadFor(catalogEntry(pf.clients[0].id)!, pf.clients[0].payrolls)
    const calmClients = Math.floor((cap * (BUSY_LOAD_PERCENT - 10)) / 100 / per)
    const busyClients = Math.ceil((cap * BUSY_LOAD_PERCENT) / 100 / per)
    expect(teamErrorRate(loadOf(busyClients))).toBeGreaterThan(teamErrorRate(loadOf(calmClients)))
  })

  it(`busy months (${riskyMonthNames()}) add error risk, the others do not`, () => {
    const named = riskyMonthNames().split(', ')
    expect(named).toEqual(['Ocak', 'Temmuz', 'Aralık'])
    for (let m = 1; m <= 12; m += 1) expect(calendarRisk(m) > 0).toBe([1, 7, 12].includes(m))
    expect(startMonth(office(2), 13, 0).portfolio.riskBoost).toBe(calendarRisk(13))
  })
})

describe('clients, rival and offers', () => {
  const settled = (pf: Portfolio) => ({ ...pf, riskBoost: -100, clients: pf.clients.map((c) => ({ ...c, remaining: 0, late: false, loyalty: 50 })) })

  it(`an on-time month without errors adds +${LOYALTY_ON_TIME - LOYALTY_DRIFT} satisfaction`, () => {
    const close = closeMonth(settled(office(4)), 6, 0)
    expect(close.report.lines[0].penalty).toBe(0)
    expect(close.survivors[0].loyalty - 50).toBe(LOYALTY_ON_TIME - LOYALTY_DRIFT)
  })

  it(`"Rakip baskısı ay sonunda müşteri memnuniyetini ${RIVAL_LOSS} puan düşürüyor" (from %${RIVAL_STEP} to %${RIVAL_ATTACK_THRESHOLD})`, () => {
    for (const rival of [RIVAL_STEP - 1, RIVAL_STEP, RIVAL_ATTACK_THRESHOLD, RIVAL_ATTACK_THRESHOLD + 1]) {
      const pf = settled(office(4))
      const late = { ...pf.late, rival, firms: undefined }
      const close = closeMonth({ ...pf, late }, 6, 0)
      const expected = rival >= RIVAL_STEP && rival <= RIVAL_ATTACK_THRESHOLD ? RIVAL_LOSS : 0
      expect(rivalLoss(late)).toBe(expected)
      expect(50 + LOYALTY_ON_TIME - LOYALTY_DRIFT - close.survivors[0].loyalty).toBe(expected)
    }
  })

  it('"Satış köşesi: her ay bir müşteri teklifi daha" and "modern ofiste her ay bir teklif daha"', () => {
    for (const roll of [0, 0.5, 0.99]) {
      expect(offerCountFor(50, ['sales'], 3, roll) - offerCountFor(50, [], 3, roll)).toBe(1)
      expect(offerCountFor(50, [], 3, roll) - offerCountFor(50, [], 2, roll)).toBe(1)
    }
  })

  it(`"Basit Bordro Programı: kapasite ×${PROGRAM_MULTIPLIER} ve hata payı −${SOFTWARE_ERROR}"`, () => {
    const pf = office(2, { employees: [person('a')] })
    const subscribed = { ...pf, program: true }
    expect(capacityOf(subscribed)).toBe(Math.floor(capacityOf(pf) * PROGRAM_MULTIPLIER))
    expect(teamErrorRate(pf) - teamErrorRate(subscribed)).toBe(SOFTWARE_ERROR)
    expect(licenceTotal(subscribed) - licenceTotal(pf)).toBe(2 * LICENCE.program)
  })

  it('late-game items do what their card lists (moral, itibar, memnuniyet, rakip baskısı)', () => {
    const s = run(createInitialState(), { type: 'ACCEPT_CLIENT' })
    for (const item of LATE_ITEMS) {
      const month = item.month ?? 6
      const pf = { ...office(5, { employees: [person('a', { morale: 50 })] }), late: { last: {}, rival: 60 } }
      const price = latePrice(pf, month, item)
      const state: GameState = { ...s, month, cash: s.cash + price, monthStartingCash: s.monthStartingCash + price, portfolio: { ...pf, week: 1 } }
      const after = run(state, { type: 'BUY_LATE', itemId: item.id }).portfolio!
      expect(after.oneOff - pf.oneOff, item.id).toBe(price)
      if (item.share === undefined) expect(price).toBe(item.cost)
      if (item.morale) expect(after.employees[0].morale - 50).toBe(item.morale)
      if (item.reputation) expect(after.reputation - pf.reputation).toBe(item.reputation)
      if (item.loyalty) expect(after.clients[0].loyalty - pf.clients[0].loyalty).toBe(item.loyalty)
      if (item.rival) expect(marketPressure(pf.late) - marketPressure(after.late)).toBe(item.rival)
      if (item.courses) expect(after.employees[0].trainings).toBe(1)
    }
    expect(lateItem('campaign')!.rival).toBe(RIVAL_STEP)
  })
})

describe('branches', () => {
  const branch = (over: Partial<Branch> = {}): Branch => ({ city: Object.keys(CITIES)[0] as Branch['city'], manager: { id: 'm', name: 'Müdür', level: 2, tenure: 0 }, clients: 5, health: 60, problem: null, opened: 1, ...over })

  it(`"kalite ${BRANCH_LOSS_HEALTH} puanın altındaysa şube her ay bir müşteri kaybeder"`, () => {
    expect(advanceBranch(branch({ health: BRANCH_LOSS_HEALTH - 1 }), 3, 9).clients).toBe(4)
    expect(advanceBranch(branch({ health: BRANCH_LOSS_HEALTH }), 3, 9).clients).toBeGreaterThanOrEqual(5)
  })

  it(`"çözülmezse her ay kalite ${PROBLEM_HEALTH_LOSS} puan düşer"`, () => {
    const calm = advanceBranch(branch(), 3, 9)
    const troubled = advanceBranch(branch({ problem: 'audit' }), 3, 9)
    expect(calm.health - troubled.health).toBe(PROBLEM_HEALTH_LOSS)
  })
})

describe('company milestones', () => {
  const ctx = (over: Partial<AchievementContext>, pf: Portfolio = office(2)): AchievementContext => {
    const report = closeMonth(pf, 6, 0).report
    return { portfolio: pf, report, history: [report], cash: 0, reputation: 0, ...over }
  }
  const earned = (id: string, c: AchievementContext) => ACHIEVEMENTS.find((a) => a.id === id)!.earned(c)

  it('the thresholds in the texts are the thresholds that count', () => {
    expect(earned('cash50', ctx({ cash: ACH_CASH }))).toBe(true)
    expect(earned('cash50', ctx({ cash: ACH_CASH - 1 }))).toBe(false)
    expect(earned('trusted', ctx({ reputation: ACH_REPUTATION }))).toBe(true)
    expect(earned('trusted', ctx({ reputation: ACH_REPUTATION - 1 }))).toBe(false)
    const pf = office(2)
    const many = (n: number) => ({ ...pf, clients: Array.from({ length: n }, () => pf.clients[0]) })
    expect(earned('family', ctx({}, many(ACH_CLIENTS)))).toBe(true)
    expect(earned('family', ctx({}, many(ACH_CLIENTS - 1)))).toBe(false)
    expect(ACHIEVEMENTS.find((a) => a.id === 'bigfish')!.text).toContain(`${ACH_BIG_FEE / 100_000}.000 TL`)
  })

  it('the "Tam donanım" series counts people with a full, unworn set (founder included)', () => {
    const pf = office(2)
    const month = 6
    const full: PersonGear = { computer: 'new', computerMonth: month, pieces: { keyboard: month, monitor: month, headset: month, chair: month, standing: month } }
    const bare: PersonGear = { computer: 'new', pieces: {} }
    const team = (founder: PersonGear, employees: PersonGear[]) => ({ ...pf, founderGear: founder, employees: employees.map((gear, i) => ({ id: `e${i}`, name: `Kişi ${i}`, archetype: 'steady', born: -300, capacity: LEVEL_CAPACITY[1], salary: grossSalary(2), tenure: 0, trainings: 0, trait: 'steady', morale: 60, level: 2, gear }) as Employee) })
    const ids = ['fullset1', 'fullset5', 'fullsetall']
    const got = (p: Portfolio, over: Partial<AchievementContext> = {}) => ids.filter((id) => earned(id, ctx(over, p)))
    expect(got(team(bare, []))).toEqual([])
    expect(got(team(full, []))).toEqual(['fullset1']) // alone: not "everyone" (needs a team)
    expect(got(team(bare, [full, bare]))).toEqual(['fullset1'])
    expect(got(team(full, [full, bare]))).toEqual(['fullset1'])
    expect(got(team(full, [full, full]))).toEqual(['fullset1', 'fullsetall'])
    expect(ACH_FULL_SETS_ALL_MIN).toBe(3)
    expect(got(team(full, Array(ACH_FULL_SETS_FEW - 1).fill(full)))).toEqual(['fullset1', 'fullset5', 'fullsetall'])
    expect(got(team(bare, Array(ACH_FULL_SETS_FEW).fill(full)))).toEqual(['fullset1', 'fullset5'])
    // A worn piece (36 months on) breaks the set.
    const worn = { ...full, pieces: { ...full.pieces, chair: month - 36 } }
    expect(got(team(worn, []))).toEqual([])
  })
})
