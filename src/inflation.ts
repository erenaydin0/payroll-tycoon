/**
 * Payroll Tycoon - the price level over a game. Every game has its own seeded inflation path: high in the first
 * years, then a disinflation programme down to a long single-digit-to-low-teens band, with an occasional shock
 * year. Prices, wages and rents step up in January; goods (equipment and decor) step up every quarter.
 *
 * Indices are integers in basis points: INDEX_BASE is the price level of the first game year (2026 prices).
 */
import { mulberry32 } from './portfolio/random'

export const INDEX_BASE = 10_000
export const MONTHS_PER_YEAR = 12
/** The first three years run hot. */
export const HIGH_YEARS = 3
export const HIGH_INFLATION = { min: 25, max: 35 }
/** Years 4 to 6 come down a few points a year: the floor of each year's range. */
export const DISINFLATION_STEPS: readonly number[] = [18, 14, 11]
export const DISINFLATION_SPREAD = 6
/** From the seventh year on the rate moves inside this band. */
export const LONG_RUN_INFLATION = { min: 8, max: 12 }
/** A shock year adds this many points; it cannot happen in the hot years. */
export const SHOCK_POINTS = 10
export const SHOCK_CHANCE_PERCENT = 8
/** Years with at least this much inflation bring a July interim raise card. */
export const INTERIM_RAISE_INFLATION = 25

/** Game year of a game month: months 1–12 are year 1. */
export function yearOf(month: number): number {
  return Math.floor((Math.max(1, month) - 1) / MONTHS_PER_YEAR) + 1
}

/** First game month (January) of a game year. */
export function januaryOf(year: number): number {
  return (year - 1) * MONTHS_PER_YEAR + 1
}

export const isJanuary = (month: number): boolean => month > 1 && (month - 1) % MONTHS_PER_YEAR === 0

/** Yearly inflation in whole percent for a game year: what prices rise by in the January that follows it. */
export function inflationPercent(seed: number, year: number): number {
  const rand = mulberry32((seed * 2_654_435 + year * 97_301 + 17) >>> 0)
  const roll = rand()
  if (year <= HIGH_YEARS) return HIGH_INFLATION.min + Math.floor(roll * (HIGH_INFLATION.max - HIGH_INFLATION.min + 1))
  const step = DISINFLATION_STEPS[year - HIGH_YEARS - 1]
  const base = step !== undefined
    ? step + Math.floor(roll * (DISINFLATION_SPREAD + 1))
    : LONG_RUN_INFLATION.min + Math.floor(roll * (LONG_RUN_INFLATION.max - LONG_RUN_INFLATION.min + 1))
  return base + (rand() * 100 < SHOCK_CHANCE_PERCENT ? SHOCK_POINTS : 0)
}

const yearly = new Map<number, number[]>()

/** Price index of a game year (year 1 = INDEX_BASE), compounded from the yearly rates and rounded each January. */
export function yearIndex(seed: number, year: number): number {
  let path = yearly.get(seed)
  if (!path) {
    path = [INDEX_BASE]
    yearly.set(seed, path)
  }
  while (path.length < year) {
    const last = path[path.length - 1]
    path.push(Math.round(last * (100 + inflationPercent(seed, path.length)) / 100))
  }
  return path[Math.max(1, year) - 1]
}

/** The price level of a game month: rents, wages, fees and fixed prices follow it and step up each January. */
export function priceIndex(seed: number, month: number): number {
  return yearIndex(seed, yearOf(month))
}

/** Every price level a contract signed by `month` can carry: the indices of years 1..yearOf(month). */
export function yearIndices(seed: number, month: number): number[] {
  return Array.from({ length: yearOf(month) }, (_, i) => yearIndex(seed, i + 1))
}

/** Equipment, decor and other goods: a quarter of the year's inflation lands every three months. */
export function goodsIndex(seed: number, month: number): number {
  const year = yearOf(month)
  const quarter = Math.floor(((Math.max(1, month) - 1) % MONTHS_PER_YEAR) / 3)
  const start = yearIndex(seed, year)
  return Math.round(start + (yearIndex(seed, year + 1) - start) * quarter / 4)
}

/** An amount at a price level, to the kuruş. */
export function atIndex(amount: number, index: number): number {
  return index === INDEX_BASE ? amount : Math.round(amount * (index / INDEX_BASE))
}

/** A posted price at a price level: rounded to whole liras. */
export function priced(amount: number, index: number): number {
  return index === INDEX_BASE ? amount : Math.round(amount * (index / INDEX_BASE) / 100) * 100
}

/** An amount in first-year prices (for comparing results across years). */
export function real(amount: number, index: number): number {
  return amount * INDEX_BASE / index
}

/** Percent an index rose from `from` to `to` (rounded). */
export function risePercent(from: number, to: number): number {
  return Math.round((to / from - 1) * 100)
}

export const INTERIM_RAISE_MONTH = 7 // July
/** Whether a game month is the July that brings the interim raise card (a high-inflation year). */
export function interimRaiseDue(seed: number, month: number): boolean {
  return (month - 1) % MONTHS_PER_YEAR === INTERIM_RAISE_MONTH - 1 && inflationPercent(seed, yearOf(month)) >= INTERIM_RAISE_INFLATION
}

/** The interim raise offered in July: half the year's inflation, in whole percent. */
export function interimRaisePercent(seed: number, month: number): number {
  return Math.round(inflationPercent(seed, yearOf(month)) / 2)
}
