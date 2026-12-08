/**
 * The "Gelişmeler" feed: what time did on its own while the player was looking (months that closed, new months'
 * notices, payroll changes, decisions the clock took, clients that left). Time never opens a modal; it adds an
 * item here, which shows as a short toast and an unread badge. Pure: the shell reducer (shell.ts) calls `diffFeed`
 * after each game action; no clock is read, items carry the game's own month and week.
 */
import { calendarNote, monthName } from '../calendar'
import { eventTitle } from '../eventRules'
import { signedTl } from '../format'
import type { CoreAction, GameState } from '../game'
import { officeClosed } from '../game/clock'
import { limitHours } from '../game/timeView'
import { ceremonyHistory } from '../account/ceremonyView'
import { catalogEntry } from '../portfolio'
import { pendingRenewals } from '../portfolio/renewal'
import { creditNews } from '../game/creditNews'
import { distressed } from '../portfolio/creditRules'
import { peopleDrafts } from './peopleFeed'

export const FEED_CAP = 30

export type FeedKind = 'close' | 'ceremony' | 'month' | 'payroll' | 'event' | 'client' | 'decision' | 'away' | 'closed' | 'credit' | 'people'
export type FeedTone = 'info' | 'success' | 'warning'

export interface FeedItem {
  id: string
  month: number // the game month the item is about; the sheet groups by it
  week: number
  kind: FeedKind
  tone: FeedTone
  text: string
  lines?: string[]
  /** A month close: the numbers the celebration shows. */
  figures?: { net: number; cash: number }
  unread: boolean
}

export interface FeedState {
  items: FeedItem[]
  /** The newest item worth a toast (a new object each time, so the toast replays). */
  announce: FeedItem | null
  /** When the office closed during an absence (epoch ms); the return summary says so until it is acknowledged. */
  closedAway: number | null
  serial: number // the next item's number (ids are never reused)
}

export const emptyFeed = (): FeedState => ({ items: [], announce: null, closedAway: null, serial: 1 })

export const unreadCount = (feed: FeedState): number => feed.items.reduce((n, item) => n + (item.unread ? 1 : 0), 0)

/** Only the items and nothing that must not outlive a session. */
export const storedFeed = (items: unknown): FeedState => {
  const valid = Array.isArray(items) ? items.filter(isFeedItem).slice(-FEED_CAP) : []
  return { ...emptyFeed(), items: valid.map((item) => ({ ...item, unread: false })), serial: valid.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1 }
}

const KINDS: readonly string[] = ['close', 'ceremony', 'month', 'payroll', 'event', 'client', 'decision', 'away', 'closed', 'credit', 'people']
const TONES: readonly string[] = ['info', 'success', 'warning']

function isFeedItem(value: unknown): value is FeedItem {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return typeof v.id === 'string' && Number.isInteger(v.month) && Number.isInteger(v.week) && typeof v.text === 'string' && typeof v.unread === 'boolean' &&
    KINDS.includes(v.kind as string) && TONES.includes(v.tone as string) && (v.lines === undefined || (Array.isArray(v.lines) && v.lines.every((l) => typeof l === 'string')))
}

/** Actions that move time; the rest are the player's own decisions, whose results the player already sees. */
const TIMED: readonly CoreAction['type'][] = ['TICK', 'APP_PAUSE', 'COFFEE_BREAK', 'AD_SKIP', 'FINISH_MONTH', 'END_VACATION']

const names = (ids: readonly string[]) => ids.map((id) => catalogEntry(id)?.name ?? id).join(', ')

type Draft = Omit<FeedItem, 'id' | 'unread'>

/** The items the step from `prev` to `next` adds. `quiet`: time passed while away (the return summary tells it). */
export function diffFeed(prev: GameState, next: GameState, action: CoreAction): Draft[] {
  const out: Draft[] = []
  const before = prev.portfolio
  const after = next.portfolio
  if (!before || !after) return out
  const quiet = action.type === 'APP_RESUME' || !!prev.clock?.away
  // The yearly ceremony is not in the return summary, so it is told here whether or not the player was away.
  const newest = ceremonyHistory(next)[0]
  if (newest && newest.year > (ceremonyHistory(prev)[0]?.year ?? 0)) {
    out.push({ month: newest.month, week: 4, kind: 'ceremony', tone: newest.rank <= 3 ? 'success' : 'info', text: `Yılın Bordrocusu ${newest.year}. yıl: ${newest.rank}. sıra · Unvan: ${newest.title}`, lines: ['Ofiste sonucu görebilirsin.'] })
  }
  const timed = TIMED.includes(action.type)
  const week = after.week

  if (!quiet) {
    const seen = before.history.at(-1)?.month ?? 0
    for (const report of after.history.filter((r) => r.month > seen)) {
      out.push({ month: report.month, week: 4, kind: 'close', tone: report.net >= 0 ? 'success' : 'warning', text: `${monthName(report.month)} kapandı: net ${signedTl(report.net)}`, figures: { net: report.net, cash: report.endingCash } })
      // What credit did at that close (a missed instalment, the overdraft, a loan paid off, the central bank's January decision).
      for (const text of creditNews(before, after, report)) out.push({ month: report.month, week: 4, kind: 'credit', tone: distressed(report) ? 'warning' : 'info', text })
    }
    for (let month = prev.month + 1; month <= next.month; month += 1) {
      const note = calendarNote(month)
      if (note) out.push({ month, week: 1, kind: 'month', tone: 'info', text: `${monthName(month)}: ${note.title}`, lines: [`Bu ay kapasite −%${Math.abs(note.capacityPercent)}, hata riski +${note.risk} puan.`] })
    }
    if (next.payrollNotice && next.payrollNotice !== prev.payrollNotice) {
      const lines = next.payrollNotice.map(({ id, from, to }) => `${catalogEntry(id)?.name ?? id}: ${from} → ${to} bordro (${to > from ? '+' : '−'}${Math.abs(to - from)})`)
      out.push({ month: next.month, week, kind: 'payroll', tone: 'info', text: `Müşteri bordroları değişti (${next.payrollNotice.length} müşteri)`, lines })
    }
    if (after.event && after.event !== before.event) {
      out.push({ month: next.month, week, kind: 'event', tone: 'warning', text: `Olay kartı bekliyor: ${eventTitle(after.event, after, next.month)}` })
    }
    if (timed && before.event && after.event !== before.event) {
      out.push({ month: prev.month, week: before.week, kind: 'decision', tone: 'info', text: `Olay kartı bir hafta bekledi, varsayılan seçenek uygulandı: ${eventTitle(before.event, before, prev.month)}` })
    }
    if (timed) {
      const waiting = pendingRenewals(before, prev.month)
      const left = new Set(pendingRenewals(after, next.month).map((c) => c.id))
      const handled = waiting.filter((c) => !left.has(c.id))
      if (handled.length > 0) out.push({ month: prev.month, week: before.week, kind: 'decision', tone: 'info', text: `Sözleşme yenilemesi beklediği için varsayılanla işlendi: ${names(handled.map((c) => c.id))}` })
      const had = new Set(before.clients.map((c) => c.id))
      const has = new Set(after.clients.map((c) => c.id))
      const lost = [...had].filter((id) => !has.has(id))
      const gained = [...has].filter((id) => !had.has(id))
      if (lost.length > 0) out.push({ month: next.month, week, kind: 'client', tone: 'warning', text: `Ayrılan müşteri: ${names(lost)}` })
      if (gained.length > 0) out.push({ month: next.month, week, kind: 'client', tone: 'success', text: `Yeni müşteri: ${names(gained)}` })
    }
    out.push(...peopleDrafts(prev, next))
    if (prev.clock && next.clock && !officeClosed(prev.clock) && officeClosed(next.clock)) {
      out.push({ month: next.month, week, kind: 'closed', tone: 'warning', text: `Ofis kapandı: ${limitHours(!!next.vip)} saat uğramadın, saat durdu.` })
    }
  }
  return out
}

/** What a return summary leaves in the feed once the player has read it: one line plus the office's own decisions, already read. */
export function awayItems(state: GameState): Draft[] {
  const summary = state.away
  if (!summary) return []
  const head: Draft = { month: state.month, week: state.portfolio?.week ?? 1, kind: 'away', tone: 'info', text: `Sen yokken ${summary.months} ay kapandı: net ${signedTl(summary.net)}` }
  const decisions: Draft[] = summary.decisions.map((d) => ({ month: d.month, week: d.week, kind: 'decision', tone: 'info', text: d.text }))
  return [head, ...decisions]
}

/** The feed's single toast: a month close first, then what needs a look, then the rest. */
const PRIORITY: Record<FeedKind, number> = { close: 0, ceremony: 1, event: 1, closed: 2, client: 3, people: 3, decision: 4, credit: 4, payroll: 5, month: 6, away: 7 }

export function toastPick(items: readonly FeedItem[]): FeedItem | null {
  return [...items].sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind])[0] ?? null
}

/** Month groups for the sheet: newest month first, newest item first inside each. */
export function groupByMonth(items: readonly FeedItem[]): { month: number; items: FeedItem[] }[] {
  const groups: { month: number; items: FeedItem[] }[] = []
  for (const item of [...items].reverse()) {
    const group = groups.find((g) => g.month === item.month)
    if (group) group.items.push(item)
    else groups.push({ month: item.month, items: [item] })
  }
  return groups.sort((a, b) => b.month - a.month)
}

/** The recent automatic decisions (the office's own, while away and while watching), newest first. */
export const recentDecisions = (feed: FeedState, count: number): FeedItem[] => feed.items.filter((item) => item.kind === 'decision').slice(-count).reverse()
