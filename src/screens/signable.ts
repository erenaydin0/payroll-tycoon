import { catalogEntry, portfolioMonth, type Portfolio } from '../portfolio'
import { leadOf } from '../portfolio/sales'

/**
 * Offers that can still be signed this month from the offers list: their payday is not behind the week in progress.
 * A rival's client is won only at the negotiation table (F2 screen), so it does not count here yet.
 */
export function signableOffers(pf: Portfolio): string[] {
  const month = portfolioMonth(pf)
  return pf.offerIds.filter((id) => (catalogEntry(id)?.deadline ?? 0) >= pf.week && leadOf(pf, id, month).kind !== 'rival')
}
