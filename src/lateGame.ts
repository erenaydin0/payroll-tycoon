/**
 * Payroll Tycoon - late-game spending: yearly office events, HR and payroll fairs and the rival's pressure.
 * Fair names are real HR and payroll events in and around Türkiye; only their names are used, not dates.
 * Money is integer kuruş.
 */
import { MAX_TRAININGS, TRAINING_CAPACITY } from './shop'
import { MORALE_TRAINING_GAIN, clampMorale } from './crew'
import { isValidRivalFirms, RIVAL_PROFILES, type RivalFirms } from './rivals'
import { isInt, isPlainObject } from './guards'

/** 'pr': the reputation investments of E5 (press release, award application, social responsibility). */
export type LateKind = 'party' | 'fair' | 'rival' | 'pr'

export interface LateItem {
  id: string
  kind: LateKind
  label: string
  blurb: string
  cost: number // first-year price (unused when `share` is set)
  share?: number // price as basis points of the current floor's typical monthly turnover (revenueShare), so it scales with the office
  offerMonths?: number // one more offer in each of this many months after the purchase (a fair brings one, the month after)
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
  { id: 'newyear', kind: 'party', label: 'Yılbaşı partisi', blurb: 'Pasta, çekiliş, küçük hediyeler. Herkesin morali yükselir.', cost: 9_000_000, level: 3, cooldown: 12, morale: 8 },
  { id: 'trip', kind: 'party', label: 'Takım gezisi', blurb: 'İki günlük bir hafta sonu gezisi. Moral belirgin yükselir.', cost: 30_000_000, level: 3, cooldown: 12, morale: 15 },
  { id: 'camp', kind: 'party', label: 'Eğitim kampı', blurb: 'Dışarıdan eğitmenle üç gün: herkes bir kurs almış sayılır.', cost: 85_000_000, level: 4, cooldown: 12, courses: true },

  { id: 'ik-zirvesi', kind: 'fair', label: 'İK Zirvesi (Kariyer.net)', blurb: 'Türkiye\'nin köklü insan kaynakları zirvesi. Geniş bir stand, kalabalık bir ziyaretçi.', cost: 60_000_000, level: 3, cooldown: 12, month: 6, reputation: 8, loyalty: 6 },
  { id: 'new-hr-summit', kind: 'fair', label: 'New HR Summit', blurb: 'İK ve çalışan deneyimi odaklı İstanbul konferansı; yeni nesil müşteriler.', cost: 130_000_000, level: 4, cooldown: 12, month: 9, reputation: 10, loyalty: 6 },
  { id: 'gpa', kind: 'fair', label: 'GPA (Global Payroll Association) zirvesi', blurb: 'Yıl sonunun büyük buluşması: dünya bordro profesyonellerinin derneği; zirve, sempozyum ve ödül töreni.', cost: 330_000_000, level: 5, cooldown: 12, month: 12, reputation: 14, loyalty: 9 },
  { id: 'chro-summit', kind: 'fair', label: 'CHRO Summit', blurb: 'Büyük şirketlerin İK direktörleri ile baş başa.', cost: 240_000_000, level: 5, cooldown: 12, month: 3, reputation: 12, loyalty: 8 },

  { id: 'press', kind: 'pr', label: 'Basın bülteni', blurb: 'Sektör sitelerinde ve yerel basında ofisinden söz edilir. Telefonlar bir süre daha sık çalar.', cost: 0, share: 2_900, level: 2, cooldown: 3, reputation: 3, offerMonths: 2 },
  { id: 'csr', kind: 'pr', label: 'Sosyal sorumluluk projesi', blurb: 'Bir okulun bordro ve muhasebe atölyesine destek. Ekip gururlanır, müşteriler duyar.', cost: 0, share: 2_200, level: 2, cooldown: 6, reputation: 4, morale: 3, loyalty: 3, offerMonths: 1 },
  { id: 'award', kind: 'pr', label: 'Sektör ödülü başvurusu', blurb: 'Yılın bordro hizmeti ödülüne dosya hazırlanır. Kısa listeye kalmak bile ad yapar.', cost: 0, share: 5_000, level: 3, cooldown: 12, reputation: 6, loyalty: 5, offerMonths: 4 },

  { id: 'campaign', kind: 'rival', label: 'Müşteri bağlılık kampanyası', blurb: 'Hediye paketleri ve özel indirim günleri: rakibin baskısı hafifler.', cost: 45_000_000, level: 4, cooldown: 3, rival: 30 },
]

/** Fairs that were on offer before the list was cut to four: old saves may still name them. */
const LEGACY_IDS = ['bordro-dernegi', 'isg-fuari', 'sap-hr-connect', 'global-ik-zirvesi', 'ace']
export const LATE_IDS = [...LATE_ITEMS.map((item) => item.id), ...LEGACY_IDS]

/** Calendar month (1..12) of a game month. */
export const monthOfYear = (month: number): number => ((month - 1) % 12) + 1
export const inSeason = (item: LateItem, month: number): boolean => item.month === undefined || monthOfYear(month) === item.month
export const lateItem = (id: string): LateItem | undefined => LATE_ITEMS.find((item) => item.id === id)

export const RIVAL_NAME = RIVAL_PROFILES.kartal.name
export const RIVAL_FOUNDER = RIVAL_PROFILES.kartal.founder

export interface LateState {
  last: Record<string, number> // item id -> month it was last bought
  rival?: number // pressure from saves with only Kartal Bordro
  firms?: RivalFirms
}
export const NO_LATE: LateState = { last: {}, rival: 0 }

export function monthsUntil(late: LateState, item: LateItem, month: number): number {
  const last = late.last[item.id]
  return last === undefined ? 0 : Math.max(0, item.cooldown - (month - last))
}

/** Months after a purchase that bring one more offer: a fair the month after, a reputation investment its `offerMonths`. */
export const offerMonthsOf = (item: LateItem): number => item.offerMonths ?? (item.kind === 'fair' ? 1 : 0)

/** Extra offers this month: one for every fair or reputation investment whose offer months are running. */
export const fairBonus = (late: LateState, month: number): number =>
  LATE_ITEMS.filter((item) => { const last = late.last[item.id]; return last !== undefined && month > last && month - last <= offerMonthsOf(item) }).length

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
  if (!isPlainObject(value) || Object.keys(value).length !== 2 || !isPlainObject(value.last)) return false
  if (!Object.entries(value.last).every(([id, month]) => LATE_IDS.includes(id) && isInt(month) && month >= 1 && month < 100_000)) return false
  if (value.firms !== undefined) return isValidRivalFirms(value.firms, level)
  return isInt(value.rival) && value.rival >= 0 && value.rival <= (level >= 4 ? 100 : 0)
}
