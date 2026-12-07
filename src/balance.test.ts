/** Balance guard rails: the bots in balanceBot.ts play many seeds and the outcomes must stay in range. The long printed report is `npm run balance`. */
import { describe, expect, it } from 'vitest'
import { median, playOnce, policies, type Policy } from './balanceBot'

describe('economy guard rails', () => {
  const seeds = Array.from({ length: 40 }, (_, i) => i * 37 + 5)

  it('investing play reaches the small office around month 16', () => {
    const arrivals = seeds.map((seed) => playOnce(policies.investor, seed, 24).level2At)
    expect(arrivals.filter((month) => month > 0)).toHaveLength(seeds.length)
    expect(median(arrivals)).toBeGreaterThanOrEqual(13)
    expect(median(arrivals)).toBeLessThanOrEqual(19)
    expect(Math.min(...arrivals)).toBeGreaterThan(8)
  })

  it('the modern office is still ahead after two years', () => {
    expect(seeds.every((seed) => playOnce(policies.investor, seed, 24).level3At === 0)).toBe(true)
  })

  it('doing nothing stays poor compared with working the portfolio', () => {
    const med = (policy: Policy) => median(seeds.map((seed) => playOnce(policy, seed, 12).cash))
    expect(med(policies.careful)).toBeGreaterThan(med(policies.idle))
  })

  it('sensible play survives the first move and its first payrolls', () => {
    for (const seed of seeds) expect(playOnce(policies.managed, seed, 30).bankrupt, `seed ${seed}`).toBe(false)
  })
})

describe('people and client guard rails', () => {
  const seeds = Array.from({ length: 40 }, (_, i) => i * 37 + 5)
  const sample = (policy: Policy, months: number) => seeds.map((seed) => playOnce(policy, seed, months))

  it('morale neither collapses nor saturates for normal play', () => {
    const scenarios = [[policies.investor, 24], [policies.managed, 24], [policies.managed, 120]] as const
    for (const [policy, months] of scenarios) {
      const moods = sample(policy, months).filter((r) => r.endingMood >= 0)
      expect(moods.length).toBeGreaterThan(seeds.length / 2)
      expect(median(moods.map((r) => r.mood))).toBeGreaterThanOrEqual(60)
      expect(median(moods.map((r) => r.mood))).toBeLessThanOrEqual(85)
      expect(median(moods.map((r) => r.endingMood))).toBeGreaterThanOrEqual(60)
      expect(median(moods.map((r) => r.endingMood))).toBeLessThanOrEqual(85)
      expect(Math.max(...moods.map((r) => r.endingMood))).toBeLessThan(90)
    }
  }, 30_000)

  it('overloading the team costs reputation compared with sensible play', () => {
    // Reputation saturates at 100 within two years now, so compare after one year.
    expect(median(sample(policies.grinder, 12).map((r) => r.rep))).toBeLessThan(median(sample(policies.investor, 12).map((r) => r.rep)) - 4)
  })

  it('looking after people and clients pays: raises land and cash does not fall behind', () => {
    const managed = sample(policies.managed, 24)
    const investor = sample(policies.investor, 24)
    expect(managed.reduce((n, r) => n + r.raise, 0) / managed.length).toBeGreaterThan(5)
    expect(median(managed.map((r) => r.cash))).toBeGreaterThan(median(investor.map((r) => r.cash)) * 0.95)
  })

  it('offers per month stay in a playable range', () => {
    const offers = sample(policies.investor, 24).reduce((n, r) => n + r.offersPerMonth, 0) / seeds.length
    expect(offers).toBeGreaterThan(1)
    expect(offers).toBeLessThan(5)
  })
})
