/** E1 part 4: the named cast (Tekir Abi with Kaşe, Köksal Bey's deputy rule, Nermin Hanım, Cem, Elif, Derya Hanım). */
import { beforeAll, describe, expect, it } from 'vitest'
import { corporateTax, CORPORATE_TAX_PERCENT } from './economy'
import { resolveEvent } from './eventRules'
import { koksalChoice } from './defaultChoices'
import { gameReducer, validateGameState, type GameState } from './game'
import { accountReducer, initAccount } from './account/accountReducer'
import './account/paidPeople' // installs the BUY_PEOPLE buyer, as the hiring screens do
import { ACHIEVEMENT_SERIES } from './account/achievements'
import { goalFacts } from './account/facts'
import { emptyWallet, type Wallet } from './account/wallet'
import { priceIndex } from './inflation'
import { hireSlots, monthCosts, payrollHeadcount, salaryTotal, validatePortfolio, type Portfolio } from './portfolio'
import { cardOf } from './portfolio/card'
import { castView } from './portfolio/castRows'
import { peopleFacts } from './portfolio/castView'
import { FAIR, PEOPLE_KASE, PITY, extraCandidates } from './portfolio/recruiting'
import { NERMIN, STAFF, advisorFee, isValidStaff } from './portfolio/staff'
import { startMonth } from './portfolio/month'
import { playMonth, policies, resolveAgenda, startGame } from './balanceBot'

let floor2: GameState
let floor4: GameState
beforeAll(() => {
  let s = startGame(5)
  for (let m = 0; m < 140 && s.portfolio!.level < 4; m += 1) {
    s = playMonth(s, policies.managed)
    if (s.portfolio!.level === 2 && !floor2) floor2 = resolveAgenda(s)
  }
  floor4 = resolveAgenda(s)
}, 90_000)

const withPf = (s: GameState, over: Partial<Portfolio>): GameState => ({ ...s, portfolio: { ...s.portfolio!, ...over } })
const room = (s: GameState, seats = 1): GameState => {
  const pf = s.portfolio!
  const drop = Math.max(0, seats - hireSlots(pf))
  return drop > 0 ? withPf(s, { employees: pf.employees.slice(0, pf.employees.length - drop) }) : s
}
const funded = (balance: number): Wallet => ({ ...emptyWallet(), balance, earned: balance })

describe('hiring the named staff', () => {
  it('each opens on its floor, takes a seat when it should and is paid from the payroll or as a fee', () => {
    const s = room(floor4, 3)
    const pf = s.portfolio!
    let next = s
    for (const id of ['nermin', 'cem', 'elif', 'derya'] as const) {
      next = gameReducer(next, { type: 'HIRE_STAFF', staff: id })
      expect(next.feedback?.code, id).toBe('STAFF_HIRED')
    }
    const staffed = next.portfolio!
    expect(staffed.staff).toEqual(['nermin', 'cem', 'elif', 'derya'])
    expect(payrollHeadcount(staffed)).toBe(payrollHeadcount(pf) + 3)
    const index = priceIndex(pf.seed, s.month)
    expect(salaryTotal(staffed, index)).toBeGreaterThan(salaryTotal(pf, index))
    const advised = { ...pf, staff: ['nermin' as const] }
    expect(monthCosts(advised, s.month).licences - monthCosts(pf, s.month).licences).toBe(advisorFee(advised, index))
    expect(validateGameState(next).ok).toBe(true)
    expect(gameReducer(next, { type: 'HIRE_STAFF', staff: 'cem' }).feedback?.code).toBe('STAFF_HIRED')
    const gone = gameReducer(next, { type: 'DISMISS_STAFF', staff: 'cem' })
    expect(gone.portfolio!.staff).toEqual(['nermin', 'elif', 'derya'])
  })

  it('refuses below the floor, without a desk, twice, and unknown people', () => {
    expect(gameReducer(floor2, { type: 'HIRE_STAFF', staff: 'cem' }).feedback?.code).toBe('LEVEL_REQUIRED')
    expect(gameReducer(floor2, { type: 'HIRE_STAFF', staff: 'nermin' }).feedback?.code).toBe('STAFF_HIRED')
    const full = withPf(floor4, { employees: [...floor4.portfolio!.employees, ...Array.from({ length: hireSlots(floor4.portfolio!) }, (_, i) => ({ ...floor4.portfolio!.employees[0], id: `z${i}`, name: `Z ${i}` }))] })
    expect(gameReducer(full, { type: 'HIRE_STAFF', staff: 'derya' }).feedback?.code).toBe('TEAM_FULL')
    expect(gameReducer(full, { type: 'HIRE_STAFF', staff: 'nermin' }).feedback?.code).toBe('STAFF_HIRED') // no seat
    expect(gameReducer(floor4, { type: 'HIRE_STAFF', staff: 'nobody' as never }).feedback?.code).toBe('UNKNOWN_STAFF')
    expect(gameReducer(floor4, { type: 'DISMISS_STAFF', staff: 'cem' }).feedback?.code).toBe('UNKNOWN_STAFF')
  })

  it('the validator keeps the list ordered, unique and on its floors', () => {
    expect(isValidStaff(['nermin', 'cem'], 3)).toBe(true)
    expect(isValidStaff(['cem', 'nermin'], 3)).toBe(false)
    expect(isValidStaff(['cem', 'cem'], 3)).toBe(false)
    expect(isValidStaff(['derya'], 3)).toBe(false)
    expect(isValidStaff([], 3)).toBe(false)
    expect(validatePortfolio({ ...floor2.portfolio!, staff: ['cem'] }, floor2.month).ok).toBe(false)
  })
})

describe('what they do', () => {
  it('Nermin Hanım: corporate tax at her rate', () => {
    expect(corporateTax(3, 1_000_000)).toBe(1_000_000 * CORPORATE_TAX_PERCENT / 100)
    expect(corporateTax(3, 1_000_000, NERMIN.taxPercent)).toBe(1_000_000 * NERMIN.taxPercent / 100)
  })

  it('Cem: an outage costs half', () => {
    const pf = { ...floor4.portfolio!, event: { id: 'outage' as const, clientId: null, employeeId: null, amount: 100_000 } }
    expect(resolveEvent(pf, 'a', 50)!.money).toBe(-100_000)
    expect(resolveEvent({ ...pf, staff: ['cem'] }, 'a', 50)!.money).toBe(-50_000)
  })

  it('Elif: a client visit brings more reputation', () => {
    const client = floor4.portfolio!.clients[0]
    const pf = { ...floor4.portfolio!, reputation: 40, event: { id: 'visit' as const, clientId: client.id, employeeId: null, amount: 0 } }
    const plain = resolveEvent(pf, 'b', 50)!.portfolio.reputation
    expect(resolveEvent({ ...pf, staff: ['elif'] }, 'b', 50)!.portfolio.reputation).toBe(plain + 1)
  })

  it('Derya Hanım: one more candidate and a hidden trait shown each month', () => {
    const pf = { ...floor4.portfolio!, staff: ['derya' as const] }
    const plain = startMonth(floor4.portfolio!, floor4.month + 1, floor4.cash).portfolio
    const helped = startMonth(pf, floor4.month + 1, floor4.cash).portfolio
    expect(helped.candidates.length).toBe(plain.candidates.length + 1)
    expect(helped.candidates.some((c) => c.id.startsWith('d'))).toBe(true)
    const hidden = helped.candidates.filter((c) => cardOf(c).hidden)
    if (hidden.length > 0) expect(hidden.some((c) => cardOf(c).revealed)).toBe(true)
    expect(validatePortfolio(helped, floor4.month + 1).ok).toBe(true)
  })

  it('Derya Hanım: the career fair adds candidates and moves pity, once a month, for Kaşe', () => {
    const s = withPf(room(floor4), { staff: ['derya'] })
    expect(gameReducer(s, { type: 'CAREER_FAIR', kase: 0 }).feedback?.code).toBe('NOT_PAID')
    const fair = gameReducer(s, { type: 'CAREER_FAIR', kase: PEOPLE_KASE.fair })
    expect(fair.feedback?.code).toBe('CAREER_FAIR')
    expect(extraCandidates(fair.portfolio!).length - extraCandidates(s.portfolio!).length).toBe(FAIR.candidates)
    expect(fair.portfolio!.pity!.rare).toBe(Math.min(PITY.rare - 1, FAIR.pity))
    expect(validateGameState(fair).ok).toBe(true)
    expect(gameReducer(fair, { type: 'CAREER_FAIR', kase: PEOPLE_KASE.fair }).feedback?.code).toBe('FAIR_DONE')
    expect(gameReducer(floor4, { type: 'CAREER_FAIR', kase: PEOPLE_KASE.fair }).feedback?.code).toBe('NO_DERYA')
  })

  it('Derya Hanım: the early warning lists people likely to resign', () => {
    const pf = floor4.portfolio!
    const sad = { ...pf, staff: ['derya' as const], employees: pf.employees.map((e, i) => (i === 0 ? { ...e, morale: 10 } : e)) }
    const view = castView({ portfolio: sad, month: floor4.month })
    expect(view.atRisk.map((r) => r.employeeId)).toContain(pf.employees[0].id)
    expect(castView(floor4).atRisk).toEqual([])
  })

  it('Köksal Bey decides an unanswered opportunity only with him in the office', () => {
    expect(koksalChoice({ portfolio: { ...floor4.portfolio!, koksal: false }, month: floor4.month, cash: floor4.cash })).toBeNull()
  })
})

describe('Tekir Abi with Kaşe', () => {
  it('is bought once on the account and comes to a later game for free', () => {
    const s = floor2
    const poor = accountReducer(initAccount(s, funded(PEOPLE_KASE.tekir - 1)), { type: 'BUY_PEOPLE', request: { type: 'HIRE_TEKIR' } })
    expect(poor.notice?.code).toBe('NOT_ENOUGH_KASE')
    expect(poor.game.portfolio!.tekir).toBe(false)
    const bought = accountReducer(initAccount(s, funded(PEOPLE_KASE.tekir)), { type: 'BUY_PEOPLE', request: { type: 'HIRE_TEKIR' } })
    expect(bought.game.portfolio!.tekir).toBe(true)
    expect(bought.wallet.owned).toContain('tekir')
    expect(bought.wallet.spent).toBe(PEOPLE_KASE.tekir)
    const again = accountReducer(initAccount(s, bought.wallet), { type: 'BUY_PEOPLE', request: { type: 'HIRE_TEKIR' } })
    expect(again.game.portfolio!.tekir).toBe(true)
    expect(again.wallet.spent).toBe(bought.wallet.spent)
  })

  it('the game refuses him without the payment and twice', () => {
    expect(gameReducer(floor2, { type: 'HIRE_TEKIR', kase: 0 }).feedback?.code).toBe('NOT_PAID')
    const hired = gameReducer(withPf(floor2, { tekir: false }), { type: 'HIRE_TEKIR', kase: PEOPLE_KASE.tekir })
    expect(hired.feedback?.code).toBe('TEKIR_HIRED')
    expect(gameReducer(hired, { type: 'HIRE_TEKIR', kase: PEOPLE_KASE.tekir }).feedback?.code).toBe('TEKIR_HIRED_ALREADY')
  })
})

describe('castView and the people achievements', () => {
  it('has the six characters with floor, cost, effects and services', () => {
    const view = castView(floor4)
    expect(view.rows.map((r) => r.id)).toEqual(['tekir', 'koksal', 'nermin', 'cem', 'elif', 'derya'])
    for (const row of view.rows) {
      expect(row.does.length).toBeGreaterThan(0)
      expect(row.open).toBe(true)
      for (const service of row.services) if (!service.available) expect(service.needs).toBeTruthy()
    }
    expect(view.rows.find((r) => r.id === 'derya')!.services[0]).toMatchObject({ itemId: 'derya-fair', available: true })
    expect(castView(floor2).rows.filter((r) => r.open).map((r) => r.id)).toEqual(['tekir', 'nermin'])
    expect(STAFF.derya.floor).toBe(4)
  })

  it('stars, mastery and the full cast are fed and available', () => {
    for (const id of ['stars', 'mastery', 'cast']) expect(ACHIEVEMENT_SERIES.find((a) => a.id === id)?.available, id).toBe(true)
    const pf = floor4.portfolio!
    const card = cardOf(pf.employees[0])
    const legends = pf.employees.map((e, i) => (i < 5 ? { ...e, level: 5, card: { ...card, rarity: 'legendary' as const } } : { ...e, level: Math.min(e.level, 4) }))
    expect(peopleFacts({ ...pf, employees: legends, tekir: true, koksal: true, staff: ['nermin', 'cem', 'elif', 'derya'] })).toEqual({ stars: 3, masters: 5, cast: 6 })
    expect(goalFacts({ ...floor4, portfolio: { ...pf, employees: legends } }).stars).toBe(3)
  })
})
