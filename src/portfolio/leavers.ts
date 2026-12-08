/**
 * People who leave the office on their own (stage E1): retirement at a month start, resignation, a rival's offer
 * taken. Nobody ever leaves silently: every departure is a `Leaver` with a reason line in `Portfolio.leavers` for the
 * month it happened, which the away summary and the feed read. The standing order `replace` (orders.ts) fills a
 * vacancy from the pool while the player is away; any hire by the player fills the oldest vacancy first.
 */
import { severancePay } from '../economy'
import { tl } from '../format'
import { hasKeys, isInt, isPlainObject } from '../guards'
import { pruneBoard } from './board'
import { ownPayrollFor } from './incentives'
import { titleOf } from '../crew'
import { candidateValue } from './card'
import type { Candidate, Employee, Portfolio } from './model'
import { ageAt, retires } from './people'

export const LEAVE_REASONS = ['retired', 'resigned', 'poached'] as const
export type LeaveReason = (typeof LEAVE_REASONS)[number]

export interface Leaver {
  id: string
  name: string
  level: number
  reason: LeaveReason
  severance: number // kuruş paid when they left (0 when nothing was owed)
  month: number
  text: string // the reason line, shown as is (feed, away summary, team screen)
  replaced?: true // the vacancy was filled by a later hire this month
}

/** Upper bound for one month's leavers in a save: far above the largest office's retirements. */
const MAX_LEAVERS = 250
const MAX_TEXT = 200

export const RETIRED_TEXT = (e: Pick<Employee, 'name' | 'tenure'>, age: number, severance: number): string =>
  `${e.name} ${age} yaşında emekli oldu (${Math.floor(e.tenure / 12)} yıl kıdem). Veda çayı içildi; kıdem tazminatı ${severance > 0 ? tl(severance) : 'yok'}.`

export function leaverOf(e: Pick<Employee, 'id' | 'name' | 'level'>, reason: LeaveReason, severance: number, month: number, text: string): Leaver {
  return { id: e.id, name: e.name, level: e.level, reason, severance, month, text }
}

/** The portfolio without these people: their board places go, the own-payroll work follows the smaller team. */
export function withoutPeople(pf: Portfolio, leavers: readonly Leaver[]): Portfolio {
  if (leavers.length === 0) return pf
  const gone = new Set(leavers.map((l) => l.id))
  const employees = pf.employees.filter((e) => !gone.has(e.id))
  const next = pruneBoard({ ...pf, employees, leavers: [...(pf.leavers ?? []), ...leavers] })
  if (pf.ownPayroll === undefined) return next
  const ownPayroll = Math.min(pf.ownPayroll, ownPayrollFor(next))
  return { ...next, ownPayroll: ownPayroll > 0 ? ownPayroll : undefined }
}

/**
 * The month start's retirements: everyone `retires` names leaves with severance (paid as a one-off of the new month).
 * Returns the severance so the caller takes it from the cash.
 */
export function retireStaff(pf: Portfolio, month: number): { portfolio: Portfolio; severance: number; leavers: Leaver[] } {
  const leaving = pf.employees.filter((e) => retires(e, month))
  if (leaving.length === 0) return { portfolio: pf, severance: 0, leavers: [] }
  const leavers = leaving.map((e) => {
    const severance = severancePay(e.salary, e.tenure)
    return leaverOf(e, 'retired', severance, month, RETIRED_TEXT(e, ageAt(e, month), severance))
  })
  const severance = leavers.reduce((sum, l) => sum + l.severance, 0)
  const portfolio = withoutPeople({ ...pf, oneOff: pf.oneOff + severance }, leavers)
  return { portfolio, severance, leavers }
}

/** Vacancies this month that no hire has filled yet, oldest first. */
export function openVacancies(pf: Pick<Portfolio, 'leavers'>): Leaver[] {
  return (pf.leavers ?? []).filter((l) => !l.replaced)
}

/** `count` hires fill the oldest open vacancies. */
export function fillVacancies(leavers: readonly Leaver[] | undefined, count: number): Leaver[] | undefined {
  if (!leavers) return leavers
  let left = count
  return leavers.map((l) => (l.replaced || left <= 0 ? l : (left -= 1, { ...l, replaced: true as const })))
}

/** Floor from which a vacancy can be filled by an agency hire (HIRE_BULK) when the pool has nobody fitting. */
export const AGENCY_FLOOR = 3

export type Replacement = { kind: 'pool'; candidate: Candidate } | { kind: 'agency'; level: number; title: string }

/**
 * Who the `replace` order hires for a vacancy: the pool candidate worth most per lira (candidateValue), or from the
 * third floor an agency hire at the leaver's grade. Nobody on the second floor's pool means the vacancy waits.
 */
export function replacementFor(pf: Portfolio, month: number, vacancy: Leaver): Replacement | null {
  const ranked = [...pf.candidates].sort((a, b) => candidateValue(b, pf, month) - candidateValue(a, pf, month))
  const best = ranked[0]
  if (best && (pf.level < AGENCY_FLOOR || candidateValue(best, pf, month) > 0)) return { kind: 'pool', candidate: best }
  return pf.level >= AGENCY_FLOOR ? { kind: 'agency', level: vacancy.level, title: titleOf(vacancy.level).toLocaleLowerCase('tr') } : null
}

export function isValidLeavers(value: unknown, month: number): boolean {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_LEAVERS) return false
  const ids = new Set<string>()
  return value.every((l) => {
    if (!isPlainObject(l) || !hasKeys(l, ['id', 'name', 'level', 'reason', 'severance', 'month', 'text'], ['replaced'])) return false
    if (typeof l.id !== 'string' || l.id.length === 0 || l.id.length > 24 || ids.has(l.id)) return false
    ids.add(l.id)
    return typeof l.name === 'string' && l.name.length > 0 && l.name.length <= 24 && isInt(l.level) && l.level >= 1 && l.level <= 5 &&
      (LEAVE_REASONS as readonly unknown[]).includes(l.reason) && isInt(l.severance) && l.severance >= 0 && l.month === month &&
      typeof l.text === 'string' && l.text.length > 0 && l.text.length <= MAX_TEXT && (l.replaced === undefined || l.replaced === true)
  })
}
