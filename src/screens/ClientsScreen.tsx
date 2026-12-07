import { roundSb } from '../economy'
import DecisionImpacts, { ImpactLabel } from '../ImpactLabels'
import { deliveryStatus } from '../deliveryStatus'
import { effect } from '../decisionImpact'
import { activePrepayment, refundablePrepayment, serviceFee } from '../portfolio/prepayment'
import { useState } from 'react'
import { canDecide, type GameAction, type GameState } from '../game'
import { countText, sbText, tl, tlShort } from '../format'
import { SIZE_BANDS, sizeOf } from '../economy'
import { CalendarIcon, ChevronIcon, FinanceIcon, HeartIcon, HistoryIcon, PayrollIcon, PlusIcon, WalletIcon } from '../icons'
import DetailMetric from './DetailMetric'
import SubHead from './SubHead'
import { priceIndex, risePercent } from '../inflation'
import {
  MAX_RAISE,
  RAISE_ASKS,
  loyaltyBand,
  raisePreview,
  raisedClient,
  portfolioMonth,
  catalogEntry,
  clientFee,
  clientHistory,
  clientWorkload,
  feeFor,
  loadBand,
  weekPlan,
  capacityOutlook,
  workloadFor,
  type Portfolio,
} from '../portfolio'
import { squeezeText } from '../squeeze'
import { officeLoad } from '../loadView'
import { STORIES } from '../stories'
import { STORY_CHAPTERS, STORY_IDS } from '../events'
import HelpButton from '../HelpButton'
import SectorIcon from '../SectorIcon'
import EmptyState from '../EmptyState'
import Sheet from '../Sheet'
import './lists.css'

type Props = { state: GameState; dispatch: (action: GameAction) => void; openOffers?: boolean; onPickStarter?: () => void }
type View = 'main' | 'offers' | 'raises'
type ClientFilter = 'all' | 'low' | 'risk'

export default function ClientsScreen({ state, dispatch, openOffers = false, onPickStarter }: Props) {
  const pf = state.portfolio
  const [view, setView] = useState<View>(openOffers ? 'offers' : 'main')
  const [historyId, setHistoryId] = useState<string | null>(null)
  const [dropId, setDropId] = useState<string | null>(null)
  const [filter, setFilter] = useState<ClientFilter>('all')

  if (!pf && state.phase === 'offer') {
    // No client yet: the starter list is one tap away from here too (e.g. after closing it without choosing).
    return (
      <div className="screen">
        <header className="screen-head"><h2>Müşteriler</h2></header>
        <EmptyState quip="Telefon sessiz, masa boş. İlk imzayı bekliyoruz.">Henüz müşterin yok. İlk müşterini seçince sözleşme imzalanır ve ilk hafta başlar.</EmptyState>
        {onPickStarter && <button type="button" className="primary-button starter-pick-button" onClick={onPickStarter}>Müşteri seç</button>}
      </div>
    )
  }

  if (!pf) {
    return (
      <div className="screen">
        <header className="screen-head"><h2>Müşteriler</h2></header>
        <div className="client-card">
          <div className="client-top"><div><strong>{state.client.name}</strong><small>İlk müşterin · aylık {tl(state.invoice.amount)}</small></div></div>
        </div>
        <EmptyState quip="Daha tek müşteri var, çay demlemeye değmez.">İlk ayı tamamlayınca portföy açılır: birden fazla müşteri, ödeme günleri ve ekip kurma burada olacak.</EmptyState>
      </div>
    )
  }

  if (view === 'offers') return <OffersView pf={pf} dispatch={dispatch} back={() => setView('main')} />

  const open = canDecide(state)
  const canDrop = open
  const offers = open ? signableOffers(pf).length : 0
  const plan = weekPlan(pf)
  const thisWeekPlan = state.phase === 'week' ? plan[0] : undefined
  const plannedLate = thisWeekPlan?.deliveries.filter((item) => item.late).map((item) => catalogEntry(item.clientId)?.name ?? item.clientId) ?? []
  const atRisk = new Set(state.phase === 'week'
    ? plan.flatMap((row) => row.deliveries.filter((item) => item.late).map((item) => item.clientId))
    : [])
  const showFilters = pf.clients.length > 15
  const activeFilter = showFilters ? filter : 'all'
  const visibleClients = pf.clients.filter((client) =>
    activeFilter === 'all' || (activeFilter === 'low' ? loyaltyBand(client.loyalty) === 'low' : atRisk.has(client.id)),
  )
  const groups = [...new Set(visibleClients.map((c) => catalogEntry(c.id)!.deadline))].sort((a, b) => a - b).map((week) => {
    const clients = visibleClients.filter((c) => catalogEntry(c.id)!.deadline === week)
    return { week, clients, tight: clients.some((c) => atRisk.has(c.id)) }
  })
  // Capacity the team will put on each client before its pay day this month (the same simulation as the real weeks).
  const planned = new Map(pf.clients.map((c) => {
    const deadline = catalogEntry(c.id)!.deadline
    const ahead = plan.filter((row) => row.week <= deadline).reduce((sum, row) => sum + (row.deliveries.find((d) => d.clientId === c.id)?.points ?? 0), 0)
    return [c.id, roundSb(clientWorkload(c) - c.remaining + ahead)]
  }))
  const { capacityLeft, workLeft } = capacityOutlook(pf, plan)
  const selected = pf.clients.find((client) => client.id === historyId)
  const dropping = dropId ? pf.clients.find((c) => c.id === dropId) : undefined
  const selectedTerm = selected && activePrepayment(pf, selected.id)
  const history = selected && clientHistory(pf, selected)
  const selectedEntry = selected && catalogEntry(selected.id)
  const refund = dropping ? refundablePrepayment(pf, dropping.id) : 0
  const canNegotiate = open && state.month % 12 === 1 && pf.clients.length > 0
  if (view === 'raises' && canNegotiate) return <RaiseView pf={pf} dispatch={dispatch} back={() => setView('main')} />
  return (
    <div className="screen">
      <header className="screen-head client-list-head">
        <h2>Müşteriler <small className="count-note">{pf.clients.length}</small></h2>
        <button type="button" className="head-action" disabled={!open} onClick={() => setView('offers')}>
          <PlusIcon /> Yeni müşteri{offers > 0 && <b className="tab-badge">{offers}</b>}
        </button>
      </header>
      {!open && <p className="screen-note">Yeni müşteri ve işe alım yeni ay başlayınca yapılabilir.</p>}
      {pf.clients.length > 0 && state.phase === 'week' && (
        <div className={`capacity-card${workLeft > capacityLeft ? ' is-over' : ''}`} role="group" aria-label="Bu ayın kapasite dağılımı">
          <div><strong>Ekip kapasitesi</strong><span>{countText(Math.min(workLeft, capacityLeft))}/{sbText(capacityLeft)} işe ayrıldı</span></div>
          <i aria-hidden="true"><b style={{ width: `${capacityLeft > 0 ? Math.min(100, (workLeft / capacityLeft) * 100) : 100}%` }} /></i>
          <div className="capacity-card-note">
            <small>{workLeft > capacityLeft ? `${sbText(workLeft - capacityLeft)} iş kapasiteye sığmıyor; bazı teslimler gecikebilir.` : `${sbText(capacityLeft - workLeft)} boşta. Her müşterinin sağındaki oran, ödeme gününe kadar ona ayrılan iş gücü.`}</small>
            <HelpButton title="İş sırası">
              <p>Haftalık kapasite önce ödeme günü en yakın müşteriye gider. Bir müşteriye özellikle birini ayırmak istersen Ekip ekranındaki iş dağıtımını kullan.</p>
            </HelpButton>
          </div>
        </div>
      )}
      {pf.clients.length > 0 && state.phase === 'week' && plannedLate.length > 0 && (
        <div className="screen-note decision-inline"><ImpactLabel kind="schedule" tone="caution" text={`Gecikme riski: ${plannedLate.join(', ')}`} /></div>
      )}
      {canNegotiate && <button type="button" className="row-button january-link" onClick={() => setView('raises')}>Ocak zam görüşmeleri <span className="tag">{pf.clients.filter((client) => !client.asked).length} bekliyor</span></button>}
      {pf.clients.length === 0 && <EmptyState quip="Ofis bu kadar sessiz olmamalı. Bir teklif kabul et, çaylar benden.">Aktif müşterin yok. Gelir olmadan giderler kasayı eritir.</EmptyState>}
      {showFilters && <div className="client-filters" role="group" aria-label="Müşteri filtreleri">
        <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>Tümü</button>
        <button type="button" aria-pressed={filter === 'low'} onClick={() => setFilter('low')}><HeartIcon />Memnuniyeti düşük</button>
        <button type="button" aria-pressed={filter === 'risk'} onClick={() => setFilter('risk')}><CalendarIcon />Gecikme riskli</button>
      </div>}
      {activeFilter !== 'all' && visibleClients.length === 0 && <p className="screen-note" role="status">
        {activeFilter === 'low' ? 'Memnuniyeti düşük müşteri yok.' : 'Gecikme riski olan müşteri yok.'}
      </p>}
    {groups.map((group) => (
      <section key={group.week} className={`week-group${group.tight ? ' is-tight' : ''}`} aria-label={`${group.week}. hafta teslimleri`}>
        <h3 className="week-group-head"><span>{group.week}. hafta · {group.clients.length} teslim</span>{group.tight && <ImpactLabel kind="schedule" tone="caution" text="Sıkışık" />}</h3>
        <div className="card-list">
          {group.clients.map((client) => {
          const entry = catalogEntry(client.id)!
          const workload = clientWorkload(client)
          const done = roundSb(workload - client.remaining)
          const pct = Math.round((done / workload) * 100)
          const share = Math.min(workload, planned.get(client.id) ?? done)
          const sharePct = Math.round((share / workload) * 100)
          const short = atRisk.has(client.id)
          const status = deliveryStatus(client.late, client.settled, short)
          return (
            <div key={client.id} className="client-row customer-list-row">
              <button type="button" className="client-detail-trigger" aria-label={entry.name} onClick={() => setHistoryId(client.id)}>
                <SectorIcon sector={entry.sector} size={36} />
                <span className="client-row-main">
                  <strong>{entry.name}</strong>
                  {storyOpen(pf, client.id) && <span className="story-mark" title="Bu müşteriyle devam eden bir hikâye var">hikâye</span>}
                  <small>
                    {countText(client.payrolls)} çalışan · {SIZE_BANDS[sizeOf(client.payrolls)].label} · {sbText(workload)}/ay · {tlShort(serviceFee(pf, client))}{client.raise > 0 ? ` (+%${client.raise})` : ''}
                    {' · '}<span className={`loyalty-dot loyalty-${loyaltyBand(client.loyalty)}`} aria-label={`Memnuniyet ${client.loyalty}`}>♥ {client.loyalty}</span>
                  </small>
                </span>
                <span className="client-detail-chevron"><ChevronIcon /></span>
              </button>
              <div className="client-row-side">
                <div className="customer-delivery">
                  <ImpactLabel {...status} />
                  {client.settled ? <span className={`row-status${client.late ? ' is-late' : ' is-ok'}`} title={`Tahsilat ${tl(client.paid)}`}>{countText(done)}/{countText(workload)}</span>
                    : <span className={`row-status${client.late ? ' is-late' : short ? ' is-warn' : ''}`} role="meter" aria-label={`${entry.name}: ${countText(share)}/${sbText(workload)} iş gücü ayrıldı, ${sbText(done)} tamamlandı`} aria-valuemin={0} aria-valuemax={workload} aria-valuenow={share}>
                        <i className="row-plan" style={{ width: `${sharePct}%` }} aria-hidden="true" /><i style={{ width: `${pct}%` }} aria-hidden="true" />{countText(share)}/{countText(workload)}
                      </span>}
                </div>
              </div>
            </div>
          )
          })}
        </div>
      </section>
    ))}
    {selected && selectedEntry && history && !dropping && <Sheet title={selectedEntry.name} onClose={() => setHistoryId(null)}>
      <section className="team-card detail-panel">
        <div className="employee-identity">
          <SectorIcon sector={selectedEntry.sector} size={44} />
          <div><strong>{selectedEntry.sector}</strong><small>Ödeme {selectedEntry.deadline}. hafta{selected.since ? ` · ${state.month - selected.since + 1} aydır müşterimiz` : ''}</small></div>
        </div>
        <dl className="team-metrics detail-metrics">
          <DetailMetric label="Aylık ücret" icon={<WalletIcon />}>{tl(serviceFee(pf, selected))}</DetailMetric>
          <DetailMetric label="Çalışan" icon={<PayrollIcon />}>{countText(selected.payrolls)} · {SIZE_BANDS[sizeOf(selected.payrolls)].label}</DetailMetric>
          <DetailMetric label="İş yükü" icon={<FinanceIcon />}>{sbText(clientWorkload(selected))}</DetailMetric>
        </dl>
        <section className="detail-section" aria-label="Müşteri geçmişi">
          <h3><HistoryIcon />Müşteri geçmişi</h3>
          <dl className="detail-history">
            <DetailMetric label="Tahsil edilen">{tl(history.paid)}</DetailMetric>
            <DetailMetric label="Gecikme">{history.late} ay</DetailMetric>
            <DetailMetric label="Memnuniyet"><span className={`loyalty-dot loyalty-${loyaltyBand(selected.loyalty)}`}>{selected.loyalty}/100</span></DetailMetric>
          </dl>
        </section>
        {selectedTerm && <section className="detail-section" aria-label="Peşin tahsilat">
          <h3><WalletIcon />Peşin tahsilat</h3>
          <p>{selectedTerm.remaining} ay kaldı · {tl(refundablePrepayment(pf, selected.id))} kullanılmamış bakiye</p>
        </section>}
      </section>
      <div className="client-detail-actions">
        {canDrop && !selected.settled ? <button type="button" className="chip client-end-action" onClick={() => setDropId(selected.id)}><ExitIcon />Sözleşmeyi sonlandır</button>
          : <small>{selected.settled ? 'Bu ayın bordrosu teslim edildi; sözleşme gelecek ay sonlandırılabilir.' : 'Sözleşme yeni ay başlayınca sonlandırılabilir.'}</small>}
      </div>
    </Sheet>}
    {dropping && (
      <Sheet title="Yollar ayrılsın mı?" onClose={() => setDropId(null)}>
        <div className="drop-sheet">
          <div className="card-ident"><SectorIcon sector={catalogEntry(dropping.id)!.sector} size={40} /><div><strong>{catalogEntry(dropping.id)!.name}</strong><small>{countText(dropping.payrolls)} bordro · Memnuniyet {dropping.loyalty}/100</small></div></div>
          <p>Sözleşme hemen biter. Müşteri ileride yeniden teklif gönderebilir.</p>
          <DecisionImpacts effects={[
            effect('capacity', 'gain', `${sbText(clientWorkload(dropping))} boşalır`),
            effect('cash', 'loss', `−${tl(serviceFee(pf, dropping))} aylık gelir`),
            ...(refund > 0 ? [effect('cash', 'loss', `−${tl(refund)} peşin ödeme iadesi`)] : []),
          ]} />
          <button type="button" className="danger-button" disabled={!canDrop} onClick={() => { dispatch({ type: 'DROP_CLIENT', clientId: dropping.id }); setDropId(null); setHistoryId(null) }}>Evet, yolları ayır</button>
          <button type="button" className="secondary-button" onClick={() => setDropId(null)}>Vazgeç</button>
        </div>
      </Sheet>
    )}
    </div>
  )
}

/** A story chain for this client has started and still has chapters left. */
function storyOpen(pf: Portfolio, clientId: string): boolean {
  return STORY_IDS.some((id) => STORIES[id].clientId === clientId && pf.stories[id] !== undefined && pf.stories[id].chapter < STORY_CHAPTERS[id])
}

const STRATEGY = { 0: 'Enflasyon farkı', 5: 'Piyasa üstü', 10: 'Yüksek zam' } as const

function RaiseView({ pf, dispatch, back }: { pf: Portfolio; dispatch: Props['dispatch']; back: () => void }) {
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

function OffersView({ pf, dispatch, back }: { pf: Portfolio; dispatch: Props['dispatch']; back: () => void }) {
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
          return (
            <div key={id} className="offer-card kartvizit">
              <div className="card-ident"><SectorIcon sector={entry.sector} size={40} /><div><strong>{entry.name}</strong><small>{entry.sector}</small></div></div>
              <div className="decision-inline">
                <ImpactLabel kind="cash" tone="gain" text={`+${tlShort(feeFor(entry, entry.payrolls, 0, priceIndex(pf.seed, portfolioMonth(pf))))}/ay gelir`} />
                <ImpactLabel kind="payroll" tone="neutral" text={`${countText(entry.payrolls)} çalışan · ${SIZE_BANDS[sizeOf(entry.payrolls)].label} · ${sbText(workloadFor(entry, entry.payrolls))}/ay`} />
                <ImpactLabel kind="schedule" tone="neutral" text={`Ödeme ${entry.deadline}. hafta`} />
              </div>
              <div className="client-actions">
                <div className="decision-inline">
                  <ImpactLabel kind="capacity" tone={loadBand(after) === 'ok' ? 'neutral' : 'caution'} text={`Doluluk %${percent} → %${after}`} />
                  <ImpactLabel kind={squeeze ? 'risk' : 'status'} tone={squeeze ? 'caution' : 'gain'} text={squeeze ? `Plana göre ${squeeze}` : 'Yeni gecikme görünmüyor'} />
                </div>
                {entry.deadline >= pf.week
                  ? <button type="button" className="chip chip-solid" onClick={() => dispatch({ type: 'ACCEPT_OFFER', offerId: id })}>Kabul et</button>
                  : <small>Bu ayın ödeme günü geçti</small>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}


function ExitIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" /><path d="M10 17l-5-5 5-5" /><path d="M5 12h11" />
    </svg>
  )
}

/** Offers that can still be signed this month: their payday is not behind the week in progress. */
export function signableOffers(pf: Portfolio): string[] {
  return pf.offerIds.filter((id) => (catalogEntry(id)?.deadline ?? 0) >= pf.week)
}
