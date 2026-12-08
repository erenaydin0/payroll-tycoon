import { NEXT_WEEK_NOTE } from '../game/timeView'
import DecisionImpacts, { ImpactLabel } from '../ImpactLabels'
import { effect } from '../decisionImpact'
import { activePrepayment, refundablePrepayment } from '../portfolio/prepayment'
import { type GameAction } from '../game'
import { countText, sbText, tl, tlShort } from '../format'
import { SIZE_BANDS, sizeOf } from '../economy'
import SubHead from './SubHead'
import { priceIndex, risePercent } from '../inflation'
import { MAX_RAISE, RAISE_ASKS, raisePreview, raisedClient, portfolioMonth, catalogEntry, clientFee, feeFor, loadBand, workloadFor, type Portfolio } from '../portfolio'
import { squeezeText } from '../squeeze'
import { officeLoad } from '../loadView'
import SectorIcon from '../SectorIcon'
import { offerDocTerms } from '../portfolio/spending'
import { DEFAULT_BID, leadOf } from '../portfolio/sales'
import './spending.css'
import EmptyState from '../EmptyState'

type Props = { dispatch: (action: GameAction) => void }

const STRATEGY = { 0: 'Enflasyon farkı', 5: 'Piyasa üstü', 10: 'Yüksek zam' } as const

export function RaiseView({ pf, dispatch, back }: { pf: Portfolio; dispatch: Props['dispatch']; back: () => void }) {
  const index = priceIndex(pf.seed, portfolioMonth(pf))
  return <div className="screen">
    <SubHead title="Ocak zam görüşmeleri" back={back} />
    <p className="screen-note">Ocak boyunca, bordrosu teslim edilmemiş her müşteriyle bir kez görüşebilirsin; görüşmediğin müşterinin ücreti teslimden önce enflasyon farkıyla güncellenir. Enflasyon farkı ücreti bu yılın fiyatına taşır; üstüne istenen reel zamların toplam tavanı %{MAX_RAISE}.</p>
    <div className="card-list">
      {pf.clients.map((client) => <article key={client.id} className="team-card management-card">
        <strong>{catalogEntry(client.id)?.name} <small>· {tl(clientFee(client))}/ay · ♥ {client.loyalty}</small></strong>
        {client.asked ? <small>Görüşüldü</small> : client.settled ? <small>Bu ayın bordrosu teslim edildi; ücret kesinleşti.</small> : <div className="management-choices">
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

export function OffersView({ pf, dispatch, back }: { pf: Portfolio; dispatch: Props['dispatch']; back: () => void }) {
  const percent = officeLoad(pf)
  return (
    <div className="screen">
      <SubHead title="Yeni müşteri" back={back} />
      <p className="screen-note">Teklifleri aylık gelir ve teslim yüküne göre karşılaştır.</p>
      {pf.week > 1 && pf.offerIds.length > 0 && <p className="screen-note">Ay ortasında kabul edilen müşterinin işi bu hafta başlar; ödeme günü geçmiş teklifler gelecek aya kalır.</p>}
      {pf.offerIds.length === 0 && <EmptyState quip="Telefon çalmıyor, kapı açılmıyor.">Bu ay başka teklif yok. Daha büyük müşteriler için itibarını artır (Yatırım sekmesi).</EmptyState>}
      <div className="card-list">
        {pf.offerIds.map((id) => {
          const entry = catalogEntry(id)!
          const after = officeLoad(pf, workloadFor(entry, entry.payrolls))
          const squeeze = squeezeText(pf, entry)
          const terms = offerDocTerms(pf, id, portfolioMonth(pf))
          const missing = terms !== null && terms.missing.length > 0
          const kind = leadOf(pf, id, portfolioMonth(pf)).kind
          return (
            <div key={id} className="offer-card kartvizit">
              <div className="card-ident"><SectorIcon sector={entry.sector} size={40} /><div><strong>{entry.name}</strong><small>{entry.sector}</small></div></div>
              <div className="decision-inline">
                <ImpactLabel kind="cash" tone="gain" text={`+${tlShort(terms?.fee ?? feeFor(entry, entry.payrolls, 0, priceIndex(pf.seed, portfolioMonth(pf))))}/ay gelir`} />
                <ImpactLabel kind="payroll" tone="neutral" text={`${countText(entry.payrolls)} çalışan · ${SIZE_BANDS[sizeOf(entry.payrolls)].label} · ${sbText(workloadFor(entry, entry.payrolls))}/ay`} />
                <ImpactLabel kind="schedule" tone="neutral" text={`Ödeme ${entry.deadline}. hafta`} />
              </div>
              {missing && <p className="doc-terms" aria-label="Eksik belge"><span>Belgeyle <s>{tlShort(terms.fullFee)}</s>, belgesiz <b>{tlShort(terms.fee)}/ay</b> (−%{terms.discountPercent})</span><span>{terms.text}</span></p>}
              <div className="client-actions">
                <div className="decision-inline">
                  <ImpactLabel kind="capacity" tone={loadBand(after) === 'ok' ? 'neutral' : 'caution'} text={`Doluluk %${percent} → %${after}`} />
                  <ImpactLabel kind={squeeze ? 'risk' : 'status'} tone={squeeze ? 'caution' : 'gain'} text={squeeze ? `Plana göre ${squeeze}` : 'Yeni gecikme görünmüyor'} />
                </div>
                {entry.deadline < pf.week
                  ? <small>Bu ayın ödeme günü geçti</small>
                  : kind === 'rival'
                    ? <small>Rakibin müşterisi; yalnızca pazarlık masasında kazanılır.</small>
                    : kind === 'tender'
                      ? <><small>İhale: fiyat liste fiyatının %{DEFAULT_BID.price}'i, paket yok.</small><button type="button" className="chip chip-solid" onClick={() => dispatch({ type: 'SUBMIT_TENDER', id, ...DEFAULT_BID })}>Zarf ver</button></>
                      : <><small>{NEXT_WEEK_NOTE}</small><button type="button" className="chip chip-solid" onClick={() => dispatch({ type: 'ACCEPT_OFFER', offerId: id })}>Kabul et</button></>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}


