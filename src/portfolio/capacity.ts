/** Capacity, workload, utilisation, load and risk bands and error rates. */
import { CEM, hasStaff, seatedStaff, staffSalary, type StaffId } from './staff'
import { castCapacityPercent, koksalError } from './castRules'
import { LEAVE_WORK_SHARE } from '../management'
import { FOUNDER_CAPACITY, HOT_DESK, LICENCE, OFFICES, koksalSalary, headcountLimit, minimumWage, programMultiplier, roundSb, tekirSalary } from '../economy'
import { INDEX_BASE, priced } from '../inflation'
import { SYSTEMS_CAPACITY, lawCourses } from '../management'
import { INTERN_CAPACITY, MENTEE_CAPACITY, internPay, MENTEE_ERROR, MENTOR_CAPACITY, OVERTIME_PLANS, PROMOTION_ERROR, TEA_PLANS, TRAITS, hasTalent, mentorships, moraleErrorShift, moraleFactorPercent, promotionsOf } from '../crew'
import { PROGRAM_ERROR, devSalaryTotal, moduleTotals, programDone, type DevOffice } from '../dev'
import { clientWorkload } from './catalog'
import { BUSY_LOAD_PERCENT, ERROR_PENALTY_PERCENT, FATIGUE_LOAD_PERCENT, FATIGUE_LOSS_PERCENT, WEEKS_PER_MONTH, portfolioMonth, type Employee, type Portfolio, type PortfolioClient } from './model'
import { mulberry32 } from './random'
import { keptById } from './kept'
import { cardCapacityPercent, cardError, teamCardError, traitEffect } from './card'
import { benefitSb, certError, certSb } from './spendingRules'
import { COMPUTERS, SOFTWARE_ERROR, TRAINING_CAPACITY, TRAINING_ERROR_STEP, computerOutputPercent, computerState, gearEffect, perkCapacity, type PersonGear } from '../shop'

// ---------------------------------------------------------- load and capacity
/** The payroll team includes the founder. Support staff and the software office are separate. */
export function payrollHeadcount(portfolio: Pick<Portfolio, 'employees'> & { staff?: readonly StaffId[] }): number {
  // The founder, the team and the named staff who take a seat (Cem, Elif, Derya Hanım: staff.ts).
  return 1 + portfolio.employees.length + seatedStaff(portfolio)
}

export function hireSlots(portfolio: Pick<Portfolio, 'level' | 'employees'> & { staff?: readonly StaffId[] }): number {
  return Math.max(0, headcountLimit(portfolio.level) - payrollHeadcount(portfolio))
}

function hotDeskMultiplier(portfolio: Pick<Portfolio, 'level' | 'employees'> & { staff?: readonly StaffId[] }): number {
  return portfolio.level >= HOT_DESK.fromLevel && payrollHeadcount(portfolio) > OFFICES[portfolio.level].people
    ? (100 + HOT_DESK.capacityPercent) / 100 : 1
}

function softwareMultiplier(portfolio: Pick<Portfolio, 'dev' | 'program'>): number {
  return programMultiplier(portfolio.program, programDone(portfolio.dev), portfolio.dev.modules.length)
}

/** Software licences per seat at a price level: Excel, plus the subscription, or half of Excel once the own program runs. */
export function licencePerSeat(program: boolean, ownProgram: boolean, index = INDEX_BASE): number {
  return priced(ownProgram ? LICENCE.excel / 2 : LICENCE.excel + (program ? LICENCE.program : 0), index)
}

export function licenceTotal(portfolio: Pick<Portfolio, 'employees' | 'dev' | 'program'>, index = INDEX_BASE): number {
  return payrollHeadcount(portfolio) * licencePerSeat(portfolio.program, programDone(portfolio.dev), index)
}

const brokenKept = keptById<boolean>()

/** Monthly breakdown chance (percent) of a second-hand laptop: Cem looks after them (staff.ts). */
export const breakdownPercent = (pf: { staff?: readonly StaffId[] }): number => (hasStaff(pf, 'cem') ? CEM.breakdownPercent : COMPUTERS.used.breakdownPercent)

/** Whether this person's used laptop is broken this month: a seeded roll, so a seed always breaks the same laptops in the same months. */
export function laptopBroken(seed: number, month: number, employee: Pick<Employee, 'id' | 'gear'>, chance: number = COMPUTERS.used.breakdownPercent): boolean {
  return brokenKept(employee.id, [seed, month, employee.gear, chance], () => {
    if (computerState(employee.gear, month) !== 'used') return false
    let hash = 0
    for (const char of employee.id) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 9973
    return mulberry32((seed * 6151 + month * 997 + hash * 31) >>> 0)() * 100 < chance
  })
}

/** Employees whose used laptop is broken this month (the repair is a month-end expense). */
export function brokenLaptops(portfolio: Pick<Portfolio, 'employees' | 'seed' | 'history' | 'staff'>, month = portfolioMonth(portfolio)): Employee[] {
  const chance = breakdownPercent(portfolio)
  return portfolio.employees.filter((e) => laptopBroken(portfolio.seed, month, e, chance))
}

type StaffCapacity = Pick<Portfolio, 'employees' | 'level' | 'seed' | 'history' | 'program' | 'dev' | 'benefits' | 'staff'>

/** What every person's capacity shares this month: worked out once when the whole team is summed. */
interface StaffContext {
  month: number
  pairs: ReadonlyMap<string, string> // mentee id -> mentor id
  mentors: ReadonlySet<string>
  benefit: number // the benefits' flat sb per person
  office: number // hot desks and the payroll software
  program: boolean // a payroll program runs (the subscription or the own program): the program and Excel traits read it
  breakdown: number // percent a month a second-hand laptop breaks (Cem lowers it)
}

function staffContext(portfolio: StaffCapacity): StaffContext {
  const month = portfolioMonth(portfolio)
  const pairs = mentorships(portfolio.employees)
  return { month, pairs, mentors: new Set(pairs.values()), benefit: benefitSb(portfolio.benefits, month), office: hotDeskMultiplier(portfolio) * softwareMultiplier(portfolio), program: portfolio.program || programDone(portfolio.dev), breakdown: breakdownPercent(portfolio) }
}

/**
 * The part of a person's capacity that morale and leave do not touch. A month close or a tea break gives everybody a new
 * object with a new morale but the same card, gear and certificates: only the cheap morale part is worked out again.
 */
const workKept = keptById<{ work: number; repair: number }>()

function employeeExact(portfolio: StaffCapacity, employee: Employee, ctx = staffContext(portfolio)): number {
  // A salesperson (F1, sales.ts) brings leads instead of doing payroll.
  if (employee.sales) return 0
  const { month } = ctx
  const mentorBonus = ctx.pairs.has(employee.id) ? MENTEE_CAPACITY : ctx.mentors.has(employee.id) ? -MENTOR_CAPACITY : 0
  const { work, repair } = workKept(employee.id, [month, portfolio.seed, mentorBonus, ctx.benefit, ctx.program, ctx.breakdown, employee.capacity, employee.trait, employee.card, employee.gear, employee.certs], () => {
    // The card (E1): Hız and the capacity traits scale the person's own base; a common card at the pivot changes nothing.
    const base = (employee.capacity + TRAITS[employee.trait].capacity + mentorBonus) * (100 + cardCapacityPercent(employee, ctx.program)) / 100
    const ownLaptop = computerState(employee.gear, month) === 'missing' && traitEffect(employee).ownComputer
    const computer = (ownLaptop ? COMPUTERS.used.capacityPercent : computerOutputPercent(employee.gear, month)) / 100
    const gear = (100 + gearEffect(employee.gear, month).capacityPercent) / 100
    // Certificates and the team's benefits add flat sb (E5): they do not grow with the person's grade or equipment.
    const flat = certSb(employee) + ctx.benefit
    return { work: base * computer * gear + flat, repair: laptopBroken(portfolio.seed, month, employee, ctx.breakdown) ? 7 / 8 : 1 }
  })
  const morale = moraleFactorPercent(employee.morale) / 100
  const leave = employee.leave?.active ? LEAVE_WORK_SHARE : 1
  return work * morale * repair * leave * ctx.office
}

export function employeeCapacity(portfolio: StaffCapacity, employee: Employee): number {
  return Math.floor(employeeExact(portfolio, employee) + 1e-9)
}

/** The founder’s base monthly capacity, including training. */
export function founderCapacity(portfolio: Pick<Portfolio, 'founderTrainings' | 'founderCourses' | 'founderArchetype'>): number {
  const courses = portfolio.founderCourses
  return FOUNDER_CAPACITY + TRAINING_CAPACITY * (portfolio.founderTrainings - (courses?.law ?? 0) - (courses?.relations ?? 0)) + (portfolio.founderArchetype === 'systems' ? SYSTEMS_CAPACITY : 0)
}

/** The founder's equipment as the rules see it: the computer is always new and never wears. */
export function founderGearView(portfolio: Pick<Portfolio, 'founderGear'>): PersonGear {
  const { computerMonth: _bought, ...gear } = portfolio.founderGear
  return { ...gear, computer: 'new' }
}

/** The founder's capacity with their equipment, unrounded. */
function founderExact(portfolio: Pick<Portfolio, 'founderTrainings' | 'founderCourses' | 'founderArchetype' | 'founderGear' | 'history' | 'employees' | 'level' | 'program' | 'dev'>): number {
  return (founderCapacity(portfolio) * (100 + gearEffect(founderGearView(portfolio), portfolioMonth(portfolio)).capacityPercent)) / 100 * hotDeskMultiplier(portfolio) * softwareMultiplier(portfolio)
}

/** The founder's capacity with their equipment, rounded down (what the board and error weights use). */
export function founderGearedCapacity(portfolio: Pick<Portfolio, 'founderTrainings' | 'founderCourses' | 'founderArchetype' | 'founderGear' | 'history' | 'employees' | 'level' | 'program' | 'dev'>): number {
  return Math.floor(founderExact(portfolio) + 1e-9)
}

type OfficeCapacity = StaffCapacity & Pick<Portfolio, 'koksal' | 'advisor' | 'nightCare' | 'intern' | 'secondIntern' | 'perks' | 'founderGear' | 'tea' | 'capBonus' | 'founderTrainings' | 'founderCourses' | 'founderArchetype' | 'monthMod' | 'overtime'>
type OfficeLoad = OfficeCapacity & Pick<Portfolio, 'clients'>

/** Every input of capacityOf besides the team itself and the overtime plan; the check below fails to compile when one is missing. */
const CAPACITY_INPUTS = ['staff', 'level', 'seed', 'history', 'program', 'dev', 'benefits', 'koksal', 'advisor', 'nightCare', 'intern', 'secondIntern', 'perks', 'founderGear', 'tea', 'capBonus', 'founderTrainings', 'founderCourses', 'founderArchetype', 'monthMod'] as const
const capacityInputsComplete: Exclude<keyof OfficeCapacity, (typeof CAPACITY_INPUTS)[number] | 'employees' | 'overtime'> extends never ? true : false = true
void capacityInputsComplete
const CAPACITY_CACHE_SIZE = 8
const capacityCache = new WeakMap<readonly Employee[], { inputs: unknown[]; overtime: number; value: number }[]>()

const sameInputs = (inputs: readonly unknown[], portfolio: OfficeCapacity): boolean => {
  for (let i = 0; i < CAPACITY_INPUTS.length; i += 1) if (inputs[i] !== portfolio[CAPACITY_INPUTS[i]]) return false
  return true
}

/**
 * Monthly capacity of the office, with the overtime plan in force or `overtime` (0: the nominal capacity load and
 * error shares are judged by). The plan and the forecast ask for it many times with the same team (a clock catching
 * up many months runs them every week), so recent answers are kept per team array: the state is immutable, and an
 * answer is reused only when every input is the very same value.
 */
export function capacityOf(portfolio: OfficeCapacity, overtime: number = portfolio.overtime): number {
  const known = capacityCache.get(portfolio.employees) ?? []
  for (const entry of known) if (entry.overtime === overtime && sameInputs(entry.inputs, portfolio)) return entry.value
  const value = computeCapacity(portfolio, overtime)
  capacityCache.set(portfolio.employees, [{ inputs: CAPACITY_INPUTS.map((key) => portfolio[key]), overtime, value }, ...known].slice(0, CAPACITY_CACHE_SIZE))
  return value
}

function computeCapacity(portfolio: OfficeCapacity, overtime: number): number {
  const ctx = staffContext(portfolio)
  const team = portfolio.employees.reduce((sum, e) => sum + employeeExact(portfolio, e, ctx), founderExact(portfolio))
  const extra = perkCapacity(portfolio.perks) + (portfolio.intern > 0 ? INTERN_CAPACITY * (portfolio.secondIntern ? 2 : 1) : 0)
  const nominal = team + extra * hotDeskMultiplier(portfolio) * softwareMultiplier(portfolio)
  // Köksal Bey (or his advice) and Cem's night maintenance lift the whole team (castRules.ts).
  const modifier = portfolio.capBonus + portfolio.monthMod - TEA_PLANS[portfolio.tea].capacityPercent + castCapacityPercent(portfolio)
  const base = Math.floor(1e-9 + nominal * (100 + modifier) / 100)
  return base + Math.floor((base * OVERTIME_PLANS[overtime].capacity) / 100)
}

/** This month's gross salary of one person: someone hired mid-month is paid from the week they joined. */
export function monthSalary(employee: Pick<Employee, 'salary' | 'joinedWeek'>): number {
  const from = employee.joinedWeek ?? 1
  return from <= 1 ? employee.salary : Math.round((employee.salary * (WEEKS_PER_MONTH - from + 1)) / WEEKS_PER_MONTH)
}

/** Gross wages of a month: the team's own salaries plus the support staff and programmers paid at the price level. */
export function salaryTotal(portfolio: Pick<Portfolio, 'employees'> & { koksal?: boolean; tekir?: boolean; intern?: number; secondIntern?: true; dev?: DevOffice; staff?: readonly StaffId[] }, index = INDEX_BASE): number {
  const wage = minimumWage(index)
  return portfolio.employees.reduce((sum, e) => sum + monthSalary(e), 0) + (portfolio.tekir ? tekirSalary(index) : 0) + (portfolio.dev ? devSalaryTotal(portfolio.dev, wage) : 0) + (portfolio.koksal ? koksalSalary(index) : 0) + ((portfolio.intern ?? 0) > 0 ? internPay(wage) * (portfolio.secondIntern ? 2 : 1) : 0) + staffSalary(portfolio, index)
}

export function workloadOf(clients: readonly Pick<PortfolioClient, 'id' | 'payrolls'>[]): number {
  return roundSb(clients.reduce((sum, client) => sum + clientWorkload(client), 0))
}

/** Whole-percent utilisation of a month's workload against capacity. */
export function utilizationPercent(workload: number, capacity: number): number {
  return capacity <= 0 ? 0 : Math.round((workload / capacity) * 100)
}

export type LoadBand = 'ok' | 'tight' | 'over'

export function loadBand(percent: number): LoadBand {
  return percent > 100 ? 'over' : percent >= BUSY_LOAD_PERCENT ? 'tight' : 'ok'
}

// ---------------------------------------------------------------- errors
export const FOUNDER_ERROR_START = 12
export const FOUNDER_ERROR_MIN = 2

/** Chance (percent) that one of this person's deliveries needs correction. Experience lowers it. */
export function employeeErrorRate(employee: Employee, fatigued: boolean, mentored = false, gearError = 0): number {
  return Math.max(2, baseErrorRate(employee, fatigued) - gearError - certError(employee) - TRAINING_ERROR_STEP * lawCourses(employee.trainings, employee.courses) - PROMOTION_ERROR * promotionsOf(employee) - (mentored ? MENTEE_ERROR : 0) + TRAITS[employee.trait].error + cardError(employee) + moraleErrorShift(employee.morale))
}

function baseErrorRate(employee: Employee, fatigued: boolean): number {
  const { tenure } = employee
  switch (employee.archetype) {
    case 'junior':
      return Math.max(6, 14 - tenure)
    case 'steady':
      return Math.max(4, 8 - Math.floor(tenure / 2))
    case 'expert':
      return Math.max(2, 4 - Math.floor(tenure / 3))
    case 'tired':
      return Math.max(4, 8 - Math.floor(tenure / 2)) + (fatigued ? 4 : 0)
  }
}

export function founderErrorRate(monthsPlayed: number, courses = 0, inspector = false, gearError = 0): number {
  return Math.max(FOUNDER_ERROR_MIN, FOUNDER_ERROR_START - gearError - monthsPlayed - TRAINING_ERROR_STEP * courses - (inspector ? 3 : 0))
}

/** Only the unprotected share of the team loses capacity during a crisis. */
export function protectedCrisisLoss(pf: Parameters<typeof capacityOf>[0], lossSb: number): number {
  const total = capacityOf(pf, 0)
  const protectedSb = pf.employees.filter((e) => hasTalent(e, 'crisis') || traitEffect(e).crisis).reduce((sum, e) => sum + employeeCapacity(pf, e), 0)
  return Math.round(lossSb * (1 - Math.min(1, protectedSb / Math.max(1, total))))
}

/** Capacity-weighted error rate of everyone doing the work, plus a load surcharge. */
export function teamErrorRate(portfolio: OfficeLoad): number {
  // Overtime adds output, not headcount: error shares and load are measured against the pre-overtime
  // capacity so the plan's own risk surcharge (see errorRisk) is not diluted by the extra capacity.
  const nominal = capacityOf(portfolio, 0)
  const load = utilizationPercent(workloadOf(portfolio.clients), nominal)
  const fatigued = load > BUSY_LOAD_PERCENT
  const month = portfolioMonth(portfolio)
  let weighted = founderGearedCapacity(portfolio) * founderErrorRate(portfolio.history.length, lawCourses(portfolio.founderTrainings, portfolio.founderCourses), portfolio.founderArchetype === 'inspector', gearEffect(founderGearView(portfolio), month).error)
  const ctx = staffContext(portfolio)
  for (const employee of portfolio.employees) {
    const rate = employeeErrorRate(employee, fatigued, ctx.pairs.has(employee.id), gearEffect(employee.gear, month).error)
    weighted += employeeExact(portfolio, employee, ctx) * rate
  }
  const surcharge = load > 100 ? 4 : load >= BUSY_LOAD_PERCENT ? 2 : 0
  return Math.max(1, Math.round(weighted / nominal) + surcharge + teamCardError(portfolio.employees) - koksalError(portfolio) - (programDone(portfolio.dev) ? PROGRAM_ERROR : portfolio.program ? SOFTWARE_ERROR : 0) - moduleTotals(portfolio.dev).error)
}

/** Error risk (percent) used at month close for each delivered client. */
export function errorRisk(portfolio: OfficeLoad & Pick<Portfolio, 'riskBoost'>): number {
  return Math.min(60, Math.max(0, teamErrorRate(portfolio) + portfolio.riskBoost + OVERTIME_PLANS[portfolio.overtime].risk))
}

export type RiskBand = 'low' | 'mid' | 'high'
export function riskBand(percent: number): RiskBand {
  return percent < 8 ? 'low' : percent < 14 ? 'mid' : 'high'
}

export function errorPenalty(fee: number): number {
  return Math.round((fee * ERROR_PENALTY_PERCENT) / 100 / 1_000) * 1_000
}

export function errorRoll(seed: number, month: number, clientId: string, risk: number): boolean {
  let hash = 0
  for (const char of clientId) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 9973
  return mulberry32((seed * 53 + month * 977 + hash * 13) >>> 0)() * 100 < risk
}

/**
 * Share of nominal capacity that turns into finished work. Free up to 85%
 * load, 95% at 100% load, then a steeper slide to a floor of 80% (rework and
 * context switching).
 */
export function efficiencyPercent(loadPercent: number): number {
  if (loadPercent <= BUSY_LOAD_PERCENT) return 100
  if (loadPercent <= 100) return Math.round(100 - ((loadPercent - BUSY_LOAD_PERCENT) * 5) / (100 - BUSY_LOAD_PERCENT))
  return Math.max(80, Math.round(95 - (loadPercent - 100) * 0.3))
}

/** Team load measured against capacity without overtime: what fatigue and error shares are judged by. */
export function nominalLoadPercent(portfolio: Parameters<typeof effectiveCapacity>[0]): number {
  return utilizationPercent(workloadOf(portfolio.clients), capacityOf(portfolio, 0))
}

/** Standard payrolls the team can really finish this month. */
export function effectiveCapacity(portfolio: OfficeLoad): number {
  // Overtime adds output, not headcount: error shares and load are measured against the pre-overtime
  // capacity so the plan's own risk surcharge (see errorRisk) is not diluted by the extra capacity.
  const nominal = capacityOf(portfolio, 0)
  const load = utilizationPercent(workloadOf(portfolio.clients), nominal)
  // "Hızlı ama yorulur" staff lose part of their capacity when the team is full.
  // (The shared context once for all of them: a catch-up asks for this hundreds of times.)
  let lost = 0
  if (load > FATIGUE_LOAD_PERCENT) {
    const ctx = staffContext(portfolio)
    for (const e of portfolio.employees) if (e.archetype === 'tired') lost += Math.floor((Math.floor(employeeExact(portfolio, e, ctx) + 1e-9) * FATIGUE_LOSS_PERCENT) / 100)
  }
  const base = nominal - lost
  const eff = efficiencyPercent(utilizationPercent(workloadOf(portfolio.clients), base))
  const done = Math.floor((base * eff) / 100)
  // The overtime plan's extra output goes on top (it used to be measured away with `nominal`, so overtime cost morale and risk for nothing).
  return done + Math.floor((done * OVERTIME_PLANS[portfolio.overtime].capacity) / 100)
}

/** Capacity released in week `week` (1..4); the four weeks add up exactly. */
export function weekBudget(total: number, week: number): number {
  return Math.floor((total * week) / WEEKS_PER_MONTH) - Math.floor((total * (week - 1)) / WEEKS_PER_MONTH)
}
