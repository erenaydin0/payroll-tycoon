/**
 * What the company is worth (docs/MOBIL_GECIS.md 3): a pure selector the home screen, the sector league, the yearly
 * ceremony and the achievements all read. It is the sum of
 * - the cash (a deficit lowers it),
 * - the clients' business: one year of positive operating results at the recent run rate (purchases such as moves and
 *   gear are investments, so they are added back),
 * - the assets at half of today's price: the fitted office, the branch, the own program and its modules,
 * - property: the owned office building at this year's price (E4; it rises with inflation every January),
 * - reputation as goodwill: up to half a year's operating result more at 100 reputation,
 * minus the debts: every loan still owed and the restructuring debt (the overdraft is already the negative cash).
 * Never below zero.
 */
import { programDone } from './dev'
import { portfolioMonth, type OfficeLevel, type Portfolio } from './portfolio/model'
import { branchPrice, modulePrice, movePrice, programPrice } from './prices'
import { buildingValue, loanDebt, ownedBuilding } from './portfolio/creditRules'

/** Percent of today's price an asset adds to the company's value. */
export const ASSET_VALUE_PERCENT = 50
/** Goodwill: percent of the yearly operating result added per reputation point, /100 (100 reputation: +50%). */
export const GOODWILL_PER_REPUTATION = 50

export const VALUE_PART_IDS = ['cash', 'operations', 'office', 'property', 'branches', 'program', 'reputation', 'debt'] as const
export type ValuePartId = (typeof VALUE_PART_IDS)[number]

export const VALUE_PART_LABELS: Readonly<Record<ValuePartId, string>> = {
  cash: 'Kasa',
  operations: 'Müşteri gelirleri (bir yıllık işletme sonucu)',
  office: 'Ofis',
  property: 'Mülkler',
  branches: 'Şube',
  program: 'Bordro programı',
  reputation: 'İtibar',
  debt: 'Borçlar (krediler ve yapılandırma)',
}

export interface CompanyValue {
  parts: Record<ValuePartId, number> // kuruş; `debt` is zero or negative
  total: number // kuruş, never below zero
}

type ValueInput = Pick<Portfolio, 'history' | 'level' | 'seed' | 'reputation' | 'branch' | 'dev' | 'restructuring' | 'credit'>

const asset = (price: number) => Math.round(price * ASSET_VALUE_PERCENT / 100)

/** The value and its parts in month `month` (by default the month after the latest close). */
export function companyValueParts(pf: ValueInput, cash: number, month = portfolioMonth(pf)): CompanyValue {
  const annual = pf.history.reduce((sum, r) => sum + r.net + r.moveCost, 0) * 12 / Math.max(1, pf.history.length)
  const operations = Math.max(0, Math.round(annual))
  // The garage has no fit-out worth counting; every later floor is valued at its move-in bill.
  const office = pf.level > 1 ? asset(movePrice(pf, month, pf.level as OfficeLevel)) : 0
  const building = ownedBuilding(pf)
  const program = programDone(pf.dev) ? asset(programPrice(pf, month)) + pf.dev.modules.reduce((sum, id) => sum + asset(modulePrice(pf, month, id)), 0) : 0
  const parts: Record<ValuePartId, number> = {
    cash,
    operations,
    office,
    property: building ? buildingValue(pf.seed, month, building.level) : 0,
    branches: pf.branch ? asset(branchPrice(pf, month)) : 0,
    program,
    reputation: Math.round(operations * pf.reputation * GOODWILL_PER_REPUTATION / 10_000),
    debt: -(pf.restructuring?.debt ?? 0) - loanDebt(pf),
  }
  const total = VALUE_PART_IDS.reduce((sum, id) => sum + parts[id], 0)
  return { parts, total: Math.max(0, total) }
}

export function companyValue(pf: ValueInput, cash: number, month?: number): number {
  return companyValueParts(pf, cash, month).total
}
