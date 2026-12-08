/**
 * The real-time clock: how long a game month lasts, where the current week started and when the office closes
 * while the player is away. Pure data and arithmetic; time only ever enters through an action's `now` (epoch ms).
 */
import { programDone } from '../dev'
import { hasExactKeys, hasKeys, isInt, isPlainObject } from '../guards'
import { WEEKS_PER_MONTH, type Portfolio } from '../portfolio/model'

export const MINUTE_MS = 60_000
export const HOUR_MS = 60 * MINUTE_MS
export const DAY_MS = 24 * HOUR_MS
/** One game month is one real hour on every floor: four 15-minute weeks. */
export const MONTH_MS = HOUR_MS
/** The first played month (the contract starts the portfolio in February). */
export const FIRST_MONTH = 2
/** The first three garage months are short so a first session sees the whole loop. */
export const OPENING_MONTHS_MS: readonly number[] = [3 * MINUTE_MS, 5 * MINUTE_MS, 10 * MINUTE_MS]
/** Percent shorter months: the payroll program subscription, the own program (+ each module) and VIP. */
export const BASIC_PROGRAM_SHORTER = 10
export const OWN_PROGRAM_SHORTER = 20
export const MODULE_SHORTER = 5
export const VIP_SHORTER = 25
/** How long the office keeps working after the player's last visit before it closes and waits. */
export const OFFLINE_LIMIT_MS = 12 * HOUR_MS
export const VIP_OFFLINE_LIMIT_MS = 24 * HOUR_MS
/** Coffee break (garage only): one charge every four real hours, at most two stored. */
export const COFFEE_PERIOD_MS = 4 * HOUR_MS
export const COFFEE_MAX = 2
export const COFFEE_START = 1
/** Rewarded-ad week skips per real day, from the second floor on. */
export const AD_SKIPS_PER_DAY = 4
/** Rewarded-ad second chances at the negotiation table a day (F1, placements.ts 'second-chance'). */
export const SECOND_CHANCES_PER_DAY = 2
export const AD_SKIP_LEVEL = 2
/** Vacation mode freezes the clock for at most this many days. */
export const VACATION_MAX_DAYS = 7

export interface Clock {
  weekStartedAt: number // when the current week began, on the flowing timeline (in the future during a vacation)
  weekMs: number // length of the current week, fixed when the week began
  lastTickAt: number // the latest time seen; an earlier `now` changes nothing
  closesAt: number // the office works until here without the player, then waits ("closed")
  away: boolean // the app reported going to the background: orders run and the return summary collects
  vacationUntil?: number // vacation mode: the clock stands still until here
  coffee: { stock: number; since: number } // coffee-break charges and the time the next one started filling
  ads: { day: number; skips: number; bonus: boolean; chances?: number } // today's (local day number) rewarded-ad uses (chances: F1 second chances)
}

type LengthInput = Pick<Portfolio, 'level' | 'program' | 'dev'>

/** Real length of game month `month` on this floor, with the payroll program and VIP shortening it. */
export function monthLengthMs(month: number, pf: LengthInput, vip = false): number {
  const opening = month - FIRST_MONTH
  const base = pf.level === 1 && opening >= 0 && opening < OPENING_MONTHS_MS.length ? OPENING_MONTHS_MS[opening] : MONTH_MS
  const program = programDone(pf.dev) ? OWN_PROGRAM_SHORTER + MODULE_SHORTER * pf.dev.modules.length : pf.program ? BASIC_PROGRAM_SHORTER : 0
  return Math.round((base * (100 - program) * (100 - (vip ? VIP_SHORTER : 0))) / 10_000)
}

export function weekLengthMs(month: number, pf: LengthInput, vip = false): number {
  return Math.round(monthLengthMs(month, pf, vip) / WEEKS_PER_MONTH)
}

export function offlineLimitMs(vip = false): number {
  return vip ? VIP_OFFLINE_LIMIT_MS : OFFLINE_LIMIT_MS
}

export function newClock(now: number, weekMs: number, vip = false): Clock {
  return {
    weekStartedAt: now,
    weekMs,
    lastTickAt: now,
    closesAt: now + offlineLimitMs(vip),
    away: false,
    coffee: { stock: COFFEE_START, since: now },
    ads: { day: -1, skips: 0, bonus: false },
  }
}

/** The local calendar day of `now` (utcOffsetMinutes: minutes east of UTC, e.g. 180 for Türkiye). */
export function localDay(now: number, utcOffsetMinutes = 0): number {
  return Math.floor((now + utcOffsetMinutes * MINUTE_MS) / DAY_MS)
}

/** Local day 0 (1 January 1970) was a Thursday: shifting by 3 makes local weeks start on Monday. */
const WEEK_SHIFT_DAYS = 3

/** The local calendar week of `now`, weeks starting on Monday 00:00 local time (same offset rule as localDay). */
export function localWeek(now: number, utcOffsetMinutes = 0): number {
  return Math.floor((localDay(now, utcOffsetMinutes) + WEEK_SHIFT_DAYS) / 7)
}

/** The epoch ms when local week `week` starts (Monday 00:00 local time). */
export function localWeekStart(week: number, utcOffsetMinutes = 0): number {
  return (week * 7 - WEEK_SHIFT_DAYS) * DAY_MS - utcOffsetMinutes * MINUTE_MS
}

/** Today's ad counters: a new local day starts them again; a day earlier than the stored one counts as the same day. */
export function adsToday(clock: Clock, day: number): Clock['ads'] {
  return day > clock.ads.day ? { day, skips: 0, bonus: false } : clock.ads
}

/** Coffee-break charges available at `now`, and the fill start to store after using one. */
export function coffeeAt(clock: Clock, now: number): { stock: number; since: number } {
  const { stock, since } = clock.coffee
  if (stock >= COFFEE_MAX || now <= since) return { stock: Math.min(stock, COFFEE_MAX), since: stock >= COFFEE_MAX ? Math.max(since, now) : since }
  const filled = Math.floor((now - since) / COFFEE_PERIOD_MS)
  const total = stock + filled
  return total >= COFFEE_MAX ? { stock: COFFEE_MAX, since: now } : { stock: total, since: since + filled * COFFEE_PERIOD_MS }
}

/** The office stopped working: the player has been away longer than the offline limit. */
export function officeClosed(clock: Clock): boolean {
  return clock.lastTickAt > clock.closesAt
}

export function onVacation(clock: Clock): boolean {
  return clock.vacationUntil !== undefined && clock.lastTickAt < clock.vacationUntil
}

/** Kaşe prices of the two paid time actions (docs/MOBIL_GECIS.md 2.5, 8.2); the account layer takes the payment. */
export const FINISH_KASE_PER_WEEK = 1
export const VACATION_KASE = 60

/** Kaşe cost of finishing the month now: one per week still to close, the current one included. */
export function finishCost(pf: Pick<Portfolio, 'week'>): number {
  return (WEEKS_PER_MONTH - pf.week + 1) * FINISH_KASE_PER_WEEK
}

/** What the screens show about time: where the week stands and how long the month still runs (`now` from the device). */
export function clockView(clock: Clock, pf: Pick<Portfolio, 'week'>, now: number) {
  const at = Math.max(clock.lastTickAt, now)
  const frozen = onVacation(clock) || at > clock.closesAt
  const until = frozen ? Math.min(clock.closesAt, clock.vacationUntil ?? clock.closesAt) : at
  const elapsed = Math.min(clock.weekMs, Math.max(0, until - clock.weekStartedAt))
  return {
    week: pf.week,
    weekProgress: clock.weekMs > 0 ? elapsed / clock.weekMs : 0,
    weekLeftMs: clock.weekMs - elapsed,
    monthLeftMs: clock.weekMs - elapsed + (WEEKS_PER_MONTH - pf.week) * clock.weekMs,
    closed: at > clock.closesAt,
    vacation: onVacation(clock),
  }
}

export function isValidClock(value: unknown): value is Clock {
  if (!isPlainObject(value) || !hasKeys(value, ['weekStartedAt', 'weekMs', 'lastTickAt', 'closesAt', 'away', 'coffee', 'ads'], ['vacationUntil'])) return false
  const { coffee, ads } = value
  return [value.weekStartedAt, value.lastTickAt, value.closesAt].every((t) => isInt(t) && t >= 0) &&
    isInt(value.weekMs) && value.weekMs > 0 && value.weekMs <= MONTH_MS &&
    typeof value.away === 'boolean' &&
    (value.vacationUntil === undefined || (isInt(value.vacationUntil) && value.vacationUntil >= 0)) &&
    isPlainObject(coffee) && hasExactKeys(coffee, ['stock', 'since']) && isInt(coffee.stock) && coffee.stock >= 0 && coffee.stock <= COFFEE_MAX && isInt(coffee.since) &&
    isPlainObject(ads) && hasKeys(ads, ['day', 'skips', 'bonus'], ['chances']) && (ads.chances === undefined || (isInt(ads.chances) && ads.chances >= 1 && ads.chances <= SECOND_CHANCES_PER_DAY)) && isInt(ads.day) && ads.day >= -1 &&
    isInt(ads.skips) && ads.skips >= 0 && ads.skips <= AD_SKIPS_PER_DAY && typeof ads.bonus === 'boolean'
}
