/**
 * The company's career: running streaks, best-ever records and the yearly ceremonies, updated once at every month
 * close (steps.ts). The account achievements read these records, so a long unattended `TICK` that passes a tier on
 * the way still shows it afterwards, and no heavy scan runs outside the month close.
 */
import { peopleFacts } from '../portfolio/castView'
import { hasExactKeys, isInt, isPlainObject } from '../guards'
import { priceIndex, real } from '../inflation'
import { journeyStats } from '../portfolio/month'
import type { Portfolio, PortfolioReport } from '../portfolio/model'
import { programDone } from '../dev'
import { hasFullSet } from '../shop'
import { companyValue } from '../valuation'
import { holdCeremony, isDecember, isValidCeremony, type CeremonyResult } from './ceremony'

/** The best value each record has reached. */
export interface CareerBest {
  clients: number
  onTime: number
  errorFree: number
  people: number // the founder and the payroll team
  level: number
  reputation: number
  value: number // company value in first-year prices (kuruş)
  together: number // longest unbroken client relationship (months)
  bigFish: number // the largest client's headcount
  branches: number
  program: number // 1 once the own program runs
  modules: number
  fullSets: number // people in a full gear set at once
  fullTeam: number // the largest team (founder included) all in full sets
  years: number // whole years run
  recovered: number // restructurings whose debt was paid off
  podiums: number // ceremonies in the top three
  wins: number // ceremonies won
  stars: number // 1 an epic on the team, 2 a legendary, 3 five legendaries at once (castView.ts peopleFacts)
  masters: number // Usta-grade people at once
  cast: number // named characters on the team at once (Tekir Abi, Köksal Bey, staff.ts)
}

export interface Career {
  onTime: number // closes in a row with every payroll on time (now)
  errorFree: number // closes in a row without error compensation (now)
  best: CareerBest
  ceremonies: CeremonyResult[] // the latest CEREMONY_HISTORY, oldest first
  seen: number // the latest ceremony year the player has been shown (0: none)
}

/** Ceremony results kept in the save (the counters in `best` keep the totals). */
export const CEREMONY_HISTORY = 20

export const BEST_KEYS = ['clients', 'onTime', 'errorFree', 'people', 'level', 'reputation', 'value', 'together', 'bigFish', 'branches', 'program', 'modules', 'fullSets', 'fullTeam', 'years', 'recovered', 'podiums', 'wins', 'stars', 'masters', 'cast'] as const satisfies readonly (keyof CareerBest)[]

export function emptyCareer(): Career {
  const best: CareerBest = { clients: 0, onTime: 0, errorFree: 0, people: 0, level: 0, reputation: 0, value: 0, together: 0, bigFish: 0, branches: 0, program: 0, modules: 0, fullSets: 0, fullTeam: 0, years: 0, recovered: 0, podiums: 0, wins: 0, stars: 0, masters: 0, cast: 0 }
  return { onTime: 0, errorFree: 0, best, ceremonies: [], seen: 0 }
}

/** The portfolio as it stands after the close (survivors, new reputation, updated journey and restructuring). */
type ClosedPortfolio = Pick<Portfolio, 'clients' | 'employees' | 'founderGear' | 'level' | 'reputation' | 'history' | 'journey' | 'branch' | 'dev' | 'restructuring' | 'seed' | 'late' | 'tekir' | 'koksal' | 'staff'>

/** People wearing a full, unworn set in month `month`, and the team size (the founder counts). */
function fullSets(pf: ClosedPortfolio, month: number): { equipped: number; total: number } {
  const gears = [pf.founderGear, ...pf.employees.map((e) => e.gear)]
  return { equipped: gears.filter((g) => hasFullSet(g, month)).length, total: gears.length }
}

/** Facts of the company now, the cheap and the close-time ones together. */
function snapshot(pf: ClosedPortfolio, report: PortfolioReport, cash: number, onTime: number, errorFree: number): Omit<CareerBest, 'podiums' | 'wins'> {
  const sets = fullSets(pf, report.month)
  const r = pf.restructuring
  return {
    clients: pf.clients.length,
    onTime,
    errorFree,
    people: pf.employees.length + 1,
    level: pf.level,
    reputation: pf.reputation,
    value: Math.floor(real(companyValue(pf, cash, report.month + 1), priceIndex(pf.seed, report.month))),
    together: journeyStats(pf).longest?.months ?? 0,
    bigFish: pf.clients.reduce((most, client) => Math.max(most, client.payrolls), 0),
    branches: pf.branch ? 1 : 0,
    program: programDone(pf.dev) ? 1 : 0,
    modules: pf.dev.modules.length,
    fullSets: sets.equipped,
    fullTeam: sets.equipped === sets.total ? sets.total : 0,
    years: Math.floor((report.month - 1) / 12),
    recovered: r ? r.count - (r.debt > 0 ? 1 : 0) : 0,
    ...peopleFacts(pf),
  }
}

/**
 * The career after the month `report.month` closed. In December the ceremony is held and recorded. A month with no
 * payroll work (no report lines) keeps the streaks where they are rather than counting as a clean month.
 */
export function updateCareer(previous: Career | undefined, pf: ClosedPortfolio, report: PortfolioReport, cash: number): Career {
  const career = previous ?? emptyCareer()
  const worked = report.lines.length > 0
  const onTime = worked ? (report.lines.every((line) => !line.late) ? career.onTime + 1 : 0) : career.onTime
  const errorFree = worked ? (report.penalty === 0 ? career.errorFree + 1 : 0) : career.errorFree
  const now = snapshot(pf, report, cash, onTime, errorFree)
  const ceremony = isDecember(report.month) ? holdCeremony(pf, cash, report.month) : null
  const best: CareerBest = { ...career.best }
  for (const key of BEST_KEYS) if (key !== 'podiums' && key !== 'wins') best[key] = Math.max(best[key], now[key])
  if (ceremony) {
    best.podiums += Number(ceremony.rank <= 3)
    best.wins += Number(ceremony.rank === 1)
  }
  return {
    onTime,
    errorFree,
    best,
    ceremonies: ceremony ? [...career.ceremonies, ceremony].slice(-CEREMONY_HISTORY) : career.ceremonies,
    seen: career.seen,
  }
}

/** The newest ceremony the player has not been shown yet. */
export function unseenCeremony(career: Career | undefined): CeremonyResult | null {
  const latest = career?.ceremonies.at(-1)
  return latest && latest.year > career!.seen ? latest : null
}

export function isValidCareer(value: unknown, month: number): value is Career {
  if (!isPlainObject(value) || !hasExactKeys(value, ['onTime', 'errorFree', 'best', 'ceremonies', 'seen'])) return false
  const { onTime, errorFree, best, ceremonies, seen } = value
  if (!isPlainObject(best) || !hasExactKeys(best, BEST_KEYS) || !BEST_KEYS.every((key) => isInt(best[key]) && (best[key] as number) >= 0)) return false
  if (!isInt(onTime) || onTime < 0 || onTime > (best.onTime as number) || !isInt(errorFree) || errorFree < 0 || errorFree > (best.errorFree as number)) return false
  if (!Array.isArray(ceremonies) || ceremonies.length > CEREMONY_HISTORY || !ceremonies.every(isValidCeremony)) return false
  const years = ceremonies.map((c) => c.year)
  if (years.some((year, i) => i > 0 && year <= years[i - 1]) || ceremonies.some((c) => c.month > month)) return false
  if ((best.podiums as number) < ceremonies.filter((c) => c.rank <= 3).length || (best.wins as number) < ceremonies.filter((c) => c.rank === 1).length || (best.wins as number) > (best.podiums as number)) return false
  return isInt(seen) && seen >= 0 && seen <= (years.at(-1) ?? 0)
}
