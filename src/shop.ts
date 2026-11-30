/**
 * Payroll Tycoon - P2 investments: reputation, permanent office upgrades,
 * training and the monthly Happy Hour. Pure data and helpers; money is
 * integer kuruş (100 = 1 TL).
 */

export const PERK_IDS = ['ergo', 'monitor', 'software', 'sales'] as const
export type PerkId = (typeof PERK_IDS)[number]

export interface Perk {
  id: PerkId
  label: string
  cost: number
  level: 2 | 3 // office level needed
  requires: PerkId | null
  capacity: number // permanent capacity points (all weeks)
  blurb: string
}

export const PERKS: Record<PerkId, Perk> = {
  ergo: { id: 'ergo', label: 'Ergonomik koltuk', cost: 1_000_000, level: 2, requires: null, capacity: 3, blurb: 'Bel ağrısı biter, günde bir fincan çay fazla çalışırsın. Kapasite +3.' },
  monitor: { id: 'monitor', label: 'Çift monitör', cost: 2_000_000, level: 2, requires: 'ergo', capacity: 4, blurb: 'Tablo bir ekranda, bordro öbüründe. Kapasite +4.' },
  software: { id: 'software', label: 'Basit Bordro Programı', cost: 4_500_000, level: 3, requires: 'monitor', capacity: 3, blurb: 'Tablo yerine hazır bir program. Küçük bir destek: kapasite +3.' },
  sales: { id: 'sales', label: 'Satış köşesi', cost: 3_000_000, level: 2, requires: null, capacity: 0, blurb: 'Her ay bir müşteri teklifi daha gelir.' },
}

export const HAPPY_HOUR_COST = 100_000
export const HAPPY_HOUR_POINTS = 3
export const MAX_TRAININGS = 3
export const TRAINING_ERROR_STEP = 2 // error-rate points removed per course
export const TRAINING_CAPACITY = 2 // permanent capacity points gained per course
export const FOUNDER_COURSE_COST = 100_000 // × (courses taken + 1)
export const FOUNDER_COURSE_WEEK_LOSS = 12 // the founder is away for a week: all of their weekly capacity

export const REPUTATION_START = 12
export const REPUTATION_MAX = 100
export const MAX_OFFERS_WITH_SALES = 4

/** Reputation a client demands before they will even send a proposal. */
export function minReputationFor(payrolls: number): number {
  return payrolls >= 14 ? 40 : payrolls >= 10 ? 25 : payrolls >= 7 ? 12 : 0
}

/** Monthly reputation change from this month's report lines (pure, so reports need no extra field). */
export function reputationDelta(lines: readonly { late: boolean; penalty: number }[], departedCount: number): number {
  const late = lines.filter((line) => line.late).length
  const errors = lines.filter((line) => line.penalty > 0).length
  return (late === 0 ? 5 : -3 * late) + (errors === 0 ? 3 : -2 * errors) - 5 * departedCount
}

export function clampReputation(value: number): number {
  return Math.max(0, Math.min(REPUTATION_MAX, Math.round(value)))
}

export function perkCapacity(perks: readonly PerkId[]): number {
  return perks.reduce((sum, id) => sum + PERKS[id].capacity, 0)
}

/** Training price for an employee: one month's salary per course already taken, plus one. */
export function trainingCost(salary: number, trainings: number): number {
  return salary * (trainings + 1)
}

export function founderCourseCost(courses: number): number {
  return FOUNDER_COURSE_COST * (courses + 1)
}

/** Perks must be bought in order of their prerequisite and without repeats. */
export function isValidPerkList(value: unknown): value is PerkId[] {
  if (!Array.isArray(value) || value.length > PERK_IDS.length) return false
  const seen = new Set<string>()
  for (const id of value) {
    if (typeof id !== 'string' || !(PERK_IDS as readonly string[]).includes(id) || seen.has(id)) return false
    const perk = PERKS[id as PerkId]
    if (perk.requires && !seen.has(perk.requires)) return false
    seen.add(id)
  }
  return true
}

// ---------------------------------------------------------------- office decor
export const DECOR_IDS = ['plant', 'frame', 'trophy'] as const
export type DecorId = (typeof DECOR_IDS)[number]

export interface Decor {
  id: DecorId
  label: string
  cost: number
  reputation: number // reputation needed before the shop lets you buy it
  blurb: string
}

export const DECOR_REPUTATION_GAIN = 3

export const DECOR: Record<DecorId, Decor> = {
  plant: { id: 'plant', label: 'Saksı çiçeği', cost: 150_000, reputation: 20, blurb: 'Gelen müşteri ilk izlenimi yeşilden alır.' },
  frame: { id: 'frame', label: 'Çerçeveli diploma', cost: 300_000, reputation: 35, blurb: 'Duvarda güven veren bir çerçeve.' },
  trophy: { id: 'trophy', label: 'Yılın bordrocusu kupası', cost: 600_000, reputation: 50, blurb: 'Rafa kimse sormadan kupa konmaz.' },
}

export function isValidDecorList(value: unknown): value is DecorId[] {
  if (!Array.isArray(value) || value.length > DECOR_IDS.length) return false
  const seen = new Set<string>()
  for (const id of value) {
    if (typeof id !== 'string' || !(DECOR_IDS as readonly string[]).includes(id) || seen.has(id)) return false
    seen.add(id)
  }
  return true
}
