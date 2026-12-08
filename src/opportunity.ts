/**
 * The opportunity card (E5, MOBIL_GECIS.md 4.13): once every six months a closing office offers its clients as a
 * bundle, for this month only. The bundle always fits the team (load stays at or below OPPORTUNITY.maxLoadPercent);
 * the price is a few months of its fees, paid from the cash at once. Unanswered, the card lapses: the default is to
 * pass (defaultChoices.ts).
 */
import { tl as money, countText } from './format'
import { priceIndex } from './inflation'
import { effect, type DecisionEffect } from './decisionImpact'
import { CLIENT_CATALOG, capacityOf, catalogEntry, coolingOff, feeFor, mulberry32, newClient, portfolioMonth, workloadFor, workloadOf, type Portfolio } from './portfolio'
import { OPPORTUNITY, opportunityMonth } from './portfolio/spendingRules'
import { minReputationFor } from './shop'
import type { PendingEvent } from './events'

/** The card for `week` of `month`, or null: week one of the office's opportunity month, from the second floor. */
export function opportunityCard(pf: Portfolio, month: number, week: number): PendingEvent | null {
  if (week !== 1 || pf.level < OPPORTUNITY.floor || !opportunityMonth(pf.seed, month)) return null
  const index = priceIndex(pf.seed, portfolioMonth(pf))
  const taken = new Set([...pf.clients.map((c) => c.id), ...pf.offerIds, ...coolingOff(pf, month)])
  const pool = CLIENT_CATALOG.filter((e) => !taken.has(e.id) && e.deadline > week && (e.minLevel ?? 1) <= pf.level && minReputationFor(e.payrolls) <= pf.reputation)
  const rand = mulberry32((pf.seed * 389 + month * 7_919 + 3) >>> 0)
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  // The closing office's best clients first: this floor's size band leads.
  pool.sort((a, b) => (b.minLevel ?? 1) - (a.minLevel ?? 1))
  const room = Math.floor(capacityOf(pf) * OPPORTUNITY.maxLoadPercent / 100)
  let load = workloadOf(pf.clients)
  const clients: string[] = []
  for (const entry of pool) {
    if (clients.length >= OPPORTUNITY.maxClients) break
    const work = workloadFor(entry, entry.payrolls)
    if (load + work > room) continue
    load += work
    clients.push(entry.id)
  }
  if (clients.length === 0) return null
  const fees = clients.reduce((sum, id) => sum + feeFor(catalogEntry(id)!, catalogEntry(id)!.payrolls, 0, index), 0)
  return { id: 'opportunity', clientId: null, employeeId: null, amount: fees * OPPORTUNITY.feeMonths, clients }
}

const names = (ev: PendingEvent) => (ev.clients ?? []).map((id) => catalogEntry(id)?.name ?? id).join(', ')

/** The bundle's clients still free to sign (none signed elsewhere or with the office meanwhile). */
function available(pf: Portfolio, ev: PendingEvent, month: number): boolean {
  const cooling = coolingOff(pf, month)
  return (ev.clients ?? []).every((id) => catalogEntry(id) && !pf.clients.some((c) => c.id === id) && !cooling.has(id))
}

export const OPPORTUNITY_TITLE = 'Rakip ofis kapanıyor'

export function describeOpportunity(ev: PendingEvent, pf: Portfolio, month: number): { title: string; body: string; choices: { id: 'a' | 'b'; label: string; effects: DecisionEffect[] }[] } {
  const entries = (ev.clients ?? []).flatMap((id) => catalogEntry(id) ?? [])
  const index = priceIndex(pf.seed, month)
  const fees = entries.reduce((sum, e) => sum + feeFor(e, e.payrolls, 0, index), 0)
  const work = entries.reduce((sum, e) => sum + workloadFor(e, e.payrolls), 0)
  const capacity = capacityOf(pf)
  const before = capacity > 0 ? Math.round(workloadOf(pf.clients) * 100 / capacity) : 0
  const after = capacity > 0 ? Math.round((workloadOf(pf.clients) + work) * 100 / capacity) : 0
  return {
    title: OPPORTUNITY_TITLE,
    body: `Bir bordro ofisi kapanıyor. Müşterileri (${names(ev)}) hazır bir portföy olarak devredilebilir. Teklif yalnızca bu ay geçerli.`,
    choices: [
      { id: 'a', label: `Devral (${money(ev.amount)})`, effects: [
        effect('cash', 'loss', `−${money(ev.amount)} şimdi (${OPPORTUNITY.feeMonths} aylık ücret)`),
        effect('people', 'gain', `${countText(entries.length)} müşteri, aylık +${money(fees)}`),
        effect('capacity', after > 85 ? 'caution' : 'neutral', `Doluluk %${before} → %${after}`),
      ] },
      { id: 'b', label: 'Geç', effects: [effect('status', 'neutral', 'Değişiklik yok')] },
    ],
  }
}

/** Taking the bundle: the clients join this week and the price is paid now (`cost`); passing changes nothing. */
export function resolveOpportunity(pf: Portfolio, ev: PendingEvent, choice: 'a' | 'b', month: number): { changes: Partial<Portfolio>; cost: number; message: string; kind: 'info' | 'success' | 'warning' } {
  if (choice === 'b') return { changes: {}, cost: 0, message: 'Devir fırsatını geçtin.', kind: 'info' }
  if (!available(pf, ev, month)) return { changes: {}, cost: 0, message: 'Fırsat kaçtı: müşterilerden biri başka bir yerle anlaştı.', kind: 'info' }
  const index = priceIndex(pf.seed, month)
  const joined = (ev.clients ?? []).map((id) => newClient(catalogEntry(id)!, month, pf.founderArchetype === 'sales', index))
  return {
    changes: { clients: [...pf.clients, ...joined], offerIds: pf.offerIds.filter((id) => !ev.clients!.includes(id)) },
    cost: ev.amount,
    message: `${names(ev)} portföye katıldı (−${money(ev.amount)}).`,
    kind: 'success',
  }
}
