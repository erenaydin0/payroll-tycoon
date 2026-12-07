/**
 * What the time screens ask about the state: where the month stands in real minutes, what waits for a decision
 * and when its default applies, the speed-ups on offer, the return bonus. Pure; `now` is the device time and
 * `speed` the debug clock's speed-up (1 in the real game), so every duration shown to the player is real time.
 */
import { monthName } from '../calendar'
import { pendingRenewals } from '../portfolio/renewal'
import { AD_SKIPS_PER_DAY, AD_SKIP_LEVEL, COFFEE_MAX, COFFEE_PERIOD_MS, HOUR_MS, adsToday, clockView, coffeeAt, localDay, offlineLimitMs } from './clock'
import { canDecide } from './selectors'
import type { GameState } from './state'
import { awayBonus } from './summary'

/** Said once, next to an action whose effect starts with the next week (one phrase for every screen). */
export const NEXT_WEEK_NOTE = 'Sıradaki haftadan geçerli'

/** Why decisions are closed right now (null: open). Only the step-mode month report and the time before the contract. */
/** The reason when a view only knows its gate is shut (it has no state at hand). */
export const MONTH_CLOSING_NOTE = 'Ay kapanışı sürerken karar verilmez.'

export function decisionLock(state: Pick<GameState, 'portfolio' | 'phase'>): string | null {
  if (canDecide(state)) return null
  return state.portfolio ? MONTH_CLOSING_NOTE : 'İlk sözleşmeyi imzalayınca açılır.'
}

/** "12 dk", "1 sa 5 dk", "40 sn": a duration for the screen. */
export function leftText(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  if (seconds < 60) return `${seconds} sn`
  const minutes = Math.ceil(seconds / 60)
  return minutes < 60 ? `${minutes} dk` : `${Math.floor(minutes / 60)} sa${minutes % 60 ? ` ${minutes % 60} dk` : ''}`
}

/** "12 saat": the office's offline limit as a sentence part. */
export function limitHours(vip = false): number {
  return offlineLimitMs(vip) / HOUR_MS
}

export const OFFICE_LIMIT_TEXT = (vip = false) => `Sen yokken ofis ${limitHours(vip)} saat çalışır`

export interface TimeStatus {
  month: number
  monthName: string
  week: number
  weekProgress: number // 0..1 inside the running week
  monthProgress: number // 0..1 inside the month
  monthLeftMs: number // real time to the month's end
  weekLeftMs: number // real time to the next week boundary
  closed: boolean // the office stopped after a long absence
  vacation: boolean
}

/** The live month: null without a clock (step mode). */
export function timeStatus(state: GameState, now: number, speed = 1): TimeStatus | null {
  const pf = state.portfolio
  if (!pf || !state.clock) return null
  const view = clockView(state.clock, pf, now)
  const real = (ms: number) => ms / Math.max(1, speed)
  const total = state.clock.weekMs * 4
  return {
    month: state.month,
    monthName: monthName(state.month),
    week: view.week,
    weekProgress: view.weekProgress,
    monthProgress: total > 0 ? Math.min(1, Math.max(0, 1 - view.monthLeftMs / total)) : 0,
    monthLeftMs: real(view.monthLeftMs),
    weekLeftMs: real(view.weekLeftMs),
    closed: view.closed,
    vacation: view.vacation,
  }
}

export type WaitingKind = 'event' | 'renewal'

export interface Waiting {
  kind: WaitingKind
  count: number
  /** Real time until the default answer is applied; null while the clock stands still. */
  leftMs: number | null
}

/**
 * Decisions that wait for the player and what happens if they do not answer: the clock gives them their default
 * at the next week boundary (defaultChoices.ts). Time never opens them; the player does, by tapping.
 */
export function waitingDecisions(state: GameState, now: number, speed = 1): Waiting[] {
  const pf = state.portfolio
  if (!pf || state.phase !== 'week') return []
  const time = timeStatus(state, now, speed)
  const leftMs = time && !time.closed && !time.vacation ? time.weekLeftMs : null
  const waiting: Waiting[] = []
  if (pf.event) waiting.push({ kind: 'event', count: 1, leftMs })
  const renewals = pendingRenewals(pf, state.month).length
  if (renewals > 0) waiting.push({ kind: 'renewal', count: renewals, leftMs })
  return waiting
}

export const defaultAfterText = (leftMs: number | null) => (leftMs === null ? 'Saat durduğu için bekliyor' : `Varsayılan ${leftText(leftMs)} sonra uygulanır`)

export interface CoffeeStatus { stock: number; max: number; nextInMs: number | null }

/** The garage coffee break: null outside the garage, without a clock or while the office is closed. */
export function coffeeStatus(state: GameState, now: number, speed = 1): CoffeeStatus | null {
  const pf = state.portfolio
  const clock = state.clock
  if (!pf || !clock || pf.level !== 1 || state.phase !== 'week') return null
  const time = timeStatus(state, now, speed)
  if (!time || time.closed || time.vacation) return null
  const coffee = coffeeAt(clock, Math.max(now, clock.lastTickAt))
  return { stock: coffee.stock, max: COFFEE_MAX, nextInMs: coffee.stock >= COFFEE_MAX ? null : Math.max(0, (coffee.since + COFFEE_PERIOD_MS - Math.max(now, clock.lastTickAt)) / Math.max(1, speed)) }
}

export interface WeekSkipStatus { left: number; max: number }

/** The rewarded-ad week skip: null below the second floor or while time stands still. Whether an ad exists is the platform's answer. */
export function weekSkipStatus(state: GameState, now: number, utcOffset: number): WeekSkipStatus | null {
  const pf = state.portfolio
  const clock = state.clock
  if (!pf || !clock || pf.level < AD_SKIP_LEVEL || state.phase !== 'week') return null
  const time = timeStatus(state, now)
  if (!time || time.closed || time.vacation) return null
  const used = adsToday(clock, localDay(Math.max(now, clock.lastTickAt), utcOffset)).skips
  return { left: Math.max(0, AD_SKIPS_PER_DAY - used), max: AD_SKIPS_PER_DAY }
}

/**
 * The "2×" offer on the return summary: the amount, or 0 when there is none (a loss, used today, at the cap, or in
 * the garage, where no ads run). Whether an ad can be shown is the platform's answer.
 */
export function awayBonusOffer(state: GameState, now: number, utcOffset: number): number {
  const summary = state.away
  const pf = state.portfolio
  if (!summary || !pf || !state.clock || pf.level < 2) return 0
  const today = adsToday(state.clock, localDay(Math.max(now, state.clock.lastTickAt), utcOffset))
  return today.bonus ? 0 : awayBonus(summary, pf.history.at(-1)?.net ?? 0)
}

export interface SpeedUps {
  coffee: CoffeeStatus | null
  skip: WeekSkipStatus | null
  /** The week skip can be used now: it exists on this floor, has uses left and an ad can be shown. */
  skipUsable: boolean
  /** How many speed-ups work right now (coffee stock plus the ad skips left, where each applies). */
  usable: number
  /** Real ms until the next coffee charge, when nothing is usable and a charge is on its way (else null). */
  nextInMs: number | null
}

/** Everything the "Hızlandır" button and its sheet say, in one place (`adsAvailable` is the platform's answer for the week-skip placement). */
export function speedUps(state: GameState, now: number, speed: number, utcOffset: number, adsAvailable: boolean): SpeedUps {
  const coffee = coffeeStatus(state, now, speed)
  const skip = weekSkipStatus(state, now, utcOffset)
  const skipUsable = !!skip && skip.left > 0 && adsAvailable
  const usable = (coffee?.stock ?? 0) + (skipUsable ? skip.left : 0)
  return { coffee, skip, skipUsable, usable, nextInMs: usable === 0 ? coffee?.nextInMs ?? null : null }
}
