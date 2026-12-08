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
  }, 20_000)

  it('the modern office is still ahead after two years', () => {
    expect(seeds.every((seed) => playOnce(policies.investor, seed, 24).level3At === 0)).toBe(true)
  }, 20_000)

  it('doing nothing stays poor compared with working the portfolio', () => {
    const med = (policy: Policy) => median(seeds.map((seed) => playOnce(policy, seed, 12).cash))
    expect(med(policies.careful)).toBeGreaterThan(med(policies.idle))
  }, 20_000)

  it('sensible play survives the first move and its first payrolls', () => {
    for (const seed of seeds) expect(playOnce(policies.managed, seed, 30).restructured, `seed ${seed}`).toBe(0)
  }, 20_000)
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
  }, 120_000)

  it('overloading the team costs reputation compared with sensible play', () => {
    // Reputation saturates at 100 within two years now, so compare after one year.
    expect(median(sample(policies.grinder, 12).map((r) => r.rep))).toBeLessThan(median(sample(policies.investor, 12).map((r) => r.rep)) - 4)
  }, 20_000)

  it('looking after people and clients pays: raises land and cash does not fall behind', () => {
    // 100 seeds: with 40 the 24-month cash medians of the two styles swing by several percent.
    const wide = Array.from({ length: 100 }, (_, i) => i * 37 + 5)
    const managed = wide.map((seed) => playOnce(policies.managed, seed, 24))
    const investor = wide.map((seed) => playOnce(policies.investor, seed, 24))
    // E2: fees catch up with inflation for everyone; `raise` is the real ask on top, so only one January counts here.
    const raise = (rows: typeof managed) => rows.reduce((n, r) => n + r.raise, 0) / rows.length
    expect(raise(managed)).toBeGreaterThan(1)
    expect(raise(managed)).toBeGreaterThan(raise(investor) + 1)
    expect(median(managed.map((r) => r.cash))).toBeGreaterThan(median(investor.map((r) => r.cash)) * 0.95)
  }, 20_000)

  it('offers per month stay in a playable range', () => {
    const offers = sample(policies.investor, 24).reduce((n, r) => n + r.offersPerMonth, 0) / seeds.length
    expect(offers).toBeGreaterThan(1)
    expect(offers).toBeLessThan(5)
  }, 20_000)
})

describe('careless play guard rails', () => {
  // A player who always taps the same button on event cards, or keeps overbooking, must not be pushed into restructuring.
  const seeds = Array.from({ length: 100 }, (_, i) => i * 37 + 5)

  it('always taking the first choice on event cards is never restructured', () => {
    for (const seed of seeds) expect(playOnce(policies.managed, seed, 60, 'a').restructured, `seed ${seed}`).toBe(0)
  }, 60_000)

  it('always taking the second choice on event cards is never restructured', () => {
    for (const seed of seeds) expect(playOnce(policies.managed, seed, 60, 'b').restructured, `seed ${seed}`).toBe(0)
  }, 60_000)

  it('the move to the small office waits for a reputation the bigger clients accept', () => {
    // Moving with a crashed reputation left only small clients and a one-person team that could not pay its way.
    const rows = seeds.map((seed) => playOnce(policies.managed, seed, 60, 'a'))
    expect(rows.filter((r) => r.level2At > 0).length).toBeGreaterThanOrEqual(seeds.length * 0.9)
    const overbooked = seeds.slice(0, 40).map((seed) => playOnce(policies.grinder, seed, 60))
    for (const r of overbooked) expect(r.restructured).toBe(0)
  }, 60_000)
})
