/** Capacity, workload, utilisation, load and risk bands and error rates. */
import { lawCourses } from '../management'
import { INTERN_CAPACITY, INTERN_PAY, MENTEE_CAPACITY, MENTEE_ERROR, MENTOR_CAPACITY, OVERTIME_PLANS, PROMOTION_ERROR, TEA_PLANS, TRAITS, hasTalent, mentorships, moraleErrorShift, moraleFactorPercent, promotionsOf } from '../crew'
import { PROGRAM_CAPACITY, PROGRAM_ERROR, devSalaryTotal, moduleTotals, programDone, type DevOffice } from '../dev'
import { clientWorkload } from './catalog'
import { BUSY_LOAD_PERCENT, ERROR_PENALTY_PERCENT, FATIGUE_LOAD_PERCENT, FATIGUE_LOSS_PERCENT, FOUNDER_CAPACITY, GOKSEL_CAPACITY, GOKSEL_ERROR, GOKSEL_SALARY, HOT_DESK_PERCENT, TEKIN_SALARY, WEEKS_PER_MONTH, portfolioMonth, type Employee, type Portfolio, type PortfolioClient } from './model'
import { mulberry32 } from './random'
import { COMPUTERS, PERKS, SOFTWARE_ERROR, TRAINING_CAPACITY, TRAINING_ERROR_STEP, computerOutputPercent, computerState, gearEffect, perkCapacity, type PersonGear } from '../shop'

// ---------------------------------------------------------- load and capacity
/** With `people` employees on `desks` desks, the first 2 × (people − desks) of them sit two to a desk. */
export function sharedPeople(people: number, desks: number): number {
  return Math.min(people, Math.max(0, 2 * (people - desks)))
}

/** Desk pieces in seating order: shared desks first, then single desks, then bought desks nobody uses yet. */
export function deskPieces(people: number, desks: number): { span: 1 | 2; people: number[] }[] {
  const doubles = Math.max(0, people - desks)
  const pieces: { span: 1 | 2; people: number[] }[] = []
  let next = 0
  for (let i = 0; i < doubles; i += 1) { pieces.push({ span: 2, people: [next, next + 1] }); next += 2 }
  while (next < people) { pieces.push({ span: 1, people: [next] }); next += 1 }
  while (pieces.length < desks) pieces.push({ span: 1, people: [] })
  return pieces
}

export function deskMate(pf: Pick<Portfolio, 'employees' | 'desks'>, id: string): Employee | undefined {
  const index = pf.employees.findIndex((e) => e.id === id)
  if (index < 0 || index >= sharedPeople(pf.employees.length, pf.desks)) return undefined
  return pf.employees[index ^ 1]
}

/** Whether this person's used laptop is broken this month: a seeded roll, so a seed always breaks the same laptops in the same months. */
export function laptopBroken(seed: number, month: number, employee: Pick<Employee, 'id' | 'gear'>): boolean {
  if (computerState(employee.gear, month) !== 'used') return false
  let hash = 0
  for (const char of employee.id) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 9973
  return mulberry32((seed * 6151 + month * 997 + hash * 31) >>> 0)() * 100 < COMPUTERS.used.breakdownPercent
}

/** Employees whose used laptop is broken this month (the repair is a month-end expense). */
export function brokenLaptops(portfolio: Pick<Portfolio, 'employees' | 'seed' | 'history'>, month = portfolioMonth(portfolio)): Employee[] {
  return portfolio.employees.filter((e) => laptopBroken(portfolio.seed, month, e))
}

/** One employee's output as a whole part and the fraction the equipment percents add (so +1% of 34 points is not lost to rounding). */
function employeeParts(portfolio: Pick<Portfolio, 'employees' | 'desks' | 'seed' | 'history'>, employee: Employee): { whole: number; frac: number } {
  const month = portfolioMonth(portfolio)
  const pairs = mentorships(portfolio.employees)
  const mentorBonus = pairs.has(employee.id) ? MENTEE_CAPACITY : Array.from(pairs.values()).includes(employee.id) ? -MENTOR_CAPACITY : 0
  const base = employee.capacity + TRAITS[employee.trait].capacity + mentorBonus
  const index = portfolio.employees.findIndex((e) => e.id === employee.id)
  const shares = index >= 0 && index < sharedPeople(portfolio.employees.length, portfolio.desks)
  const desk = shares ? Math.floor((base * HOT_DESK_PERCENT) / 100) : base
  // The computer's share and the piece percents come before the morale factor; a broken laptop costs 1/8 of the month.
  const broken = laptopBroken(portfolio.seed, month, employee)
  const den = 100 * 100 * (broken ? 8 : 1)
  const num = Math.floor((desk * computerOutputPercent(employee.gear, month)) / 100) * (100 + gearEffect(employee.gear, month).capacityPercent) * moraleFactorPercent(employee.morale) * (broken ? 7 : 1)
  const whole = Math.max(0, Math.floor(num / den))
  const frac = Math.max(0, (num - whole * den) / den)
  return employee.leave?.active ? { whole: whole - Math.ceil(whole / WEEKS_PER_MONTH), frac: (frac * (WEEKS_PER_MONTH - 1)) / WEEKS_PER_MONTH } : { whole, frac }
}

/** Capacity of one employee: a shared desk costs 5%, the computer, equipment, mood and traits scale the rest. */
export function employeeCapacity(portfolio: Pick<Portfolio, 'employees' | 'desks' | 'seed' | 'history'>, employee: Employee): number {
  return employeeParts(portfolio, employee).whole
}

function employeeExact(portfolio: Pick<Portfolio, 'employees' | 'desks' | 'seed' | 'history'>, employee: Employee): number {
  const { whole, frac } = employeeParts(portfolio, employee)
  return whole + frac
}

/** The finished own payroll program replaces the bought Basit Bordro Programı: only the difference is new. */
export function programBonus(portfolio: Pick<Portfolio, 'dev' | 'perks'>): number {
  return (programDone(portfolio.dev) ? PROGRAM_CAPACITY - (portfolio.perks.includes('software') ? PERKS.software.capacity : 0) : 0) + moduleTotals(portfolio.dev).capacity
}

/** Nominal monthly capacity: founder plus employees. */
export function founderCapacity(portfolio: Pick<Portfolio, 'founderTrainings' | 'founderCourses' | 'founderArchetype'>): number {
  const courses = portfolio.founderCourses
  return FOUNDER_CAPACITY + TRAINING_CAPACITY * (portfolio.founderTrainings - (courses?.law ?? 0) - (courses?.relations ?? 0)) + (portfolio.founderArchetype === 'systems' ? 4 : 0)
}

/** The founder's equipment as the rules see it: the computer is always new and never wears. */
export function founderGearView(portfolio: Pick<Portfolio, 'founderGear'>): PersonGear {
  const { computerMonth: _bought, ...gear } = portfolio.founderGear
  return { ...gear, computer: 'new' }
}

/** The founder's capacity with their equipment, unrounded. */
function founderExact(portfolio: Pick<Portfolio, 'founderTrainings' | 'founderCourses' | 'founderArchetype' | 'founderGear' | 'history'>): number {
  return (founderCapacity(portfolio) * (100 + gearEffect(founderGearView(portfolio), portfolioMonth(portfolio)).capacityPercent)) / 100
}

/** The founder's capacity with their equipment, rounded down (what the board and error weights use). */
export function founderGearedCapacity(portfolio: Pick<Portfolio, 'founderTrainings' | 'founderCourses' | 'founderArchetype' | 'founderGear' | 'history'>): number {
  return Math.floor(founderExact(portfolio) + 1e-9)
}

export function capacityOf(portfolio: Pick<Portfolio, 'history' | 'employees' | 'desks' | 'goksel' | 'dev' | 'intern' | 'level' | 'perks' | 'founderGear' | 'seed' | 'tea' | 'capBonus' | 'founderTrainings' | 'founderCourses' | 'founderArchetype' | 'monthMod' | 'overtime'>): number {
  const base = Math.floor(1e-9 + founderExact(portfolio) + perkCapacity(portfolio.perks) + (portfolio.goksel ? GOKSEL_CAPACITY : 0) + programBonus(portfolio) + (portfolio.intern > 0 ? INTERN_CAPACITY : 0) + portfolio.capBonus - TEA_PLANS[portfolio.tea].capacity + portfolio.monthMod + portfolio.employees.reduce((sum, e) => sum + employeeExact(portfolio, e), 0))
  return base + Math.floor((base * OVERTIME_PLANS[portfolio.overtime].capacity) / 100)
}

export function salaryTotal(portfolio: Pick<Portfolio, 'employees'> & { goksel?: boolean; tekin?: boolean; intern?: number; dev?: DevOffice }): number {
  return portfolio.employees.reduce((sum, e) => sum + e.salary, 0) + (portfolio.tekin ? TEKIN_SALARY : 0) + (portfolio.dev ? devSalaryTotal(portfolio.dev) : 0) + (portfolio.goksel ? GOKSEL_SALARY : 0) + ((portfolio.intern ?? 0) > 0 ? INTERN_PAY : 0)
}

export function workloadOf(clients: readonly Pick<PortfolioClient, 'id' | 'payrolls'>[]): number {
  return clients.reduce((sum, client) => sum + clientWorkload(client), 0)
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
  return Math.max(2, baseErrorRate(employee, fatigued) - gearError - TRAINING_ERROR_STEP * lawCourses(employee.trainings, employee.courses) - PROMOTION_ERROR * promotionsOf(employee) - (mentored ? MENTEE_ERROR : 0) + TRAITS[employee.trait].error + moraleErrorShift(employee.morale))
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
export function protectedCrisisLoss(pf: Parameters<typeof capacityOf>[0], points: number): number {
  const total = capacityOf({ ...pf, overtime: 0 })
  const protectedPoints = pf.employees.filter((e) => hasTalent(e, 'crisis')).reduce((sum, e) => sum + employeeCapacity(pf, e), 0)
  return points - Math.floor(points * Math.min(1, protectedPoints / Math.max(1, total)))
}

/** Capacity-weighted error rate of everyone doing the work, plus a load surcharge. */
export function teamErrorRate(portfolio: Pick<Portfolio, 'employees' | 'desks' | 'goksel' | 'dev' | 'intern' | 'level' | 'clients' | 'history' | 'perks' | 'founderGear' | 'seed' | 'tea' | 'capBonus' | 'founderTrainings' | 'founderCourses' | 'founderArchetype' | 'monthMod' | 'overtime'>): number {
  // Overtime adds output, not headcount: error shares and load are measured against the pre-overtime
  // capacity so the plan's own risk surcharge (see errorRisk) is not diluted by the extra capacity.
  const nominal = capacityOf({ ...portfolio, overtime: 0 })
  const load = utilizationPercent(workloadOf(portfolio.clients), nominal)
  const fatigued = load > BUSY_LOAD_PERCENT
  const month = portfolioMonth(portfolio)
  let weighted = founderGearedCapacity(portfolio) * founderErrorRate(portfolio.history.length, lawCourses(portfolio.founderTrainings, portfolio.founderCourses), portfolio.founderArchetype === 'inspector', gearEffect(founderGearView(portfolio), month).error)
  const mentored = mentorships(portfolio.employees)
  for (const employee of portfolio.employees) {
    const mate = deskMate(portfolio, employee.id)
    const rate = employeeErrorRate(employee, fatigued, mentored.has(employee.id), gearEffect(employee.gear, month).error)
    const led = employee.level === 1 && mate && hasTalent(mate, 'leader')
    weighted += employeeCapacity(portfolio, employee) * (led ? rate / 2 : rate)
  }
  const surcharge = load > 100 ? 4 : load >= BUSY_LOAD_PERCENT ? 2 : 0
  return Math.max(1, Math.round(weighted / nominal) + surcharge - (portfolio.goksel ? GOKSEL_ERROR : 0) - (programDone(portfolio.dev) ? PROGRAM_ERROR : portfolio.perks.includes('software') ? SOFTWARE_ERROR : 0) - moduleTotals(portfolio.dev).error)
}

/** Error risk (percent) used at month close for each delivered client. */
export function errorRisk(portfolio: Pick<Portfolio, 'employees' | 'desks' | 'goksel' | 'dev' | 'intern' | 'level' | 'clients' | 'history' | 'riskBoost' | 'perks' | 'founderGear' | 'seed' | 'tea' | 'capBonus' | 'founderTrainings' | 'founderCourses' | 'founderArchetype' | 'monthMod' | 'overtime'>): number {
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
  return utilizationPercent(workloadOf(portfolio.clients), capacityOf({ ...portfolio, overtime: 0 }))
}

/** Points of work the team can really finish this month. */
export function effectiveCapacity(portfolio: Pick<Portfolio, 'history' | 'employees' | 'desks' | 'goksel' | 'dev' | 'intern' | 'level' | 'clients' | 'perks' | 'founderGear' | 'seed' | 'tea' | 'capBonus' | 'founderTrainings' | 'founderCourses' | 'founderArchetype' | 'monthMod' | 'overtime'>): number {
  // Overtime adds output, not headcount: error shares and load are measured against the pre-overtime
  // capacity so the plan's own risk surcharge (see errorRisk) is not diluted by the extra capacity.
  const nominal = capacityOf({ ...portfolio, overtime: 0 })
  const load = utilizationPercent(workloadOf(portfolio.clients), nominal)
  // "Hızlı ama yorulur" staff lose part of their capacity when the team is full.
  const lost = load > FATIGUE_LOAD_PERCENT
    ? portfolio.employees
        .filter((e) => e.archetype === 'tired')
        .reduce((sum, e) => sum + Math.floor((employeeCapacity(portfolio, e) * FATIGUE_LOSS_PERCENT) / 100), 0)
    : 0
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
