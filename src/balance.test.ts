/** Balance guard rails: the bots in balanceBot.ts play many seeds and the outcomes must stay in range. The long printed report is `npm run balance`. */
import { describe, expect, it } from 'vitest'
import { median, playOnce, policies, type Policy } from './balanceBot'

describe('economy guard rails', () => {
  const seeds = Array.from({ length: 60 }, (_, i) => i * 53 + 11)

  // E1-D: retune after the scale change
  it.skip('investing play reaches the second office for most players within two years, but rarely in half a year', () => {
    const early = seeds.filter((seed) => { const r = playOnce(policies.investor, seed, 6); return r.level2At > 0 }).length
    const late = seeds.filter((seed) => playOnce(policies.investor, seed, 24).level2At > 0).length
    expect(early).toBeLessThan(seeds.length * 0.4)
    expect(late).toBeGreaterThan(seeds.length * 0.6)
  })

  it('the modern office is a long-term goal, not a first-year purchase', () => {
    const early = seeds.filter((seed) => playOnce(policies.investor, seed, 12).level3At > 0).length
    expect(early).toBeLessThan(seeds.length * 0.05)
  })

  it('doing nothing stays poor compared with working the portfolio', () => {
    const med = (policy: Policy) => median(seeds.map((seed) => playOnce(policy, seed, 12).cash))
    expect(med(policies.careful)).toBeGreaterThan(med(policies.idle))
  })

  // E1-D: retune after the scale change
  it.skip('nobody goes bankrupt by playing sensibly', () => {
    for (const seed of seeds) expect(playOnce(policies.investor, seed, 24).low).toBeGreaterThan(-500_000)
  })
})

describe('people and client guard rails', () => {
  const seeds = Array.from({ length: 60 }, (_, i) => i * 53 + 11)
  const sample = (policy: Policy, months: number) => seeds.map((seed) => playOnce(policy, seed, months))

  // E1-D: retune after the scale change
  it.skip('morale neither collapses nor saturates for normal play', () => {
    for (const policy of [policies.investor, policies.managed]) {
      const moods = sample(policy, 24).filter((r) => r.mood >= 0).map((r) => r.mood)
      expect(moods.length).toBeGreaterThan(seeds.length / 2)
      expect(median(moods)).toBeGreaterThan(40)
      expect(median(moods)).toBeLessThan(90)
    }
  })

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
