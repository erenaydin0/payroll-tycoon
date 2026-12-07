import { hasExactKeys, isInt, isPlainObject } from './guards'
import { indexed, type OfficeLevel } from './portfolio/model'
import { mulberry32 } from './portfolio/random'
import type { SpecialtyId } from './portfolio/specialty'
import { clampReputation } from './shop'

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
export const RIVAL_VALUE_CAPACITY = 4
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
// Rival firms still run on the legacy balance model until their economy is retuned.
const MARKET_FOUNDER_CAPACITY = 48
const MARKET_FOUNDER_DRAW = 110_000
const MARKET_RENT = [0, 35_000, 100_000, 300_000, 600_000, 1_000_000]
const MARKET_STAFF_LIMIT = [0, 0, 4, 8, 12, 12]
const MARKET_MOVES = {
  2: { clients: 5, cash: 2_500_000, cost: 600_000, reputation: 0 },
  3: { clients: 8, cash: 8_000_000, cost: 2_500_000, reputation: 50 },
  4: { clients: 11, cash: 15_000_000, cost: 6_000_000, reputation: 70 },
  5: { clients: 13, cash: 25_000_000, cost: 10_000_000, reputation: 85 },
}
const MARKET_WORKLOAD = [0, 8, 10, 13, 16, 19]
const STAFF_CAPACITY = 34
const STAFF_SALARY = 120_000
const FEE_PER_WORK_POINT = 17_000

export function isRivalId(value: unknown): value is RivalId {
  return typeof value === 'string' && Object.hasOwn(RIVAL_PROFILES, value)
}

export function rivalFirms(save: RivalSave): RivalFirms {
  if (save.firms) return save.firms
  return Object.fromEntries(RIVAL_IDS.map((id, index) => [id, {
    level: 1, clients: id === 'cinar' || id === 'pusula' ? 2 : 1, staff: 0, cash: 500_000 + 30_000 * index,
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

export function nextRivalFirms(firms: RivalFirms, seed: number, month: number, playerLevel: OfficeLevel): RivalFirms {
  return Object.fromEntries(RIVAL_IDS.map((id, index) => {
    const profile = RIVAL_PROFILES[id]
    const rand = mulberry32((seed * 593 + month * 43_019 + index * 8191) >>> 0)
    let { clients, staff, cash, level } = firms[id]
    const load = MARKET_WORKLOAD[level]
    const capacity = () => MARKET_FOUNDER_CAPACITY + staff * STAFF_CAPACITY
    const hireCost = 800_000 + Math.min(5, Math.floor(staff / 2)) * 200_000
    if (staff < MARKET_STAFF_LIMIT[level] && (clients + 1) * load > capacity() * 0.85 && cash >= hireCost + 400_000) {
      staff += 1
      cash -= hireCost
    }
    if ((clients + 1) * load <= capacity() * 0.92 && rand() < profile.demand) clients += 1
    const clean = clients * load <= capacity() && rand() >= profile.setbacks
    if (!clean && clients > 1 && rand() < 0.45) clients -= 1
    const revenue = Math.floor(clients * load * FEE_PER_WORK_POINT * (clean ? 1 : 0.8))
    cash += revenue - indexed(MARKET_RENT[level], month) - indexed(MARKET_FOUNDER_DRAW, month) - staff * STAFF_SALARY
    const reputation = clampReputation(firms[id].reputation + (clean ? 2 : -5))

    const next = level < profile.maxLevel ? (level + 1) as 2 | 3 | 4 | 5 : null
    const upgrade = next && MARKET_MOVES[next]
    if (next && upgrade && clean && clients >= upgrade.clients && reputation >= upgrade.reputation && cash >= upgrade.cash) {
      level = next
      cash -= upgrade.cost
    }

    const momentum = clients < 3 ? -1 : profile.aggression + Number(level >= 3) - (clean ? 0 : 3)
    const pressureCap = Math.max(level < 3 ? 45 : 100, firms[id].pressure)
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
      isInt(staff) && staff >= 0 && staff <= MARKET_STAFF_LIMIT[level as OfficeLevel] &&
      isInt(reputation) && reputation >= 0 && reputation <= 100 &&
      isInt(pressure) && pressure >= 0 && pressure <= (playerLevel >= 4 ? 100 : 0) &&
      isInt(lastOffer) && lastOffer >= 0
  })
}
