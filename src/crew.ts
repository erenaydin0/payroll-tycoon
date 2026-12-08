/**
 * Payroll Tycoon - the team's inner life: personality traits, long-term morale
 * and Tekir Abi's tea breaks. Pure data and helpers.
 */

import { MINIMUM_WAGE } from './economy'
import { sbText } from './format'

export const TRAIT_IDS = ['meticulous', 'fast', 'steady', 'ambitious', 'cheerful'] as const
export type TraitId = (typeof TRAIT_IDS)[number]

export interface Trait {
  id: TraitId
  label: string
  blurb: string
  capacity: number // flat capacity in sb
  salaryPercent: number
  error: number // error-rate points (negative is better)
}

export const MORALE_TRAINING_GAIN = 5
/** 'ambitious' doubles the morale a course gives and loses this much every month. */
export const AMBITIOUS_DRIFT = 1
/** A 'cheerful' colleague at or above this morale lifts everyone else by CHEERFUL_LIFT a month. */
export const CHEERFUL_MIN_MORALE = 50
export const CHEERFUL_LIFT = 1

const METICULOUS_CAPACITY = -10
const FAST_CAPACITY = 15
const AMBITIOUS_CAPACITY = 5

const signed = (n: number): string => `${n < 0 ? '−' : '+'}${Math.abs(n)}`

export const TRAITS: Record<TraitId, Trait> = {
  meticulous: { id: 'meticulous', label: 'Titiz', blurb: `Her satırı iki kez kontrol eder. Hata payı ${signed(-2)}, kapasite −${sbText(-METICULOUS_CAPACITY)}.`, capacity: METICULOUS_CAPACITY, salaryPercent: 0, error: -2 },
  fast: { id: 'fast', label: 'Hızlı ama dalgın', blurb: `Hızlı çalışır, bazen yanlış dosyayı açar. Kapasite +${sbText(FAST_CAPACITY)}, hata payı ${signed(2)}.`, capacity: FAST_CAPACITY, salaryPercent: -10, error: 2 },
  steady: { id: 'steady', label: 'Sakin', blurb: 'Kötü günler onu pek yıpratmaz: moral kayıpları yarıya iner.', capacity: 0, salaryPercent: 0, error: 0 },
  ambitious: { id: 'ambitious', label: 'Hırslı', blurb: `Kurs sever (moral +${2 * MORALE_TRAINING_GAIN}) ama gelişmezse sıkılır (aylık −${AMBITIOUS_DRIFT}). Kapasite +${sbText(AMBITIOUS_CAPACITY)}.`, capacity: AMBITIOUS_CAPACITY, salaryPercent: 10, error: 0 },
  cheerful: { id: 'cheerful', label: 'Neşeli', blurb: `Morali en az ${CHEERFUL_MIN_MORALE} ise diğer çalışanlar ayda +${CHEERFUL_LIFT} moral alır. Bu etki ekipte bir kez uygulanır.`, capacity: 0, salaryPercent: 0, error: 0 },
}

export function isTraitId(value: unknown): value is TraitId {
  return typeof value === 'string' && (TRAIT_IDS as readonly string[]).includes(value)
}

export const MORALE_START = 60
export const MORALE_BASELINE = 65
export const MORALE_MAX = 100

/** Percent of capacity a person delivers at this morale. */
export function moraleFactorPercent(morale: number): number {
  return morale < 20 ? 70 : morale < 40 ? 90 : morale < MORALE_BASELINE ? 100 : 105
}

/** Error-rate points added by this morale (negative is better). */
export function moraleErrorShift(morale: number): number {
  return morale < 20 ? 4 : morale < 40 ? 2 : morale >= 75 ? -1 : 0
}

export function moraleBand(morale: number): 'low' | 'mid' | 'high' {
  return morale < 40 ? 'low' : morale < 75 ? 'mid' : 'high'
}

export function clampMorale(value: number): number {
  return Math.max(0, Math.min(MORALE_MAX, Math.round(value)))
}


/** Morale change from a one-off event; sensible people shrug off bad news ('steady' halves losses). */
export function moraleShift(trait: TraitId, delta: number): number {
  return trait === 'steady' && delta < 0 ? Math.ceil(delta / 2) : delta
}

// ---------------------------------------------------------------- tea breaks (need Tekir Abi)
export interface TeaPlan {
  label: string
  cost: number // kuruş, paid when chosen (one month)
  capacityPercent: number // percent of monthly capacity lost
  morale: number // morale points gained by everyone at month end
}

export const TEA_PLANS: readonly TeaPlan[] = [
  { label: 'Normal çay', cost: 0, capacityPercent: 0, morale: 0 },
  { label: 'Sık çay molası', cost: 150_000, capacityPercent: 1, morale: 2 },
  { label: 'Çay saati', cost: 300_000, capacityPercent: 2, morale: 4 },
]
export const MAX_TEA = TEA_PLANS.length - 1

// ---------------------------------------------------------------- monthly overtime
export interface OvertimePlan {
  label: string
  short: string // the dock's one-word name (the full label stays the accessible name and the picker's)
  blurb: string
  capacity: number // percent more capacity this month
  risk: number // error-risk points added this month
  morale: number // morale points lost by everyone at month end
}

export const OVERTIME_PLANS: readonly OvertimePlan[] = [
  { label: 'Normal tempo', short: 'Normal', blurb: 'Mesai yok: ekip her zamanki gibi çalışır.', capacity: 0, risk: 0, morale: 0 },
  { label: 'Yoğun mesai', short: 'Yoğun', blurb: 'Akşamlara kalınır. Biraz daha iş çıkar, hata ve yorgunluk artar.', capacity: 12, risk: 4, morale: 3 },
  { label: 'Çok yoğun mesai', short: 'Çok yoğun', blurb: 'Hafta sonu da çalışılır. Büyük destek ama hata riski ve moral kaybı da büyük.', capacity: 25, risk: 10, morale: 8 },
]
export const MAX_OVERTIME = OVERTIME_PLANS.length - 1

/** What this morale currently does to the person, in words (empty when it changes nothing). */
export function moraleEffectText(morale: number): string {
  const f = moraleFactorPercent(morale) - 100
  const e = moraleErrorShift(morale)
  const parts = [f !== 0 ? `kapasite ${f > 0 ? '+' : '−'}%${Math.abs(f)}` : '', e !== 0 ? `hata payı ${e > 0 ? '+' : '−'}${Math.abs(e)}` : ''].filter(Boolean)
  return parts.length ? `Moralin etkisi · ${parts.join(', ')}` : ''
}

// ---------------------------------------------------------------- employee levels (1..5)
export const MAX_LEVEL = 5
/** Seniority titles shown instead of level numbers (1..5). */
export const LEVEL_TITLES = ['Asistan', 'Uzman', 'Kıdemli', 'Takım lideri', 'Usta'] as const
export function titleOf(level: number): string {
  return LEVEL_TITLES[Math.max(1, Math.min(MAX_LEVEL, level)) - 1]
}
/** Where each kind of hire starts: a fresh graduate at 1, an experienced expert at 3. */
export const START_LEVEL: Record<string, number> = { junior: 1, steady: 2, expert: 3, tired: 2 }
export const PROMOTION_MONTHS = 12
export const PROMOTION_ERROR_BASELINE = 4
export const PROMOTION_ERROR = 1
export const PROMOTION_MORALE = 10

export function promotionsOf(employee: { level: number; archetype: string }): number {
  return Math.max(0, employee.level - (START_LEVEL[employee.archetype] ?? 1))
}

type PromotionProgress = { level: number; archetype: string; tenure: number; promotedAtTenure?: number }

/** An error rate above the baseline lengthens the wait by one month per percentage point. */
export function monthsToPromotion(employee: PromotionProgress, errorRate: number): number {
  const previous = employee.promotedAtTenure ?? 0
  const required = PROMOTION_MONTHS + Math.max(0, Math.ceil(errorRate - PROMOTION_ERROR_BASELINE))
  return Math.max(0, required - (employee.tenure - previous))
}

export function eligibleForPromotion(employee: PromotionProgress & { morale: number }, errorRate: number): boolean {
  return employee.level < MAX_LEVEL && employee.morale >= 50 && monthsToPromotion(employee, errorRate) === 0
}

// ---------------------------------------------------------------- yearly intern (from the modern office on)
export const INTERN_MONTHS = 3
/** The intern's monthly pay: 30% of the minimum wage (INTERN_PAY in first-year prices). */
export const internPay = (wage: number): number => Math.round(wage * 0.3)
export const INTERN_PAY = internPay(MINIMUM_WAGE) // kuruş per month
export const INTERN_CAPACITY = 185
export const INTERN_MIN_LEVEL = 3

/**
 * The calendar month (0 = January .. 9 = October) in which this year's intern asks for a place.
 * It is never later than October so the internship fits inside the year.
 */
export function internMonthIndex(seed: number, month: number): number {
  const year = Math.floor((month - 1) / 12)
  return (seed * 3 + year * 7) % 10
}

/** Visits happen about every fifth month, at a seed-chosen offset. */
export const VISIT_EVERY = 5
export function isVisitMonth(seed: number, month: number): boolean {
  return (seed + month) % VISIT_EVERY === 0
}

// ---------------------------------------------------------------- mentoring (a level 5 employee teaches the least experienced colleague)
export const MENTOR_LEVEL = 5
export const MENTEE_CAPACITY = 10
export const MENTOR_CAPACITY = 10 // the mentor's time spent teaching
export const MENTEE_ERROR = 1
export const MENTEE_MORALE = 1 // extra morale per month

/** The "Mentor ruhlu" card trait (portfolio/traits.ts) mentors from this level without being Usta. */
export const MENTOR_SOUL_LEVEL = 3
// Read structurally: crew.ts sits below the card module and must not import it.
const mentorSoul = (e: object): boolean => {
  const card = (e as { card?: { traits?: readonly string[]; hidden?: string } }).card
  return !!card && (card.traits?.includes('mentorSoul') || card.hidden === 'mentorSoul')
}

/** Mentee id -> mentor id. Each mentor takes the lowest-level colleague who is not already a mentor or mentored (ties: earlier hire). */
/** Pairs per team array: capacity asks once per employee, so the same team would be paired again and again. Read-only. */
const pairsOf = new WeakMap<readonly object[], Map<string, string>>()
export function mentorships(employees: readonly { id: string; level: number }[]): Map<string, string> {
  const known = pairsOf.get(employees)
  if (known) return known
  const pairs = pairPeople(employees)
  pairsOf.set(employees, pairs)
  return pairs
}

function pairPeople(employees: readonly { id: string; level: number }[]): Map<string, string> {
  const pairs = new Map<string, string>()
  const mentors = employees.filter((e) => e.level >= MENTOR_LEVEL || (e.level >= MENTOR_SOUL_LEVEL && mentorSoul(e)))
  const mentoring = new Set(mentors)
  const pool = employees.filter((e) => !mentoring.has(e)).map((e, index) => ({ e, index })).sort((a, b) => a.e.level - b.e.level || a.index - b.index)
  for (const mentor of mentors) {
    const next = pool.shift()
    if (!next) break
    pairs.set(next.e.id, mentor.id)
  }
  return pairs
}

export const TALENTS = {
  client: { name: 'Müşteri Dostu', level: 2, detail: 'Ay sonunda sorumlu olduğu müşterilere +1 memnuniyet.' },
  crisis: { name: 'Kriz Çözen', level: 3, detail: 'Acil bordro ve arızalarda kendi kapasite payını korur.' },
} as const

export type Talent = keyof typeof TALENTS

export function hasTalent(person: { level: number }, talent: Talent): boolean {
  return person.level >= TALENTS[talent].level
}

export const TEA_BREAK_MORALE = 2
export const TEA_BREAK_CAPACITY_PERCENT = 3
export const TEA_BREAK_WEEK = 2
