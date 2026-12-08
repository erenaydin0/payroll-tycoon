import { FOUNDER_CAPACITY, LEVEL_CAPACITY, LICENCE, OFFICES, SB_FEE, employerCost, grossSalary, minimumWage, programMultiplier } from './economy'
import { goodsIndex, priceIndex, priced } from './inflation'
import { hasExactKeys, isInt, isPlainObject } from './guards'
import { type OfficeLevel } from './portfolio/model'
import { officeCosts } from './portfolio/costs'
import { mulberry32 } from './portfolio/random'
import type { SpecialtyId } from './portfolio/specialty'
import { COMPUTERS, clampReputation } from './shop'

export const RIVAL_PROFILES = {
  kartal: { name: 'Kartal Bordro', founder: 'Selin Kartal', specialty: 'corporate', focus: 'Kurumsal · eski iş arkadaşın', maxLevel: 5, demand: 0.50, setbacks: 0.12, aggression: 3, discount: 15 },
  pusula: { name: 'Pusula Bordro', founder: 'Ayşe Akın', specialty: 'retail', focus: 'Perakende · hızlı müşteri arayışı', maxLevel: 5, demand: 0.56, setbacks: 0.20, aggression: 2, discount: 20 },
  cinar: { name: 'Çınar Bordro', founder: 'Mehmet Çınar', specialty: 'industry', focus: 'Sanayi · temkinli büyüme', maxLevel: 4, demand: 0.34, setbacks: 0.07, aggression: 1, discount: 10 },
  rota: { name: 'Rota Bordro', founder: 'Deniz Yalçın', specialty: 'service', focus: 'Hizmet ve sağlık · düzenli büyüme', maxLevel: 5, demand: 0.43, setbacks: 0.14, aggression: 2, discount: 12 },
  mahalle: { name: 'Mahalle Bordro', founder: 'Ece Acar', specialty: 'food', focus: 'Yeme-içme · küçük ofis', maxLevel: 2, demand: 0.26, setbacks: 0.18, aggression: 1, discount: 10 },
} as const satisfies Record<string, {
  name: string; founder: string; specialty: SpecialtyId; focus: string; maxLevel: OfficeLevel
  demand: number; setbacks: number; aggression: number; discount: number
}>

export type RivalId = keyof typeof RIVAL_PROFILES
export const RIVAL_IDS = Object.keys(RIVAL_PROFILES) as RivalId[]
export const RIVAL_ATTACK_THRESHOLD = 50
export const RIVAL_ATTACK_INTERVAL = 3
export const RIVAL_VALUE_CAPACITY = 20
export const RIVAL_STEP = 30 // pressure from which clients feel the strongest rival
export const RIVAL_LOSS = 3 // satisfaction lost a month under that pressure, until direct competition starts

export interface RivalFirm {
  level: OfficeLevel
  clients: number
  staff: number
  cash: number
  reputation: number
  pressure: number
  lastOffer: number
}

export type RivalFirms = Record<RivalId, RivalFirm>
type RivalSave = { rival?: number; firms?: RivalFirms }
// Rival portfolios are represented by average contracts and staff instead of full client records.
const MARKET_MOVE_CLIENTS = [0, 0, 5, 8, 11, 13]
const MARKET_WORKLOAD = [0, 20, 125, 480, 1_500, 5_500]
const MARKET_START_CASH = 42_000_000
const MARKET_CASH_VARIANCE = 1_500_000
/** Rivals win a little real raise each January like a careful player does, up to this premium over the price level. */
const RIVAL_REAL_RAISE = { perYear: 3, max: 10 }
/** Share of the player's cash term a rival needs in the bank to move up (H1: 0.55 kept every rival below the fifth floor). */
export const RIVAL_MOVE_CASH_SHARE = 0.32

export function isRivalId(value: unknown): value is RivalId {
  return typeof value === 'string' && Object.hasOwn(RIVAL_PROFILES, value)
}

export function rivalFirms(save: RivalSave): RivalFirms {
  if (save.firms) return save.firms
  return Object.fromEntries(RIVAL_IDS.map((id, index) => [id, {
    level: 1, clients: id === 'cinar' || id === 'pusula' ? 2 : 1, staff: 0, cash: MARKET_START_CASH + MARKET_CASH_VARIANCE * index,
    reputation: 12, pressure: id === 'kartal' ? save.rival ?? 0 : 0, lastOffer: 0,
  } satisfies RivalFirm])) as RivalFirms
}

export function leadRival(firms: RivalFirms): RivalId {
  return RIVAL_IDS.reduce((lead, id) => firms[id].pressure > firms[lead].pressure ? id : lead)
}

export function marketPressure(save: RivalSave): number {
  const firms = rivalFirms(save)
  return firms[leadRival(firms)].pressure
}

/** Before direct competition begins, only the strongest pressure affects monthly satisfaction. */
export function rivalLoss(save: RivalSave): number {
  const pressure = marketPressure(save)
  return pressure >= RIVAL_STEP && pressure <= RIVAL_ATTACK_THRESHOLD ? RIVAL_LOSS : 0
}

/** The month's numbers that only depend on a firm's floor and the date: shared by its growth and its valuation. */
function rivalRates(level: OfficeLevel, seed: number, month: number) {
  const software = programMultiplier(level >= 2, level === 5)
  const seniority = level >= 2 ? 3 : 1
  // Rivals live on the same price path as the player: fees, wages, rent and gear all follow the prices.
  const prices = priceIndex(seed, month)
  const salary = employerCost(grossSalary(seniority, 0, minimumWage(prices)))
  const licence = priced(level === 5 ? LICENCE.excel / 2 : LICENCE.excel + (level >= 2 ? LICENCE.program : 0), prices)
  const raise = Math.min(RIVAL_REAL_RAISE.max, Math.floor((month - 1) / 12) * RIVAL_REAL_RAISE.perYear)
  return { load: MARKET_WORKLOAD[level], software, seniority, prices, salary, licence, raise }
}

/** A firm's operating result for one month: fees for the work its team can do, minus rent, the founder, wages and licences. */
function rivalResult(firm: Pick<RivalFirm, 'level' | 'clients' | 'staff'>, seed: number, month: number, clean: boolean): number {
  const { load, software, seniority, prices, salary, licence, raise } = rivalRates(firm.level, seed, month)
  const capacity = (FOUNDER_CAPACITY + firm.staff * LEVEL_CAPACITY[seniority - 1]) * software
  const revenue = Math.floor(Math.min(firm.clients * load, capacity) * priced(SB_FEE, prices) * (100 + raise) / 100 * (clean ? 1 : 0.8))
  const overhead = officeCosts(firm.level, prices)
  return revenue - overhead.rent - overhead.founder - firm.staff * salary - (firm.staff + 1) * licence
}

/**
 * A rival's company value, measured like the player's (valuation.ts): cash plus one year of a clean month's operating
 * result (never negative). Rivals keep no accounts or assets, so the rest of the player's parts have no counterpart.
 */
export function rivalValue(firm: RivalFirm, seed: number, month: number): number {
  return Math.max(0, firm.cash + 12 * Math.max(0, rivalResult(firm, seed, month, true)))
}

export function nextRivalFirms(firms: RivalFirms, seed: number, month: number, playerLevel: OfficeLevel): RivalFirms {
  return Object.fromEntries(RIVAL_IDS.map((id, index) => {
    const profile = RIVAL_PROFILES[id]
    const rand = mulberry32((seed * 593 + month * 43_019 + index * 8191) >>> 0)
    let { clients, staff, cash, level } = firms[id]
    const office = OFFICES[level]
    const { load, software, seniority, prices, salary } = rivalRates(level, seed, month)
    const capacity = () => (FOUNDER_CAPACITY + staff * LEVEL_CAPACITY[seniority - 1]) * software
    const hireCost = priced(COMPUTERS.new.cost, goodsIndex(seed, month))
    const need = Math.ceil(((clients + 1) * load / (0.85 * software) - FOUNDER_CAPACITY) / LEVEL_CAPACITY[seniority - 1])
    const affordable = Math.floor(cash / (hireCost + salary))
    const hires = Math.max(0, Math.min(need, office.people - 1, staff + affordable) - staff)
    staff += hires
    cash -= hires * hireCost
    if ((clients + 1) * load <= capacity() * 0.92 && rand() < profile.demand) clients += 1
    const clean = clients * load <= capacity() && rand() >= profile.setbacks
    if (!clean && clients > 1 && rand() < 0.45) clients -= 1
    cash += rivalResult({ level, clients, staff }, seed, month, clean)
    const reputation = clampReputation(firms[id].reputation + (clean ? 2 : -5))

    const next = level < profile.maxLevel ? (level + 1) as 2 | 3 | 4 | 5 : null
    const upgrade = next && OFFICES[next]
    const goods = goodsIndex(seed, month)
    const moveCost = upgrade ? priced(upgrade.moveCost, goods) : 0
    if (next && upgrade && clean && clients >= MARKET_MOVE_CLIENTS[next] && reputation >= upgrade.terms.reputation && cash >= Math.max(moveCost + 3 * priced(upgrade.rent, prices), priced(upgrade.terms.cash, prices) * RIVAL_MOVE_CASH_SHARE)) {
      level = next
      cash -= moveCost
    }

    const momentum = clients < 3 ? -1 : profile.aggression + Number(level >= 3) - (clean ? 0 : 3)
    const pressureCap = Math.max(level === 1 ? RIVAL_STEP - 1 : level === 2 ? RIVAL_ATTACK_THRESHOLD + 10 : 100, firms[id].pressure)
    const pressure = playerLevel >= 4 ? Math.min(pressureCap, Math.max(0, firms[id].pressure + momentum)) : 0
    return [id, { ...firms[id], level, clients, staff, cash, reputation, pressure }]
  })) as RivalFirms
}

/** Rebuild the competitors for saves from the single-rival version. */
export function restoreRivalFirms(save: RivalSave, seed: number, month: number, lastOffer = 0): RivalFirms {
  if (save.firms) return save.firms
  let firms = rivalFirms(save)
  for (let previous = Math.max(2, month - 120); previous < month; previous += 1) {
    firms = nextRivalFirms(firms, seed, previous, 1)
  }
  return { ...firms, kartal: { ...firms.kartal, pressure: save.rival ?? 0, lastOffer } }
}

export function isValidRivalFirms(value: unknown, playerLevel: number): value is RivalFirms {
  if (!isPlainObject(value) || !hasExactKeys(value, RIVAL_IDS)) return false
  return RIVAL_IDS.every((id) => {
    const firm = value[id]
    if (!isPlainObject(firm) || !hasExactKeys(firm, ['level', 'clients', 'staff', 'cash', 'reputation', 'pressure', 'lastOffer'])) return false
    const { level, clients, staff, cash, reputation, pressure, lastOffer } = firm
    return isInt(level) && level >= 1 && level <= RIVAL_PROFILES[id].maxLevel &&
      isInt(clients) && clients >= 1 && isInt(cash) &&
      isInt(staff) && staff >= 0 && staff <= OFFICES[level as OfficeLevel].people - 1 &&
      isInt(reputation) && reputation >= 0 && reputation <= 100 &&
      isInt(pressure) && pressure >= 0 && pressure <= (playerLevel >= 4 ? 100 : 0) &&
      isInt(lastOffer) && lastOffer >= 0
  })
}
