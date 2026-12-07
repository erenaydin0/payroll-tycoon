/**
 * Which local notifications to schedule when the app goes to the background. Pure: `now`, the player's switches and
 * the device's UTC offset come in as arguments, and nothing is read from a clock, a store or a plugin.
 *
 * The game is deterministic, so the planner runs the real reducer forward on a copy of the state (`APP_PAUSE`, then a
 * `TICK` at every week boundary up to the office's closing time) and looks at what the absence will contain. One
 * pass; the input state is never changed. Nothing is planned for a game without a running clock, on vacation, with
 * the office already closed, or in the garage's first three short months.
 *
 * Kinds (one id each, so planning again replaces instead of stacking): `trouble` (a restructuring or a lost client,
 * at the moment it happens), `milestone` (the December close, or the first month close after which the next
 * floor's move terms are met), `closing` (one hour before the office stops) and `summary` (when it stopped, with the
 * real result of the absence). At most three go out, in that priority. Quiet hours (22:00-09:00 local) move a
 * notification to 09:00; of two that land on the same minute the higher priority stays; a `closing` that would move
 * is dropped because "bir saat sonra" would no longer be true.
 */
import { catalogEntry } from '../portfolio/catalog'
import { OFFICE_NAMES } from '../portfolio/model'
import { upgradeStatus } from '../portfolio/month'
import { tl } from '../format'
import { DAY_MS, FIRST_MONTH, HOUR_MS, MINUTE_MS, OPENING_MONTHS_MS, officeClosed, onVacation } from './clock'
import { NOTIFICATION_KINDS, type NotificationKind, type NotificationPrefs } from './notificationPrefs'
import { gameReducer } from './reducer'
import type { GameState } from './state'

/** Structurally the platform's ScheduledNotification (game rules do not import the platform layer). */
export interface PlannedNotification { id: number; title: string; body: string; at: number }

/** Stable per kind: scheduling a kind again replaces the earlier one. */
export const NOTIFICATION_IDS: Record<NotificationKind, number> = { closing: 7101, summary: 7102, trouble: 7103, milestone: 7104 }

/** Highest priority first; when more than MAX_PER_ABSENCE are possible the rest are left out. */
export const NOTIFICATION_PRIORITY: readonly NotificationKind[] = ['trouble', 'milestone', 'closing', 'summary']
export const MAX_PER_ABSENCE = 3
export const CLOSING_LEAD_MS = HOUR_MS
export const QUIET_FROM_HOUR = 22
export const QUIET_UNTIL_HOUR = 9
/** Guard against a runaway loop: far more week boundaries than a clamped absence holds. */
const MAX_STEPS = 2_000

/** Minutes east of UTC at the given moment (the hook passes the device's own, which knows daylight saving). */
export type UtcOffset = (at: number) => number

interface Candidate {
  kind: NotificationKind
  at: number
  title: string
  body: string
}

/** The local-time quiet window: a time inside 22:00-09:00 moves to the next 09:00; any other time stays. */
export function quietShift(at: number, offsetMinutes: number): number {
  const local = (((at + offsetMinutes * MINUTE_MS) % DAY_MS) + DAY_MS) % DAY_MS
  if (local >= QUIET_FROM_HOUR * HOUR_MS) return at + (DAY_MS - local) + QUIET_UNTIL_HOUR * HOUR_MS
  if (local < QUIET_UNTIL_HOUR * HOUR_MS) return at + (QUIET_UNTIL_HOUR * HOUR_MS - local)
  return at
}

const signed = (net: number): string => `${net < 0 ? '−' : '+'}${tl(Math.abs(net))}`
const upgradeReady = (state: GameState): boolean => !!state.portfolio && upgradeStatus(state.portfolio, state.cash).ready

/** Where the player is now: in a garage month of the short opening (planning is off there). */
function inOpening(state: GameState): boolean {
  return state.portfolio?.level === 1 && state.month - FIRST_MONTH < OPENING_MONTHS_MS.length
}

interface Seen { at: number; title: string; body: string }
interface Absence {
  closesAt: number
  closing: { months: number; net: number }
  summary: { months: number; net: number }
  trouble: Seen | null
  milestone: Seen | null
}

const lostText = (names: string[]): Seen => names.length === 1
  ? { at: 0, title: 'Bir müşteri ayrıldı', body: `${names[0]} artık müşterin değil.` }
  : { at: 0, title: `${names.length} müşteri ayrıldı`, body: `${names[0]} ve ${names.length - 1} müşteri daha ayrıldı.` }

/** Runs the absence forward and collects what it contains; null when there is nothing to plan for. */
function simulate(state: GameState, now: number): Absence | null {
  const paused = gameReducer(state, { type: 'APP_PAUSE', now })
  if (!paused.clock || !paused.portfolio || paused.phase !== 'week' || officeClosed(paused.clock) || onVacation(paused.clock)) return null
  // The summary of an earlier absence the player never acknowledged must not count into this one.
  const { away: _earlier, ...rest } = paused
  let s: GameState = rest
  const closesAt = s.clock!.closesAt
  const closingAt = closesAt - CLOSING_LEAD_MS
  const result: Absence = { closesAt, closing: { months: 0, net: 0 }, summary: { months: 0, net: 0 }, trouble: null, milestone: null }
  let ready = upgradeReady(s)
  let snapped = false
  for (let step = 0; step < MAX_STEPS && s.clock && s.portfolio; step += 1) {
    const boundary = s.clock.weekStartedAt + s.clock.weekMs
    if (boundary > closesAt) break
    if (!snapped && boundary > closingAt) {
      result.closing = { months: s.away?.months ?? 0, net: s.away?.net ?? 0 }
      snapped = true
    }
    const before = s
    s = gameReducer(s, { type: 'TICK', now: boundary })
    if (!s.portfolio || !s.clock) break
    const monthClosed = s.month !== before.month
    const afterIds = new Set(s.portfolio.clients.map((client) => client.id))
    const lost = before.portfolio!.clients.filter((client) => !afterIds.has(client.id)).map((client) => catalogEntry(client.id)?.name ?? 'Bir müşteri')
    const restructured = (s.portfolio.restructuring?.count ?? 0) > (before.portfolio!.restructuring?.count ?? 0)
    if (!result.trouble && restructured) {
      const client = s.restructureNotice?.clientId ? catalogEntry(s.restructureNotice.clientId)?.name : undefined
      result.trouble = { at: boundary, title: 'Şirket yeniden yapılandırıldı', body: `Eksi aylar üst üste geldi; borç taksitlendi${client ? `, ${client} ayrıldı` : ''}.` }
    } else if (!result.trouble && lost.length > 0) {
      result.trouble = { ...lostText(lost), at: boundary }
    }
    if (monthClosed && !result.milestone) {
      const nowReady = upgradeReady(s)
      const target = s.portfolio.level < 5 ? ((s.portfolio.level + 1) as 2 | 3 | 4 | 5) : null
      if (!ready && nowReady && target) {
        result.milestone = { at: boundary, title: 'Taşınma şartları tamam', body: `${OFFICE_NAMES[target]} için şartlar sağlandı.` }
      } else if (before.month % 12 === 0) {
        result.milestone = { at: boundary, title: `${before.month / 12}. yıl kapandı`, body: 'Aralık ayı kapandı. Yıl sonu sonuçları seni bekliyor.' }
      }
      ready = nowReady
    }
  }
  result.summary = { months: s.away?.months ?? 0, net: s.away?.net ?? 0 }
  if (!snapped) result.closing = result.summary
  return result
}

function candidates(absence: Absence, prefs: NotificationPrefs): Candidate[] {
  const list: Candidate[] = []
  const { closing, summary } = absence
  if (prefs.trouble && absence.trouble) list.push({ kind: 'trouble', ...absence.trouble })
  if (prefs.milestone && absence.milestone) list.push({ kind: 'milestone', ...absence.milestone })
  if (prefs.closing) {
    list.push({
      kind: 'closing',
      at: absence.closesAt - CLOSING_LEAD_MS,
      title: 'Ofis bir saat sonra kapanıyor',
      body: closing.months > 0 ? `Şimdiye kadar ${closing.months} ay kapandı: ${signed(closing.net)}. Dönersen ofis çalışmaya devam eder.` : 'Dönersen ofis çalışmaya devam eder.',
    })
  }
  if (prefs.summary) {
    list.push({
      kind: 'summary',
      at: absence.closesAt,
      title: 'Ofis kapandı',
      body: summary.months > 0 ? `${summary.months} ayda ${signed(summary.net)}. Açmak için dokun.` : 'Açmak için dokun.',
    })
  }
  return list
}

/**
 * The notifications to schedule for an absence that starts at `now`. Empty when nothing is switched on or nothing
 * applies. The result is sorted by time and holds at most MAX_PER_ABSENCE items with distinct ids.
 */
export function planNotifications(state: GameState, now: number, prefs: NotificationPrefs, utcOffset: UtcOffset = () => 0): PlannedNotification[] {
  if (!prefs.master || !NOTIFICATION_KINDS.some((kind) => prefs[kind])) return []
  if (!state.clock || !state.portfolio || state.phase !== 'week' || inOpening(state)) return []
  const absence = simulate(state, now)
  if (!absence) return []
  const settled: Candidate[] = []
  for (const item of candidates(absence, prefs)) {
    const at = quietShift(item.at, utcOffset(item.at))
    if (at !== item.at && item.kind === 'closing') continue
    if (at > now) settled.push({ ...item, at })
  }
  const byPriority = [...settled].sort((a, b) => NOTIFICATION_PRIORITY.indexOf(a.kind) - NOTIFICATION_PRIORITY.indexOf(b.kind))
  const taken = new Set<number>()
  const kept = byPriority.filter((item) => {
    if (taken.has(item.at)) return false
    taken.add(item.at)
    return true
  }).slice(0, MAX_PER_ABSENCE)
  return kept.sort((a, b) => a.at - b.at).map((item) => ({ id: NOTIFICATION_IDS[item.kind], title: item.title, body: item.body, at: item.at }))
}
