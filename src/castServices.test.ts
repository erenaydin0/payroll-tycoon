/** E3: the named cast's remaining rules and their Kaşe services (castRules.ts, castActions.ts, paidPeople.ts). */
import { beforeAll, describe, expect, it } from 'vitest'
import { gameReducer, validateGameState, type GameState } from './game'
import { accountReducer, initAccount } from './account/accountReducer'
import './account/paidPeople' // installs the BUY_PEOPLE buyer, as the team screens do
import { ACHIEVEMENT_SERIES, newAchievements } from './account/achievements'
import { goalFacts } from './account/facts'
import { kaseItem } from './account/prices'
import { emptyWallet, type Wallet } from './account/wallet'
import { capacityOf, clientRisk, hireSlots, teamErrorRate, validatePortfolio, type Portfolio } from './portfolio'
import { breakdownPercent, brokenLaptops, laptopBroken } from './portfolio/capacity'
import { ADVISOR, CAST_KASE, CAT_PETS_MAX, KOKSAL, NIGHT_CARE, castCapacityPercent, koksalShield, shieldedClient } from './portfolio/castRules'
import { castView } from './portfolio/castRows'
import { deryaDepartments } from './portfolio/deryaHints'
import { nextEmployees, startMonth } from './portfolio/month'
import { CEM } from './portfolio/staff'
import { COMPUTERS } from './shop'
import { TEA_PLANS } from './crew'
import { nerminWarnings } from './nerminNotes'
import { peopleDrafts } from './app/peopleFeed'
import { playMonth, policies, resolveAgenda, startGame } from './balanceBot'

let floor2: GameState
let floor3: GameState
let floor4: GameState
beforeAll(() => {
  let s = startGame(5)
  for (let m = 0; m < 140 && s.portfolio!.level < 4; m += 1) {
    s = playMonth(s, policies.managed)
    if (s.portfolio!.level === 2 && !floor2) floor2 = resolveAgenda(s)
    if (s.portfolio!.level === 3 && !floor3) floor3 = resolveAgenda(s)
  }
  floor4 = resolveAgenda(s)
}, 90_000)

const withPf = (s: GameState, over: Partial<Portfolio>): GameState => ({ ...s, portfolio: { ...s.portfolio!, ...over } })
const funded = (balance: number): Wallet => ({ ...emptyWallet(), balance, earned: balance })
const room = (s: GameState): GameState => (hireSlots(s.portfolio!) > 0 ? s : withPf(s, { employees: s.portfolio!.employees.slice(0, -1) }))
const valid = (s: GameState) => { const v = validateGameState(s); return v.ok ? true : v.reason }

describe('Köksal Bey: the design effects', () => {
  it('lifts the whole team by 5% instead of a flat amount, and takes 2 error points', () => {
    const pf = floor4.portfolio!
    const without = { ...pf, koksal: false }
    const lifted = capacityOf(without) * (100 + KOKSAL.capacityPercent) / 100
    expect(Math.abs(capacityOf(pf) - lifted)).toBeLessThanOrEqual(2)
    expect(castCapacityPercent(pf)).toBe(KOKSAL.capacityPercent)
    expect(teamErrorRate(without) - teamErrorRate(pf)).toBeGreaterThanOrEqual(KOKSAL.error)
  })

  it('shields holding and corporate clients, not small ones', () => {
    expect(shieldedClient('anadolu-holding')).toBe(true)
    expect(shieldedClient('bom-market')).toBe(true) // 2,800 payrolls: corporate
    expect(shieldedClient('mavi-firin')).toBe(false)
    expect(koksalShield({ koksal: true }, 'bom-market')).toBe(KOKSAL.shield)
    expect(koksalShield({ koksal: false }, 'bom-market')).toBe(0)
    const pf = floor4.portfolio!
    expect(clientRisk(pf, 'bom-market', 20) - clientRisk({ ...pf, koksal: false }, 'bom-market', 20)).toBe(-KOKSAL.shield)
    expect(clientRisk(pf, 'mavi-firin', 20)).toBe(clientRisk({ ...pf, koksal: false }, 'mavi-firin', 20))
  })
})

describe('Köksal Bey as an outside advisor (200 Kaşe, floor 3)', () => {
  it('consults for three months at half his effect, without pay', () => {
    const s = floor3
    expect(gameReducer(s, { type: 'KOKSAL_ADVISOR', kase: 0 }).feedback?.code).toBe('NOT_PAID')
    const hired = gameReducer(s, { type: 'KOKSAL_ADVISOR', kase: CAST_KASE.advisor })
    expect(hired.feedback?.code).toBe('ADVISOR_HIRED')
    const pf = hired.portfolio!
    expect(pf.advisor).toBe(s.month + ADVISOR.months - 1)
    expect(castCapacityPercent(pf)).toBe(ADVISOR.capacityPercent)
    expect(capacityOf(pf)).toBeGreaterThan(capacityOf(s.portfolio!))
    expect(koksalShield(pf, 'anadolu-holding')).toBe(ADVISOR.shield)
    expect(hired.cash).toBe(s.cash)
    expect(valid(hired)).toBe(true)
    expect(gameReducer(hired, { type: 'KOKSAL_ADVISOR', kase: CAST_KASE.advisor }).feedback?.code).toBe('ADVISOR_ON')
    // The months run out: kept through the last one, gone after it.
    const last = startMonth(pf, pf.advisor!, s.cash).portfolio
    expect(last.advisor).toBe(pf.advisor)
    expect(startMonth(pf, pf.advisor! + 1, s.cash).portfolio.advisor).toBeUndefined()
  })

  it('is refused below floor 3 and once Köksal Bey is on the team; his arrival ends the advice', () => {
    expect(gameReducer(floor2, { type: 'KOKSAL_ADVISOR', kase: CAST_KASE.advisor }).feedback?.code).toBe('LEVEL_REQUIRED')
    expect(gameReducer(floor4, { type: 'KOKSAL_ADVISOR', kase: CAST_KASE.advisor }).feedback?.code).toBe('KOKSAL_HERE')
    const both = { ...floor4.portfolio!, advisor: floor4.month }
    expect(validatePortfolio(both, floor4.month).ok).toBe(false)
    expect(startMonth(both, floor4.month + 1, floor4.cash).portfolio.advisor).toBeUndefined()
    expect(validatePortfolio({ ...floor3.portfolio!, advisor: floor3.month + ADVISOR.months }, floor3.month).ok).toBe(false)
  })
})

describe('Cem', () => {
  it('second-hand laptops break at 1% with him, 4% without', () => {
    expect(breakdownPercent({})).toBe(COMPUTERS.used.breakdownPercent)
    expect(breakdownPercent({ staff: ['cem'] })).toBe(CEM.breakdownPercent)
    // Over many people and months, his chance is a strict subset of the plain one (the same roll, a lower bar).
    const person = { id: 'p1', gear: { computer: 'used' as const, computerMonth: 10, pieces: {} } }
    let plain = 0
    let cem = 0
    for (let month = 11; month < 40; month += 1) for (let seed = 1; seed < 60; seed += 1) {
      const a = laptopBroken(seed, month, person)
      const b = laptopBroken(seed, month, person, CEM.breakdownPercent)
      if (b) expect(a).toBe(true)
      plain += Number(a)
      cem += Number(b)
    }
    expect(cem).toBeLessThan(plain)
    expect(brokenLaptops({ ...floor4.portfolio!, staff: ['cem'] }).length).toBeLessThanOrEqual(brokenLaptops(floor4.portfolio!).length)
  })

  it('night maintenance: +3% for the month, once a month, only with Cem; it ends with the month and with him', () => {
    const s = withPf(room(floor4), { staff: ['cem'] })
    expect(gameReducer(floor4, { type: 'CEM_NIGHT', kase: CAST_KASE.night }).feedback?.code).toBe('NO_CEM')
    expect(gameReducer(s, { type: 'CEM_NIGHT', kase: 1 }).feedback?.code).toBe('NOT_PAID')
    const done = gameReducer(s, { type: 'CEM_NIGHT', kase: CAST_KASE.night })
    expect(done.feedback?.code).toBe('NIGHT_CARE')
    expect(castCapacityPercent(done.portfolio!)).toBe(KOKSAL.capacityPercent + NIGHT_CARE.capacityPercent)
    expect(capacityOf(done.portfolio!)).toBeGreaterThan(capacityOf(s.portfolio!))
    expect(valid(done)).toBe(true)
    expect(gameReducer(done, { type: 'CEM_NIGHT', kase: CAST_KASE.night }).feedback?.code).toBe('NIGHT_DONE')
    expect(startMonth(done.portfolio!, done.month + 1, done.cash).portfolio.nightCare).toBeUndefined()
    expect(gameReducer(done, { type: 'DISMISS_STAFF', staff: 'cem' }).portfolio!.nightCare).toBeUndefined()
    expect(validatePortfolio({ ...floor4.portfolio!, nightCare: true }, floor4.month).ok).toBe(false)
  })
})

describe('Tekir Abi: the special brew and the cat', () => {
  it('the brew lifts paid tea plans by one morale point, needs Tekir Abi and is bought once', () => {
    const s = withPf(floor4, { tekir: true })
    expect(gameReducer(withPf(floor4, { tekir: false }), { type: 'TEKIR_BREW', kase: CAST_KASE.brew }).feedback?.code).toBe('NO_TEKIR')
    const brewed = gameReducer(s, { type: 'TEKIR_BREW', kase: CAST_KASE.brew })
    expect(brewed.feedback?.code).toBe('BREW_SET')
    expect(gameReducer(brewed, { type: 'TEKIR_BREW', kase: CAST_KASE.brew }).feedback?.code).toBe('BREW_HERE')
    const tea = { ...s.portfolio!, tea: 1 }
    const plain = nextEmployees(tea, false, 50)
    const lifted = nextEmployees({ ...tea, brew: true }, false, 50)
    const gain = lifted.reduce((n, e) => n + e.morale, 0) - plain.reduce((n, e) => n + e.morale, 0)
    expect(gain).toBeGreaterThan(0)
    expect(TEA_PLANS[1].morale).toBeGreaterThan(0)
    // No tea plan this month: the brew changes nothing.
    expect(nextEmployees({ ...s.portfolio!, tea: 0, brew: true }, false, 50)).toEqual(nextEmployees({ ...s.portfolio!, tea: 0 }, false, 50))
    expect(validatePortfolio({ ...floor4.portfolio!, tekir: false, brew: true }, floor4.month).ok).toBe(false)
  })

  it('the cat comes once, is petted up to the cap and feeds "Tekir’in dostu"', () => {
    const s = withPf(floor4, { tekir: true })
    expect(gameReducer(s, { type: 'PET_CAT' }).feedback?.code).toBe('NO_CAT')
    const came = gameReducer(s, { type: 'TEKIR_CAT', kase: CAST_KASE.cat })
    expect(came.portfolio!.cat).toBe(0)
    expect(gameReducer(came, { type: 'TEKIR_CAT', kase: CAST_KASE.cat }).feedback?.code).toBe('CAT_HERE')
    let petted = came
    for (let i = 0; i < 100; i += 1) petted = gameReducer(petted, { type: 'PET_CAT' })
    expect(petted.portfolio!.cat).toBe(100)
    expect(petted.cash).toBe(came.cash)
    expect(valid(petted)).toBe(true)
    expect(gameReducer(withPf(came, { cat: CAT_PETS_MAX }), { type: 'PET_CAT' }).portfolio!.cat).toBe(CAT_PETS_MAX)
    expect(ACHIEVEMENT_SERIES.find((a) => a.id === 'catfriend')?.available).toBe(true)
    expect(newAchievements(goalFacts(withPf(came, { cat: 99 })), {}).map((t) => t.id)).not.toContain('catfriend-1')
    expect(newAchievements(goalFacts(petted), {}).map((t) => t.id)).toContain('catfriend-1')
    expect(validatePortfolio({ ...floor4.portfolio!, tekir: true, cat: -1 }, floor4.month).ok).toBe(false)
  })
})

describe('the account charges the cast services like the other people services', () => {
  it('pays the price list, refuses a short wallet without changing anything, and unlocks come free to a later game', () => {
    const s = withPf(floor4, { tekir: true })
    const short = accountReducer(initAccount(s, funded(CAST_KASE.brew - 1)), { type: 'BUY_PEOPLE', request: { type: 'TEKIR_BREW' } })
    expect(short.notice?.code).toBe('NOT_ENOUGH_KASE')
    expect(short.game.portfolio!.brew).toBeUndefined()
    const bought = accountReducer(initAccount(s, funded(CAST_KASE.brew)), { type: 'BUY_PEOPLE', request: { type: 'TEKIR_BREW' } })
    expect(bought.game.portfolio!.brew).toBe(true)
    expect(bought.wallet.owned).toContain('tekir-brew')
    expect(bought.wallet.spent).toBe(CAST_KASE.brew) // the balance also takes the achievements the step collects
    const again = accountReducer(initAccount(s, bought.wallet), { type: 'BUY_PEOPLE', request: { type: 'TEKIR_BREW' } })
    expect(again.game.portfolio!.brew).toBe(true)
    expect(again.wallet.spent).toBe(bought.wallet.spent)
    // A service is used up: the night maintenance costs again next time, and a refused one costs nothing.
    const night = accountReducer(initAccount(withPf(room(floor4), { staff: ['cem'] }), funded(100)), { type: 'BUY_PEOPLE', request: { type: 'CEM_NIGHT' } })
    expect(night.wallet.spent).toBe(CAST_KASE.night)
    const refused = accountReducer(initAccount(floor4, funded(100)), { type: 'BUY_PEOPLE', request: { type: 'CEM_NIGHT' } })
    expect(refused.notice?.code).toBe('NO_CEM')
    expect(refused.wallet.spent).toBe(0)
  })

  it('the price list sells what is built and keeps the money-like services closed', () => {
    for (const id of ['cem-night', 'koksal-advisor', 'tekir-brew', 'tekir-cat']) expect(kaseItem(id)?.available, id).toBe(true)
    for (const id of ['nermin-yearend', 'koksal-audit']) expect(kaseItem(id)?.available, id).toBe(false)
    expect(kaseItem('cem-night')!.price).toBe(15)
    expect(kaseItem('koksal-advisor')!.price).toBe(200)
  })
})

describe('Nermin Hanım and Derya Hanım', () => {
  it('Nermin Hanım warns only with her on the team and only when the discount will not hold', () => {
    const s = floor4
    const open = withPf(s, { staff: ['nermin'], ownPayroll: 1_000_000 })
    expect(nerminWarnings(withPf(s, { ownPayroll: 1_000_000 }))).toEqual([])
    expect(nerminWarnings(open)).toContain('Kendi bordromuz daha işlenmedi; ay sonuna yetişmeyecek.')
    expect(nerminWarnings(withPf(open, { ownPayroll: undefined }))).toEqual([])
    // The feed tells it once, when play reaches the warning week.
    const week2 = withPf(open, { week: 2 })
    const week3 = withPf(open, { week: 3 })
    expect(peopleDrafts(week2, week3).some((d) => d.text.startsWith('Nermin Hanım'))).toBe(true)
    expect(peopleDrafts(week3, withPf(open, { week: 4 })).some((d) => d.text.startsWith('Nermin Hanım'))).toBe(false)
  })

  it('Derya Hanım suggests a senior manager for each empty department in the head office', () => {
    const pf = floor4.portfolio!
    expect(deryaDepartments(pf)).toEqual([])
    const seniors = pf.employees.map((e) => ({ ...e, level: 4 }))
    const hints = deryaDepartments({ ...pf, level: 5, employees: seniors })
    expect(hints.length).toBeGreaterThan(0)
    expect(new Set(hints.map((h) => h.managerId)).size).toBe(hints.length)
    const taken = deryaDepartments({ ...pf, level: 5, employees: seniors, departments: { [hints[0].specialty]: hints[0].managerId } })
    expect(taken.map((h) => h.specialty)).not.toContain(hints[0].specialty)
    expect(castView(withPf(floor4, { level: 5, employees: seniors, staff: ['derya'] })).departments.length).toBe(hints.length)
  })

  it('the cast cards carry the new services with their state', () => {
    const view = castView(withPf(floor4, { tekir: true, brew: true }))
    const tekir = view.rows.find((r) => r.id === 'tekir')!
    expect(tekir.services.find((x) => x.itemId === 'tekir-brew')).toMatchObject({ available: true, unlock: true, status: 'Semaver ofiste.' })
    expect(tekir.services.find((x) => x.itemId === 'tekir-cat')).toMatchObject({ available: true, request: { type: 'TEKIR_CAT' } })
    const cem = view.rows.find((r) => r.id === 'cem')!.services[0]
    expect(cem).toMatchObject({ itemId: 'cem-night', reason: 'Önce Cem işe alınmalı.' })
    expect(view.rows.find((r) => r.id === 'koksal')!.services.map((x) => x.itemId)).toEqual(['koksal-table', 'koksal-audit'])
    expect(castView(floor3).rows.find((r) => r.id === 'koksal')!.services[0]).toMatchObject({ itemId: 'koksal-advisor', request: { type: 'KOKSAL_ADVISOR' } })
  })
})
