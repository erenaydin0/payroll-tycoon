import type { CatalogClient } from './portfolio/catalog'
import type { OfficeLevel } from './portfolio/model'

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

export function clientFee(entry: CatalogClient, payrolls: number, raise = 0): number {
  return Math.round(workloadSb(entry, payrolls) * SB_FEE * (100 + raise) / 100)
}

export const LEVEL_PAY = [1.0, 2.0, 2.8, 3.6, 4.5]
export const LEVEL_CAPACITY = [100, 180, 260, 300, 380]

export function grossSalary(level: number, traitPercent = 0): number {
  return Math.round(MINIMUM_WAGE * LEVEL_PAY[level - 1] * (100 + traitPercent) / 100)
}

export function employerCost(gross: number): number {
  return gross + Math.round(gross * SGK_EMPLOYER_PERCENT / 100)
}

/** Severance for someone who leaves the company: the one rule every dismissal uses. */
export function severancePay(salary: number, _tenure: number): number {
  return salary
}

export const FOUNDER_CAPACITY = 120
export const FOUNDER_DRAW: Record<OfficeLevel, number> = {
  1: 3_000_000, 2: 6_000_000, 3: 10_000_000, 4: 16_000_000, 5: 30_000_000,
}
export const GOKSEL_SALARY = 25_000_000
export const TEKIN_SALARY = MINIMUM_WAGE

export const OFFICES: Record<OfficeLevel, { area: number; people: number; rent: number; moveCost: number; terms: { clients?: number; sb?: number; cash: number; reputation: number } }> = {
  1: { area: 0, people: 1, rent: 300_000, moveCost: 0, terms: { cash: 0, reputation: 0 } },
  2: { area: 60, people: 5, rent: 4_000_000, moveCost: 15_000_000, terms: { clients: 8, cash: 58_000_000, reputation: 35 } },
  3: { area: 250, people: 20, rent: 30_000_000, moveCost: 150_000_000, terms: { sb: 1_200, cash: 930_000_000, reputation: 50 } },
  4: { area: 700, people: 60, rent: 168_000_000, moveCost: 800_000_000, terms: { sb: 5_000, cash: 5_900_000_000, reputation: 70 } },
  5: { area: 2_500, people: 200, rent: 600_000_000, moveCost: 3_000_000_000, terms: { sb: 15_000, cash: 35_000_000_000, reputation: 85 } },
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

export function programMultiplier(on: boolean, ownProgram: boolean, modules = 0): number {
  return ownProgram ? OWN_PROGRAM_MULTIPLIER * (100 + MODULE_CAPACITY_PERCENT * modules) / 100 : on ? PROGRAM_MULTIPLIER : 1
}
