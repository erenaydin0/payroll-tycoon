/**
 * The return summary: what happened while the player was away (months closed, net profit, deliveries, clients
 * gained and lost, decisions the office made on its own). The clock fills it; the player acknowledges it.
 */
import { catalogEntry } from '../portfolio/catalog'
import type { PortfolioReport } from '../portfolio/model'
import { hasExactKeys, hasKeys, isInt, isPlainObject } from '../guards'
import type { CreditLines } from '../portfolio/creditRules'

export const AUTO_DECISION_KINDS = ['event', 'renewal', 'january', 'offer', 'overtime', 'tea', 'gear', 'cash', 'restructure', 'people', 'credit', 'leads'] as const
export type AutoDecisionKind = (typeof AUTO_DECISION_KINDS)[number]

export interface AutoDecision {
  month: number
  week: number
  kind: AutoDecisionKind
  text: string // shown as is
}

export interface AwaySummary {
  since: number // epoch ms of the first week boundary it covers
  fromMonth: number
  weeks: number // week boundaries processed
  months: number // months closed
  net: number // sum of the closed months' net result (after tax)
  delivered: number // payroll deliveries in the closed months
  late: number // of which late
  gained: string[] // client ids that joined
  lost: string[] // client ids that left
  decisions: AutoDecision[] // the latest MAX_DECISIONS
  bonus: boolean // the "2×" bonus was paid for this summary
  closedAt?: number // epoch ms the office closed during this absence (the offline limit ran out); absent if it never closed
  credit?: AwayCredit // E4: what credit cost while away; absent when nothing happened
}

/** Credit while away: interest and late charges booked, closes in the overdraft, instalments paid and missed. */
export interface AwayCredit {
  interest: number
  overdraft: number // closes that ended in the overdraft
  paid: number
  missed: number
}

export const MAX_DECISIONS = 40

export function emptySummary(since: number, month: number): AwaySummary {
  return { since, fromMonth: month, weeks: 0, months: 0, net: 0, delivered: 0, late: 0, gained: [], lost: [], decisions: [], bonus: false }
}

export function withDecisions(summary: AwaySummary, decisions: readonly AutoDecision[]): AwaySummary {
  return decisions.length === 0 ? summary : { ...summary, decisions: [...summary.decisions, ...decisions].slice(-MAX_DECISIONS) }
}

/** Adds one processed week boundary: the clients that came and went, and the month report when it closed a month. */
export function withWeek(summary: AwaySummary, before: readonly string[], after: readonly string[], report: PortfolioReport | null): AwaySummary {
  const was = new Set(before)
  const now = new Set(after)
  const gained = after.filter((id) => !was.has(id))
  const lost = before.filter((id) => !now.has(id))
  return {
    ...summary,
    weeks: summary.weeks + 1,
    months: summary.months + (report ? 1 : 0),
    net: summary.net + (report?.net ?? 0),
    delivered: summary.delivered + (report ? report.lines.filter((line) => line.done > 0).length : 0),
    late: summary.late + (report ? report.lines.filter((line) => line.late).length : 0),
    gained: [...summary.gained.filter((id) => !lost.includes(id)), ...gained.filter((id) => !summary.gained.includes(id))],
    lost: [...summary.lost.filter((id) => !gained.includes(id)), ...lost.filter((id) => !summary.lost.includes(id))],
  }
}

/** Adds a closed month's credit lines to the summary (nothing when the month had no credit activity). */
export function withCredit(summary: AwaySummary, lines: CreditLines | undefined, endingCash: number): AwaySummary {
  if (!lines) return summary
  const interest = lines.kmh + lines.interest + lines.late
  const overdraft = Number(endingCash < 0)
  if (interest === 0 && overdraft === 0 && lines.paid === 0 && lines.missed === 0) return summary
  const was = summary.credit ?? { interest: 0, overdraft: 0, paid: 0, missed: 0 }
  return { ...summary, credit: { interest: was.interest + interest, overdraft: was.overdraft + overdraft, paid: was.paid + lines.paid, missed: was.missed + lines.missed } }
}

/** Records that the office closed at `closedAt` during the absence (the latest closing when it closed more than once). */
export function withClosing(summary: AwaySummary, closedAt: number): AwaySummary {
  return { ...summary, closedAt: Math.max(closedAt, summary.closedAt ?? closedAt) }
}

/** The "2×" bonus: once per real day, at most one month's net profit, never after a loss while away. */
export function awayBonus(summary: AwaySummary, lastNet: number): number {
  if (summary.bonus || summary.months === 0 || summary.net <= 0) return 0
  return Math.max(0, Math.min(summary.net, lastNet))
}

const isIdList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((id) => typeof id === 'string' && !!catalogEntry(id)) && new Set(value).size === value.length

export function isValidSummary(value: unknown): value is AwaySummary {
  if (!isPlainObject(value) || !hasKeys(value, ['since', 'fromMonth', 'weeks', 'months', 'net', 'delivered', 'late', 'gained', 'lost', 'decisions', 'bonus'], ['closedAt', 'credit'])) return false
  const credit = value.credit
  if (credit !== undefined && !(isPlainObject(credit) && hasExactKeys(credit, ['interest', 'overdraft', 'paid', 'missed']) &&
    Object.values(credit).every((n) => isInt(n) && n >= 0))) return false
  if (value.closedAt !== undefined && !(isInt(value.closedAt) && isInt(value.since) && value.closedAt >= value.since)) return false
  return isInt(value.since) && value.since >= 0 && isInt(value.fromMonth) && value.fromMonth >= 1 &&
    [value.weeks, value.months, value.delivered, value.late].every((n) => isInt(n) && n >= 0) && isInt(value.net) &&
    isIdList(value.gained) && isIdList(value.lost) && typeof value.bonus === 'boolean' &&
    Array.isArray(value.decisions) && value.decisions.length <= MAX_DECISIONS && value.decisions.every((d) =>
      isPlainObject(d) && hasExactKeys(d, ['month', 'week', 'kind', 'text']) && isInt(d.month) && d.month >= 1 && isInt(d.week) && d.week >= 1 && d.week <= 4 &&
      (AUTO_DECISION_KINDS as readonly unknown[]).includes(d.kind) && typeof d.text === 'string' && d.text.length > 0 && d.text.length <= 200)
}
