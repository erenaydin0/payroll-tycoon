/**
 * Payroll Tycoon - late-game spending: yearly office events, HR and payroll fairs and the rival's pressure.
 * Fair names are real HR and payroll events in and around Türkiye; only their names are used, not dates.
 * Money is integer kuruş.
 */
import { MAX_TRAININGS, TRAINING_CAPACITY } from './shop'
import { MORALE_TRAINING_GAIN, clampMorale } from './crew'

export type LateKind = 'party' | 'fair' | 'rival'

export interface LateItem {
  id: string
  kind: LateKind
  label: string
  blurb: string
  cost: number
  level: number // office level needed
  cooldown: number // months before it can be bought again
  month?: number // fairs happen once a year, in this calendar month (1 = January)
  morale?: number // every employee
  courses?: boolean // one course for every employee who can still learn
  reputation?: number
  loyalty?: number // every client
  rival?: number // rival pressure removed
}

export const LATE_ITEMS: LateItem[] = [
  { id: 'newyear', kind: 'party', label: 'Yılbaşı partisi', blurb: 'Pasta, çekiliş, küçük hediyeler. Herkesin morali yükselir.', cost: 3_000_000, level: 3, cooldown: 12, morale: 8 },
  { id: 'trip', kind: 'party', label: 'Takım gezisi', blurb: 'İki günlük bir hafta sonu gezisi. Moral belirgin yükselir.', cost: 8_000_000, level: 3, cooldown: 12, morale: 15 },
  { id: 'camp', kind: 'party', label: 'Eğitim kampı', blurb: 'Dışarıdan eğitmenle üç gün: herkes bir kurs almış sayılır.', cost: 12_000_000, level: 4, cooldown: 12, courses: true },

  { id: 'ik-zirvesi', kind: 'fair', label: 'İK Zirvesi (Kariyer.net)', blurb: 'Türkiye\'nin köklü insan kaynakları zirvesi. Geniş bir stand, kalabalık bir ziyaretçi.', cost: 15_000_000, level: 3, cooldown: 12, month: 6, reputation: 8, loyalty: 6 },
  { id: 'new-hr-summit', kind: 'fair', label: 'New HR Summit', blurb: 'İK ve çalışan deneyimi odaklı İstanbul konferansı; yeni nesil müşteriler.', cost: 20_000_000, level: 4, cooldown: 12, month: 9, reputation: 10, loyalty: 6 },
  { id: 'gpa', kind: 'fair', label: 'GPA (Global Payroll Association) zirvesi', blurb: 'Yıl sonunun büyük buluşması: dünya bordro profesyonellerinin derneği; zirve, sempozyum ve ödül töreni.', cost: 40_000_000, level: 5, cooldown: 12, month: 12, reputation: 14, loyalty: 9 },
  { id: 'chro-summit', kind: 'fair', label: 'CHRO Summit', blurb: 'Büyük şirketlerin İK direktörleri ile baş başa.', cost: 30_000_000, level: 5, cooldown: 12, month: 3, reputation: 12, loyalty: 8 },

  { id: 'campaign', kind: 'rival', label: 'Müşteri bağlılık kampanyası', blurb: 'Hediye paketleri ve özel indirim günleri: rakibin baskısı hafifler.', cost: 5_000_000, level: 4, cooldown: 3, rival: 30 },
]

/** Fairs that were on offer before the list was cut to four: old saves may still name them. */
const LEGACY_IDS = ['bordro-dernegi', 'isg-fuari', 'sap-hr-connect', 'global-ik-zirvesi', 'ace']
export const LATE_IDS = [...LATE_ITEMS.map((item) => item.id), ...LEGACY_IDS]

/** Calendar month (1..12) of a game month. */
export const monthOfYear = (month: number): number => ((month - 1) % 12) + 1
export const inSeason = (item: LateItem, month: number): boolean => item.month === undefined || monthOfYear(month) === item.month
export const lateItem = (id: string): LateItem | undefined => LATE_ITEMS.find((item) => item.id === id)

export const RIVAL_NAME = 'Kartal Bordro'
export const RIVAL_GROWTH = 3 // pressure points a month on the top floors
export const RIVAL_STEP = 30 // pressure points that cost every client one satisfaction point a month

export interface LateState {
  last: Record<string, number> // item id -> month it was last bought
  rival: number // 0..100 pressure of the competitor
}
export const NO_LATE: LateState = { last: {}, rival: 0 }

/**
 * Satisfaction every client loses each month to the rival's offers: nothing below RIVAL_STEP, then 3 points,
 * and 2 more for every further step (30 → 3, 60 → 5, 90 → 7). A clean month only adds 2, so from the first
 * step on even happy clients slowly drift away until a campaign pushes the rival back.
 */
export const rivalLoss = (late: Pick<LateState, 'rival'>): number => (late.rival < RIVAL_STEP ? 0 : 3 + 2 * (Math.floor(late.rival / RIVAL_STEP) - 1))

export function monthsUntil(late: LateState, item: LateItem, month: number): number {
  const last = late.last[item.id]
  return last === undefined ? 0 : Math.max(0, item.cooldown - (month - last))
}

/** One more offer arrives the month after a fair. */
export const fairBonus = (late: LateState, month: number): number => (LATE_ITEMS.some((item) => item.kind === 'fair' && late.last[item.id] === month - 1) ? 1 : 0)

export function nextRival(rival: number, level: number): number {
  return level >= 4 ? Math.min(100, rival + RIVAL_GROWTH) : 0
}

type Person = { trainings: number; capacity: number; morale: number; trait: string }

/** Morale and course effects on the team (the portfolio applies the rest). */
export function applyToTeam<T extends Person>(team: T[], item: LateItem): T[] {
  return team.map((e) => {
    if (item.courses && e.trainings < MAX_TRAININGS) return { ...e, trainings: e.trainings + 1, capacity: e.capacity + TRAINING_CAPACITY, morale: clampMorale(e.morale + MORALE_TRAINING_GAIN) }
    if (item.morale) return { ...e, morale: clampMorale(e.morale + item.morale) }
    return e
  })
}

export function isValidLate(value: unknown, level: number): value is LateState {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const v = value as Record<string, unknown>
  if (Object.keys(v).length !== 2 || !('last' in v) || !('rival' in v)) return false
  if (!Number.isInteger(v.rival) || (v.rival as number) < 0 || (v.rival as number) > 100 || (level < 4 && v.rival !== 0)) return false
  if (typeof v.last !== 'object' || v.last === null || Array.isArray(v.last)) return false
  return Object.entries(v.last).every(([id, month]) => LATE_IDS.includes(id) && Number.isInteger(month) && (month as number) >= 1 && (month as number) < 100_000)
}
