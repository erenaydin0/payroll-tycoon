import DecisionImpacts from '../ImpactLabels'
import { effect } from '../decisionImpact'
import { activePrepayment, refundablePrepayment } from '../portfolio/prepayment'
import { type GameAction } from '../game'
import { tl } from '../format'
import SubHead from './SubHead'
import { priceIndex, risePercent } from '../inflation'
import { MAX_RAISE, RAISE_ASKS, raisePreview, raisedClient, portfolioMonth, catalogEntry, clientFee, type Portfolio } from '../portfolio'
import './spending.css'

type Props = { dispatch: (action: GameAction) => void }

const STRATEGY = { 0: 'Enflasyon farkı', 5: 'Piyasa üstü', 10: 'Yüksek zam' } as const

/** `talkIds`: the clients who can also be taken to the negotiation table (src/sales/view.ts `clientTalks`). */
export function RaiseView({ pf, dispatch, back, talkIds, onTalk }: { pf: Portfolio; dispatch: Props['dispatch']; back: () => void; talkIds: readonly string[]; onTalk: (id: string) => void }) {
  const index = priceIndex(pf.seed, portfolioMonth(pf))
  return <div className="screen">
    <SubHead title="Ocak zam görüşmeleri" back={back} />
    <p className="screen-note">Ocak boyunca, bordrosu teslim edilmemiş her müşteriyle bir kez görüşebilirsin; görüşmediğin müşterinin ücreti teslimden önce enflasyon farkıyla güncellenir. Enflasyon farkı ücreti bu yılın fiyatına taşır; üstüne istenen reel zamların toplam tavanı %{MAX_RAISE}.</p>
    <div className="card-list">
      {pf.clients.map((client) => <article key={client.id} className="team-card management-card">
        <strong>{catalogEntry(client.id)?.name} <small>· {tl(clientFee(client))}/ay · ♥ {client.loyalty}</small></strong>
        {client.asked ? <small>Görüşüldü</small> : client.settled ? <small>Bu ayın bordrosu teslim edildi; ücret kesinleşti.</small> : <div className="management-choices">
          {talkIds.includes(client.id) && <button type="button" className="event-choice sl-talk" onClick={() => onTalk(client.id)}><strong>Masada pazarlık et</strong><small>Kartlarla konuş: daha iyi sonuç ya da zamsız kalmak senin elinde.</small></button>}
          {RAISE_ASKS.map((ask) => {
            const blocked = ask > 0 && client.raise + ask > MAX_RAISE
            const preview = raisePreview(client, ask, pf.founderArchetype === 'sales')
            const raised = raisedClient(client, ask, index)
            const delta = clientFee(raised) - clientFee(client)
            const term = activePrepayment(pf, client.id)
            return <button key={ask} type="button" className="event-choice" disabled={blocked} onClick={() => dispatch({ type: 'NEGOTIATE', clientId: client.id, ask })}>
              <strong>{STRATEGY[ask]} · +%{risePercent(clientFee(client), clientFee(raised))}</strong>
              <DecisionImpacts effects={blocked ? [effect('risk', 'caution', 'Zam tavanını aşıyor')] : [
                effect('cash', 'gain', `Kabul edilirse +${tl(delta)}/ay${term ? ' · peşin dönem bitince' : ''}`),
                effect('risk', 'caution', `Kabul ihtimali %${preview.chance}`),
                effect('morale', preview.acceptedLoss > 0 ? 'loss' : 'gain', preview.acceptedLoss > 0 ? `Kabul ederse memnuniyet −${preview.acceptedLoss}` : 'Kabul ederse memnuniyet korunur'),
                preview.leaves ? effect('risk', 'caution', 'Reddedilirse sözleşme biter') : effect('morale', 'caution', `Reddederse memnuniyet −${preview.refusedLoss}`),
                ...(preview.leaves && term ? [effect('cash', 'caution', `Ayrılırsa ${tl(refundablePrepayment(pf, client.id))} iade`)] : []),
              ]} />
            </button>
          })}
        </div>}
      </article>)}
    </div>
  </div>
}
