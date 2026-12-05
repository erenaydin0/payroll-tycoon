/** "Otomatik dağıt": fills the board with sensible specialist assignments. */
import { activeAssignments, manualAssignments, assignedCost, assignedPoints, boardLoads, isMatch, type CapacityView } from './board'
import { catalogEntry } from './catalog'
import type { Portfolio } from './model'
import { weekPlan } from './week'

/** Deliveries that would miss their pay day if the rest of the month played out with this board. */
export function lateDeliveries(pf: Portfolio): number {
  return weekPlan(pf).reduce((sum, row) => sum + row.deliveries.filter((d) => d.late).length, 0)
}

/**
 * Every client goes to the matching specialist with the most room left, earliest pay day and biggest file
 * first. A client nobody matches stays in the shared pool. Someone may take one file bigger than their room
 * when they have nothing yet; the pool covers the rest. An assignment that would make any delivery late in
 * the month's forecast is skipped, so the button never makes the plan worse than the shared pool.
 * Clients already with a matching specialist (or already delivered) keep their person: the button only fills gaps.
 */
export function autoAssign(pf: Portfolio): NonNullable<Portfolio['assign']> {
  const view: CapacityView = pf
  const loads = boardLoads({ ...view, assign: {} }).map((row) => ({ person: row.person, room: row.capacity }))
  const order = [...pf.clients]
    .filter((c) => !c.settled && c.remaining > 0)
    .sort((a, b) => catalogEntry(a.id)!.deadline - catalogEntry(b.id)!.deadline || b.remaining - a.remaining)
  const out: NonNullable<Portfolio['assign']> = {}
  const manual = manualAssignments(pf)
  const busy = new Set<string>()
  const current = activeAssignments(pf)
  for (const client of pf.clients) {
    const joint = manual[client.id]
    if (Array.isArray(joint)) {
      out[client.id] = joint
      for (const row of loads.filter((r) => joint.includes(r.person.id))) {
        row.room -= assignedCost(row.person, { ...client, remaining: assignedPoints(joint, row.person.id, client.remaining) })
        busy.add(row.person.id)
      }
      continue
    }
    // Department clients keep their manager's automatic distribution.
    if (!manual[client.id] && current.has(client.id)) continue
    const who = current.get(client.id)
    const row = who === undefined ? undefined : loads.find((r) => r.person.id === who)
    if (!row || (!client.settled && !isMatch(row.person, client.id))) continue
    out[client.id] = row.person.id
    if (!client.settled && client.remaining > 0) { row.room -= assignedCost(row.person, client); busy.add(row.person.id) }
  }
  let late = lateDeliveries({ ...pf, assign: out })
  for (const client of order) {
    if (out[client.id] !== undefined || (!manual[client.id] && current.has(client.id))) continue
    const fits = loads
      .filter((row) => isMatch(row.person, client.id) && row.room > 0)
      .filter((row) => assignedCost(row.person, client) <= row.room || !busy.has(row.person.id))
      .sort((a, b) => b.room - a.room)[0]
    if (!fits) continue
    const trial = { ...out, [client.id]: fits.person.id }
    const trialLate = lateDeliveries({ ...pf, assign: trial })
    if (trialLate > late) continue
    late = trialLate
    out[client.id] = fits.person.id
    fits.room -= assignedCost(fits.person, client)
    busy.add(fits.person.id)
  }
  return out
}
