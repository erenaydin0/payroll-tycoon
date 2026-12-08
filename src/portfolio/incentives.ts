/**
 * SGK and state incentives (stage E3, MOBIL_GECIS.md 4.12). One pure function, `incentiveStatus`, decides every
 * incentive of a month: the month close books its lines, the forecast shows the same numbers and the interface draws
 * its progress bars from the conditions it returns. Nothing else recomputes these rules.
 *
 * Everything is automatic: the office applies for whatever it qualifies for, every month (months pass while the
 * player is away, so a missed tap must not cost the discount). The team in every head-count rule is the payroll
 * team (`employees`); the founder is a partner and not insured staff. Tekir Abi, Köksal Bey, the programmers and the
 * intern are insured staff: they count for the own payroll and their wages carry the two-point discount, but they do
 * not count toward the targeted incentives.
 */
import { seatedStaff, type StaffId } from './staff'
import { SGK_EMPLOYER_PERCENT, minimumWage } from '../economy'
import { internPay } from '../crew'
import { MONTHS_PER_YEAR, priceIndex, priced } from '../inflation'
import { monthSalary, salaryTotal } from './capacity'
import type { Employee, OfficeLevel, Portfolio } from './model'
import { ageAt, genderOf } from './people'
import { mulberry32 } from './random'
import { keptById, sameList } from './kept'

export const INCENTIVE_IDS = ['discount', 'women', 'youth', 'minWage', 'disabled', 'iskur', 'extra', 'kosgeb'] as const
export type IncentiveId = (typeof INCENTIVE_IDS)[number]

/** The floor each incentive opens on (4.12, "Katlara göre açılış"); the garage is a sole trader and has none. */
export const INCENTIVE_FLOOR: Record<IncentiveId, OfficeLevel> = { discount: 2, women: 2, youth: 2, minWage: 3, disabled: 3, iskur: 3, extra: 3, kosgeb: 2 }

export const INCENTIVE_LABELS: Record<IncentiveId, string> = {
  discount: '2 puanlık prim indirimi',
  women: 'Kadın istihdamı',
  youth: 'Genç istihdamı',
  minWage: 'Asgari ücret desteği',
  disabled: 'Engelli istihdamı',
  iskur: 'İŞKUR İşbaşı Eğitim Programı',
  extra: 'İlave istihdam',
  kosgeb: 'KOSGEB desteği',
}

/** Employer premium points the service sector saves when the four conditions hold (21.75 → 19.75). */
export const SGK_DISCOUNT_POINTS = 2
/** Own payroll: one sb per insured person, done with capacity left over once client work is finished. */
export const OWN_PAYROLL_SB = 1
/** A premium paid late: no discount that month and this surcharge on the month's employer premium. */
export const LATE_PREMIUM_PERCENT = 2
/** Overdue SGK debt up to a tenth of the minimum wage is tolerated. */
export const SGK_DEBT_TOLERANCE_SHARE = 10
export const WOMEN = { sharePercent: 40, min: 2, points: 2 }
export const YOUTH = { minAge: 18, maxAge: 29, min: 1, months: 12 }
/** Additional employment: compared with the average team of the last closes; support lasts longer for women and the young. */
export const EXTRA = { window: 12, months: 12, longMonths: 18 }
export const ISKUR_HIRE_MONTHS = 12
/** Minimum wage support per minimum-wage (Asistan) employee and month, first-year price (4.12: "~1.000 TL"). */
export const MIN_WAGE_SUPPORT = 100_000
/** Disabled quota: 3% of the team from 50 people (half rounds up: 50 people need 2); fine per missing person and month. */
export const DISABLED_QUOTA = { from: 50, percent: 3 }
export const QUOTA_FINE = 3_775_000
/** The "uninsured trial period" card: how long the worker stays off the books, the inspection risk, what getting caught costs. */
export const INFORMAL = { months: 3, inspectionPercent: 15, banMonths: 12, reputation: 10 }

/** Switches the whole E3 money flow off (savings, grants and fines): measurement only, never in play. */
export const incentiveSwitch = { on: true }

const LINE_GAINS = ['discount', 'women', 'youth', 'minWage', 'disabled', 'iskur', 'extra'] as const
const LINE_COSTS = ['quota', 'lateFee', 'clawback'] as const
export const INCENTIVE_LINE_IDS = [...LINE_GAINS, ...LINE_COSTS] as const
export type IncentiveLineId = (typeof INCENTIVE_LINE_IDS)[number]
/** What one close booked: savings and grants are added to the result, the quota fine, the late surcharge and a clawback taken off. */
export type IncentiveLines = Partial<Record<IncentiveLineId, number>>

/** Month report line names (the screens read these; costs are shown with a minus). */
export const INCENTIVE_LINE_LABELS: Record<IncentiveLineId, string> = {
  discount: 'SGK prim indirimi (2 puan)',
  women: 'Kadın istihdamı teşviki',
  youth: 'Genç istihdamı teşviki',
  minWage: 'Asgari ücret desteği',
  disabled: 'Engelli istihdamı teşviki',
  iskur: 'İŞKUR desteği',
  extra: 'İlave istihdam teşviki',
  quota: 'Engelli kotası cezası',
  lateFee: 'Geç prim gecikme bedeli',
  clawback: 'Teşvik geri ödemesi (SGK denetimi)',
}

export const isIncentiveCost = (id: IncentiveLineId): boolean => (LINE_COSTS as readonly string[]).includes(id)

export function incentiveNet(lines: IncentiveLines | undefined): number {
  if (!lines) return 0
  return INCENTIVE_LINE_IDS.reduce((sum, id) => sum + (isIncentiveCost(id) ? -1 : 1) * (lines[id] ?? 0), 0)
}

export interface IncentiveCondition {
  id: string
  label: string
  value: number
  target: number
  atMost?: true // met while value ≤ target (a debt), otherwise value ≥ target
  unit: 'people' | 'percent' | 'sb' | 'kurus' | 'flag'
  met: boolean
}

export interface IncentiveRow {
  id: IncentiveId
  label: string
  floor: OfficeLevel
  unlocked: boolean
  kind: 'premium' | 'grant' | 'loan'
  conditions: IncentiveCondition[]
  active: boolean
  amount: number // kuruş saved or paid this month
  fine: number // kuruş charged this month (quota fine, late premium surcharge)
  people: number // employees it covers this month
  endsMonth: number | null // last month the current support runs; null when it renews every month
  available: boolean // false for a seam another stage opens
}

/** One person's support this month: which programme actually pays for them and how much (kuruş). */
export interface IncentiveSupport {
  employeeId: string
  id: IncentiveId
  amount: number
  endsMonth: number | null // last month it runs; null while it renews every month
}

export interface IncentiveStatus {
  month: number
  prerequisites: boolean // no overdue SGK debt and no ban: every incentive needs them
  shared: IncentiveCondition[] // those two prerequisites, once (every row also lists them, for rows shown alone)
  supports: IncentiveSupport[] // per person: the premium support chosen for them (the best one) and the minimum wage grant
  overdueDebt: number // kuruş of SGK premium left unpaid at the last close
  banUntil: number | null
  informal: { until: number; inspectionPercent: number } | null
  caught: boolean // the close's inspection found the uninsured worker (only with `inspect`)
  rows: IncentiveRow[]
  clawback: number
  lines: IncentiveLines
  net: number
}

export interface IncentiveOptions {
  /** The cash the close ends with before the incentive lines: below minus the overdraft limit the premium is paid late. Omitted: on time. */
  cashAtClose?: number
  /** The overdraft (KMH) limit at the close: the bank pays the premium inside it (E4). Omitted: none. */
  overdraftLimit?: number
  /** Own payroll sb still open at the close (the forecast passes its projection). Omitted: what is open now. */
  ownPayrollLeft?: number
  /** The close rolls the SGK inspection while an uninsured worker is on the books. */
  inspect?: boolean
}

type IncentivePortfolio = Pick<Portfolio, 'level' | 'seed' | 'employees' | 'history' | 'tekir' | 'koksal' | 'intern' | 'dev' | 'restructuring' | 'ownPayroll' | 'informal' | 'incentiveBan' | 'credit'>

const premiumAt = (gross: number, points: number) => Math.round(gross * points / 100)

/** People whose payroll the office runs for itself: the team and the insured support staff (not the founder). */
export function insuredHeadcount(pf: Pick<Portfolio, 'employees' | 'tekir' | 'koksal' | 'intern' | 'dev'> & { secondIntern?: true; staff?: readonly StaffId[] }): number {
  return pf.employees.length + seatedStaff(pf) + Number(pf.tekir) + Number(pf.koksal) + pf.dev.team.length + Number(pf.intern > 0) * (pf.secondIntern ? 2 : 1)
}

/** Own payroll sb to process in a month on this floor (none in the garage). */
export function ownPayrollFor(pf: Parameters<typeof insuredHeadcount>[0] & Pick<Portfolio, 'level'>): number {
  return pf.level >= INCENTIVE_FLOOR.discount ? insuredHeadcount(pf) * OWN_PAYROLL_SB : 0
}

export const isYoung = (e: Pick<Employee, 'born'>, month: number): boolean => {
  const age = ageAt(e, month)
  return age >= YOUTH.minAge && age <= YOUTH.maxAge
}

/** Months of additional-employment support: longer for a woman or someone young when hired. */
export function extraMonths(e: Pick<Employee, 'name' | 'born' | 'tenure'>, month: number): number {
  return genderOf(e) === 'f' || isYoung(e, month - e.tenure) ? EXTRA.longMonths : EXTRA.months
}

/** The disabled employees the quota asks for (0 under 50 people). */
export function disabledQuota(team: number): number {
  return team < DISABLED_QUOTA.from ? 0 : Math.floor((team * DISABLED_QUOTA.percent + 50) / 100)
}

/** The average team of the last closes: a hire above it is additional employment. */
export function staffBaseline(pf: Pick<Portfolio, 'history'>): number {
  const recent = pf.history.slice(-EXTRA.window)
  return recent.length === 0 ? 0 : recent.reduce((sum, report) => sum + report.staff, 0) / recent.length
}

/** Unpaid premium carried from the last close: the red part of its cash beyond the overdraft, unless a restructuring rescheduled it. */
function overdueDebt(pf: IncentivePortfolio): number {
  const last = pf.history[pf.history.length - 1]
  const limit = last?.credit?.limit ?? 0
  if (!last || last.endingCash >= -limit || pf.restructuring?.month === last.month) return 0
  return -last.endingCash - limit
}

/** Whether this close's inspection catches the uninsured worker: a seeded roll per month. */
export function inspectionHits(seed: number, month: number): boolean {
  return mulberry32((seed * 7_907 + month * 104_659 + 31) >>> 0)() * 100 < INFORMAL.inspectionPercent
}

/** Facts of one person for a month: everything they read is in the inputs (a purchase or a month close gives a new object). */
interface PersonFacts { woman: boolean; young: boolean; pay: number; extraFor: number; candidate: boolean }
const factInputs = (e: Employee, month: number): unknown[] => [month, e.name, e.born, e.salary, e.joinedWeek, e.extra, e.tenure, e.disabled, e.iskur, e.level]
const factsKept = keptById<PersonFacts>()
function factsOfPerson(e: Employee, month: number): PersonFacts {
  return factsKept(e.id, factInputs(e, month), () => {
    const young = isYoung(e, month)
    const extraFor = e.extra ? extraMonths(e, month) : 0
    // Someone a per-person support could cover this month; everybody else is skipped by the premium loop.
    const candidate = e.disabled === true || e.tenure < extraFor || (young && e.tenure < YOUTH.months) || (e.iskur === true && e.tenure < ISKUR_HIRE_MONTHS)
    return { woman: genderOf(e) === 'f', young, pay: monthSalary(e), extraFor, candidate }
  })
}

/** What the rules count in a team, worked out once per team array and month (the forecast asks many times a week). */
interface TeamFacts { month: number; women: number; womenPremium: number; young: number; assistants: string[]; disabled: number; iskur: number; candidates: { e: Employee; f: PersonFacts }[] }
const teamFacts = new WeakMap<readonly Employee[], TeamFacts>()
/** The last team worked out: a purchase gives one person a new object and the team a new array, but the facts stay. */
let lastFacts: { team: readonly Employee[]; facts: TeamFacts } | undefined

function factsOf(team: readonly Employee[], month: number): TeamFacts {
  let facts = teamFacts.get(team)
  if (facts?.month === month) return facts
  const last = lastFacts
  facts = last && last.facts.month === month && last.team.length === team.length && last.team.every((e, i) => e === team[i] || (e.id === team[i].id && sameList(factInputs(e, month), factInputs(team[i], month))))
    ? last.facts : countFacts(team, month)
  teamFacts.set(team, facts)
  lastFacts = { team, facts }
  return facts
}

function countFacts(team: readonly Employee[], month: number): TeamFacts {
  const facts: TeamFacts = { month, women: 0, womenPremium: 0, young: 0, assistants: [], disabled: 0, iskur: 0, candidates: [] }
  for (const e of team) {
    const f = factsOfPerson(e, month)
    if (f.woman) { facts.women += 1; facts.womenPremium += premiumAt(f.pay, WOMEN.points) }
    if (f.young) facts.young += 1
    if (e.level === 1) facts.assistants.push(e.id)
    if (e.disabled) facts.disabled += 1
    if (e.iskur && e.tenure < ISKUR_HIRE_MONTHS) facts.iskur += 1
    if (f.candidate) facts.candidates.push({ e, f })
  }
  return facts
}

type Covered = Record<'youth' | 'extra' | 'iskur' | 'disabled', { amount: number; people: number; ends: number | null }>
interface Supports { key: string; covered: Covered; paid: IncentiveSupport[] }
const supportsSeen = new WeakMap<TeamFacts, Supports>()

/**
 * The per-person supports of a team (disabled, youth, İŞKUR, additional employment, then the minimum wage support of each
 * Asistan). Kept per team facts and switches: the forecast asks again after every purchase, and a purchase changes neither.
 * Read-only: the status hands the list out as `supports`.
 */
function supportsOf(facts: TeamFacts, month: number, wage: number, prerequisites: boolean, discountOn: boolean, womenOn: boolean, youthOn: boolean, third: boolean, disabledOpen: boolean, minWage: number): Supports {
  const key = [month, wage, prerequisites, discountOn, womenOn, youthOn, third, disabledOpen, minWage].join()
  const seen = supportsSeen.get(facts)
  if (seen && seen.key === key) return seen
  const line = () => ({ amount: 0, people: 0, ends: null })
  const covered: Covered = { youth: line(), extra: line(), iskur: line(), disabled: line() }
  const paid: IncentiveSupport[] = []
  for (const { e, f } of prerequisites ? facts.candidates : []) {
    const points = SGK_EMPLOYER_PERCENT - (discountOn ? SGK_DISCOUNT_POINTS : 0) - (womenOn && f.woman ? WOMEN.points : 0)
    const remaining = premiumAt(f.pay, points)
    const base = premiumAt(Math.min(f.pay, wage), SGK_EMPLOYER_PERCENT)
    const start = month - e.tenure - 1 // plus the support's months
    // The largest support wins; equal amounts go to the targeted programmes first (the order below), additional employment last.
    let best: keyof Covered | undefined
    let amount = 0
    let ends: number | null = null
    if (e.disabled && disabledOpen) { best = 'disabled'; amount = remaining }
    if (youthOn && f.young && e.tenure < YOUTH.months && (!best || base > amount)) { best = 'youth'; amount = base; ends = start + YOUTH.months }
    if (third && e.iskur && e.tenure < ISKUR_HIRE_MONTHS && (!best || base > amount)) { best = 'iskur'; amount = base; ends = start + ISKUR_HIRE_MONTHS }
    if (third && e.extra && e.tenure < f.extraFor && (!best || base > amount)) { best = 'extra'; amount = base; ends = start + f.extraFor }
    if (!best || remaining <= 0) continue
    const line = covered[best]
    paid.push({ employeeId: e.id, id: best, amount: Math.min(remaining, amount), endsMonth: ends })
    line.amount += Math.min(remaining, amount)
    line.people += 1
    if (ends !== null) line.ends = line.ends === null ? ends : Math.min(line.ends, ends)
  }
  if (third) for (const id of facts.assistants) paid.push({ employeeId: id, id: 'minWage', amount: minWage, endsMonth: null })
  const supports = { key, covered, paid }
  supportsSeen.set(facts, supports)
  return supports
}

const flag = (id: string, label: string, met: boolean): IncentiveCondition => ({ id, label, value: Number(met), target: 1, unit: 'flag', met })
const count = (id: string, label: string, value: number, target: number, unit: IncentiveCondition['unit'] = 'people'): IncentiveCondition => ({ id, label, value, target, unit, met: value >= target })

/**
 * Every incentive for `month`: unlocked or not, its conditions with current values and targets, whether it is
 * active, what it saves or pays and when it ends. The close passes `cashAtClose` and `inspect`; the forecast passes
 * its projected cash and own payroll.
 */
export function incentiveStatus(pf: IncentivePortfolio, month: number, options: IncentiveOptions = {}): IncentiveStatus {
  const on = incentiveSwitch.on
  const index = priceIndex(pf.seed, month)
  const wage = minimumWage(index)
  const unlocked = (id: IncentiveId) => pf.level >= INCENTIVE_FLOOR[id]
  const team = pf.employees
  const debt = overdueDebt(pf)
  const tolerance = Math.round(wage / SGK_DEBT_TOLERANCE_SHARE)
  const informalOn = pf.informal !== undefined && month <= pf.informal
  const caught = on && informalOn && options.inspect === true && inspectionHits(pf.seed, month)
  const banUntil = caught ? month + INFORMAL.banMonths : pf.incentiveBan !== undefined && month <= pf.incentiveBan ? pf.incentiveBan : null
  const clean = banUntil === null
  const prerequisites = on && unlocked('discount') && debt <= tolerance && clean
  const prerequisite = [count('debt', 'Vadesi geçmiş SGK borcu yok', debt, tolerance, 'kurus'), flag('audit', 'Kayıt dışı çalışan yok', clean)]
  prerequisite[0] = { ...prerequisite[0], atMost: true, met: debt <= tolerance }

  // The two-point discount: the two prerequisites plus the own payroll and the premium paid on time.
  const ownNeeded = pf.level >= INCENTIVE_FLOOR.discount ? ownPayrollFor(pf) : 0
  const ownLeft = Math.min(ownNeeded, options.ownPayrollLeft ?? pf.ownPayroll ?? 0)
  const onTime = options.cashAtClose === undefined || options.cashAtClose >= -(options.overdraftLimit ?? 0)
  const salary = salaryTotal(pf, index)
  const premium = premiumAt(salary, SGK_EMPLOYER_PERCENT)
  const discountOn = prerequisites && ownLeft <= 0 && onTime
  const lateFee = on && unlocked('discount') && !onTime ? premiumAt(premium, LATE_PREMIUM_PERCENT) : 0

  const facts = factsOf(team, month)
  const womenShare = team.length === 0 ? 0 : Math.floor(facts.women * 100 / team.length)
  const womenOn = prerequisites && facts.women >= WOMEN.min && facts.women * 100 >= WOMEN.sharePercent * team.length
  const youthOn = prerequisites && facts.young >= YOUTH.min
  const third = prerequisites && pf.level >= 3
  const quota = disabledQuota(team.length)
  const baseline = staffBaseline(pf)

  // Each employee's remaining premium after the rate cuts; the state pays at most that, from the best support they have.
  const { covered, paid } = supportsOf(facts, month, wage, prerequisites, discountOn, womenOn, youthOn, third, unlocked('disabled'), priced(MIN_WAGE_SUPPORT, index))

  const internGrant = third && pf.intern > 0 ? internPay(wage) + premiumAt(internPay(wage), SGK_EMPLOYER_PERCENT) : 0
  const minWage = third ? facts.assistants.length * priced(MIN_WAGE_SUPPORT, index) : 0
  const quotaFine = on && unlocked('disabled') ? Math.max(0, quota - facts.disabled) * priced(QUOTA_FINE, index) : 0
  const discount = discountOn ? premiumAt(salary, SGK_DISCOUNT_POINTS) : 0
  const womenSaved = womenOn ? facts.womenPremium : 0

  const row = (id: IncentiveId, conditions: IncentiveCondition[], amount: number, extra: Partial<IncentiveRow> = {}): IncentiveRow => ({
    id, label: INCENTIVE_LABELS[id], floor: INCENTIVE_FLOOR[id], unlocked: unlocked(id), kind: 'premium', conditions,
    active: amount > 0, amount, fine: 0, people: 0, endsMonth: null, available: true, ...extra,
  })
  const rows: IncentiveRow[] = [
    row('discount', [
      { ...count('ownPayroll', 'Kendi bordromuz zamanında', Math.max(0, ownNeeded - ownLeft), ownNeeded, 'sb') },
      flag('premium', 'Prim zamanında ödendi', onTime),
      ...prerequisite,
    ], discount, { fine: lateFee, active: discountOn }),
    row('women', [count('share', 'Kadın çalışan oranı', womenShare, WOMEN.sharePercent, 'percent'), count('count', 'Kadın çalışan', facts.women, WOMEN.min), ...prerequisite],
      womenSaved, { people: womenOn ? facts.women : 0 }),
    row('youth', [count('count', `Genç çalışan (${YOUTH.minAge}–${YOUTH.maxAge} yaş)`, facts.young, YOUTH.min), ...prerequisite],
      covered.youth.amount, { people: covered.youth.people, endsMonth: covered.youth.ends, active: youthOn }),
    row('minWage', [count('count', 'Asgari ücretli çalışan (Asistan)', facts.assistants.length, 1), ...prerequisite], minWage, { kind: 'grant', people: third ? facts.assistants.length : 0 }),
    row('disabled', [count('count', quota > 0 ? `Engelli çalışan (kota ${quota})` : 'Engelli çalışan (50 kişiye kadar gönüllü)', facts.disabled, Math.max(1, quota)), ...prerequisite],
      covered.disabled.amount, { people: covered.disabled.people, fine: quotaFine }),
    row('iskur', [count('count', 'Stajyer ya da programdan işe alınan', Number(pf.intern > 0) + facts.iskur, 1), ...prerequisite],
      internGrant + covered.iskur.amount, { kind: 'grant', people: covered.iskur.people, endsMonth: covered.iskur.ends ?? (internGrant > 0 ? month + pf.intern - 1 : null) }),
    row('extra', [count('count', 'Ekip, son 12 ayın ortalamasının üstünde', team.length, Math.floor(baseline) + 1), ...prerequisite],
      covered.extra.amount, { people: covered.extra.people, endsMonth: covered.extra.ends }),
    // The KOSGEB loan itself is a credit product (creditRules.ts, TAKE_LOAN): the row says whether one is running.
    row('kosgeb', [...prerequisite], 0, { kind: 'loan', active: (pf.credit?.loans ?? []).some((loan) => loan.product === 'kosgeb') }),
  ]
  const clawback = caught ? clawbackFor(pf) : 0
  const lines: IncentiveLines = {}
  for (const r of rows) if (r.id !== 'kosgeb' && r.amount > 0) lines[r.id] = r.amount
  if (quotaFine > 0) lines.quota = quotaFine
  if (lateFee > 0) lines.lateFee = lateFee
  if (clawback > 0) lines.clawback = clawback
  return {
    month, prerequisites, shared: prerequisite, supports: paid, overdueDebt: debt, banUntil, caught, rows, clawback, lines, net: incentiveNet(lines),
    informal: informalOn ? { until: pf.informal!, inspectionPercent: INFORMAL.inspectionPercent } : null,
  }
}

/** Getting caught with an uninsured worker: the support of the last year is paid back. */
function clawbackFor(pf: Pick<Portfolio, 'history'>): number {
  return pf.history.slice(-MONTHS_PER_YEAR).reduce((sum, report) => sum + LINE_GAINS.reduce((n, id) => n + (report.incentives?.[id] ?? 0), 0), 0)
}

/** The incentives a move to this floor opens (the move card introduces them). */
export function incentivesOpenedOn(level: OfficeLevel): IncentiveId[] {
  return INCENTIVE_IDS.filter((id) => INCENTIVE_FLOOR[id] === level)
}
