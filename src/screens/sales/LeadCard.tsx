import { ImpactLabel } from '../../ImpactLabels'
import SectorIcon from '../../SectorIcon'
import { countText, sbText, tlShort } from '../../format'
import type { GameState } from '../../game'
import { loadBand, catalogEntry, workloadFor, portfolioMonth, type Portfolio } from '../../portfolio'
import { offerDocTerms } from '../../portfolio/spending'
import { squeezeText } from '../../squeeze'
import { officeLoad } from '../../loadView'
import { leadCardView, rivalView, type LeadRow } from '../../sales/view'
import { DEFAULT_BID } from '../../portfolio/sales'
import { KaseButton } from '../team/parts'

export interface LeadHandlers {
  onQuick: (id: string) => void
  onTable: (id: string) => void
  onDefaultBid: (id: string) => void
  onEnvelope: (id: string) => void
  onDecline: (id: string) => void
  onPrep: (id: string) => void
  onKase: () => void
}

/**
 * One opportunity of the funnel: who, where it came from, what it pays, what it costs the team, and what can be done now.
 * Quick accept is always the first button of a plain lead (one tap per client); the table is the second.
 */
export default function LeadCard({ pf, state, row, open, balance, prepKase, handlers }: {
  pf: Portfolio; state: GameState; row: LeadRow; open: boolean; balance: number; prepKase: number; handlers: LeadHandlers
}) {
  const entry = catalogEntry(row.id)!
  const percent = officeLoad(pf)
  const after = officeLoad(pf, workloadFor(entry, entry.payrolls))
  const squeeze = squeezeText(pf, entry)
  const terms = offerDocTerms(pf, row.id, portfolioMonth(pf))
  const missing = terms !== null && terms.missing.length > 0
  const rival = row.kind === 'rival' ? rivalView(state, row.id) : null
  const card = row.prep ? leadCardView(state, row.id) : null
  const closed = row.paydayPassed
  return (
    <article className={`offer-card kartvizit sl-lead${row.atTable ? ' is-seated' : ''}`} data-lead={row.id}>
      <div className="card-ident">
        <SectorIcon sector={row.sector} size={40} />
        <div><strong>{row.name}</strong><small>{row.sector} · {row.size}</small></div>
        <span className="sl-tag">{row.atTable ? 'Pazarlıkta' : row.prep ? 'Toplantı' : row.kindLabel}</span>
      </div>
      <p className="sl-meta"><span>Nereden: <b>{row.sourceLabel}</b></span><span>{closed ? 'Ödeme günü geçti' : `${row.weeksLeft} hafta açık`}</span></p>
      <div className="decision-inline sl-labels">
        <ImpactLabel kind="cash" tone="gain" text={row.kind === 'tender' ? `Liste fiyatı ${tlShort(row.listFee)}/ay` : `Hızlı kabul ${tlShort(row.quickFee)}/ay · liste ${tlShort(row.listFee)}/ay`} />
        <ImpactLabel kind="payroll" tone="neutral" text={`${countText(row.payrolls)} çalışan · ${sbText(workloadFor(entry, entry.payrolls))}/ay`} />
        <ImpactLabel kind="schedule" tone="neutral" text={`Ödeme ${row.deadline}. hafta`} />
      </div>
      {rival && <p className="sl-note">{rival.text}</p>}
      {row.kind === 'tender' && <p className="sl-note">Kapalı zarfla ihale: rakipler de teklif verir. Varsayılan zarf liste fiyatının %{DEFAULT_BID.price}'i, paket yok.</p>}
      {card && <p className="sl-note sl-prep">Hazırlık dosyası: <b>{card.personality}</b>{card.budgetBand ? ` · bütçe liste fiyatının %${card.budgetBand.low}–%${card.budgetBand.high}'i` : ''}</p>}
      {missing && <p className="doc-terms" aria-label="Eksik belge"><span>Belgeyle <s>{tlShort(terms.fullFee)}</s>, belgesiz <b>{tlShort(terms.fee)}/ay</b> (−%{terms.discountPercent})</span><span>{terms.text}</span></p>}
      <div className="decision-inline sl-labels">
        <ImpactLabel kind="capacity" tone={loadBand(after) === 'ok' ? 'neutral' : 'caution'} text={`Doluluk %${percent} → %${after}`} />
        <ImpactLabel kind={squeeze ? 'risk' : 'status'} tone={squeeze ? 'caution' : 'gain'} text={squeeze ? `Plana göre ${squeeze}` : 'Yeni gecikme görünmüyor'} />
      </div>
      {closed
        ? <div className="sl-actions"><small>Bu ayın ödeme günü geçti; gelecek ay açıksa imzalanır.</small><button type="button" className="chip" disabled={!open} onClick={() => handlers.onDecline(row.id)}>Vazgeç</button></div>
        : row.atTable
          ? <div className="sl-actions"><button type="button" className="chip chip-solid" onClick={() => handlers.onTable(row.id)}>Masaya dön</button></div>
          : (
            <>
              <div className="sl-actions">
                {row.canQuick && <button type="button" className="chip chip-solid" disabled={!open} onClick={() => handlers.onQuick(row.id)}>Hızlı kabul</button>}
                {row.canTender && <button type="button" className="chip chip-solid" disabled={!open} onClick={() => handlers.onDefaultBid(row.id)}>Zarf ver · %{DEFAULT_BID.price}</button>}
                {row.canTender && <button type="button" className="chip" disabled={!open} onClick={() => handlers.onEnvelope(row.id)}>Zarfı hazırla</button>}
                {row.kind !== 'tender' && <button type="button" className={`chip${row.kind === 'rival' ? ' chip-solid' : ''}`} disabled={!open || !row.canTable} onClick={() => handlers.onTable(row.id)}>Masaya otur</button>}
              </div>
              <div className="sl-actions sl-actions-quiet">
                {row.kind !== 'tender' && !row.prep && <KaseButton price={prepKase} balance={balance} label="Dosya hazırla" solid={false} closed={!open} onBuy={() => handlers.onPrep(row.id)} onKase={handlers.onKase} />}
                <button type="button" className="chip chip-quiet" disabled={!open} onClick={() => handlers.onDecline(row.id)}>Vazgeç</button>
              </div>
            </>
          )}
    </article>
  )
}
