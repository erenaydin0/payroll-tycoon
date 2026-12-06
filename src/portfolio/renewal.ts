import { RIVAL_IDS, RIVAL_PROFILES, type RivalId } from '../rivals'
import { BIG_CLIENT_PAYROLLS } from '../shop'
import { catalogEntry } from './catalog'
import { MAX_RAISE, type Portfolio, type PortfolioClient } from './model'
import { serviceFee } from './prepayment'
import { sectorSpecialty } from './specialty'

export type RenewalChoice = 'keep' | 'raise' | 'match' | 'leave'
export const RENEWAL_RAISE = 5
const RENEWAL_MONTHS = 12

export function isContractAnniversary(client: Pick<PortfolioClient, 'id' | 'since'>, month: number): boolean {
  if (client.since === undefined || (catalogEntry(client.id)?.payrolls ?? 0) < BIG_CLIENT_PAYROLLS) return false
  const tenure = month - client.since
  return tenure >= RENEWAL_MONTHS && tenure % RENEWAL_MONTHS === 0
}

/** Large, established clients decide in week one on their signing-month anniversary. */
export function pendingRenewals(pf: Portfolio, month: number): PortfolioClient[] {
  if (pf.week !== 1) return []
  return pf.clients.filter((client) => !client.settled && client.renewedAt !== month && isContractAnniversary(client, month))
}

export function renewalOffer(pf: Portfolio, client: PortfolioClient): {
  canRaise: boolean
  rival: null | { id: RivalId; name: string; percent: number; amount: number }
} {
  const canRaise = !client.asked && client.loyalty >= 75 && client.raise + RENEWAL_RAISE <= MAX_RAISE
  if (client.loyalty >= 45) return { canRaise, rival: null }
  const entry = catalogEntry(client.id)
  if (!entry) return { canRaise: false, rival: null }
  const specialty = sectorSpecialty(entry.sector)
  const rivalId = RIVAL_IDS.find((id) => RIVAL_PROFILES[id].specialty === specialty) ?? RIVAL_IDS[0]
  const percent = RIVAL_PROFILES[rivalId].discount
  return { canRaise: false, rival: { id: rivalId, name: RIVAL_PROFILES[rivalId].name, percent, amount: Math.round(serviceFee(pf, client) * percent / 100) } }
}
