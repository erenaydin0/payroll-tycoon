/**
 * Price labels never lie: in a year-5 game every purchase the reducer accepts charges exactly the amount of the
 * price function the screens show, and that amount is no longer the first-year catalogue price.
 */
import { describe, expect, it } from 'vitest'
import { PROBLEMS, managerCandidatesFor, newBranch, type ProblemId } from './branch'
import { MODULE_IDS, devCandidatesFor } from './dev'
import { grossSalary } from './economy'
import { createInitialState, gameReducer, type GameAction, type GameState } from './game'
import { priceIndex, yearOf } from './inflation'
import { LATE_ITEMS, inSeason } from './lateGame'
import { CLIENT_CATALOG, closeMonth, createPortfolio, newClient, type Employee, type Portfolio } from './portfolio'
import { FOUNDER_ID } from './portfolio/board'
import {
  branchPrice, branchProblemPrice, buildingCashPrice, completeGearPrice, computerPrice, decorPrice, employeeCoursePrice, founderCoursePrice,
  happyHourPrice, hirePrice, latePrice, modulePrice, movePrice, perkPrice, piecePrice, programPrice, teaPrice,
} from './prices'
import { COMPUTERS, DECOR, PERKS, PIECES, missingGear } from './shop'
import { atPrices } from './testing/atPrices'
import { CERT_IDS, DOC_IDS, certPrice, docPrice } from './portfolio/spendingRules'
import { opportunityCard } from './opportunity'
import { readvertisePrice } from './portfolio/recruiting'

const SEED = 7
const MONTH = 51 // March of year 5
const RICH = 1_000_000_000_000

const person = (id: string, name: string): Employee => ({
  id, name, archetype: 'steady', born: -300, capacity: 180, salary: grossSalary(3), tenure: 20, trainings: 0, trait: 'steady', morale: 70, level: 3,
  gear: { computer: 'none', pieces: {} },
})

/** A rich year-5 office on the given floor, in the first week of the month. */
function office(level: 2 | 3 | 4 | 5, over: Partial<Portfolio> = {}): GameState {
  const start = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  const base = createPortfolio(SEED, MONTH - 1, 0)
  const report = { ...closeMonth(base, MONTH - 1, 0).report, month: MONTH - 1 }
  const pf = atPrices({ ...base, level, reputation: 100, tekir: true, employees: [person('e1', 'Ayşe Koç'), person('e2', 'Can Er')], history: [report], week: 1, ...over }, MONTH)
  return { ...start, phase: 'week', month: MONTH, cash: RICH, monthStartingCash: RICH, portfolio: pf }
}

function charged(state: GameState, action: GameAction): number {
  const next = gameReducer(state, action)
  expect(next.feedback?.kind, `${action.type}: ${next.feedback?.message}`).toBe('success')
  return state.cash - next.cash
}

describe('price list', () => {
  it('is a year-5 game: prices are well above first-year prices', () => {
    expect(yearOf(MONTH)).toBe(5)
    expect(priceIndex(SEED, MONTH)).toBeGreaterThan(15_000)
  })

  it('every purchase charges exactly what its price function shows', () => {
    const pf = office(5).portfolio!
    const cases: [string, GameState, GameAction, number][] = []
    const add = (state: GameState, action: GameAction, price: number) => cases.push([action.type, state, action, price])

    // Enough big clients for the fifth floor's workload term.
    const big = CLIENT_CATALOG.filter((entry) => entry.minLevel === 5).map((entry) => newClient(entry, MONTH - 3, false, priceIndex(SEED, MONTH)))
    add(office(4, { koksal: true, clients: big }), { type: 'UPGRADE_OFFICE' }, movePrice(pf, MONTH, 5))
    add(office(4), { type: 'BUY_PERK', perkId: 'sales' }, perkPrice(pf, MONTH, 'sales'))
    for (const financing of ['loan', 'cash'] as const) add(office(4), { type: 'BUY_BUILDING', financing }, buildingCashPrice(pf, MONTH, 4, financing))
    for (const piece of Object.keys(PIECES) as (keyof typeof PIECES)[]) add(office(3), { type: 'BUY_PIECE', person: 'e1', piece }, piecePrice(pf, MONTH, piece))
    for (const computer of ['used', 'new'] as const) add(office(3), { type: 'BUY_COMPUTER', person: 'e1', computer }, computerPrice(pf, MONTH, computer))
    const team = office(3)
    const all = [FOUNDER_ID, 'e1', 'e2'].flatMap((id) => missingGear(id === FOUNDER_ID ? { computer: 'new', pieces: {} } : team.portfolio!.employees.find((e) => e.id === id)!.gear, MONTH))
    add(team, { type: 'COMPLETE_GEAR' }, completeGearPrice(pf, MONTH, all))
    add(office(3), { type: 'COMPLETE_GEAR', person: 'e1' }, completeGearPrice(pf, MONTH, missingGear(team.portfolio!.employees[0].gear, MONTH)))
    for (const id of Object.keys(DECOR) as (keyof typeof DECOR)[]) add(office(3), { type: 'BUY_DECOR', decorId: id }, decorPrice(pf, MONTH, id))
    for (const item of LATE_ITEMS.filter((entry) => !entry.rival && inSeason(entry, MONTH))) add(office(5), { type: 'BUY_LATE', itemId: item.id }, latePrice(pf, MONTH, item))
    const hiring = office(3)
    for (const computer of ['used', 'new'] as const) {
      add(hiring, { type: 'HIRE_EMPLOYEE', candidateId: hiring.portfolio!.candidates[0].id, computer }, hirePrice(pf, MONTH, computer))
      add(hiring, { type: 'HIRE_BULK', level: 2, count: 3, computer }, hirePrice(pf, MONTH, computer, 3))
    }
    add(office(3), { type: 'TRAIN', target: 'founder', course: 'law' }, founderCoursePrice(pf, MONTH))
    add(office(3), { type: 'TRAIN', target: 'e1', course: 'law' }, employeeCoursePrice(office(3).portfolio!.employees[0]))
    for (const level of [1, 2]) add(office(3), { type: 'SET_TEA', level }, teaPrice(pf, MONTH, level))
    add(office(3), { type: 'HAPPY_HOUR' }, happyHourPrice(pf, MONTH))
    add(office(3), { type: 'READVERTISE' }, readvertisePrice(office(3).portfolio!, MONTH))

    const dev = devCandidatesFor(SEED, MONTH, [])[0]
    const devTeam = { team: [{ id: dev.id, name: dev.name, level: dev.level, tenure: 3 }] }
    add(office(5, { dev: { ...office(5).portfolio!.dev, ...devTeam } }), { type: 'START_PROGRAM' }, programPrice(pf, MONTH))
    const done = { ...office(5).portfolio!.dev, ...devTeam, started: true, points: 1_000_000 }
    for (const id of MODULE_IDS) add(office(5, { dev: done }), { type: 'START_MODULE', moduleId: id }, modulePrice(pf, MONTH, id))
    const manager = managerCandidatesFor(SEED, MONTH)[0]
    add(office(5), { type: 'OPEN_BRANCH', cityId: 'izmir', candidateId: manager.id }, branchPrice(pf, MONTH))
    for (const problem of Object.keys(PROBLEMS) as ProblemId[]) add(office(5, { branch: { ...newBranch('izmir', manager, MONTH - 5), problem } }), { type: 'FIX_BRANCH' }, branchProblemPrice(pf, MONTH, problem))

    // E5: certificates and documents; the opportunity card charges the price on its "take" button.
    const index = priceIndex(SEED, MONTH)
    for (const cert of CERT_IDS) add(office(3), { type: 'BUY_CERTIFICATE', employeeId: 'e1', cert }, certPrice(cert, index))
    for (const doc of DOC_IDS) add(office(5), { type: 'BUY_DOCUMENT', doc }, docPrice(doc, 5, index))
    const card = opportunityCard(office(3).portfolio!, 56, 1)!
    add(office(3, { event: card }), { type: 'RESOLVE_EVENT', choice: 'a' }, card.amount)

    for (const [type, state, action, price] of cases) expect(charged(state, action), type).toBe(price)
    // Every action that charges the cash is walked here.
    expect(new Set(cases.map(([type]) => type))).toEqual(new Set(CHARGING_ACTIONS))
  })

  it('labels are not first-year prices any more', () => {
    const pf = office(5).portfolio!
    expect(computerPrice(pf, MONTH, 'new')).toBeGreaterThan(COMPUTERS.new.cost)
    expect(perkPrice(pf, MONTH, 'sales')).toBeGreaterThan(PERKS.sales.cost)
  })
})

/** Action types whose handler takes money: found in the reducer's sources so a new purchase cannot skip this test. */
const sources = import.meta.glob('./game/*Actions.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const CHARGING_ACTIONS = Object.values(sources).flatMap((source) => {
  const found: string[] = []
  let pending: string[] = [] // case labels that fall through to the next one
  for (const block of source.split(/\n\s*case '/).slice(1)) {
    const label = block.slice(0, block.indexOf("'"))
    const body = block.slice(block.indexOf(':') + 1)
    if (body.trim() === '') { pending.push(label); continue }
    if (/charge\(state|movePrice\(/.test(body)) found.push(...pending, label)
    pending = []
  }
  return found
})
