/** The opportunity card's text and effect lines, for the event card (eventView.ts). The rules are in opportunity.ts. */
import { tl as money, countText } from './format'
import { priceIndex } from './inflation'
import { effect, type DecisionEffect } from './decisionImpact'
import { capacityOf, catalogEntry, feeFor, workloadFor, workloadOf, type Portfolio } from './portfolio'
import { OPPORTUNITY } from './portfolio/spendingRules'
import { OPPORTUNITY_TITLE, names } from './opportunity'
import type { PendingEvent } from './events'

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
