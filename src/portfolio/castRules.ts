/**
 * The named cast's own rules beyond the staff contracts (staff.ts), MOBIL_GECIS.md 6.1–6.3, E3:
 * - Köksal Bey (floor 4, comes with the floor): the whole team +KOKSAL.capacityPercent capacity, −KOKSAL.error error
 *   points, and a further −KOKSAL.shield on holding and corporate (1,000+ payroll) clients.
 * - Köksal Bey as an outside advisor (Kaşe, from floor 3 until he joins): ADVISOR.months game months at half his effect.
 * - Cem's night maintenance (Kaşe, once a month): the whole team +NIGHT_CARE.capacityPercent capacity that month.
 * - Tekir Abi's special brew (a Kaşe unlock): every paid tea plan lifts morale BREW.morale more.
 * - Tekir's cat (a Kaşe unlock): only looks; `cat` counts the times it was petted ("Tekir'in dostu").
 * None of them adds cash, income or reputation.
 */
import { SIZE_BANDS } from '../economy'
import { catalogEntry } from './catalog'
import type { Portfolio } from './model'

/** Kaşe prices of the cast services (MOBIL_GECIS.md 8.2; the price list reads them, prices.ts). */
export const CAST_KASE = { night: 15, advisor: 200, brew: 120, cat: 150 } as const

export const KOKSAL = { capacityPercent: 5, error: 2, shield: 6 } as const
/** Half of Köksal Bey's effect, rounded down to whole points (5% → 2%, 2 → 1, 6 → 3). */
export const ADVISOR = { floor: 3, months: 3, capacityPercent: 2, error: 1, shield: 3 } as const
export const NIGHT_CARE = { capacityPercent: 3 } as const
export const BREW = { morale: 1 } as const
/** The pet counter stops here (the achievement needs 100). */
export const CAT_PETS_MAX = 9_999

type Deputy = Pick<Portfolio, 'koksal' | 'advisor'>

/** Köksal Bey consults from outside this month (bought, not yet on the team). */
export const advisorOn = (pf: Deputy): boolean => !pf.koksal && pf.advisor !== undefined

/** Capacity percent Köksal Bey (or his advice) and Cem's night maintenance add to the whole team this month. */
export function castCapacityPercent(pf: Deputy & Pick<Portfolio, 'nightCare'>): number {
  return (pf.koksal ? KOKSAL.capacityPercent : advisorOn(pf) ? ADVISOR.capacityPercent : 0) + (pf.nightCare ? NIGHT_CARE.capacityPercent : 0)
}

/** Error points Köksal Bey (or his advice) takes off the team's rate. */
export const koksalError = (pf: Deputy): number => (pf.koksal ? KOKSAL.error : advisorOn(pf) ? ADVISOR.error : 0)

/** Holding and corporate clients (catalog size of 1,000+ payrolls) get Köksal Bey's extra error shield. */
export function shieldedClient(clientId: string): boolean {
  const entry = catalogEntry(clientId)
  return !!entry && (entry.sector === 'Holding' || entry.payrolls >= SIZE_BANDS.corporate.min)
}

/** The extra error points Köksal Bey (or his advice) takes off one client's risk. */
export function koksalShield(pf: Deputy, clientId: string): number {
  const shield = pf.koksal ? KOKSAL.shield : advisorOn(pf) ? ADVISOR.shield : 0
  return shield > 0 && shieldedClient(clientId) ? shield : 0
}

/** The morale a tea plan gives at the month close, with Tekir Abi's special brew. */
export const brewLift = (pf: Pick<Portfolio, 'brew'>, planMorale: number): number => (planMorale > 0 && pf.brew ? planMorale + BREW.morale : planMorale)
