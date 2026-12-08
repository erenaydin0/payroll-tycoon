/**
 * The named cast for the cast cards (E1 part 4, E3): Tekir Abi, Köksal Bey and the four named staff (staff.ts). One row
 * per character with the floor it opens on, whether it is on the team, what it costs, what it does and its Kaşe
 * services (the price list's availability, the request a card sends, and why it cannot be bought now), plus Derya
 * Hanım's early warning list and her department suggestions. Read only; screens send HIRE_STAFF, DISMISS_STAFF,
 * SET_DEPARTMENT, and BUY_PEOPLE for Tekir Abi, the career fair and the cast services (castActions.ts).
 */
import { minimumWage } from '../economy'
import { TEA_BREAK_MORALE, TEA_BREAK_WEEK } from '../crew'
import type { GameState } from '../game/state'
import { kaseItem } from '../account/prices'
import { priceIndex } from '../inflation'
import { koksalPay, tekirPay } from '../prices'
import { portfolioMonth, type OfficeLevel, type Portfolio } from './model'
import { ADVISOR, BREW, KOKSAL, NIGHT_CARE, advisorOn } from './castRules'
import { deryaDepartments, type DepartmentHint } from './deryaHints'
import type { PeopleRequest } from '../game/peopleActions'
import { hireSlots } from './capacity'
import { plainReason } from './cardView'
import { resignRisk } from './peopleRisk'
import { STAFF, STAFF_IDS, advisorFee, hasStaff, DERYA, type StaffId } from './staff'
import { FAIR, PEOPLE_KASE } from './recruiting'

export type CastId = 'tekir' | 'koksal' | StaffId

export interface CastService {
  itemId: string
  name: string
  price: number
  available: boolean // sold at all (the price list)
  needs?: string // why the price list does not sell it
  what?: string // what it does, one line
  request?: PeopleRequest // what the card sends with BUY_PEOPLE; absent when it is bought on another screen
  unlock?: boolean // an account unlock: once bought, free in every later game
  status?: string // already in effect (this month, or for good)
  reason?: string // why it cannot be bought now
  elsewhere?: string // bought on another screen
}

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
  departments: DepartmentHint[] // Derya Hanım's department suggestions (floor 5, empty without her)
}

const service = (itemId: string, extra: Partial<CastService> = {}): CastService => {
  const item = kaseItem(itemId)!
  return { itemId, name: item.name, price: item.price, available: item.available, ...(item.needs && { needs: item.needs }), ...(item.kind === 'unlock' && { unlock: true }), ...extra }
}

const optional = (key: 'status' | 'reason', text: string | false | null | undefined): Partial<CastService> => (text ? { [key]: text } : {})

/** Each character's Kaşe services with what they do and whether the card can sell them now. */
function services(pf: Portfolio | null | undefined): Record<CastId, CastService[]> {
  const month = pf ? portfolioMonth(pf) : 1
  const level = pf?.level ?? 1
  const noTekir = !pf?.tekir && 'Önce Tekir Abi gelmeli.'
  return {
    tekir: [
      service('tekir-brew', { what: `Semaver ve Türk kahvesi köşesi: çay planlarının moral etkisi +${BREW.morale}.`, request: { type: 'TEKIR_BREW' }, ...optional('status', pf?.brew && 'Semaver ofiste.'), ...optional('reason', noTekir) }),
      service('tekir-cat', { what: 'Ofiste dolaşır, masalarda uyur; dokununca miyavlar. Yalnızca süs.', request: { type: 'TEKIR_CAT' }, ...optional('status', pf?.cat !== undefined && `Kedi ofiste · ${pf.cat} kez sevildi.`), ...optional('reason', noTekir) }),
    ],
    koksal: [
      ...(pf?.koksal ? [] : [service('koksal-advisor', {
        what: `${ADVISOR.months} ay haftada iki gün gelir: kapasite +%${ADVISOR.capacityPercent}, hata payı −${ADVISOR.error}, holding ve kurumsalda −${ADVISOR.shield}. Maaşı yok.`,
        request: { type: 'KOKSAL_ADVISOR' },
        ...optional('status', pf && advisorOn(pf) && `Danışman: ${pf.advisor}. ayın sonuna kadar.`),
        ...optional('reason', level < ADVISOR.floor && `${ADVISOR.floor}. kattan açılır.`),
      })]),
      service('koksal-table', { what: 'Pazarlıkta Köksal Bey kartı bir kez daha oynanır.', elsewhere: 'Pazarlık masasında alınır.' }),
      service('koksal-audit'),
    ],
    nermin: [service('nermin-yearend')],
    cem: [service('cem-night', {
      what: `O ay bütün ekipte kapasite +%${NIGHT_CARE.capacityPercent}.`, request: { type: 'CEM_NIGHT' },
      ...optional('status', pf?.nightCare && `${month}. ay bakımı yapıldı.`), ...optional('reason', !(pf && hasStaff(pf, 'cem')) && 'Önce Cem işe alınmalı.'),
    })],
    elif: [service('elif-reminder', { what: 'Süresi geçmiş bir fırsatı geri getirir.', elsewhere: 'Satış hunisinde, kaçan fırsatın yanında.' })],
    derya: [service('derya-fair', { what: `Havuza ${FAIR.candidates} ek aday; şans garantisi sayacı ${FAIR.pity} ilerler.`, elsewhere: 'İşe alım sayfasında.' })],
  }
}

export function castView(game: Pick<GameState, 'portfolio' | 'month'>): CastView {
  const pf = game.portfolio
  const month = game.month
  const level = pf?.level ?? 1
  const index = pf ? priceIndex(pf.seed, month) : 1
  const offers = services(pf)
  const rows: CastRow[] = [
    {
      id: 'tekir', name: 'Tekir Abi', role: 'Çaycı', floor: 2, open: level >= 2, hired: !!pf?.tekir, how: 'kase', seat: false,
      monthly: pf ? tekirPay(pf, month) : 0, kase: PEOPLE_KASE.tekir,
      does: [`Çay planlarını açar.`, `${TEA_BREAK_WEEK}. hafta çay molası: herkese +${TEA_BREAK_MORALE} moral.`, 'Bir kez Kaşe ile alınır; sonraki oyunlarda da gelir. Maaşı TL, asgari ücret.'],
      services: offers.tekir,
    },
    {
      id: 'koksal', name: 'Köksal Bey', role: 'Genel müdür yardımcısı', floor: 4, open: level >= 4, hired: !!pf?.koksal, how: 'floor', seat: false,
      monthly: pf ? koksalPay(pf, month) : 0,
      does: [`Bütün ekipte kapasite +%${KOKSAL.capacityPercent}, hata payı −${KOKSAL.error}.`, `Holding ve kurumsal müşterilerde hata payı ayrıca −${KOKSAL.shield}.`, 'Sen yokken fırsat kartında kararı o verir.', '4. kata taşınınca kendiliğinden gelir.'],
      services: offers.koksal,
    },
    ...STAFF_IDS.map((id): CastRow => {
      const member = STAFF[id]
      const monthly = !pf ? 0 : member.wageTimes ? Math.round(minimumWage(index) * member.wageTimes) : advisorFee({ ...pf, staff: [id] }, index)
      return {
        id, name: member.name, role: member.role, floor: member.floor, open: level >= member.floor, hired: !!pf && hasStaff(pf, id), how: 'contract', seat: member.seat,
        monthly, does: member.does, services: offers[id],
        ...(!pf || hasStaff(pf, id) ? {} : level < member.floor ? { reason: `${member.floor}. kattan gelir.` } : member.seat && hireSlots(pf) <= 0 ? { reason: 'Ofiste boş masa yok.' } : {}),
      }
    }),
  ]
  const atRisk = pf && hasStaff(pf, 'derya')
    ? pf.employees.map((e) => ({ e, risk: resignRisk(pf, e, portfolioMonth(pf)) }))
      .filter(({ risk }) => risk.chance >= DERYA.riskChance)
      .sort((a, b) => b.risk.chance - a.risk.chance)
      .map(({ e, risk }) => ({ employeeId: e.id, name: e.name, chance: risk.chance, reasons: risk.reasons.map(plainReason) }))
    : []
  return { rows, hired: rows.filter((row) => row.hired).length, atRisk, departments: pf && hasStaff(pf, 'derya') ? deryaDepartments(pf) : [] }
}
