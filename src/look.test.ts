import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, validateGameState } from './game'
import { ACCESSORIES_BY_STYLE, DEFAULT_LOOK, HAIRSTYLES_BY_STYLE, HAIR_COLORS, OUTFIT_COLORS, TOPS_BY_STYLE, employeeLook, fitLook, isLook, lockedIn, lookFor, lookOf, randomLook, withoutLocks, type Look } from './look'
import { averageLoyalty, createPortfolio, genderOf, startMonth } from './portfolio'
import { offerCountFor } from './shop'

describe('looks', () => {
  it('older profiles get sensible defaults', () => {
    expect(lookOf({ style: 'm', skin: 2 })).toMatchObject({ hair: 0, outfit: 0, glasses: false })
    expect(lookOf({ style: 'f', skin: 1 }).hair).toBe(1)
    expect(lookOf({ style: 'f', skin: 9, hair: 99, outfit: -1 })).toMatchObject({ skin: 1, hair: 1, outfit: 0 })
  })

  it('employee looks are stable per name and cover the palette', () => {
    expect(employeeLook('Ayşe Kaya')).toEqual(employeeLook('Ayşe Kaya'))
    expect(employeeLook('Ayşe Kaya').style).toBe('f')
    expect(employeeLook('Mehmet Demir').style).toBe('m')
    const names = ['Ayşe Kaya', 'Mehmet Demir', 'Elif Şahin', 'Can Yıldız', 'Zeynep Arslan', 'Burak Çelik', 'Deniz Aksoy', 'Selin Koç', 'Emre Aydın', 'Ece Polat', 'Murat Öztürk', 'Gizem Kurt']
    for (const n of names) {
      const l = employeeLook(n)
      expect(l.hair).toBeLessThan(HAIR_COLORS.length)
      expect(l.outfit).toBeLessThan(OUTFIT_COLORS.length)
    }
    expect(new Set(names.map((n) => employeeLook(n).outfit)).size).toBeGreaterThan(2)
  })

  it('random looks are valid', () => {
    let seed = 1
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    for (let i = 0; i < 50; i += 1) {
      const l = randomLook(rand)
      expect([1, 2, 3, 4, 5, 6]).toContain(l.skin)
      expect(l.hair).toBeLessThan(HAIR_COLORS.length)
      expect(isLook(l)).toBe(true)
      expect(lockedIn(l, 1)).toEqual([]) // random never hands out a locked item
    }
  })
})

describe('look v2', () => {
  it('an old profile keeps its appearance: pattern from the colour, garment from the body', () => {
    const old = lookOf({ style: 'm', skin: 2, hair: 0, outfit: 3, glasses: false })
    expect(old).toMatchObject({ pattern: 4, top: 0, beard: 0, scarf: 0, accessory: 0 })
    expect(lookOf({ style: 'f', skin: 1 }).top).toBe(1)
    expect(lookOf({ style: 'f', skin: 6, scarf: 7, beard: 9 })).toMatchObject({ skin: 6, scarf: 0, beard: 0 })
  })

  it('employees keep their old faces and gain the new parts', () => {
    const l = employeeLook('Mehmet Demir')
    expect(l.pattern).toBe(l.outfit + 1)
    expect(isLook(l)).toBe(true)
    expect(lookFor({ name: 'Mehmet Demir' })).toEqual(l)
    expect(lookFor({ name: 'Mehmet Demir', look: DEFAULT_LOOK })).toBe(DEFAULT_LOOK)
  })

  it('locks: the suit opens on the fourth floor, Kaşe items wait for the wallet', () => {
    const suit = { ...DEFAULT_LOOK, top: 5 }
    expect(lockedIn(suit, 3).map((l) => l.label)).toEqual(['Takım elbise'])
    expect(lockedIn(suit, 4)).toEqual([])
    const gold = { ...DEFAULT_LOOK, glasses: true, frame: 2, accessory: 5 }
    expect(lockedIn(gold, 5).length).toBe(2)
    expect(withoutLocks(gold, 5)).toMatchObject({ frame: 0, accessory: 0 })
    expect(lockedIn({ ...gold, glasses: false, accessory: 0 }, 1)).toEqual([]) // a gold frame without glasses is not worn
  })

  it('isLook rejects missing or out-of-range parts', () => {
    expect(isLook(DEFAULT_LOOK)).toBe(true)
    expect(isLook({ ...DEFAULT_LOOK, beard: 9 })).toBe(false)
    const { scarf: _scarf, ...missing } = DEFAULT_LOOK
    void _scarf
    expect(isLook(missing)).toBe(false)
  })
})

describe('men and women wear their own parts', () => {
  const ownParts = (look: Look) =>
    HAIRSTYLES_BY_STYLE[look.style].includes(look.hairstyle) && TOPS_BY_STYLE[look.style].includes(look.top) &&
    ACCESSORIES_BY_STYLE[look.style].includes(look.accessory) && (look.style === 'm' ? look.scarf === 0 : look.beard === 0)

  it('no beard on a woman, no headscarf, bun or blouse on a man', () => {
    const woman = fitLook({ ...DEFAULT_LOOK, style: 'f', beard: 2, hairstyle: 7, top: 0 })
    expect(woman).toMatchObject({ beard: 0, hairstyle: 0, top: 1 })
    const man = fitLook({ ...DEFAULT_LOOK, style: 'm', scarf: 3, hairstyle: 3, top: 1, accessory: 4 })
    expect(man).toMatchObject({ scarf: 0, hairstyle: 5, top: 0, accessory: 0 })
    expect(fitLook(DEFAULT_LOOK)).toBe(DEFAULT_LOOK)
  })

  it('random, employee and saved looks only use their own body\'s parts', () => {
    let seed = 7
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 300; i += 1) expect(ownParts(randomLook(rand))).toBe(true)
    for (const style of ['m', 'f'] as const) expect(randomLook(rand, style).style).toBe(style)
    for (const name of ['Ayşe Kaya', 'Murat Demir', 'Elif Şahin', 'Can Yılmaz', 'Derya Ak', 'Emre Koç', 'Nermin Tan', 'Burak Er']) expect(ownParts(employeeLook(name))).toBe(true)
    expect(ownParts(lookOf({ style: 'm', skin: 1, hairstyle: 8, scarf: 2, top: 1 }))).toBe(true)
    expect(ownParts(lookFor({ name: 'Ayşe Kaya', look: { ...DEFAULT_LOOK, beard: 3 } }))).toBe(true)
  })
})

describe('creator profile', () => {
  const set = (extra: Record<string, unknown>) =>
    gameReducer(createInitialState(), { type: 'SET_PROFILE', companyName: 'Test', founderName: 'Ali', style: 'm', skin: 4, ...extra } as never)

  it('stores the creator choices and validates them', () => {
    const s = set({ hair: 3, outfit: 5, glasses: true })
    expect(s.profile).toMatchObject({ skin: 4, hair: 3, outfit: 5, glasses: true })
    expect(validateGameState(s).ok).toBe(true)
  })

  it('clamps nonsense and still accepts a save without the new keys', () => {
    expect(set({ hair: 99, outfit: -3 }).profile).toMatchObject({ hair: 0, outfit: 0, glasses: false })
    const old = JSON.parse(JSON.stringify(set({}))) as { profile: Record<string, unknown> }
    delete old.profile.hair
    delete old.profile.outfit
    delete old.profile.glasses
    expect(validateGameState(old).ok).toBe(true)
    old.profile.hair = 99
    expect(validateGameState(old).ok).toBe(false)
  })

  it('stores look v2 parts, strips locked items and validates them', () => {
    const s = set({ skin: 6, beard: 4, scarf: 2, top: 5, accessory: 5, pattern: 0 })
    expect(s.profile).toMatchObject({ skin: 6, beard: 4, scarf: 0, top: 0, accessory: 0, pattern: 0 }) // a man: no headscarf
    expect(validateGameState(s).ok).toBe(true)
    const bad = JSON.parse(JSON.stringify(s)) as { profile: Record<string, unknown> }
    bad.profile.beard = 12
    expect(validateGameState(bad).ok).toBe(false)
  })

  it('employees can be re-dressed, and the look survives validation', () => {
    let s = set({})
    s = { ...s, portfolio: { ...createPortfolio(2, 2, 0), employees: [] } }
    const pf = s.portfolio!
    const hired = { ...s, portfolio: { ...pf, employees: [{ id: 'e1', name: 'Ayşe Kaya', archetype: 'steady', born: -300, capacity: 34, salary: pf.candidates[0]?.salary ?? 120_000, trait: 'steady', tenure: 0, trainings: 0, morale: 60, level: 2 }] } } as typeof s
    const dressed = gameReducer(hired, { type: 'SET_EMPLOYEE_LOOK', employeeId: 'e1', look: { ...DEFAULT_LOOK, beard: 0, scarf: 3 } })
    expect(dressed.portfolio?.employees[0].look?.scarf).toBe(3)
    const reset = gameReducer(dressed, { type: 'SET_EMPLOYEE_LOOK', employeeId: 'e1', look: null })
    expect(reset.portfolio?.employees[0].look).toBeUndefined()
    expect(gameReducer(hired, { type: 'SET_EMPLOYEE_LOOK', employeeId: 'nobody', look: DEFAULT_LOOK }).portfolio).toBe(hired.portfolio)
  })

  it('a saved game with a re-dressed employee still loads', () => {
    const starter = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
    const ready = { ...starter, portfolio: { ...starter.portfolio!, level: 2 as const } }
    const game = gameReducer(ready, { type: 'HIRE_EMPLOYEE', candidateId: ready.portfolio.candidates[0].id })
    const first = game.portfolio!.employees[0]
    const dressed = gameReducer(game, { type: 'SET_EMPLOYEE_LOOK', employeeId: first.id, look: fitLook({ ...DEFAULT_LOOK, style: genderOf(first), accessory: 3 }) })
    expect(dressed.portfolio!.employees[0].look?.accessory).toBe(3)
    expect(validateGameState(JSON.parse(JSON.stringify(dressed))).ok).toBe(true)
    // The body is the person's gender (E3 incentives read it): a look with the other body is refused, and a save holding one is invalid.
    const other = genderOf(first) === 'f' ? 'm' : 'f'
    expect(gameReducer(game, { type: 'SET_EMPLOYEE_LOOK', employeeId: first.id, look: fitLook({ ...DEFAULT_LOOK, style: other }) }).feedback).toMatchObject({ code: 'BODY_FIXED' })
    const swapped = JSON.parse(JSON.stringify(dressed)) as { portfolio: { employees: { look: Look }[] } }
    swapped.portfolio.employees[0].look = fitLook({ ...swapped.portfolio.employees[0].look, style: other })
    expect(validateGameState(swapped).ok).toBe(false)
    const broken = JSON.parse(JSON.stringify(dressed)) as { portfolio: { employees: { look: Record<string, unknown> }[] } }
    broken.portfolio.employees[0].look.top = 42
    expect(validateGameState(broken).ok).toBe(false)
  })
})

describe('offers follow client satisfaction', () => {
  it('happy clients bring more proposals, unhappy ones fewer', () => {
    expect(offerCountFor(40, [], 2, 0.5, 80)).toBeGreaterThan(offerCountFor(40, [], 2, 0.5, 50))
    expect(offerCountFor(40, [], 2, 0.5, 20)).toBeLessThan(offerCountFor(40, [], 2, 0.5, 50))
    expect(offerCountFor(0, [], 1, 0, 0)).toBeGreaterThanOrEqual(1)
  })

  it('the monthly draw reads the portfolio average', () => {
    const pf = { ...createPortfolio(2, 2, 0), reputation: 45 }
    const happy = { ...pf, clients: pf.clients.map((c) => ({ ...c, loyalty: 90 })) }
    const sad = { ...pf, clients: pf.clients.map((c) => ({ ...c, loyalty: 20 })) }
    const sum = (p: typeof pf) => Array.from({ length: 30 }, (_, m) => startMonth(p, 4 + m, 0).portfolio.offerIds.length).reduce((a, b) => a + b, 0)
    expect(sum(happy)).toBeGreaterThan(sum(sad))
    expect(averageLoyalty([])).toBe(50)
  })
})
