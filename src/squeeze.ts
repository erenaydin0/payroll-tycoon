import { catalogEntry, newClient, weekPlan, type CatalogClient, type Portfolio } from './portfolio'

/** Deliveries that would newly miss their week if `entry` were taken on: the new client itself, or one it pushes back. */
export function newlyLate(pf: Portfolio, entry: CatalogClient): { week: number; clientId: string }[] {
  const lateNow = (plan: ReturnType<typeof weekPlan>) => plan.flatMap((row) => row.deliveries.filter((d) => d.late).map((d) => ({ week: row.week, clientId: d.clientId })))
  const before = new Set(lateNow(weekPlan(pf)).map((d) => d.clientId))
  return lateNow(weekPlan({ ...pf, clients: [...pf.clients, newClient(entry)] })).filter((d) => !before.has(d.clientId))
}

/** One short phrase for an offer preview, naming whose delivery gets tight: "3. hafta Simit Sarnıcı gecikir". */
export function squeezeText(pf: Portfolio, entry: CatalogClient): string | null {
  const first = newlyLate(pf, entry)[0]
  if (!first) return null
  const who = first.clientId === entry.id ? 'bu müşteri' : catalogEntry(first.clientId)?.name ?? first.clientId
  return `${first.week}. hafta ${who} gecikir`
}
