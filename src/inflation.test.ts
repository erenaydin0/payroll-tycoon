import { describe, expect, it } from 'vitest'
import { DISINFLATION_SPREAD, DISINFLATION_STEPS, HIGH_INFLATION, INDEX_BASE, LONG_RUN_INFLATION, SHOCK_POINTS, atIndex, goodsIndex, inflationPercent, isJanuary, priceIndex, priced, yearIndex, yearIndices, yearOf } from './inflation'

const seeds = Array.from({ length: 200 }, (_, i) => i * 37 + 5)

describe('inflation path', () => {
  it('is the same for the same seed and differs between seeds', () => {
    const path = (seed: number) => Array.from({ length: 25 }, (_, y) => inflationPercent(seed, y + 1))
    expect(path(42)).toEqual(path(42))
    expect(seeds.slice(0, 10).map((seed) => path(seed).join()).filter((p, i, all) => all.indexOf(p) === i).length).toBeGreaterThan(5)
  })

  it('runs hot for three years, comes down, then stays in the long-run band apart from shock years', () => {
    for (const seed of seeds) {
      for (let year = 1; year <= 3; year += 1) {
        expect(inflationPercent(seed, year)).toBeGreaterThanOrEqual(HIGH_INFLATION.min)
        expect(inflationPercent(seed, year)).toBeLessThanOrEqual(HIGH_INFLATION.max)
      }
      for (let year = 7; year <= 25; year += 1) {
        const rate = inflationPercent(seed, year)
        const calm = rate - (rate > LONG_RUN_INFLATION.max ? SHOCK_POINTS : 0)
        expect(calm).toBeGreaterThanOrEqual(LONG_RUN_INFLATION.min)
        expect(calm).toBeLessThanOrEqual(LONG_RUN_INFLATION.max)
      }
      const sixth = inflationPercent(seed, 6)
      expect(sixth - (sixth > DISINFLATION_STEPS[2] + DISINFLATION_SPREAD ? SHOCK_POINTS : 0)).toBeLessThan(HIGH_INFLATION.min)
    }
  })

  it('brings an occasional shock year', () => {
    const shocks = seeds.flatMap((seed) => Array.from({ length: 19 }, (_, y) => inflationPercent(seed, y + 7))).filter((rate) => rate > LONG_RUN_INFLATION.max).length
    expect(shocks / (seeds.length * 19)).toBeGreaterThan(0.04)
    expect(shocks / (seeds.length * 19)).toBeLessThan(0.15)
  })

  it('multiplies prices roughly 11 to 23 times over twenty years', () => {
    for (const seed of seeds) {
      const growth = yearIndex(seed, 21) / INDEX_BASE
      expect(growth).toBeGreaterThan(11)
      expect(growth).toBeLessThan(23)
    }
  })
})

describe('price index', () => {
  it('starts at the base, steps only in January and never falls', () => {
    expect(priceIndex(5, 1)).toBe(INDEX_BASE)
    expect(priceIndex(5, 12)).toBe(INDEX_BASE)
    expect(priceIndex(5, 13)).toBe(Math.round(INDEX_BASE * (100 + inflationPercent(5, 1)) / 100))
    for (let month = 2; month < 300; month += 1) {
      expect(priceIndex(5, month)).toBeGreaterThanOrEqual(priceIndex(5, month - 1))
      if (!isJanuary(month)) expect(priceIndex(5, month)).toBe(priceIndex(5, month - 1))
    }
  })

  it('knows the game year and its January', () => {
    expect([1, 12, 13, 24, 25].map(yearOf)).toEqual([1, 1, 2, 2, 3])
    expect([13, 25].every(isJanuary)).toBe(true)
    expect([1, 2, 12, 14].some(isJanuary)).toBe(false)
    expect(yearIndices(5, 30)).toEqual([yearIndex(5, 1), yearIndex(5, 2), yearIndex(5, 3)])
  })

  it('lets goods climb every quarter and meet the next January', () => {
    for (let month = 2; month < 120; month += 1) expect(goodsIndex(9, month)).toBeGreaterThanOrEqual(goodsIndex(9, month - 1))
    expect(goodsIndex(9, 13)).toBe(priceIndex(9, 13))
    expect(goodsIndex(9, 4)).toBeGreaterThan(goodsIndex(9, 3))
    expect(goodsIndex(9, 12)).toBeLessThan(priceIndex(9, 13))
  })

  it('prices amounts to whole liras and leaves base prices untouched', () => {
    expect(priced(3_303_000, INDEX_BASE)).toBe(3_303_000)
    expect(priced(3_303_000, 13_000)).toBe(4_293_900)
    expect(priced(3_000_000, 13_333) % 100).toBe(0)
    expect(atIndex(12_345, 15_000)).toBe(18_518)
  })
})
