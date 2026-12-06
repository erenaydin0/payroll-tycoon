/**
 * Payroll Tycoon - P2 investments: reputation, permanent office upgrades,
 * training and the monthly Happy Hour. Pure data and helpers; money is
 * integer kuruş (100 = 1 TL).
 */

export const PERK_IDS = ['software', 'sales'] as const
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

/** Error-rate points the bought program removes for the whole team (the own program, when finished, replaces it). */
export const SOFTWARE_ERROR = 1
export const SOFTWARE_CAPACITY = 8

export const PERKS: Record<PerkId, Perk> = {
  software: { id: 'software', label: 'Basit Bordro Programı', cost: 4_500_000, level: 3, requires: null, capacity: SOFTWARE_CAPACITY, blurb: `Tablo yerine hazır bir program: kapasite +${SOFTWARE_CAPACITY} ve tüm ekipte hata payı −${SOFTWARE_ERROR}.` },
  sales: { id: 'sales', label: 'Satış köşesi', cost: 3_000_000, level: 3, requires: null, capacity: 0, blurb: 'Her ay bir müşteri teklifi daha gelir.' },
}

// ---------------------------------------------------------------- desks and per-desk gear
export const DESK_IDS = ['founder', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6'] as const
export type DeskId = (typeof DESK_IDS)[number]
export const GEAR_ITEMS = ['ergo', 'monitor'] as const
export type GearItem = (typeof GEAR_ITEMS)[number]

/** Gear owned per desk: 0 nothing, 1 ergonomic chair, 2 chair and double monitor (bought in that order). */
export type Gear = Record<DeskId, number>

export const GEAR_LABEL: Record<GearItem, string> = { ergo: 'Ergonomik koltuk', monitor: 'Çift monitör' }
export const GEAR_COST: Record<GearItem, number> = { ergo: 700_000, monitor: 1_400_000 }
export const GEAR_CAPACITY: Record<GearItem, number> = { ergo: 3, monitor: 4 }
export const GEAR_LEVEL = 2 // office level that opens equipment shopping

export const DESK_LABEL: Record<DeskId, string> = { founder: 'Kurucu masası', d1: '1. çalışan masası', d2: '2. çalışan masası', d3: '3. çalışan masası', d4: '4. çalışan masası', d5: '5. çalışan masası', d6: '6. çalışan masası' }
export const NO_GEAR: Gear = { founder: 0, d1: 0, d2: 0, d3: 0, d4: 0, d5: 0, d6: 0 }

/** Price of the next employee desk, given how many are already bought. Two people may share one desk. */
export const DESK_COSTS = [800_000, 1_000_000, 1_200_000, 1_400_000, 1_600_000, 1_800_000] as const
export const PEOPLE_PER_DESK = 2

export function deskCost(owned: number): number {
  return DESK_COSTS[Math.min(owned, DESK_COSTS.length - 1)]
}

/** The desks that exist: the founder's plus the employee desks bought so far. */
export function desksOf(owned: number): DeskId[] {
  return DESK_IDS.slice(0, 1 + Math.max(0, Math.min(owned, DESK_IDS.length - 1)))
}

export function remainingDeskGear(gear: Gear, ownedDesks: number): { gear: Gear; count: number; cost: number } {
  const upgraded = { ...gear }
  let count = 0
  let cost = 0
  for (const desk of desksOf(ownedDesks)) {
    const missing = GEAR_ITEMS.slice(gear[desk])
    if (!missing.length) continue
    upgraded[desk] = GEAR_ITEMS.length
    count += 1
    for (const item of missing) cost += GEAR_COST[item]
  }
  return { gear: upgraded, count, cost }
}

/** Capacity from equipment: the founder's desk always counts; an employee desk counts once someone sits at it. */
export function gearCapacity(gear: Gear, employeeCount: number, ownedDesks: number): number {
  const at = (n: number) => (n >= 1 ? GEAR_CAPACITY.ergo : 0) + (n >= 2 ? GEAR_CAPACITY.monitor : 0)
  const occupied = Math.min(ownedDesks, employeeCount)
  let sum = at(gear.founder)
  for (let k = 1; k <= occupied; k += 1) sum += at(gear[DESK_IDS[k]])
  return sum
}

export function isValidGear(value: unknown, ownedDesks: number): value is Gear {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const keys = Object.keys(value)
  if (keys.length !== DESK_IDS.length || !DESK_IDS.every((id) => keys.includes(id))) return false
  const gear = value as Record<string, unknown>
  const open = desksOf(ownedDesks)
  return DESK_IDS.every((id) => Number.isInteger(gear[id]) && (gear[id] as number) >= 0 && (gear[id] as number) <= 2 && ((gear[id] as number) === 0 || open.includes(id)))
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
export const MAX_OFFERS = 10
/** Catalog payroll count from which contracts use the annual renewal model. */
export const BIG_CLIENT_PAYROLLS = 14

export function offerLimitFor(level: number): number {
  return level >= 5 ? MAX_OFFERS : level === 4 ? MAX_OFFERS - 1 : 6
}

/** How many proposals a month brings: reputation, client satisfaction (average loyalty), the sales corner and the office size raise it; a seeded roll adds or removes one. */
export function offerCountFor(reputation: number, perks: readonly PerkId[], level: number, roll: number, satisfaction = 50): number {
  const mood = satisfaction >= 65 ? 1 : satisfaction < 35 ? -1 : 0 // happy clients recommend you, unhappy ones warn others
  const base = 2 + (reputation >= 40 ? 1 : 0) + (reputation >= 70 ? 1 : 0) + (perks.includes('sales') ? 1 : 0) + (level >= 3 ? 1 : 0) + mood
  const swing = roll < 0.25 ? -1 : roll > 0.75 ? 1 : 0
  const market = level >= 4 ? level - 2 : 0
  return Math.max(1, Math.min(offerLimitFor(level), base + swing + market))
}

/** Reputation a client demands before they will even send a proposal. */
export function minReputationFor(payrolls: number): number {
  return payrolls >= BIG_CLIENT_PAYROLLS ? 40 : payrolls >= 10 ? 25 : payrolls >= 7 ? 12 : 0
}

/** Monthly reputation change from this month's report lines (pure, so reports need no extra field). */
export function reputationDelta(lines: readonly { late: boolean; penalty: number }[], departedCount: number): number {
  if (lines.length === 0) return departedCount > 0 ? -5 * departedCount : 0 // no clients, no deliveries: nothing to be proud of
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
