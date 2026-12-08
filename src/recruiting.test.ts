/** E1 part 1 and 2: the employee card selector, the recruiting paths and the Kaşe-paid people services. */
import { beforeAll, describe, expect, it } from 'vitest'
import { gameReducer, validateGameState, type GameState } from './game'
import { peoplePrice, type PeopleRequest } from './game/peopleActions'
import { accountReducer, initAccount } from './account/accountReducer'
import { buyPeople, peopleItemId } from './account/paidPeople'
import { kaseItem } from './account/prices'
import { emptyWallet, type Wallet } from './account/wallet'
import { hireSlots } from './portfolio/capacity'
import { FIRST_SKILLS, RARITIES, SKILL_IDS, cardOf, rarityRank, type Skills } from './portfolio/card'
import { employeeCard } from './portfolio/cardView'
import { validatePortfolio, type Portfolio } from './portfolio'
import { CREATE_TRAITS, MAX_CREATED_LEGENDARY, PEOPLE_KASE, PITY, READVERTISE, refreshPool, type CreateRequest } from './portfolio/recruiting'
import { recruitView } from './portfolio/recruitView'
import { playMonth, policies, resolveAgenda, startGame } from './balanceBot'

let floor3: GameState
let floor4: GameState
beforeAll(() => {
  let s = startGame(5)
  for (let m = 0; m < 120 && s.portfolio!.level < 4; m += 1) {
    s = playMonth(s, policies.managed)
    if (s.portfolio!.level === 3 && !floor3) floor3 = resolveAgenda(s)
  }
  floor4 = resolveAgenda(s)
}, 60_000)

const rich = (balance: number): Wallet => ({ ...emptyWallet(), balance, earned: balance })
const withPf = (s: GameState, over: Partial<Portfolio>): GameState => ({ ...s, portfolio: { ...s.portfolio!, ...over } })

function skillsFor(total: number): Skills {
  const skills = Object.fromEntries(SKILL_IDS.map((id) => [id, Math.floor(total / SKILL_IDS.length)])) as Skills
  skills.speed += total - SKILL_IDS.reduce((sum, id) => sum + skills[id], 0)
  return skills
}
const rareRequest = (name = 'Zeynep Kaya'): CreateRequest => ({ rarity: 'rare', name, specialty: 'food', skills: skillsFor(RARITIES.rare.skillTotal), traits: ['early'] })

describe('the states used here', () => {
  it('are valid and in a week', () => {
    for (const s of [floor3, floor4]) {
      expect(s.phase).toBe('week')
      expect(validateGameState(s).ok).toBe(true)
    }
    expect(floor3.portfolio!.level).toBe(3)
    expect(floor4.portfolio!.level).toBe(4)
  })
})

describe('employeeCard', () => {
  it('shows every part of the card from floor 3', () => {
    const pf = floor3.portfolio!
    const e = pf.employees[0]
    const card = employeeCard(pf, e.id, floor3.month)!
    expect(card.skills.map((s) => s.id)).toEqual([...SKILL_IDS])
    expect(card.hiddenSkills).toBe(0)
    expect(card.specialty).not.toBeNull()
    expect(card.rarity.label).toBe(RARITIES[cardOf(e).rarity].label)
    expect(card.age).toBeGreaterThanOrEqual(18)
    expect(card.retiresAt).toBeGreaterThan(floor3.month)
    expect(card.retiresIn).toBe(card.retiresAt - floor3.month)
    expect(card.wage.salary).toBe(e.salary)
    expect(card.wage.bandMin).toBeLessThanOrEqual(card.wage.bandMax)
    expect(card.risk.chance).toBeGreaterThanOrEqual(0)
    for (const skill of card.skills) {
      expect(skill.value).toBeGreaterThanOrEqual(skill.base)
      expect(skill.does.length).toBeGreaterThan(0)
      expect(skill.effect.length).toBeGreaterThan(0)
    }
  })

  it('shows three skills and no specialty on floor 2, nothing for a stranger', () => {
    const pf = { ...floor3.portfolio!, level: 2 as const }
    const card = employeeCard(pf, pf.employees[0].id, floor3.month)!
    expect(card.skills.map((s) => s.id)).toEqual([...FIRST_SKILLS])
    expect(card.hiddenSkills).toBe(SKILL_IDS.length - FIRST_SKILLS.length)
    expect(card.specialty).toBeNull()
    expect(employeeCard(pf, 'nobody', floor3.month)).toBeNull()
  })

  it('keeps a hidden trait off the card until it is known', () => {
    const pf = floor3.portfolio!
    const e = { ...pf.employees[0], tenure: 0, card: { ...cardOf(pf.employees[0]), hidden: 'gossip' as const, revealed: undefined } }
    const card = employeeCard({ ...pf, employees: [e] }, e.id, floor3.month)!
    expect(card.hidden).toEqual({ known: false, revealsIn: 3 })
    expect(card.traits.some((t) => t.id === 'gossip')).toBe(false)
    const later = employeeCard({ ...pf, employees: [{ ...e, tenure: 3 }] }, e.id, floor3.month)!
    expect(later.traits.some((t) => t.id === 'gossip')).toBe(true)
  })
})

describe('re-advertising for TL', () => {
  it('draws the pool again, charges the price as a one-off and stops at the monthly limit', () => {
    let s = floor3
    for (let i = 0; i < READVERTISE.perMonth; i += 1) {
      const before = s
      s = gameReducer(s, { type: 'READVERTISE' })
      expect(s.feedback?.code).toBe('READVERTISED')
      expect(s.cash).toBeLessThan(before.cash)
      expect(s.portfolio!.oneOff - before.portfolio!.oneOff).toBe(before.cash - s.cash)
      expect(s.portfolio!.candidates.map((c) => c.name)).not.toEqual(before.portfolio!.candidates.map((c) => c.name))
      expect(validateGameState(s).ok).toBe(true)
    }
    expect(gameReducer(s, { type: 'READVERTISE' }).feedback?.code).toBe('READVERTISE_LIMIT')
  })

  it('is closed in the garage', () => {
    expect(gameReducer(withPf(floor3, { level: 1 }), { type: 'READVERTISE' }).feedback?.code).toBe('LEVEL_REQUIRED')
  })

  it('is deterministic', () => {
    const a = gameReducer(floor3, { type: 'READVERTISE' })
    const b = gameReducer(floor3, { type: 'READVERTISE' })
    expect(a.portfolio!.candidates).toEqual(b.portfolio!.candidates)
  })
})

describe('paid people actions refuse without the exact payment', () => {
  it('NOT_PAID for a missing or wrong amount', () => {
    expect(gameReducer(floor3, { type: 'REFRESH_CANDIDATES', kase: 0 }).feedback?.code).toBe('NOT_PAID')
    expect(gameReducer(floor3, { type: 'SECOND_INTERN', kase: PEOPLE_KASE.secondIntern + 1 }).feedback?.code).toBe('NOT_PAID')
  })

  it('every price matches its price list row, and every row is on sale', () => {
    const requests: PeopleRequest[] = [
      { type: 'REFRESH_CANDIDATES' }, { type: 'REFERENCE_CHECK', candidateId: 'x' }, { type: 'HEADHUNT', specialty: 'food', minRarity: 'rare' },
      { type: 'HEADHUNT', specialty: 'food', minRarity: 'epic' }, { type: 'SECOND_INTERN' },
      ...(['rare', 'epic', 'legendary'] as const).map((rarity): PeopleRequest => ({ type: 'CREATE_EMPLOYEE', request: { ...rareRequest(), rarity } })),
    ]
    for (const request of requests) {
      const item = kaseItem(peopleItemId(request))!
      expect(item.available).toBe(true)
      expect(item.price).toBe(peoplePrice(request))
    }
  })
})

describe('Kaşe refresh and pity', () => {
  it('counts every paid refresh and guarantees a rare card on the PITY.rare-th refresh at the latest', () => {
    let pf: Portfolio = { ...floor3.portfolio!, pity: { rare: PITY.rare - 1, epic: 0, legendary: 0 } }
    const fresh = refreshPool(pf, floor3.month, true)
    expect(fresh.candidates.some((c) => rarityRank(cardOf(c).rarity) >= 1)).toBe(true)
    expect(fresh.pity.rare).toBe(0)
    // A run of refreshes never goes PITY.rare refreshes without a rare.
    pf = floor3.portfolio!
    let dry = 0
    for (let i = 0; i < 60; i += 1) {
      const next = refreshPool(pf, floor3.month, true)
      dry = next.candidates.some((c) => rarityRank(cardOf(c).rarity) >= 1) ? 0 : dry + 1
      expect(dry).toBeLessThan(PITY.rare)
      pf = { ...pf, candidates: next.candidates, pity: next.pity, poolDraw: next.draw }
      expect(validatePortfolio(pf, floor3.month).ok).toBe(true)
    }
  })

  it('a free re-advertise does not move the pity counters', () => {
    const pf = { ...floor3.portfolio!, pity: { rare: 3, epic: 5, legendary: 7 } }
    expect(refreshPool(pf, floor3.month, false).pity).toEqual(pf.pity)
  })

  it('the validator refuses a counter past its guarantee', () => {
    expect(validatePortfolio({ ...floor3.portfolio!, pity: { rare: PITY.rare, epic: 0, legendary: 0 } }, floor3.month).ok).toBe(false)
  })
})

describe('the account layer: atomic and paid only on success', () => {
  it('takes the price and refreshes the pool', () => {
    const account = accountReducer(initAccount(floor3, rich(100)), { type: 'BUY_PEOPLE', request: { type: 'REFRESH_CANDIDATES' } })
    // Achievements the step newly satisfies are paid too, so read the spending, not only the balance.
    expect(account.wallet.spent).toBe(PEOPLE_KASE.refresh)
    expect(account.wallet.balance).toBe(account.wallet.earned - account.wallet.spent)
    expect(account.game.feedback?.code).toBe('POOL_REFRESHED')
    expect(account.game.cash).toBe(floor3.cash)
    expect(validateGameState(account.game).ok).toBe(true)
  })

  it('without enough Kaşe nothing changes', () => {
    const out = buyPeople(floor3, rich(PEOPLE_KASE.refresh - 1), { type: 'BUY_PEOPLE', request: { type: 'REFRESH_CANDIDATES' } })
    expect(out).toMatchObject({ ok: false, code: 'NOT_ENOUGH_KASE' })
    expect('game' in out && out.game).toBeFalsy()
  })

  it('a game refusal keeps the wallet', () => {
    const start = rich(500)
    const account = accountReducer(initAccount(floor3, start), { type: 'BUY_PEOPLE', request: { type: 'REFERENCE_CHECK', candidateId: 'nobody' } })
    expect(account.wallet).toBe(start)
    expect(account.notice?.code).toBe('UNKNOWN_CANDIDATE')
  })
})

describe('reference check', () => {
  it('shows a candidate’s hidden trait before hiring, once', () => {
    const pf = floor3.portfolio!
    const c = { ...pf.candidates[0], card: { ...cardOf(pf.candidates[0]), hidden: 'gossip' as const } }
    const s = withPf(floor3, { candidates: [c, ...pf.candidates.slice(1)] })
    const checked = gameReducer(s, { type: 'REFERENCE_CHECK', candidateId: c.id, kase: PEOPLE_KASE.reference })
    expect(checked.feedback?.code).toBe('REFERENCE_CHECKED')
    expect(cardOf(checked.portfolio!.candidates[0]).revealed).toBe(true)
    expect(gameReducer(checked, { type: 'REFERENCE_CHECK', candidateId: c.id, kase: PEOPLE_KASE.reference }).feedback?.code).toBe('NOTHING_HIDDEN')
  })
})

describe('headhunter', () => {
  it('brings a candidate of the chosen specialty with at least the chosen rarity', () => {
    let s = floor3
    for (let i = 0; i < 5; i += 1) {
      s = gameReducer(s, { type: 'HEADHUNT', specialty: 'industry', minRarity: 'rare', kase: PEOPLE_KASE.headhunter })
      expect(s.feedback?.code).toBe('HEADHUNTED')
      const c = s.portfolio!.candidates.at(-1)!
      expect(c.specialty).toBe('industry')
      expect(rarityRank(cardOf(c).rarity)).toBeGreaterThanOrEqual(1)
      expect(rarityRank(cardOf(c).rarity)).toBeLessThanOrEqual(2) // floor 3 tops out at epic
      expect(validateGameState(s).ok).toBe(true)
    }
  })

  it('refuses an epic search below floor 3 and a bad request', () => {
    expect(gameReducer(withPf(floor3, { level: 2 }), { type: 'HEADHUNT', specialty: 'food', minRarity: 'epic', kase: PEOPLE_KASE.headhunterEpic }).feedback?.code).toBe('LEVEL_REQUIRED')
    expect(gameReducer(floor3, { type: 'HEADHUNT', specialty: 'nope' as never, minRarity: 'rare', kase: PEOPLE_KASE.headhunter }).feedback?.code).toBe('BAD_REQUEST')
  })
})

describe('creating an employee', () => {
  const room = (s: GameState): GameState => {
    if (hireSlots(s.portfolio!) > 0) return s
    const drop = s.portfolio!.employees.find((e) => !cardOf(e).created)!
    return withPf(s, { employees: s.portfolio!.employees.filter((e) => e !== drop) })
  }

  it('adds a loyal employee with exactly the chosen card', () => {
    const s = room(floor3)
    const next = gameReducer(s, { type: 'CREATE_EMPLOYEE', request: rareRequest(), kase: PEOPLE_KASE.create.rare })
    expect(next.feedback?.code).toBe('EMPLOYEE_CREATED')
    const e = next.portfolio!.employees.at(-1)!
    expect(e.name).toBe('Zeynep Kaya')
    expect(cardOf(e)).toMatchObject({ rarity: 'rare', loyal: true, created: true, traits: ['early'] })
    expect(employeeCard(next.portfolio!, e.id, next.month)!.poach).toBe(0)
    expect(employeeCard(next.portfolio!, e.id, next.month)!.risk.chance).toBe(0)
    expect(validateGameState(next).ok).toBe(true)
  })

  it('refuses wrong totals, wrong trait tiers, a legendary below floor 4 and a full office', () => {
    const s = room(floor3)
    const bad = (request: CreateRequest, kase = PEOPLE_KASE.create[request.rarity]) => gameReducer(s, { type: 'CREATE_EMPLOYEE', request, kase }).feedback?.code
    expect(bad({ ...rareRequest(), skills: skillsFor(RARITIES.rare.skillTotal + 1) })).toBe('BAD_CREATION')
    expect(bad({ ...rareRequest(), traits: ['exInspector'] })).toBe('BAD_CREATION')
    expect(bad({ ...rareRequest(), name: '' })).toBe('BAD_CREATION')
    expect(bad({ ...rareRequest(), rarity: 'legendary', skills: skillsFor(RARITIES.legendary.skillTotal), traits: ['early', 'lawWorm', 'legend'] })).toBe('BAD_CREATION')
    const full = withPf(s, { employees: [...s.portfolio!.employees, ...Array.from({ length: hireSlots(s.portfolio!) }, (_, i) => ({ ...s.portfolio!.employees[0], id: `z${i}`, name: `Z ${i}` }))] })
    expect(gameReducer(full, { type: 'CREATE_EMPLOYEE', request: rareRequest(), kase: PEOPLE_KASE.create.rare }).feedback?.code).toBe('TEAM_FULL')
  })

  it(`allows at most ${MAX_CREATED_LEGENDARY} created legendaries at once`, () => {
    let s = floor4
    const legendary = (name: string): CreateRequest => ({ rarity: 'legendary', name, specialty: 'food', skills: skillsFor(RARITIES.legendary.skillTotal), traits: ['early', 'lawWorm', 'legend'] })
    expect(CREATE_TRAITS.legendary).toHaveLength(3)
    const names = ['Ayşe Bir', 'Ayşe İki', 'Ayşe Üç']
    const codes = names.map((name) => {
      s = room(s)
      s = gameReducer(s, { type: 'CREATE_EMPLOYEE', request: legendary(name), kase: PEOPLE_KASE.create.legendary })
      return s.feedback?.code
    })
    expect(codes).toEqual(['EMPLOYEE_CREATED', 'EMPLOYEE_CREATED', 'BAD_CREATION'])
    expect(validateGameState(s).ok).toBe(true)
  })
})

describe('second intern', () => {
  it('needs floor 3 and this year’s intern, once', () => {
    const withIntern = withPf(floor3, { intern: 3 })
    const next = gameReducer(withIntern, { type: 'SECOND_INTERN', kase: PEOPLE_KASE.secondIntern })
    expect(next.feedback?.code).toBe('SECOND_INTERN')
    expect(next.portfolio!.secondIntern).toBe(true)
    expect(validateGameState(next).ok).toBe(true)
    expect(gameReducer(next, { type: 'SECOND_INTERN', kase: PEOPLE_KASE.secondIntern }).feedback?.code).toBe('INTERN_TAKEN')
    expect(gameReducer(withPf(floor3, { intern: 0 }), { type: 'SECOND_INTERN', kase: PEOPLE_KASE.secondIntern }).feedback?.code).toBe('NO_INTERN')
    expect(gameReducer(withPf(withIntern, { level: 2 }), { type: 'SECOND_INTERN', kase: PEOPLE_KASE.secondIntern }).feedback?.code).toBe('LEVEL_REQUIRED')
    expect(validatePortfolio({ ...floor3.portfolio!, intern: 0, secondIntern: true }, floor3.month).ok).toBe(false)
  })
})

describe('recruitView', () => {
  it('lists every source with price, availability, odds and the pity state', () => {
    const pf = floor3.portfolio!
    const view = recruitView(pf, floor3.month, hireSlots(pf), 0)
    expect(view.sources.map((s) => s.id)).toEqual(['pool', 'readvertise', 'candidate-refresh', 'reference-check', 'headhunter', 'headhunter-epic', 'create:rare', 'create:epic', 'create:legendary', 'second-intern'])
    for (const source of view.sources) {
      if (!source.available) expect(source.reason).toBeTruthy()
      if (source.odds) expect(Object.values(source.odds).reduce((a, b) => a + b, 0)).toBe(10_000)
      if (source.currency === 'Kaşe') expect(kaseItem(source.id)?.price).toBe(source.price)
    }
    expect(view.sources.find((s) => s.id === 'create:legendary')!.available).toBe(false)
    expect(view.pity.map((p) => p.tier)).toEqual(['rare', 'epic', 'legendary'])
    expect(view.pity.find((p) => p.tier === 'legendary')!.open).toBe(false)
    expect(recruitView({ ...pf, level: 1 }, floor3.month, 0).sources.every((s) => !s.available)).toBe(true)
  })
})
