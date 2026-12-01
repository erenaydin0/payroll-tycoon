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

  { id: 'bordro-dernegi', kind: 'fair', label: 'Türkiye Bordro Derneği toplantısı', blurb: 'Bağımsız bordro hizmeti sağlayıcılarının buluşması. Sohbet, tanışıklık, ilk referanslar.', cost: 2_000_000, level: 3, cooldown: 12, reputation: 3, loyalty: 3 },
  { id: 'isg-fuari', kind: 'fair', label: 'Türk İş Güvenliği ve Sağlığı Fuarı', blurb: 'Fabrika ve sanayi müşterilerinin dolaştığı kalabalık bir fuar.', cost: 6_000_000, level: 3, cooldown: 12, reputation: 5, loyalty: 4 },
  { id: 'sap-hr-connect', kind: 'fair', label: 'SAP HR Connect', blurb: 'İK yöneticilerinin ve yazılım ortaklarının buluşması; kurumsal bağlantılar.', cost: 10_000_000, level: 4, cooldown: 12, reputation: 6, loyalty: 5 },
  { id: 'ik-zirvesi', kind: 'fair', label: 'İK Zirvesi (Kariyer.net)', blurb: 'Türkiye\'nin köklü insan kaynakları zirvesi. Geniş bir stand, kalabalık bir ziyaretçi.', cost: 15_000_000, level: 4, cooldown: 12, reputation: 8, loyalty: 6 },
  { id: 'new-hr-summit', kind: 'fair', label: 'New HR Summit', blurb: 'İK ve çalışan deneyimi odaklı İstanbul konferansı; yeni nesil müşteriler.', cost: 20_000_000, level: 4, cooldown: 12, reputation: 10, loyalty: 6 },
  { id: 'global-ik-zirvesi', kind: 'fair', label: 'Global İnsan Kaynakları Zirvesi ve Fuarı', blurb: 'İK ve bordro sektörünün geniş katılımlı zirvesi ve fuarı.', cost: 12_000_000, level: 4, cooldown: 12, reputation: 7, loyalty: 5 },
  { id: 'chro-summit', kind: 'fair', label: 'CHRO Summit', blurb: 'Büyük şirketlerin İK direktörleri ile baş başa.', cost: 30_000_000, level: 5, cooldown: 12, reputation: 12, loyalty: 8 },
  { id: 'gpa', kind: 'fair', label: 'GPA (Global Payroll Association) zirvesi', blurb: 'Dünya bordro profesyonellerinin derneği; zirve, sempozyum ve ödül töreni. Türkiye Bordro Derneği de bu çatıyla bağlantılı.', cost: 40_000_000, level: 5, cooldown: 12, reputation: 14, loyalty: 9 },
  { id: 'ace', kind: 'fair', label: 'ACE (CIPP, Birleşik Krallık)', blurb: 'Avrupa\'nın en büyük bordro konferansı ve fuarı. Yurt dışı vitrini.', cost: 50_000_000, level: 5, cooldown: 12, reputation: 15, loyalty: 10 },

  { id: 'campaign', kind: 'rival', label: 'Müşteri bağlılık kampanyası', blurb: 'Hediye paketleri ve özel indirim günleri: rakibin baskısı hafifler.', cost: 5_000_000, level: 4, cooldown: 3, rival: 30 },
]

export const LATE_IDS = LATE_ITEMS.map((item) => item.id)
export const lateItem = (id: string): LateItem | undefined => LATE_ITEMS.find((item) => item.id === id)

export const RIVAL_NAME = 'Atlas Bordro'
export const RIVAL_GROWTH = 3 // pressure points a month on the top floors
export const RIVAL_STEP = 30 // pressure points that cost every client one satisfaction point a month

export interface LateState {
  last: Record<string, number> // item id -> month it was last bought
  rival: number // 0..100 pressure of the competitor
}
export const NO_LATE: LateState = { last: {}, rival: 0 }

/** Satisfaction every client loses each month to the rival's offers. */
export const rivalLoss = (late: Pick<LateState, 'rival'>): number => Math.floor(late.rival / RIVAL_STEP)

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
