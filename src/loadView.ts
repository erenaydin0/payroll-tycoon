import { capacityOutlook, utilizationPercent, type Portfolio } from './portfolio'

/**
 * The load percentage every screen shows: this month's open work against the capacity still to come
 * (calendar cuts, events and overtime included), the same figures as the office's "Bu ay" card.
 * `extraWork` previews a new client; `withCapacity` previews a change to the team or the office (a hire, a purchase).
 */
export function officeLoad(pf: Portfolio, extraWork = 0, withCapacity: Portfolio = pf): number {
  const { workLeft } = capacityOutlook(pf)
  const { capacityLeft } = capacityOutlook(withCapacity)
  return utilizationPercent(workLeft + extraWork, capacityLeft)
}
