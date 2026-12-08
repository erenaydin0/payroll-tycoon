/**
 * The named staff (MOBIL_GECIS.md 6.3, E1 part 4): Nermin Hanım, Cem, Elif and Derya Hanım. Each opens with a floor,
 * is hired and let go with one tap (no fee, no severance: a service contract), and ties into one system. Cem, Elif and
 * Derya Hanım take a seat in the office (they count against the floor's people limit and are insured); Nermin Hanım
 * works from outside and bills a monthly fee. Pay follows the minimum wage (and the price index for Nermin Hanım), so it
 * rises every January. Tekir Abi (`tekir`, bought with Kaşe) and Köksal Bey (`koksal`, floor 4) stay their own fields.
 *
 * What each one does (the rules read `hasStaff`):
 * - Nermin Hanım: corporate tax at NERMIN.taxPercent instead of 22%; from week NERMIN.warnWeek she warns when the
 *   two-point SGK discount will not hold this month (nerminWarnings, src/castNotes.ts).
 * - Cem: second-hand laptops break at CEM.breakdownPercent a month instead of 4% and are repaired for free; an outage
 *   card costs half; his night maintenance (Kaşe, castRules.ts).
 * - Elif: a client visit brings ELIF.visitReputation more reputation.
 * - Derya Hanım: one more candidate a month (`d…`), the hidden trait of one candidate shown every month, an early
 *   warning about people likely to resign (`atRisk`), and the career fair (Kaşe, recruiting).
 */
import { minimumWage } from '../economy'
import { priced } from '../inflation'
import { COMPUTERS } from '../shop'
import type { OfficeLevel, Portfolio } from './model'

export const STAFF_IDS = ['nermin', 'cem', 'elif', 'derya'] as const
export type StaffId = (typeof STAFF_IDS)[number]

export interface StaffMember {
  id: StaffId
  name: string
  role: string
  floor: OfficeLevel
  seat: boolean // takes a place in the office and is on the payroll
  wageTimes?: number // gross pay as a multiple of the minimum wage (seated staff)
  does: string[] // what they do, for the cast card
}

/** Nermin Hanım's monthly fee by floor, kuruş at first-year prices. */
export const NERMIN = { fee: { 2: 1_500_000, 3: 3_000_000, 4: 6_000_000, 5: 12_000_000 } as Record<OfficeLevel, number>, taxPercent: 20, warnWeek: 3 } as const
export const ELIF = { visitReputation: 1 } as const
export const CEM = { outagePercent: 50, breakdownPercent: 1 } as const
export const DERYA = { extraCandidates: 1, riskChance: 2 } as const // warns about people with at least this monthly resign chance (%)

export const STAFF: Record<StaffId, StaffMember> = {
  nermin: { id: 'nermin', name: 'Nermin Hanım', role: 'Mali müşavir', floor: 2, seat: false, does: [
    `Kurumlar vergisi %22 yerine %${NERMIN.taxPercent}.`, 'Prim indirimi bu ay tutmayacaksa bir hafta önceden uyarır.', 'Dışarıdan çalışır: masa tutmaz, aylık ücret alır.'] },
  cem: { id: 'cem', name: 'Cem', role: 'Bilgi işlemci', floor: 3, seat: true, wageTimes: 2, does: [
    `İkinci el bilgisayarın arıza ihtimali %${COMPUTERS.used.breakdownPercent} yerine %${CEM.breakdownPercent}; tamir bedava.`, `Arıza kartının bedeli ya da kaybı %${CEM.outagePercent}.`] },
  elif: { id: 'elif', name: 'Elif', role: 'Ön büro', floor: 3, seat: true, wageTimes: 1.2, does: [
    `Müşteri ziyaretinde itibar +${ELIF.visitReputation}.`] },
  derya: { id: 'derya', name: 'Derya Hanım', role: 'İK müdürü', floor: 4, seat: true, wageTimes: 3.6, does: [
    `Aylık aday havuzuna +${DERYA.extraCandidates} aday.`, 'Her ay bir adayın gizli özelliğini ücretsiz gösterir.', 'İstifa etmek üzere olanları önceden haber verir.'] },
}

export const isStaffId = (value: unknown): value is StaffId => typeof value === 'string' && (STAFF_IDS as readonly string[]).includes(value)

type Staffed = { staff?: readonly StaffId[] }

export const hasStaff = (pf: Staffed, id: StaffId): boolean => !!pf.staff?.includes(id)

/** Staff who take a seat in the office (counted with the payroll headcount). */
export const seatedStaff = (pf: Staffed): number => (pf.staff ?? []).filter((id) => STAFF[id].seat).length

/** Gross monthly pay of the seated staff (on the payroll, with the employer's share billed like everyone's). */
export function staffSalary(pf: Staffed, index: number): number {
  const wage = minimumWage(index)
  return (pf.staff ?? []).reduce((sum, id) => sum + (STAFF[id].wageTimes ? Math.round(wage * STAFF[id].wageTimes!) : 0), 0)
}

/** Nermin Hanım's monthly fee (billed with the licences and services line). */
export const advisorFee = (pf: Staffed & Pick<Portfolio, 'level'>, index: number): number =>
  hasStaff(pf, 'nermin') ? priced(NERMIN.fee[pf.level], index) : 0

export const taxPercentFor = (pf: Staffed): number | undefined => (hasStaff(pf, 'nermin') ? NERMIN.taxPercent : undefined)

/** A valid staff list for a save: known ids, once each, in STAFF_IDS order, each on its floor. */
export function isValidStaff(value: unknown, level: number): value is StaffId[] {
  if (!Array.isArray(value) || value.length === 0 || !value.every(isStaffId)) return false
  const order = value.map((id) => STAFF_IDS.indexOf(id))
  return order.every((n, i) => i === 0 || n > order[i - 1]) && value.every((id) => STAFF[id].floor <= level)
}

/** The staff list with one member added or removed, kept in STAFF_IDS order; undefined when empty. */
export function withStaff(pf: Staffed, id: StaffId, on: boolean): StaffId[] | undefined {
  const next = STAFF_IDS.filter((s) => (s === id ? on : hasStaff(pf, s)))
  return next.length > 0 ? next : undefined
}
