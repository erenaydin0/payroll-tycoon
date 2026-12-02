/** The weekly allocation of capacity, the week plan forecast and week-end collection. */
import { effectiveCapacity, weekBudget } from './capacity'
import { catalogEntry, clientFee } from './catalog'
import { LATE_DISCOUNT_PERCENT, WEEKS_PER_MONTH, type Portfolio } from './model'

export interface WeekPlanRow {
  week: number
  budget: number // capacity this week
  due: number // points that must be finished by the end of this week
  risk: boolean // at least one delivery misses its deadline in this simulated week
  deliveries: { clientId: string; points: number; completed: boolean; late: boolean; alreadyLate: boolean }[]
}

function weekCapacityBudget(portfolio: Portfolio): number {
  return Math.max(0, weekBudget(effectiveCapacity(portfolio), portfolio.week) + portfolio.weekMod)
}

/** The one allocator used by both the live week and the forecast. */
function allocateWeek(portfolio: Portfolio): Map<string, number> {
  let budget = weekCapacityBudget(portfolio)
  const order = portfolio.clients
    .map((client, index) => ({ client, index }))
    .sort((a, b) => {
      const pa = a.client.id === portfolio.priorityId ? 0 : 1
      const pb = b.client.id === portfolio.priorityId ? 0 : 1
      if (pa !== pb) return pa - pb
      const da = catalogEntry(a.client.id)!.deadline
      const db = catalogEntry(b.client.id)!.deadline
      return da !== db ? da - db : a.index - b.index
    })
  const taken = new Map<string, number>()
  for (const { client } of order) {
    const points = client.settled ? 0 : Math.min(client.remaining, budget)
    taken.set(client.id, points)
    budget -= points
  }
  return taken
}

/** Remaining weeks of the month, simulated with the same allocation as work. */
export function weekPlan(portfolio: Portfolio, priorityId: string | null = portfolio.priorityId): WeekPlanRow[] {
  const rows: WeekPlanRow[] = []
  let clients = portfolio.clients.map((client) => ({ ...client }))
  for (let week = portfolio.week; week <= WEEKS_PER_MONTH; week += 1) {
    const sim = {
      ...portfolio,
      clients,
      week,
      weekMod: week === portfolio.week ? portfolio.weekMod : 0,
      priorityId,
    }
    const budget = weekCapacityBudget(sim)
    const due = clients
      .filter((client) => !client.settled && !client.late && catalogEntry(client.id)!.deadline === week)
      .reduce((sum, client) => sum + client.remaining, 0)
    const result = applyWeek(sim)
    const completed = new Set(result.collectedNow.map((item) => item.id))
    const late = new Set(result.newlyLate)
    const allocations = new Map(result.done.map((item) => [item.id, item.points]))
    const deliveries = clients.map((client) => ({
      clientId: client.id,
      points: allocations.get(client.id) ?? 0,
      completed: completed.has(client.id),
      late: late.has(client.id),
      alreadyLate: client.late,
    }))
    clients = result.portfolio.clients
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
  return done >= workload ? latePay(fee) : Math.floor((latePay(fee) * done) / workload)
}

/**
 * Spend one week of capacity (priority client first, then earliest pay day,
 * then list order), collect finished invoices and flag missed deadlines.
 */
export function applyWeek(portfolio: Portfolio): WeekResult {
  const week = portfolio.week
  const taken = allocateWeek(portfolio)

  const collectedNow: WeekResult['collectedNow'] = []
  const newlyLate: string[] = []
  let collected = portfolio.collected
  const clients = portfolio.clients.map((client) => {
    const next = { ...client, remaining: client.remaining - (taken.get(client.id) ?? 0) }
    if (next.settled) return next
    const deadline = catalogEntry(next.id)!.deadline
    if (next.remaining === 0) {
      const fee = clientFee(next)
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
  return {
    portfolio: { ...portfolio, clients, collected },
    done: portfolio.clients.map((client) => ({ id: client.id, points: taken.get(client.id) ?? 0 })).filter((row) => row.points > 0),
    collectedNow,
    newlyLate,
  }
}
