/**
 * What changed in the team that the player should read (E2): this month's leavers with their reason lines, open
 * vacancies and retirements coming up. The texts are the core's (leavers.ts); this only picks who and when.
 */
import { DERYA } from './staff'
import { retirementMonth } from './people'
import { openVacancies, type Leaver } from './leavers'
import { spanText } from '../format'
import type { Portfolio } from './model'

/** Months ahead a retirement is announced on the team screen, and the one month the feed announces it. */
export const RETIRE_NOTICE_MONTHS = 6
export const RETIRE_FEED_MONTHS = 3

export interface Retiring { id: string; name: string; retiresIn: number }

export interface PeopleNews {
  leavers: Leaver[] // this month's (retired, resigned, poached), oldest first
  vacancies: number // of them no hire has filled yet
  retiring: Retiring[] // within RETIRE_NOTICE_MONTHS, soonest first
}

export function retirementsWithin(pf: Pick<Portfolio, 'employees'>, month: number, months: number): Retiring[] {
  return pf.employees
    .map((e) => ({ id: e.id, name: e.name, retiresIn: retirementMonth(e, month) - month }))
    .filter((r) => r.retiresIn <= months)
    .sort((a, b) => a.retiresIn - b.retiresIn || a.name.localeCompare(b.name, 'tr'))
}

export function peopleNews(pf: Pick<Portfolio, 'employees' | 'leavers'>, month: number): PeopleNews {
  return { leavers: pf.leavers ?? [], vacancies: openVacancies(pf).length, retiring: retirementsWithin(pf, month, RETIRE_NOTICE_MONTHS) }
}

/** Only the people whose retirement is exactly `months` away (the feed's one announcement). */
export const retiringIn = (pf: Pick<Portfolio, 'employees'>, month: number, months: number): Retiring[] =>
  retirementsWithin(pf, month, months).filter((r) => r.retiresIn === months)

export type Band = 'low' | 'mid' | 'high'

/** The resignation chance (percent a month) as a word: high from Derya Hanım's own warning line (DERYA.riskChance). */
export const riskBand = (chance: number): Band => (chance >= DERYA.riskChance ? 'high' : chance >= 0.5 ? 'mid' : 'low')

/** How much a rival wants a person (poachScore) as a word. */
export const POACH_MID = 20
export const POACH_HIGH = 40
export const poachBand = (score: number): Band => (score >= POACH_HIGH ? 'high' : score >= POACH_MID ? 'mid' : 'low')

/** The one line for a retirement coming up (team screen, report, return summary, feed all say it this way). */
export const retiringText = (r: Retiring): string => (r.retiresIn <= 0 ? `${r.name} bu ay emekli oluyor.` : `${r.name} ${spanText(r.retiresIn)} sonra emekli olacak.`)

/** The lines of everything that changed in the team: this month's leavers (core texts) and retirements coming up. */
export const peopleLines = (pf: Pick<Portfolio, 'employees' | 'leavers'>, month: number, months = RETIRE_FEED_MONTHS): string[] =>
  [...(pf.leavers ?? []).map((l) => l.text), ...retirementsWithin(pf, month, months).map(retiringText)]
