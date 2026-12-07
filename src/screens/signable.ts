import { catalogEntry, type Portfolio } from '../portfolio'

/** Offers that can still be signed this month: their payday is not behind the week in progress. */
export function signableOffers(pf: Portfolio): string[] {
  return pf.offerIds.filter((id) => (catalogEntry(id)?.deadline ?? 0) >= pf.week)
}
