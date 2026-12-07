import { INDEX_BASE, priced } from './inflation'
import { FOUNDER_CAPACITY, SB_FEE } from './economy'

/**
 * Payroll Tycoon - P2 investments: reputation, permanent office upgrades,
 * training and the monthly Happy Hour. Pure data and helpers; money is
 * integer kuruş (100 = 1 TL).
 */

export const PERK_IDS = ['sales'] as const
export type PerkId = (typeof PERK_IDS)[number]

export interface Perk {
  id: PerkId
  label: string
  cost: number
  level: 2 | 3 // office level needed
  requires: PerkId | null
  capacity: number // permanent monthly capacity in sb
  blurb: string
}

/** Error-rate points the bought program removes for the whole team (the own program, when finished, replaces it). */
export const SOFTWARE_ERROR = 1

export const PERKS: Record<PerkId, Perk> = {
  sales: { id: 'sales', label: 'Satış köşesi', cost: 36_000_000, level: 3, requires: null, capacity: 0, blurb: 'Her ay bir müşteri teklifi daha gelir.' },
}

export const GEAR_LEVEL = 2 // office level that opens equipment shopping

// ---------------------------------------------------------------- per-person equipment
export const PIECE_IDS = ['keyboard', 'monitor', 'headset', 'chair', 'standing'] as const
export type PieceId = (typeof PIECE_IDS)[number]
export type ComputerId = 'none' | 'used' | 'new'
export const COMPUTER_IDS: readonly ComputerId[] = ['none', 'used', 'new']

/** One person's equipment. Months are the portfolio's month index when bought (wear counts from there). */
export interface PersonGear {
  computer: ComputerId
  /** Month the computer was bought. Missing on a bought computer: it never wears (the founder's). */
  computerMonth?: number
  pieces: Partial<Record<PieceId, number>> // piece -> month bought
}

export const NO_PERSON_GEAR: PersonGear = { computer: 'none', pieces: {} }

export const COMPUTERS: Record<ComputerId, { label: string; cost: number; capacityPercent: number; breakdownPercent: number; repairCost: number }> = {
  none: { label: 'Bilgisayar yok', cost: 0, capacityPercent: 30, breakdownPercent: 0, repairCost: 0 },
  used: { label: 'İkinci el dizüstü', cost: 1_500_000, capacityPercent: 100, breakdownPercent: 4, repairCost: 300_000 },
  new: { label: 'Yeni dizüstü', cost: 3_000_000, capacityPercent: 100, breakdownPercent: 0, repairCost: 0 },
}

export const PIECES: Record<PieceId, { label: string; short: string; icon: string; cost: number; capacityPercent: number; error: number; morale: number; blurb: string }> = {
  keyboard: { label: 'Klavye ve mouse seti', short: 'Klavye', icon: '⌨️', cost: 350_000, capacityPercent: 1, error: 0, morale: 0, blurb: 'Rahat tuşlar, daha az yorgunluk: kapasite +%1.' },
  monitor: { label: 'İkinci monitör', short: 'Monitör', icon: '🖥️', cost: 1_500_000, capacityPercent: 4, error: 0, morale: 0, blurb: 'Bordro ve tablo yan yana: kapasite +%4.' },
  headset: { label: 'Gürültü önleyici kulaklık', short: 'Kulaklık', icon: '🎧', cost: 900_000, capacityPercent: 2, error: 1, morale: 0, blurb: 'Dikkat dağılmaz: kapasite +%2, hata payı −1.' },
  chair: { label: 'Ergonomik koltuk', short: 'Koltuk', icon: '🪑', cost: 1_800_000, capacityPercent: 3, error: 0, morale: 0, blurb: 'Sırt ağrısı yok: kapasite +%3.' },
  standing: { label: 'Ayakta çalışma masası', short: 'Ayakta masa', icon: '🧍', cost: 2_500_000, capacityPercent: 0, error: 0, morale: 1, blurb: 'Her ay sonunda moral +1. Doğrudan dönüşü yok.' },
}

export const FULL_SET = { capacityPercent: 3, morale: 1 } // morale adds up month by month (like the tea plans), so gear keeps it small
export const GEAR_WEAR_MONTHS = 36
export const COMPLETE_DISCOUNT_PERCENT = 10

export function pieceState(gear: PersonGear, piece: PieceId, month: number): 'missing' | 'active' | 'worn' {
  const bought = gear.pieces[piece]
  if (bought === undefined) return 'missing'
  return month - bought >= GEAR_WEAR_MONTHS ? 'worn' : 'active'
}

/** What the office scene draws for one person: the computer and only the pieces still working. */
export function sceneGearOf(gear: PersonGear, month: number): { computer: ComputerId; pieces: PieceId[] } {
  const state = computerState(gear, month)
  return { computer: state === 'used' || state === 'new' ? state : 'none', pieces: PIECE_IDS.filter((piece) => pieceState(gear, piece, month) === 'active') }
}

export function computerState(gear: PersonGear, month: number): 'missing' | 'used' | 'new' | 'worn' {
  if (gear.computer === 'none') return 'missing'
  if (gear.computerMonth !== undefined && month - gear.computerMonth >= GEAR_WEAR_MONTHS) return 'worn'
  return gear.computer
}

export function hasFullSet(gear: PersonGear, month: number): boolean {
  return computerState(gear, month) === 'new' && PIECE_IDS.every((id) => pieceState(gear, id, month) === 'active')
}

/** Percent of output the computer allows: a missing or worn one leaves 30%. */
export function computerOutputPercent(gear: PersonGear, month: number): number {
  const state = computerState(gear, month)
  return state === 'used' || state === 'new' ? COMPUTERS[state].capacityPercent : COMPUTERS.none.capacityPercent
}

/** Summed effect of the active pieces (and the full-set bonus). The computer's output share is computerOutputPercent. */
export function gearEffect(gear: PersonGear, month: number): { capacityPercent: number; error: number; morale: number } {
  let capacityPercent = 0
  let error = 0
  let morale = 0
  for (const id of PIECE_IDS) {
    if (pieceState(gear, id, month) !== 'active') continue
    capacityPercent += PIECES[id].capacityPercent
    error += PIECES[id].error
    morale += PIECES[id].morale
  }
  if (hasFullSet(gear, month)) {
    capacityPercent += FULL_SET.capacityPercent
    morale += FULL_SET.morale
  }
  return { capacityPercent, error, morale }
}

/** What "complete" would buy: a new laptop when the computer is missing or worn, and every missing or worn piece. */
export function missingGear(gear: PersonGear, month: number): { item: PieceId | 'computer'; cost: number }[] {
  const out: { item: PieceId | 'computer'; cost: number }[] = []
  const computer = computerState(gear, month)
  if (computer === 'missing' || computer === 'worn') out.push({ item: 'computer', cost: COMPUTERS.new.cost })
  for (const id of PIECE_IDS) if (pieceState(gear, id, month) !== 'active') out.push({ item: id, cost: PIECES[id].cost })
  return out
}

/** Total of the items with the complete-set discount (rounded to whole liras). */
export function completeCost(items: readonly { cost: number }[], index = INDEX_BASE): number {
  const sum = items.reduce((total, item) => total + priced(item.cost, index), 0)
  return Math.round((sum * (100 - COMPLETE_DISCOUNT_PERCENT)) / 100 / 100) * 100
}

/** Months a new item takes to pay for itself through extra capacity; null when it earns nothing directly. */
export function paybackMonths(item: PieceId | 'computer', capacity: number): number | null {
  if (capacity <= 0) return null
  const points = item === 'computer'
    ? (capacity * (COMPUTERS.new.capacityPercent - COMPUTERS.none.capacityPercent)) / 100
    : (capacity * PIECES[item].capacityPercent) / 100
  if (points <= 0) return null
  const cost = item === 'computer' ? COMPUTERS.new.cost : PIECES[item].cost
  return cost / (points * SB_FEE)
}

/** Payback of a used laptop (the cheaper way to get the same output). */
export function usedComputerPayback(capacity: number): number | null {
  if (capacity <= 0) return null
  return COMPUTERS.used.cost / (((capacity * (COMPUTERS.used.capacityPercent - COMPUTERS.none.capacityPercent)) / 100) * SB_FEE)
}

/**
 * The affordable item that pays itself back fastest. Without a working computer nothing else makes sense: the answer is
 * 'computer' when the cash covers at least a used one (BUY_COMPUTER picks used or new), otherwise null.
 * Items without a direct return (the standing desk) are never recommended.
 */
export function recommendedItem(gear: PersonGear, capacity: number, cash: number, month: number): PieceId | 'computer' | null {
  const computer = computerState(gear, month)
  if (computer === 'missing' || computer === 'worn') return cash >= COMPUTERS.used.cost ? 'computer' : null
  let best: PieceId | null = null
  let bestMonths = Infinity
  for (const id of PIECE_IDS) {
    if (pieceState(gear, id, month) === 'active' || PIECES[id].cost > cash) continue
    const months = paybackMonths(id, capacity)
    if (months !== null && months < bestMonths) { best = id; bestMonths = months }
  }
  return best
}

/** Strict shape check of one person's equipment; `month` is the latest month it may have been bought in. */
export function isValidPersonGear(value: unknown, month: number): value is PersonGear {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const gear = value as Record<string, unknown>
  const keys = Object.keys(gear)
  if (!keys.includes('computer') || !keys.includes('pieces') || keys.some((key) => key !== 'computer' && key !== 'computerMonth' && key !== 'pieces')) return false
  if (typeof gear.computer !== 'string' || !(COMPUTER_IDS as readonly string[]).includes(gear.computer)) return false
  const bought = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= month
  if (gear.computerMonth !== undefined && (gear.computer === 'none' || !bought(gear.computerMonth))) return false
  const pieces = gear.pieces
  if (typeof pieces !== 'object' || pieces === null || Array.isArray(pieces)) return false
  return Object.entries(pieces).every(([id, at]) => (PIECE_IDS as readonly string[]).includes(id) && bought(at))
}

export const HAPPY_HOUR_COST = 275_000
export const HAPPY_HOUR_PERCENT = 3
export const MAX_TRAININGS = 3
export const TRAINING_ERROR_STEP = 2 // error-rate points removed per course
export const TRAINING_CAPACITY = 10 // permanent sb gained per course
export const FOUNDER_COURSE_COST = 900_000 // × (courses taken + 1)
export const FOUNDER_COURSE_WEEK_LOSS = FOUNDER_CAPACITY / 4 // the founder is away for a week: all of their weekly capacity

export const REPUTATION_START = 12
export const REPUTATION_MAX = 100
export const MAX_OFFERS = 10
/** Catalog payroll count from which contracts use the annual renewal model. */
export const BIG_CLIENT_PAYROLLS = 45
export const CLIENT_REPUTATION_TIERS = [
  { payrolls: 12, reputation: 12 },
  { payrolls: 25, reputation: 25 },
  { payrolls: BIG_CLIENT_PAYROLLS, reputation: 40 },
] as const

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
  return CLIENT_REPUTATION_TIERS.reduce<number>((minimum, tier) => payrolls >= tier.payrolls ? tier.reputation : minimum, 0)
}

/** Reputation points per late / wrong client, and the office size (in clients) the per-client rule is calibrated for. */
export const REPUTATION_LATE = 3
export const REPUTATION_ERROR = 2
export const REPUTATION_SCALE_CLIENTS = 10

/**
 * Monthly reputation change from this month's report lines (pure, so reports need no extra field).
 * A late or wrong client costs points, but never more than that client's share of the month's fees
 * would cost in a ten-client office: many small clients weigh no more than a few large ones.
 */
export function reputationDelta(lines: readonly { late: boolean; penalty: number; fee?: number }[], departedCount: number): number {
  if (lines.length === 0) return departedCount > 0 ? -5 * departedCount : 0 // no clients, no deliveries: nothing to be proud of
  const weight = (line: (typeof lines)[number]) => Math.max(1, line.fee ?? 1)
  const total = lines.reduce((sum, line) => sum + weight(line), 0)
  const cost = (hit: (line: (typeof lines)[number]) => boolean, points: number) => {
    const hits = lines.filter(hit)
    const share = hits.reduce((sum, line) => sum + weight(line), 0) / total
    return Math.max(1, Math.round(points * Math.min(hits.length, share * REPUTATION_SCALE_CLIENTS)))
  }
  const late = lines.some((line) => line.late) ? -cost((line) => line.late, REPUTATION_LATE) : 5
  const errors = lines.some((line) => line.penalty > 0) ? -cost((line) => line.penalty > 0, REPUTATION_ERROR) : 3
  return late + errors - 5 * departedCount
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

export function founderCourseCost(courses: number, index = INDEX_BASE): number {
  return priced(FOUNDER_COURSE_COST, index) * (courses + 1)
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
  plant: { id: 'plant', label: 'Saksı çiçeği', cost: 900_000, reputation: 20, blurb: 'Gelen müşteri ilk izlenimi yeşilden alır.' },
  frame: { id: 'frame', label: 'Çerçeveli diploma', cost: 2_400_000, reputation: 35, blurb: 'Duvarda güven veren bir çerçeve.' },
  trophy: { id: 'trophy', label: 'Yılın bordrocusu kupası', cost: 6_000_000, reputation: 50, blurb: 'Rafa kimse sormadan kupa konmaz.' },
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
