import type { CatalogClient } from './portfolio/catalog'
import type { OfficeLevel } from './portfolio/model'
import { INDEX_BASE, priced } from './inflation'

/** Gross minimum wage in first-year (2026) prices; minimumWage gives it at a later price level. */
export const MINIMUM_WAGE = 3_303_000
export const SGK_EMPLOYER_PERCENT = 21.75
export const SB_FEE = 50_000

export type SizeId = 'micro' | 'small' | 'medium' | 'large' | 'corporate' | 'giant'
export const SIZE_BANDS: Record<SizeId, { label: string; min: number; max: number; sb: number; level: OfficeLevel }> = {
  micro: { label: 'Mikro', min: 2, max: 9, sb: 1.3, level: 1 },
  small: { label: 'Küçük', min: 10, max: 49, sb: 1.1, level: 1 },
  medium: { label: 'Orta', min: 50, max: 249, sb: 1, level: 2 },
  large: { label: 'Büyük', min: 250, max: 999, sb: 0.8, level: 3 },
  corporate: { label: 'Kurumsal', min: 1_000, max: 4_999, sb: 0.7, level: 4 },
  giant: { label: 'Dev', min: 5_000, max: 30_000, sb: 0.6, level: 5 },
}

const SIZE_IDS = Object.keys(SIZE_BANDS) as SizeId[]

export function sizeOf(payrolls: number): SizeId {
  return SIZE_IDS.find((id) => payrolls <= SIZE_BANDS[id].max) ?? 'giant'
}

/** Size and sector multipliers each have one decimal place. */
export const roundSb = (sb: number): number => Math.round(sb * 100) / 100

export function workloadSb(entry: CatalogClient, payrolls: number): number {
  return roundSb(payrolls * SIZE_BANDS[sizeOf(payrolls)].sb * entry.complexity / 10)
}

/** A client's monthly fee: list price per sb at the contract's price level (`feeIndex`) plus its real raise. */
export function clientFee(entry: CatalogClient, payrolls: number, raise = 0, feeIndex = INDEX_BASE): number {
  const base = workloadSb(entry, payrolls) * SB_FEE * (100 + raise) / 100
  return Math.round(feeIndex === INDEX_BASE ? base : base * (feeIndex / INDEX_BASE))
}

/** The gross minimum wage at a price level: it rises every January with the year's inflation. */
export function minimumWage(index: number): number {
  return priced(MINIMUM_WAGE, index)
}

export const LEVEL_PAY = [1.0, 2.0, 2.8, 3.6, 4.5]
export const LEVEL_CAPACITY = [100, 180, 260, 300, 380]

export function grossSalary(level: number, traitPercent = 0, wage = MINIMUM_WAGE): number {
  return Math.round(wage * LEVEL_PAY[level - 1] * (100 + traitPercent) / 100)
}

/** Salary band of an employee at a minimum wage: the grade's base pay up to twice that. */
export function salaryBand(level: number, traitPercent: number, wage: number): { min: number; max: number } {
  const min = grossSalary(level, traitPercent, wage)
  return { min, max: 2 * min }
}

/**
 * The January raise: the salary before any July interim raise, grown by the year's inflation, kept inside the
 * grade's new band (so nobody falls under the new minimum wage of their grade).
 */
export function januarySalary(salary: number, band: { min: number; max: number }, oldIndex: number, newIndex: number, interimPercent = 0): number {
  const before = salary * 100 / (100 + interimPercent)
  return Math.max(band.min, Math.min(band.max, Math.round(before * newIndex / oldIndex)))
}

/** The July interim raise: a percent of the salary now, within the grade's band. */
export function interimSalary(salary: number, band: { min: number; max: number }, percent: number): number {
  return Math.max(band.min, Math.min(band.max, Math.round(salary * (100 + percent) / 100)))
}

export function employerCost(gross: number): number {
  return gross + Math.round(gross * SGK_EMPLOYER_PERCENT / 100)
}

/** Corporate tax on a month's profit, from the second floor on; the garage is a sole trader and pays none here. */
export const CORPORATE_TAX_PERCENT = 22
export const CORPORATE_TAX_LEVEL = 2
export function corporateTax(level: number, profit: number, percent: number = CORPORATE_TAX_PERCENT): number {
  return level >= CORPORATE_TAX_LEVEL && profit > 0 ? Math.round(profit * percent / 100) : 0
}

/** Severance for someone who leaves the company: the one rule every dismissal uses. Months of service before it is owed (Turkish law: one full year). */
export const SEVERANCE_MIN_TENURE = 12
/**
 * Severance (kıdem tazminatı): one gross monthly salary for every year worked, counted pro rata by month once the
 * first full year is done; nothing before that.
 */
export function severancePay(salary: number, tenure: number): number {
  return tenure < SEVERANCE_MIN_TENURE ? 0 : Math.round(salary * tenure / 12)
}

export const FOUNDER_CAPACITY = 120
export const FOUNDER_DRAW: Record<OfficeLevel, number> = {
  1: 3_000_000, 2: 6_000_000, 3: 10_000_000, 4: 16_000_000, 5: 30_000_000,
}
/** Köksal Bey's and Tekir Abi's monthly gross pay in first-year prices; both rise with the price level. */
export const KOKSAL_SALARY = 25_000_000
export const TEKIR_SALARY = MINIMUM_WAGE
export const koksalSalary = (index: number): number => priced(KOKSAL_SALARY, index)
export const tekirSalary = (index: number): number => minimumWage(index)

export const OFFICES: Record<OfficeLevel, { area: number; people: number; rent: number; moveCost: number; terms: { clients?: number; sb?: number; cash: number; reputation: number } }> = {
  1: { area: 0, people: 1, rent: 300_000, moveCost: 0, terms: { cash: 0, reputation: 0 } },
  2: { area: 60, people: 5, rent: 4_000_000, moveCost: 15_000_000, terms: { clients: 8, cash: 63_800_000, reputation: 35 } },
  3: { area: 250, people: 20, rent: 30_000_000, moveCost: 150_000_000, terms: { sb: 1_200, cash: 651_000_000, reputation: 50 } },
  4: { area: 700, people: 60, rent: 168_000_000, moveCost: 800_000_000, terms: { sb: 5_000, cash: 5_900_000_000, reputation: 70 } },
  5: { area: 2_500, people: 200, rent: 600_000_000, moveCost: 3_000_000_000, terms: { sb: 15_000, cash: 50_000_000_000, reputation: 85 } },
}
export type OfficeSpec = (typeof OFFICES)[OfficeLevel]
/**
 * An office at a price level: the rent and the cash term follow the yearly price index; the move cost is fit-out
 * and follows the quarterly goods index. Clients, workload and reputation terms are real.
 */
export function officeAt(level: OfficeLevel, prices: number, goods = prices): OfficeSpec {
  const office = OFFICES[level]
  return { ...office, rent: priced(office.rent, prices), moveCost: priced(office.moveCost, goods), terms: { ...office.terms, cash: priced(office.terms.cash, prices) } }
}
export const HOT_DESK = { fromLevel: 3, extraPercent: 20, capacityPercent: -5 }

export function headcountLimit(level: OfficeLevel): number {
  const { people } = OFFICES[level]
  return level < HOT_DESK.fromLevel ? people : Math.floor(people * (100 + HOT_DESK.extraPercent) / 100)
}

export const LICENCE = { excel: 50_000, program: 450_000 }
export const PROGRAM_LEVEL = 2
export const PROGRAM_MULTIPLIER = 1.5
export const OWN_PROGRAM_MULTIPLIER = 2
export const MODULE_CAPACITY_PERCENT = 5

// Full office turnover at the reference prices in the economy plan.
const TYPICAL_REVENUE: Record<OfficeLevel, number> = {
  1: 6_000_000, 2: 61_500_000, 3: 276_000_000, 4: 891_000_000, 5: 3_960_000_000,
}

/** A share of a typical office's monthly turnover, in basis points, at a price level; rounded to whole liras. */
export function revenueShare(level: OfficeLevel, basisPoints: number, index = INDEX_BASE): number {
  return Math.round(TYPICAL_REVENUE[level] * (index / INDEX_BASE) * basisPoints / 1_000_000) * 100
}

export function programMultiplier(on: boolean, ownProgram: boolean, modules = 0): number {
  return ownProgram ? OWN_PROGRAM_MULTIPLIER * (100 + MODULE_CAPACITY_PERCENT * modules) / 100 : on ? PROGRAM_MULTIPLIER : 1
}
