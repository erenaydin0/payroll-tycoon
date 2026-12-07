/**
 * Payroll Tycoon - the payroll year. Game month 1 is January, so the guided
 * month is January and the portfolio loop starts in February. A few calendar
 * months load the office with extra work (less usable capacity) and every
 * twelfth month closes a year. Everything is derived from the month number.
 */

export const MONTH_NAMES = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'] as const

export function monthName(month: number): string {
  return MONTH_NAMES[(((month - 1) % 12) + 12) % 12]
}

export interface CalendarNote {
  title: string
  text: string
  capacityPercent: number // percentage of monthly capacity lost (negative)
  risk: number // error-risk points added this month (recalculated files mean more slips)
}

const NOTES: Record<number, CalendarNote> = {
  0: { title: 'Asgari ücret güncellemesi', text: 'Yılbaşında tüm bordrolar yeni tutarlarla yeniden hesaplanıyor.', capacityPercent: -6, risk: 3 },
  6: { title: 'Temmuz ara zammı', text: 'Ara dönem güncellemesi bordroları yeniden açtırıyor.', capacityPercent: -3, risk: 2 },
  11: { title: 'Yıl sonu kapanışı', text: 'İkramiye, izin ve kıdem hesapları bordroya biniyor.', capacityPercent: -2, risk: 2 },
}

export function calendarNote(month: number): CalendarNote | null {
  return NOTES[(((month - 1) % 12) + 12) % 12] ?? null
}

/** Capacity percentage (zero or negative) the calendar takes from a month. */
export function calendarMod(month: number): number {
  return calendarNote(month)?.capacityPercent ?? 0
}

/** The busy months that add error risk, by name: "Ocak, Temmuz, Aralık". */
export function riskyMonthNames(): string {
  return MONTH_NAMES.filter((_, i) => calendarRisk(i + 1) > 0).join(', ')
}

/** Error-risk points (zero or more) the calendar adds to a month; it starts the month's riskBoost. */
export function calendarRisk(month: number): number {
  return calendarNote(month)?.risk ?? 0
}

export const FILING_WEEK = 3
export const FILING_CAPACITY_PERCENT = 95

export const MONTH_MOD_MIN = -8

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
