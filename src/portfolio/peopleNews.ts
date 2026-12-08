/**
 * Who retires when (E2): the part the startup path reads (the feed's one announcement). The team screen's news, the
 * words for risk bands and the return summary lines are in peopleText.ts, which only the lazy screens import.
 */
import { retirementMonth } from './people'
import type { Portfolio } from './model'

/** Months ahead a retirement is announced on the team screen, and the one month the feed announces it. */
export const RETIRE_NOTICE_MONTHS = 6
export const RETIRE_FEED_MONTHS = 3

export interface Retiring { id: string; name: string; retiresIn: number }

/** Only the people whose retirement is exactly `months` away (the feed's one announcement). */
export const retiringIn = (pf: Pick<Portfolio, 'employees'>, month: number, months: number): Retiring[] =>
  pf.employees.filter((e) => retirementMonth(e, month) - month === months).map((e) => ({ id: e.id, name: e.name, retiresIn: months }))
