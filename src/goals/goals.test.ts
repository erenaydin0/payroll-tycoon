import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, validateGameState, type GameState } from '../game'
import { startClock } from '../game/clockActions'
import { HOUR_MS } from '../game/clock'
import { createPortfolio } from '../portfolio'
import { RIVAL_IDS, rivalFirms } from '../rivals'
import { VALUE_PART_IDS, companyValue, companyValueParts } from '../valuation'
import { buildingValue } from '../portfolio/creditRules'
import { ACHIEVEMENTS, ACHIEVEMENT_SERIES, newAchievements, type GoalFacts } from '../account/achievements'
import { achievementsView, ceremonyHistory, companyValueView, kasePriceList, leagueView, pendingCeremony, walletSummary, HIDDEN_NAME } from '../account/selectors'
import { emptyWallet } from '../account/wallet'
import { CEREMONY_KASE, CEREMONY_TITLES, RANK_LINES, ceremonyTexts, ceremonyKase, ceremonyTitleIndex, holdCeremony, isValidCeremony } from './ceremony'
import { emptyCareer, isValidCareer, updateCareer } from './career'
import { leagueTable } from './league'

const T0 = Date.UTC(2026, 0, 5, 9, 0, 0)

function begin(seed = 7): GameState {
  const signed = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  return startClock({ ...signed, portfolio: createPortfolio(seed, signed.month, signed.cash) }, T0)
}

/** Unattended for `hours` (the office keeps working up to the offline limit). */
function away(s: GameState, hours: number): GameState {
  return gameReducer(gameReducer(s, { type: 'APP_PAUSE', now: T0 + 1 }), { type: 'TICK', now: T0 + hours * HOUR_MS })
}

describe('company value', () => {
  it('adds its parts and never goes below zero', () => {
    const s = away(begin(), 11)
    const value = companyValueParts(s.portfolio!, s.cash, s.month)
    expect(VALUE_PART_IDS.reduce((sum, id) => sum + value.parts[id], 0)).toBe(value.total)
    expect(value.parts.cash).toBe(s.cash)
    expect(value.parts.property).toBe(0)
    expect(companyValue(s.portfolio!, -10 * value.total - 1, s.month)).toBe(0)
    expect(companyValueView(s)!.parts.map((p) => p.id)).toEqual([...VALUE_PART_IDS])
  })

  it('lists the owned building as property at this year\'s value', () => {
    const s = begin()
    const pf = { ...s.portfolio!, level: 4 as const, credit: { score: 1_100, loans: [], next: 1, building: { level: 4 as const, since: 1, price: 1 } } }
    const property = companyValueView({ ...s, portfolio: pf })!.parts.find((p) => p.id === 'property')!
    expect(property.value).toBe(buildingValue(pf.seed, s.month, 4))
    expect(property.value).toBeGreaterThan(0)
  })

  it('counts the office, the debt and the reputation goodwill', () => {
    const s = away(begin(), 11)
    const pf = s.portfolio!
    const base = companyValueParts(pf, s.cash, s.month)
    expect(companyValueParts({ ...pf, level: 2 }, s.cash, s.month).parts.office).toBeGreaterThan(0)
    expect(companyValueParts({ ...pf, restructuring: { month: 2, count: 1, debt: 5_000, instalment: 100 } }, s.cash, s.month).total).toBe(base.total - 5_000)
    expect(companyValueParts({ ...pf, reputation: 0 }, s.cash, s.month).parts.reputation).toBe(0)
  })
})

describe('sector league', () => {
  it('ranks the player and the five rivals by value, deterministically', () => {
    const s = away(begin(3), 11)
    const table = leagueView(s)!
    expect(table.map((r) => r.rank)).toEqual([1, 2, 3, 4, 5, 6])
    expect(new Set(table.map((r) => r.id))).toEqual(new Set(['player', ...RIVAL_IDS]))
    for (let i = 1; i < table.length; i += 1) expect(table[i - 1].value).toBeGreaterThanOrEqual(table[i].value)
    expect(leagueView(away(begin(3), 11))).toEqual(table)
  })

  it('a tie keeps the player ahead', () => {
    const s = begin()
    const firms = rivalFirms(s.portfolio!.late)
    const value = leagueTable(s.portfolio!, s.cash, s.month, 'A', 'B').find((r) => r.id === 'kartal')!.value
    const tied = leagueTable({ ...s.portfolio!, history: [] }, value, s.month, 'A', 'B')
    expect(firms.kartal).toBeDefined()
    expect(tied.findIndex((r) => r.player)).toBeLessThan(tied.findIndex((r) => r.id === 'kartal'))
  })
})

describe('Yılın Bordrocusu', () => {
  it('is held at the December close while nobody watches, recorded, and waits to be shown', () => {
    const s = away(begin(5), 12)
    expect(s.month).toBeGreaterThan(12)
    const [first] = s.career!.ceremonies
    expect(first).toMatchObject({ year: 1, month: 12, kase: ceremonyKase(first.rank) })
    expect(isValidCeremony(first)).toBe(true)
    expect(validateGameState(s).ok).toBe(true)
    expect(pendingCeremony(s)?.year).toBe(1)
    expect(ceremonyHistory(s)[0].title).toBe(CEREMONY_TITLES[first.title].title)
    const seen = gameReducer(s, { type: 'ACK_CEREMONY' })
    expect(pendingCeremony(seen)).toBeNull()
    expect(gameReducer(seen, { type: 'ACK_CEREMONY' }).career).toBe(seen.career)
    // The clock never waited: the same absence in two parts gives the same game.
    const split = gameReducer(gameReducer(gameReducer(begin(5), { type: 'APP_PAUSE', now: T0 + 1 }), { type: 'TICK', now: T0 + 5 * HOUR_MS }), { type: 'TICK', now: T0 + 12 * HOUR_MS })
    expect(split.career).toEqual(s.career)
  })

  it('pays 5–15 Kaşe by rank and takes the old ladder for the title', () => {
    expect([1, 2, 3, 4, 5, 6].map(ceremonyKase)).toEqual([...CEREMONY_KASE])
    expect(Math.min(...CEREMONY_KASE)).toBe(5)
    expect(Math.max(...CEREMONY_KASE)).toBe(15)
    expect(CEREMONY_TITLES[ceremonyTitleIndex(135)].title).toBe('Bordro devi')
    expect(CEREMONY_TITLES[ceremonyTitleIndex(0)].title).toBe('Garajın inatçısı')
    const s = away(begin(5), 12)
    expect(holdCeremony(s.portfolio!, s.cash, 24)).toMatchObject({ year: 2, month: 24 })
  })

  it('rejects a broken ceremony or career', () => {
    const s = away(begin(5), 12)
    const good = s.career!.ceremonies[0]
    for (const bad of [{ ...good, kase: 99 }, { ...good, month: 13 }, { ...good, year: 2 }, { ...good, winner: 'nobody' }, { ...good, extra: 1 }]) expect(isValidCeremony(bad)).toBe(false)
    expect(isValidCareer(s.career, s.month)).toBe(true)
    expect(isValidCareer({ ...s.career, extra: 1 }, s.month)).toBe(false)
    expect(isValidCareer({ ...s.career, onTime: s.career!.best.onTime + 1 }, s.month)).toBe(false)
    expect(isValidCareer({ ...s.career, seen: 5 }, s.month)).toBe(false)
    expect(isValidCareer({ ...s.career, best: { ...s.career!.best, wins: 0, podiums: 0 } }, s.month)).toBe(s.career!.ceremonies[0].rank > 3)
    expect(validateGameState({ ...s, career: { ...s.career!, ceremonies: [{ ...good, kase: 1 }] } }).ok).toBe(false)
  })
})

describe('career records', () => {
  it('streaks reset on a late or wrong month and the best value stays', () => {
    const s = away(begin(), 6)
    const pf = s.portfolio!
    const report = pf.history.at(-1)!
    let career = updateCareer(emptyCareer(), pf, report, s.cash)
    career = updateCareer(career, pf, report, s.cash)
    expect([career.onTime, career.best.onTime]).toEqual(report.lines.every((l) => !l.late) ? [2, 2] : [0, 0])
    const late = { ...report, lines: report.lines.map((l) => ({ ...l, late: true })), penalty: 100 }
    const broken = updateCareer(career, pf, late, s.cash)
    expect([broken.onTime, broken.errorFree]).toEqual([0, 0])
    expect(broken.best.onTime).toBe(career.best.onTime)
    const idle = updateCareer(career, pf, { ...report, lines: [] }, s.cash)
    expect([idle.onTime, idle.errorFree]).toEqual([career.onTime, career.errorFree])
  })
})

const zero: GoalFacts = { clients: 0, onTime: 0, errorFree: 0, people: 0, level: 0, reputation: 0, value: 0, together: 0, bigFish: 0, branches: 0, podiums: 0, wins: 0, program: 0, modules: 0, fullSets: 0, fullTeam: 0, years: 0, recovered: 0, nightOwl: 0, stars: 0, masters: 0, cast: 0, haggles: 0, tenders: 0, fairBest: 0, catPets: 0 }

describe('achievement series', () => {
  it('~63 tiers in series, unique ids, 3 or 5 Kaşe each; unbuilt ones say what feeds them', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(60)
    expect(ACHIEVEMENTS.length).toBeLessThanOrEqual(70)
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length)
    for (const tier of ACHIEVEMENTS) {
      expect([3, 5]).toContain(tier.kase)
      expect(tier.available === (tier.fact !== null && !tier.needs), tier.id).toBe(true)
    }
    for (const s of ACHIEVEMENT_SERIES) if (!s.available) expect(s.needs, s.id).toBeTruthy()
  })

  it('each implemented tier is earned exactly at its target', () => {
    for (const series of ACHIEVEMENT_SERIES) {
      for (const tier of series.tiers) {
        if (!tier.available || !tier.fact) continue
        const below = newAchievements({ ...zero, [tier.fact]: tier.target - 1 }, {}).map((t) => t.id)
        const at = newAchievements({ ...zero, [tier.fact]: tier.target }, {}).map((t) => t.id)
        expect(below, tier.id).not.toContain(tier.id)
        expect(at, tier.id).toContain(tier.id)
        expect(newAchievements({ ...zero, [tier.fact]: tier.target }, { [tier.id]: 1 }).map((t) => t.id), tier.id).not.toContain(tier.id)
      }
    }
  })

  it('unbuilt tiers are never earned, whatever the facts', () => {
    const huge = Object.fromEntries(Object.keys(zero).map((key) => [key, 1e12])) as unknown as GoalFacts
    const ids = newAchievements(huge, {}).map((t) => t.id)
    for (const tier of ACHIEVEMENTS) expect(ids.includes(tier.id), tier.id).toBe(tier.available)
  })

  it('hidden series stay masked until earned', () => {
    const view = achievementsView(emptyWallet())
    const ashes = view.series.find((s) => s.id === 'ashes')!
    expect([ashes.name, ashes.tiers[0].title, ashes.next]).toEqual([HIDDEN_NAME, HIDDEN_NAME, null])
    const earned = achievementsView({ ...emptyWallet(), balance: 3, earned: 3, achievements: { 'ashes-1': 7 } })
    expect(earned.series.find((s) => s.id === 'ashes')!.tiers[0]).toMatchObject({ title: 'Küllerinden doğdu', earned: true, earnedAt: 7 })
  })

  it('shows the next tier with its progress', () => {
    const s = away(begin(), 6)
    const view = achievementsView(emptyWallet(), s)
    const clients = view.series.find((x) => x.id === 'clients')!
    expect(clients.next).toMatchObject({ id: 'clients-1', target: 5, value: Math.min(5, s.portfolio!.clients.length) })
    expect(view.total).toBe(ACHIEVEMENTS.filter((a) => a.available).length)
  })
})

describe('screens: wallet and prices', () => {
  it('the price list prices the month-finish for the weeks left and marks what is owned or affordable', () => {
    const s = begin()
    const list = kasePriceList({ ...emptyWallet(), balance: 130, earned: 130, owned: ['theme:gece'] }, s)
    expect(list.find((r) => r.id === 'finish-month')).toMatchObject({ price: 4, affordable: true })
    expect(list.find((r) => r.id === 'theme:gece')).toMatchObject({ owned: true, affordable: false })
    expect(list.find((r) => r.id === 'theme:gunbatimi')).toMatchObject({ affordable: false })
    expect(list.find((r) => r.id === 'tekir')).toMatchObject({ available: true, affordable: true })
    expect(list.find((r) => r.id === 'koksal-advisor')).toMatchObject({ available: false, affordable: false })
    expect(walletSummary(emptyWallet(), T0)).toEqual({ balance: 0, earned: 0, spent: 0, adKaseLeft: 6, adKaseMax: 6 })
  })
})

describe('ceremony texts', () => {
  it('every rank and ladder title reads coherently', () => {
    const consolation = /büyümedin|ama ayaktasın|az şey değil|yine de|neyse/i
    for (let rank = 1; rank <= RANK_LINES.length; rank += 1) {
      for (let title = 0; title < CEREMONY_TITLES.length; title += 1) {
        const t = ceremonyTexts(rank, title)
        for (const text of Object.values(t)) expect(text.length).toBeGreaterThan(0)
        expect(t.headline).toBe(rank === 1 ? 'Yılın Bordrocusu' : `${rank}. sıra`)
        expect(t.titleLine).toBe(`Unvan: ${CEREMONY_TITLES[title].title}`)
        if (rank === 1) expect(`${t.rankLine} ${t.blurb}`).not.toMatch(consolation)
        // The size blurb never judges: no word of rank or growth.
        expect(t.blurb).not.toMatch(/büyümedin|sıra|birinci|son sıra|kazan/i)
      }
    }
  })
})
