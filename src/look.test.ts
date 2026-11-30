import { describe, expect, it } from 'vitest'
import { CORRECT_DOCUMENT_ISSUE_ID, createInitialState, gameReducer, validateGameState } from './game'
import { HAIR_COLORS, OUTFIT_COLORS, employeeLook, lookOf, randomLook } from './look'
import { averageLoyalty, createPortfolio, startMonth } from './portfolio'
import { offerCountFor } from './shop'

void CORRECT_DOCUMENT_ISSUE_ID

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
      expect([1, 2, 3, 4]).toContain(l.skin)
      expect(l.hair).toBeLessThan(HAIR_COLORS.length)
    }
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
