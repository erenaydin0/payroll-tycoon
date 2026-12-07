/**
 * Company milestones: checked when a month closes, each reached once per company, kept in the game save and worth
 * +2 reputation. They were the game's first achievements; the Kaşe-paying achievements now live on the account
 * (src/account/achievements.ts) and start from the same facts. The reputation reward stays here, in the game, so the
 * TL economy measured by the balance gate does not change (removing it moved floors 3 and 5 by one and two months).
 */
import { priceIndex, real } from '../inflation'
import { tl } from '../format'
import { clientFee } from '../portfolio/catalog'
import type { Portfolio, PortfolioReport } from '../portfolio/model'
import { hasFullSet } from '../shop'

export const MILESTONE_REPUTATION = 2
export const TEPSIGO_ID = 'tepsigo'

export interface MilestoneContext {
  portfolio: Portfolio // after the month closed (survivors, new level and reputation not yet applied)
  report: PortfolioReport
  history: readonly PortfolioReport[] // includes `report`
  cash: number // after the month closed
  reputation: number // after the month closed
}

export interface Milestone {
  id: string
  title: string
  text: string
  earned: (ctx: MilestoneContext) => boolean
}

const cleanRun = (history: readonly PortfolioReport[], months: number) =>
  history.length >= months && history.slice(-months).every((r) => r.lines.length > 0 && r.lines.every((line) => !line.late))

/** Play starts in February (month 2): the setup month is not played. */
const FIRST_PLAYED_MONTH = 2

export const ACH_CLIENTS = 5
export const ACH_CASH = 400_000_000
export const ACH_REPUTATION = 85
export const ACH_BIG_FEE = 25_000_000
export const ACH_FULL_SETS_FEW = 5
export const ACH_FULL_SETS_ALL_MIN = 3 // "everyone" counts only from a team this big

/** People (the founder included) wearing a full, unworn set in the month that just closed. */
function fullSetPeople(c: MilestoneContext): { equipped: number; total: number } {
  const gears = [c.portfolio.founderGear, ...c.portfolio.employees.map((e) => e.gear)]
  return { equipped: gears.filter((g) => hasFullSet(g, c.report.month)).length, total: gears.length }
}

export const MILESTONES: readonly Milestone[] = [
  { id: 'family', title: 'Beş kişilik aile', text: `Aynı anda ${ACH_CLIENTS} müşteri.`, earned: (c) => c.portfolio.clients.length >= ACH_CLIENTS },
  { id: 'clean3', title: 'Dakik çeyrek', text: 'Üç ay üst üste gecikmesiz.', earned: (c) => cleanRun(c.history, 3) },
  { id: 'clean6', title: 'Saat gibi', text: 'Altı ay üst üste gecikmesiz.', earned: (c) => cleanRun(c.history, 6) },
  { id: 'flawless', title: 'Hatasız çeyrek', text: 'Üç ay üst üste hata telafisi yok.', earned: (c) => c.history.length >= 3 && c.history.slice(-3).every((r) => r.penalty === 0 && r.lines.length > 0) },
  { id: 'cash50', title: 'Kasa kabarıyor', text: `Kasada ${tl(ACH_CASH)} (ilk yılın fiyatlarıyla).`, earned: (c) => real(c.cash, priceIndex(c.portfolio.seed, c.report.month)) >= ACH_CASH },
  { id: 'team', title: 'Takım kuruldu', text: 'Ekipte iki çalışan.', earned: (c) => c.portfolio.employees.length >= 2 },
  { id: 'moved', title: 'Garajdan çıktık', text: '2. seviye ofis.', earned: (c) => c.portfolio.level >= 2 },
  { id: 'modern', title: 'Cam duvarlı ofis', text: '3. seviye modern ofis.', earned: (c) => c.portfolio.level >= 3 },
  { id: 'top', title: 'Yönetim katı', text: '4. seviye ofis ve Köksal Bey.', earned: (c) => c.portfolio.level >= 4 },
  { id: 'trusted', title: 'Güvenilir ad', text: `${ACH_REPUTATION} itibar.`, earned: (c) => c.reputation >= ACH_REPUTATION },
  { id: 'bigfish', title: 'Büyük balık', text: `Aylık ${tl(ACH_BIG_FEE)} (ilk yılın fiyatlarıyla) ödeyen bir müşteri.`, earned: (c) => c.portfolio.clients.some((client) => real(clientFee(client), priceIndex(c.portfolio.seed, c.report.month)) >= ACH_BIG_FEE) },
  { id: 'year', title: 'Bir yıl dayandık', text: '12 ayı tamamla.', earned: (c) => c.report.month - FIRST_PLAYED_MONTH + 1 >= 12 },
  { id: 'tepsigo2', title: 'Tepsigo ile iki yıl', text: 'Tepsigo ile 24 ay kesintisiz çalış.', earned: (c) => c.portfolio.clients.some((client) => client.id === TEPSIGO_ID && client.since !== undefined && c.report.month - client.since + 1 >= 24) },
  { id: 'fullset1', title: 'Tam donanım', text: 'Bir kişide tam set: yeni bilgisayar ve beş parça.', earned: (c) => fullSetPeople(c).equipped >= 1 },
  { id: 'fullset5', title: 'Donanımlı ekip', text: `${ACH_FULL_SETS_FEW} kişide tam set.`, earned: (c) => fullSetPeople(c).equipped >= ACH_FULL_SETS_FEW },
  { id: 'fullsetall', title: 'Eksiksiz ofis', text: `Ekibin herkesi tam sette (en az ${ACH_FULL_SETS_ALL_MIN} kişi).`, earned: (c) => { const n = fullSetPeople(c); return n.total >= ACH_FULL_SETS_ALL_MIN && n.equipped === n.total } },
]

export const MILESTONE_IDS = MILESTONES.map((a) => a.id)

/** Milestones newly reached this month, in catalog order. */
export function newMilestones(owned: readonly string[], ctx: MilestoneContext): Milestone[] {
  return MILESTONES.filter((a) => !owned.includes(a.id) && a.earned(ctx))
}

export function isValidMilestoneList(value: unknown): value is string[] {
  if (!Array.isArray(value) || value.length > MILESTONES.length) return false
  const seen = new Set<string>()
  for (const id of value) {
    if (typeof id !== 'string' || !MILESTONE_IDS.includes(id) || seen.has(id)) return false
    seen.add(id)
  }
  return true
}
