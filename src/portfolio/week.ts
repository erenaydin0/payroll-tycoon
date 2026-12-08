import { roundSb } from '../economy'
import { serviceFee } from './prepayment'
import { BENEFIT_IDS } from './spendingRules'
import { FILING_CAPACITY_PERCENT, FILING_WEEK } from '../calendar'
import { TEA_BREAK_CAPACITY_PERCENT, TEA_BREAK_MORALE, TEA_BREAK_WEEK, clampMorale, hasTalent } from '../crew'
/** The weekly allocation of capacity, the week plan forecast and week-end collection. */
import { assignmentTeams, boardPeople, isMatch, personShare, personWork, shareBase } from './board'
import { effectiveCapacity, weekBudget } from './capacity'
import { catalogEntry } from './catalog'
import { LATE_DISCOUNT_PERCENT, MOVE_CAPACITY_PERCENT, WEEKS_PER_MONTH, type Portfolio } from './model'

export interface WeekPlanRow {
  week: number
  budget: number // capacity this week
  due: number // points that must be finished by the end of this week
  risk: boolean // at least one delivery misses its deadline in this simulated week
  deliveries: { clientId: string; points: number; completed: boolean; late: boolean; alreadyLate: boolean }[]
}

/** `total` is the month's effective capacity; it does not depend on the week, so a caller looping over weeks passes it once. */
export function weekCapacityBudget(portfolio: Portfolio, total = effectiveCapacity(portfolio)): number {
  const base = weekBudget(total, portfolio.week)
  const filing = portfolio.week === FILING_WEEK ? Math.floor(base * FILING_CAPACITY_PERCENT / 100) : base
  // Moving office takes a week: packing, the move and settling in leave part of that week's work undone.
  const capacity = portfolio.moveWeek === portfolio.week ? Math.floor(filing * MOVE_CAPACITY_PERCENT / 100) : filing
  const tea = portfolio.tekir && portfolio.employees.length > 0 && portfolio.week === TEA_BREAK_WEEK ? Math.round(capacity * TEA_BREAK_CAPACITY_PERCENT / 100) : 0
  return Math.max(0, capacity + portfolio.weekMod - tea)
}

/**
 * The one allocator used by both the live week and the forecast. People on the board first spend their own
 * slice of the week on their assigned clients; the rest of the budget (and their leftovers) is the shared
 * pool, which serves every client still open: earliest pay day first, then list order.
 * With nobody assigned the pool is the whole budget, exactly the old allocation. What is left goes to the office's
 * own payroll (stage E3): it is done only with capacity that no client needs this week.
 */
function allocateWeek(portfolio: Portfolio, weekTotal = weekCapacityBudget(portfolio)): { taken: Map<string, number>; left: number } {
  const order = portfolio.clients
    .map((client, index) => ({ client, index }))
    .sort((a, b) => {
      const da = catalogEntry(a.client.id)!.deadline
      const db = catalogEntry(b.client.id)!.deadline
      return da !== db ? da - db : a.index - b.index
    })
  const taken = new Map<string, number>()
  const open = new Map(portfolio.clients.map((client) => [client.id, client.settled ? 0 : client.remaining]))
  let budget = weekTotal
  const assigned = assignmentTeams(portfolio)
  if (assigned.size > 0) {
    const people = boardPeople(portfolio)
    const total = shareBase(portfolio, people)
    const crisis = portfolio.crisisLoss ?? 0
    const protectedIds = new Set(crisis > 0 ? portfolio.employees.filter((e) => hasTalent(e, 'crisis')).map((e) => e.id) : [])
    const protectedNominal = people.reduce((sum, p) => sum + (protectedIds.has(p.id) ? p.nominal : 0), 0)
    const protectedShares = new Map(people.filter((p) => protectedIds.has(p.id)).map((p) => [p.id, personShare(weekTotal + crisis, p.nominal, total)]))
    const protectedBudget = [...protectedShares.values()].reduce((sum, share) => sum + share, 0)
    for (const person of people) {
      const mine = order.filter(({ client }) => assigned.get(client.id)?.includes(person.id))
      if (mine.length === 0) continue
      const available = protectedShares.get(person.id) ?? personShare(Math.max(0, weekTotal - protectedBudget), person.nominal, total - protectedNominal)
      const share = Math.min(budget, available)
      let left = share
      for (const { client } of mine) {
        const { work, cost } = personWork(left, open.get(client.id)!, isMatch(person, client.id))
        left = roundSb(left - cost)
        open.set(client.id, roundSb(open.get(client.id)! - work))
        taken.set(client.id, roundSb((taken.get(client.id) ?? 0) + work))
      }
      budget = roundSb(budget - share + left)
    }
  }
  for (const { client } of order) {
    const points = Math.max(0, Math.min(open.get(client.id)!, budget))
    taken.set(client.id, roundSb((taken.get(client.id) ?? 0) + points))
    budget = roundSb(budget - points)
  }
  return { taken, left: budget }
}

const plans = new WeakMap<Portfolio, WeekPlanRow[]>()

/**
 * Remaining weeks of the month, simulated with the same allocation as work. Kept per portfolio object (the state is
 * immutable; the standing orders and the default choices ask for the same office's plan several times a week): the
 * rows are shared, so callers only read them.
 */
export function weekPlan(portfolio: Portfolio): WeekPlanRow[] {
  let rows = plans.get(portfolio)
  if (!rows) plans.set(portfolio, rows = simulateWeeks(portfolio))
  return rows
}

function simulateWeeks(portfolio: Portfolio): WeekPlanRow[] {
  const rows: WeekPlanRow[] = []
  let forecast = portfolio
  // The month's effective capacity reads the team, the clients' workload and the capacity inputs; a simulated week
  // changes only the clients' progress and (Tekir Abi's tea break) the team, so it is worked out again only then.
  let team: Portfolio['employees'] | undefined
  let total = 0
  for (let week = portfolio.week; week <= WEEKS_PER_MONTH; week += 1) {
    const sim = {
      ...forecast,
      week,
      weekMod: week === portfolio.week ? portfolio.weekMod : 0,
      crisisLoss: week === portfolio.week ? portfolio.crisisLoss : 0,
    }
    if (sim.employees !== team) { team = sim.employees; total = effectiveCapacity(sim) }
    const budget = weekCapacityBudget(sim, total)
    const due = sim.clients
      .filter((client) => !client.settled && !client.late && catalogEntry(client.id)!.deadline === week)
      .reduce((sum, client) => roundSb(sum + client.remaining), 0)
    const result = applyWeek(sim, budget)
    const completed = new Set(result.collectedNow.map((item) => item.id))
    const late = new Set(result.newlyLate)
    const allocations = new Map(result.done.map((item) => [item.id, item.points]))
    const deliveries = sim.clients.map((client) => ({
      clientId: client.id,
      points: allocations.get(client.id) ?? 0,
      completed: completed.has(client.id),
      late: late.has(client.id),
      alreadyLate: client.late,
    }))
    forecast = result.portfolio
    rows.push({ week, budget, due, risk: result.newlyLate.length > 0, deliveries })
  }
  return rows
}


export interface WeekResult {
  portfolio: Portfolio
  done: { id: string; points: number }[]
  collectedNow: { id: string; paid: number; late: boolean }[]
  newlyLate: string[]
}

export function latePay(fee: number): number {
  return fee - Math.floor((fee * LATE_DISCOUNT_PERCENT) / 100)
}

/** Fee actually earned: full when delivered on time, otherwise the discounted share of the finished work. */
export function payFor(fee: number, workload: number, done: number, late: boolean): number {
  if (!late) return fee
  return done >= workload ? latePay(fee) : Math.floor(latePay(fee) * Math.round(done * 100) / Math.round(workload * 100))
}

const teaBreakSeen = new WeakMap<Portfolio['employees'], Portfolio['employees']>()

/**
 * The team after Tekir Abi's tea break. The week plan simulates the same break again and again for the same team; giving
 * back the very same array lets the capacity cache (keyed by the team array) recognise it. The state is immutable.
 */
function afterTeaBreak(team: Portfolio['employees']): Portfolio['employees'] {
  let after = teaBreakSeen.get(team)
  if (!after) {
    after = team.map((employee) => ({ ...employee, morale: clampMorale(employee.morale + TEA_BREAK_MORALE) }))
    teaBreakSeen.set(team, after)
  }
  return after
}

/**
 * Spend one week of capacity (earliest pay day first,
 * then list order), collect finished invoices and flag missed deadlines.
 */
export function applyWeek(portfolio: Portfolio, weekTotal = weekCapacityBudget(portfolio)): WeekResult {
  const week = portfolio.week
  const { taken, left } = allocateWeek(portfolio, weekTotal)
  const ownPayroll = portfolio.ownPayroll ? roundSb(Math.max(0, portfolio.ownPayroll - left)) : undefined

  const collectedNow: WeekResult['collectedNow'] = []
  const newlyLate: string[] = []
  let collected = portfolio.collected
  const clients = portfolio.clients.map((client) => {
    const next = { ...client, remaining: roundSb(client.remaining - (taken.get(client.id) ?? 0)) }
    if (next.settled) return next
    const deadline = catalogEntry(next.id)!.deadline
    if (next.remaining === 0) {
      const fee = serviceFee(portfolio, next)
      next.settled = true
      next.paid = next.late ? latePay(fee) : fee
      collected += next.paid
      collectedNow.push({ id: next.id, paid: next.paid, late: next.late })
    } else if (week >= deadline && !next.late) {
      next.late = true
      newlyLate.push(next.id)
    }
    return next
  })
  const employees = portfolio.tekir && week === TEA_BREAK_WEEK ? afterTeaBreak(portfolio.employees) : portfolio.employees
  // Plans changed back mid-month still bill for the weeks they ran (see closeMonth).
  const used = portfolio.monthUse
  const benefits = BENEFIT_IDS.filter((id) => used?.benefits?.includes(id) || portfolio.benefits?.[id] !== undefined)
  const monthUse = { overtime: Math.max(used?.overtime ?? 0, portfolio.overtime), program: (used?.program ?? false) || portfolio.program, ...(benefits.length > 0 && { benefits }) }
  return {
    portfolio: { ...portfolio, clients, collected, employees, ownPayroll: ownPayroll || undefined, ...(monthUse.overtime > 0 || monthUse.program || benefits.length > 0 ? { monthUse } : {}) },
    done: portfolio.clients.map((client) => ({ id: client.id, points: taken.get(client.id) ?? 0 })).filter((row) => row.points > 0),
    collectedNow,
    newlyLate,
  }
}

type CapacityLeft = { week: number; weekMod: number; crisisLoss: number | undefined; team: number; capacity: number }
const capacityLeftSeen = new WeakMap<Portfolio['clients'], CapacityLeft>()

/** Capacity the remaining weeks release. Kept per client list and week: gear bought in between only adds capacity, so the kept value errs on the safe side. */
function capacityLeftThisMonth(portfolio: Portfolio): number {
  const seen = capacityLeftSeen.get(portfolio.clients)
  if (seen && seen.week === portfolio.week && seen.weekMod === portfolio.weekMod && seen.crisisLoss === portfolio.crisisLoss && seen.team === portfolio.employees.length) return seen.capacity
  const total = effectiveCapacity(portfolio)
  let capacity = 0
  for (let week = portfolio.week; week <= WEEKS_PER_MONTH; week += 1) {
    capacity += weekCapacityBudget({ ...portfolio, week, weekMod: week === portfolio.week ? portfolio.weekMod : 0, crisisLoss: week === portfolio.week ? portfolio.crisisLoss : 0 }, total)
  }
  capacityLeftSeen.set(portfolio.clients, { week: portfolio.week, weekMod: portfolio.weekMod, crisisLoss: portfolio.crisisLoss, team: portfolio.employees.length, capacity })
  return capacity
}

/**
 * Own payroll sb still open at the close (the forecast's view): the remaining weeks' capacity serves the clients'
 * open work first and the rest goes to the own payroll, as allocateWeek does week by week. A sum instead of a
 * week-by-week simulation, because standing orders ask the forecast many times a week.
 */
export function ownPayrollAtClose(portfolio: Portfolio): number {
  if (!portfolio.ownPayroll) return 0
  const work = portfolio.clients.reduce((sum, client) => sum + (client.settled ? 0 : client.remaining), 0)
  return roundSb(Math.max(0, portfolio.ownPayroll - Math.max(0, capacityLeftThisMonth(portfolio) - work)))
}

/** What is left of this month: capacity still to come and work still open (the clients page and the home card share it). */
export function capacityOutlook(portfolio: Portfolio, plan: WeekPlanRow[] = weekPlan(portfolio)): { capacityLeft: number; workLeft: number } {
  return {
    capacityLeft: plan.reduce((sum, row) => sum + row.budget, 0),
    workLeft: portfolio.clients.filter((c) => !c.settled).reduce((sum, c) => roundSb(sum + c.remaining), 0),
  }
}
