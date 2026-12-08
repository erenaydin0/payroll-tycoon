/**
 * The named cast for the cast cards (E1 part 4): Tekir Abi, Köksal Bey and the four named staff (staff.ts). One row per
 * character with the floor it opens on, whether it is on the team, what it costs, what it does and its Kaşe services
 * (with the price list's availability), plus Derya Hanım's early warning list. Read only; screens send HIRE_STAFF,
 * DISMISS_STAFF, and BUY_PEOPLE for Tekir Abi and the career fair.
 */
import { minimumWage } from '../economy'
import { TEA_BREAK_MORALE, TEA_BREAK_WEEK } from '../crew'
import type { GameState } from '../game/state'
import { kaseItem } from '../account/prices'
import { priceIndex } from '../inflation'
import { koksalPay, tekirPay } from '../prices'
import { KOKSAL_CAPACITY, KOKSAL_ERROR, KOKSAL_HOLDING_ERROR, portfolioMonth, type OfficeLevel, type Portfolio } from './model'
import { cardOf } from './card'
import { hireSlots } from './capacity'
import { resignRisk } from './peopleRisk'
import { STAFF, STAFF_IDS, advisorFee, hasStaff, DERYA, type StaffId } from './staff'
import { PEOPLE_KASE } from './recruiting'

export type CastId = 'tekir' | 'koksal' | StaffId

export interface CastService { itemId: string; name: string; price: number; available: boolean; needs?: string }

export interface CastRow {
  id: CastId
  name: string
  role: string
  floor: OfficeLevel
  open: boolean // the office reached the floor
  hired: boolean
  how: 'kase' | 'floor' | 'contract' // bought with Kaşe once (Tekir Abi), comes with the floor (Köksal Bey), hired with a tap
  seat: boolean // takes a place in the office
  monthly: number // kuruş a month this year: gross pay, or Nermin Hanım's fee
  kase?: number // Tekir Abi's price
  does: string[]
  services: CastService[]
  reason?: string // why it cannot be hired now (floor, no free desk)
}

export interface AtRisk { employeeId: string; name: string; chance: number; reasons: string[] }

export interface CastView {
  rows: CastRow[]
  hired: number // of the six, on the team now (the "Tam kadro" achievement counts them)
  atRisk: AtRisk[] // Derya Hanım's early warning (empty without her)
}

const service = (itemId: string): CastService => {
  const item = kaseItem(itemId)!
  return { itemId, name: item.name, price: item.price, available: item.available, ...(item.needs && { needs: item.needs }) }
}

const SERVICES: Record<CastId, string[]> = {
  tekir: ['tekir-brew', 'tekir-cat'],
  koksal: ['koksal-audit', 'koksal-table', 'koksal-advisor'],
  nermin: ['nermin-yearend'],
  cem: ['cem-night'],
  elif: ['elif-reminder'],
  derya: ['derya-fair'],
}

export function castView(game: Pick<GameState, 'portfolio' | 'month'>): CastView {
  const pf = game.portfolio
  const month = game.month
  const level = pf?.level ?? 1
  const index = pf ? priceIndex(pf.seed, month) : 1
  const rows: CastRow[] = [
    {
      id: 'tekir', name: 'Tekir Abi', role: 'Çaycı', floor: 2, open: level >= 2, hired: !!pf?.tekir, how: 'kase', seat: false,
      monthly: pf ? tekirPay(pf, month) : 0, kase: PEOPLE_KASE.tekir,
      does: [`Çay planlarını açar.`, `${TEA_BREAK_WEEK}. hafta çay molası: herkese +${TEA_BREAK_MORALE} moral.`, 'Bir kez Kaşe ile alınır; sonraki oyunlarda da gelir. Maaşı TL, asgari ücret.'],
      services: SERVICES.tekir.map(service),
    },
    {
      id: 'koksal', name: 'Köksal Bey', role: 'Genel müdür yardımcısı', floor: 4, open: level >= 4, hired: !!pf?.koksal, how: 'floor', seat: false,
      monthly: pf ? koksalPay(pf, month) : 0,
      does: [`Ekip kapasitesi ayda +${KOKSAL_CAPACITY} sb, hata payı −${KOKSAL_ERROR}.`, `Holding müşterilerinde hata payı ayrıca −${KOKSAL_HOLDING_ERROR}.`, '4. kata taşınınca kendiliğinden gelir.'],
      services: SERVICES.koksal.map(service),
    },
    ...STAFF_IDS.map((id): CastRow => {
      const member = STAFF[id]
      const monthly = !pf ? 0 : member.wageTimes ? Math.round(minimumWage(index) * member.wageTimes) : advisorFee({ ...pf, staff: [id] }, index)
      return {
        id, name: member.name, role: member.role, floor: member.floor, open: level >= member.floor, hired: !!pf && hasStaff(pf, id), how: 'contract', seat: member.seat,
        monthly, does: member.does, services: SERVICES[id].map(service),
        ...(!pf || hasStaff(pf, id) ? {} : level < member.floor ? { reason: `${member.floor}. kattan gelir.` } : member.seat && hireSlots(pf) <= 0 ? { reason: 'Ofiste boş masa yok.' } : {}),
      }
    }),
  ]
  const atRisk = pf && hasStaff(pf, 'derya')
    ? pf.employees.map((e) => ({ e, risk: resignRisk(pf, e, portfolioMonth(pf)) }))
      .filter(({ risk }) => risk.chance >= DERYA.riskChance)
      .sort((a, b) => b.risk.chance - a.risk.chance)
      .map(({ e, risk }) => ({ employeeId: e.id, name: e.name, chance: risk.chance, reasons: risk.reasons }))
    : []
  return { rows, hired: rows.filter((row) => row.hired).length, atRisk }
}

/** "Usta" is the top grade (crew.ts LEVEL_TITLES). */
export const MASTER_LEVEL = 5
/** Legendaries at once for the third "Yıldız kadro" tier. */
export const STAR_TEAM = 5

/**
 * The people facts the account achievements read (career.ts keeps their best): `stars` 1 with an epic on the team, 2 with
 * a legendary, 3 with STAR_TEAM legendaries at once; `masters` Usta-grade people at once; `cast` named characters at once.
 */
export function peopleFacts(pf: Pick<Portfolio, 'employees' | 'tekir' | 'koksal' | 'staff'>): { stars: number; masters: number; cast: number } {
  const legends = pf.employees.filter((e) => cardOf(e).rarity === 'legendary').length
  const epic = pf.employees.some((e) => cardOf(e).rarity === 'epic')
  return {
    stars: legends >= STAR_TEAM ? 3 : legends > 0 ? 2 : epic ? 1 : 0,
    masters: pf.employees.filter((e) => e.level >= MASTER_LEVEL).length,
    cast: Number(!!pf.tekir) + Number(!!pf.koksal) + (pf.staff?.length ?? 0),
  }
}
