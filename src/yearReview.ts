/**
 * The year in review on the month report (PortfolioPanel.tsx): the busy months by name, the year-end summary and the
 * anniversary headlines. Kept apart from calendar.ts, whose rules the month itself needs at startup.
 */
import { MONTH_NAMES, calendarRisk } from './calendar'

/** The busy months that add error risk, by name: "Ocak, Temmuz, Aralık". */
export function riskyMonthNames(): string {
  return MONTH_NAMES.filter((_, i) => calendarRisk(i + 1) > 0).join(', ')
}

export function isYearEnd(month: number): boolean {
  return month > 0 && month % 12 === 0
}

interface YearLine { clientId: string; late: boolean; penalty: number }
interface YearReport { month: number; income: number; expenses: number; net: number; startingCash: number; endingCash: number; lines: readonly YearLine[] }

export interface YearSummary {
  months: number
  income: number
  expenses: number
  net: number
  startingCash: number
  endingCash: number
  best: { month: number; net: number } | null
  worst: { month: number; net: number } | null
  lateLines: number
  errorLines: number
  cleanMonths: number // months without a late delivery
}

/** The twelve months that end at `month` (fewer if the save is younger). */
export function yearSummary(history: readonly YearReport[], month: number): YearSummary {
  const rows = history.filter((report) => report.month > month - 12 && report.month <= month)
  const sum = (pick: (r: YearReport) => number) => rows.reduce((n, r) => n + pick(r), 0)
  let best: YearSummary['best'] = null
  let worst: YearSummary['worst'] = null
  for (const r of rows) {
    if (!best || r.net > best.net) best = { month: r.month, net: r.net }
    if (!worst || r.net < worst.net) worst = { month: r.month, net: r.net }
  }
  return {
    months: rows.length,
    income: sum((r) => r.income),
    expenses: sum((r) => r.expenses),
    net: sum((r) => r.net),
    startingCash: rows[0]?.startingCash ?? 0,
    endingCash: rows[rows.length - 1]?.endingCash ?? 0,
    best,
    worst,
    lateLines: sum((r) => r.lines.filter((line) => line.late).length),
    errorLines: sum((r) => r.lines.filter((line) => line.penalty > 0).length),
    cleanMonths: rows.filter((r) => r.lines.every((line) => !line.late)).length,
  }
}

const ANNIVERSARIES: Readonly<Record<number, string>> = {
  12: 'İlk yıl geride kaldı',
  36: 'Üç yılın ardından',
  60: 'Beş yıllık bordro yolculuğu',
  120: 'Bordroda bir on yıl',
}

/** The month report's headline on a round anniversary of the company (the game itself never ends). */
export function anniversaryHeadline(month: number): string | undefined {
  return ANNIVERSARIES[month]
}
