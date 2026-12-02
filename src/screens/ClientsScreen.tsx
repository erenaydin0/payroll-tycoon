import { useState } from 'react'
import type { GameAction, GameState } from '../game'
import { tl } from '../format'
import { PlusIcon } from '../icons'
import SubHead from './SubHead'
import {
  MAX_CLIENTS,
  MAX_RAISE,
  RAISE_ASKS,
  loyaltyBand,
  raiseChance,
  capacityOf,
  catalogEntry,
  clientFee,
  clientWorkload,
  feeFor,
  loadBand,
  newClient,
  utilizationPercent,
  weekPlan,
  workloadFor,
  workloadOf,
  type Portfolio,
} from '../portfolio'
import { STORIES } from '../stories'
import { STORY_CHAPTERS, STORY_IDS } from '../events'
import HelpButton from '../HelpButton'
import SectorIcon from '../SectorIcon'
import EmptyState from '../EmptyState'
import Sheet from '../Sheet'
import './lists.css'

type Props = { state: GameState; dispatch: (action: GameAction) => void; openOffers?: boolean; onPickStarter?: () => void }
type View = 'main' | 'offers'

export default function ClientsScreen({ state, dispatch, openOffers = false, onPickStarter }: Props) {
  const pf = state.portfolio
  const [view, setView] = useState<View>(openOffers ? 'offers' : 'main')
  const [dropId, setDropId] = useState<string | null>(null)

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

  if (view === 'offers') return <OffersView state={state} pf={pf} dispatch={dispatch} back={() => setView('main')} />

  const firstWeek = pf.week === 1
  const offers = firstWeek ? pf.offerIds.length : 0
  const thisWeekPlan = state.phase === 'week' ? weekPlan(pf)[0] : undefined
  const plannedLate = thisWeekPlan?.deliveries.filter((item) => item.late).map((item) => catalogEntry(item.clientId)?.name ?? item.clientId) ?? []
  const plannedDone = thisWeekPlan?.deliveries.filter((item) => item.completed).map((item) => catalogEntry(item.clientId)?.name ?? item.clientId) ?? []
  // Same rule as the home month calendar: a past week is done, otherwise tight when the plan flags risk.
  const plan = weekPlan(pf)
  const groups = [...new Set(pf.clients.map((c) => catalogEntry(c.id)!.deadline))].sort((a, b) => a - b).map((week) => ({
    week,
    clients: pf.clients.filter((c) => catalogEntry(c.id)!.deadline === week),
    tight: state.phase === 'week' && week >= pf.week && !!plan.find((row) => row.week === week)?.risk,
  }))
  // Capacity the team will put on each client before its pay day this month (the same simulation as the real weeks).
  const planned = new Map(pf.clients.map((c) => {
    const deadline = catalogEntry(c.id)!.deadline
    const ahead = plan.filter((row) => row.week <= deadline).reduce((sum, row) => sum + (row.deliveries.find((d) => d.clientId === c.id)?.points ?? 0), 0)
    return [c.id, clientWorkload(c) - c.remaining + ahead]
  }))
  const capacityLeft = state.phase === 'week' ? plan.reduce((sum, row) => sum + row.budget, 0) : 0
  const workLeft = pf.clients.filter((c) => !c.settled && !c.late).reduce((sum, c) => sum + c.remaining, 0)
  const dropping = dropId ? pf.clients.find((c) => c.id === dropId) : undefined
  const canNegotiate = firstWeek && state.phase === 'week' && state.month % 12 === 1 && pf.clients.length > 0
  return (
    <div className="screen">
      <header className="screen-head">
        <h2>Müşteriler <small className="count-note">{pf.clients.length}/{MAX_CLIENTS[pf.level]}</small></h2>
        <button type="button" className="head-action" disabled={!firstWeek} onClick={() => setView('offers')}>
          <PlusIcon /> Yeni müşteri{offers > 0 && <b className="tab-badge">{offers}</b>}
        </button>
      </header>
      {!firstWeek && <p className="screen-note">Yeni müşteri ve işe alım ay başında yapılır.</p>}
      {pf.clients.length > 0 && state.phase === 'week' && (
        <div className={`capacity-card${workLeft > capacityLeft ? ' is-over' : ''}`} role="group" aria-label="Bu ayın kapasite dağılımı">
          <div><strong>Ekip kapasitesi</strong><span>{Math.min(workLeft, capacityLeft)}/{capacityLeft} puan işe ayrıldı</span></div>
          <i aria-hidden="true"><b style={{ width: `${capacityLeft > 0 ? Math.min(100, (workLeft / capacityLeft) * 100) : 100}%` }} /></i>
          <small>{workLeft > capacityLeft ? `${workLeft - capacityLeft} puan iş kapasiteye sığmıyor; bazı teslimler gecikebilir.` : `${capacityLeft - workLeft} puan boşta. Her müşterinin sağındaki oran, ödeme gününe kadar ona ayrılan iş gücü.`}</small>
        </div>
      )}
      {pf.clients.length > 0 && state.phase === 'week' && (plannedDone.length > 0 || plannedLate.length > 0) && (
        <div className="screen-note">{plannedDone.length ? `Bu hafta biter: ${plannedDone.join(', ')}.` : ''}{plannedLate.length ? ` Gecikme riski: ${plannedLate.join(', ')}.` : ''} <HelpButton title="İş sırası"><p>Haftalık kapasite önce ödeme günü en yakın müşteriye gider. Bir müşteriye özellikle birini ayırmak istersen Ekip ekranındaki iş dağıtımını kullan.</p></HelpButton></div>
      )}
      {canNegotiate && (
        <div className="raise-card">
          <strong>Yıllık zam pazarlığı</strong>
          <small>Ocak ayı: her müşteriyle ücret konuşabilirsin. Memnun müşteri kabul eder; reddedilirse küser. Tavan %{MAX_RAISE}.</small>
          {pf.clients.map((client) => (
            <div key={client.id} className="raise-row">
              <span>{catalogEntry(client.id)!.name}</span>
              {client.asked ? <span className="tag">Konuşuldu</span> : (
                <div>
                  {RAISE_ASKS.map((ask) => (
                    <button key={ask} type="button" className="chip" disabled={client.raise + ask > MAX_RAISE} onClick={() => dispatch({ type: 'NEGOTIATE', clientId: client.id, ask })} aria-label={`${catalogEntry(client.id)!.name} için yüzde ${ask} zam iste`}>+%{ask} · %{raiseChance(client.loyalty, ask)}</button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {pf.clients.length === 0 && <EmptyState quip="Ofis bu kadar sessiz olmamalı. Bir teklif kabul et, çaylar benden.">Aktif müşterin yok. Gelir olmadan giderler kasayı eritir.</EmptyState>}
    {groups.map((group) => (
      <section key={group.week} className={`week-group${group.tight ? ' is-tight' : ''}`} aria-label={`${group.week}. hafta teslimleri`}>
        <h3 className="week-group-head"><span>{group.week}. hafta · {group.clients.length} teslim</span>{group.tight && <b>sıkışık</b>}</h3>
        <div className="card-list">
          {group.clients.map((client) => {
          const entry = catalogEntry(client.id)!
          const workload = clientWorkload(client)
          const done = workload - client.remaining
          const pct = Math.round((done / workload) * 100)
          const share = Math.min(workload, planned.get(client.id) ?? done)
          const sharePct = Math.round((share / workload) * 100)
          const short = state.phase === 'week' && share < workload
          return (
            <div key={client.id} className="client-row">
              <SectorIcon sector={entry.sector} size={40} />
              <div className="client-row-main">
                <strong>{entry.name}{storyOpen(pf, client.id) && <span className="story-mark" title="Bu müşteriyle devam eden bir hikâye var">hikâye</span>}</strong>
                <small>
                  {client.payrolls} bordro · {tl(clientFee(client))}{client.raise > 0 ? ` (+%${client.raise})` : ''}
                  {' · '}<span className={`loyalty-dot loyalty-${loyaltyBand(client.loyalty)}`} aria-label={`Memnuniyet ${client.loyalty}`}>♥ {client.loyalty}</span>
                </small>
              </div>
              <div className="client-row-side">
                {client.settled ? <span className="row-status is-ok" title={`Tahsil edildi ${tl(client.paid)}`}>✓ {workload}/{workload}</span>
                  : client.late ? <span className="row-status is-warn" title="Gecikti">! {done}/{workload}</span>
                  : <span className={`row-status${short ? ' is-warn' : ''}`} role="meter" aria-label={`${entry.name}: ${share}/${workload} puan iş gücü ayrıldı, ${done} puan yapıldı`} aria-valuemin={0} aria-valuemax={workload} aria-valuenow={share} title={`Ödeme gününe kadar ayrılan iş gücü ${share}/${workload} · yapılan ${done}`}>
                      <i className="row-plan" style={{ width: `${sharePct}%` }} aria-hidden="true" /><i style={{ width: `${pct}%` }} aria-hidden="true" />{share}/{workload}
                    </span>}
                {firstWeek && <button type="button" className="exit-button" aria-label={`${entry.name} ile yolları ayır`} title="Yolları ayır" onClick={() => setDropId(client.id)}><ExitIcon /></button>}
              </div>
            </div>
          )
          })}
        </div>
      </section>
    ))}
    {dropping && (
      <Sheet title="Yollar ayrılsın mı?" onClose={() => setDropId(null)}>
        <div className="drop-sheet">
          <div className="card-ident"><SectorIcon sector={catalogEntry(dropping.id)!.sector} size={40} /><div><strong>{catalogEntry(dropping.id)!.name}</strong><small>{dropping.payrolls} bordro · {tl(clientFee(dropping))}/ay · ♥ {dropping.loyalty}</small></div></div>
          <p>Sözleşme hemen biter: bu ay ve sonraki aylarda <strong>{tl(clientFee(dropping))}</strong> gelir gelmez, ekibin üstünden {clientWorkload(dropping)} puan iş kalkar. Geri dönüşü yok; ileride teklif olarak yeniden gelebilir.</p>
          <button type="button" className="danger-button" onClick={() => { dispatch({ type: 'DROP_CLIENT', clientId: dropping.id }); setDropId(null) }}>Evet, yolları ayır</button>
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

function riskWeeks(pf: Portfolio): number[] {
  return weekPlan(pf).filter((row) => row.risk).map((row) => row.week)
}

function OffersView({ state, pf, dispatch, back }: { state: GameState; pf: Portfolio; dispatch: Props['dispatch']; back: () => void }) {
  const capacity = capacityOf(pf)
  const workload = workloadOf(pf.clients)
  const percent = utilizationPercent(workload, capacity)
  const before = riskWeeks(pf)
  return (
    <div className="screen">
      <SubHead title="Yeni müşteri" back={back} />
      <p className="screen-note">{state.month === 3 ? 'Bu ay iki teklifi karşılaştır: aylık ücret, bordro yükü, ödeme günü ve alırsan gecikecek dosyalar.' : 'Aynı haftaya çok teslim yığma; ödeme günlerini dağıt.'}</p>
      {pf.offerIds.length === 0 && <EmptyState quip="Telefon çalmıyor, kapı açılmıyor.">Bu ay başka teklif yok. Daha büyük müşteriler için itibarını artır (Yatırım sekmesi).</EmptyState>}
      <div className="card-list">
        {pf.offerIds.map((id) => {
          const entry = catalogEntry(id)!
          const after = utilizationPercent(workload + workloadFor(entry, entry.payrolls), capacity)
          const full = pf.clients.length >= MAX_CLIENTS[pf.level]
          const newRisk = riskWeeks({ ...pf, clients: [...pf.clients, newClient(entry)] }).filter((week) => !before.includes(week))
          const preview = state.month === 3 ? weekPlan({ ...pf, clients: [...pf.clients, newClient(entry)] })[0] : undefined
          const threatened = preview?.deliveries.filter((item) => item.late).map((item) => catalogEntry(item.clientId)?.name ?? item.clientId) ?? []
          return (
            <div key={id} className="offer-card kartvizit">
              <div className="card-ident"><SectorIcon sector={entry.sector} size={40} /><div><strong>{entry.name}</strong><small>{entry.sector}</small></div></div>
              <ul className="kv-info"><li>{tl(feeFor(entry, entry.payrolls))}/ay</li><li>{entry.payrolls} bordro</li><li>ödeme {entry.deadline}. hafta</li></ul>
              {preview && <small className="offer-forecast">Bu teklifi alırsan bu hafta: {threatened.length ? `gecikme riski ${threatened.join(', ')}` : 'haftalık planda yeni gecikme görünmüyor'}.</small>}
              <div className="client-actions">
                <small className={`impact impact-${loadBand(after)}`}>Doluluk %{percent} → %{after}{newRisk.length > 0 ? ` · ${newRisk[0]}. hafta sıkışır` : ''}</small>
                <button type="button" className="chip chip-solid" disabled={full} onClick={() => dispatch({ type: 'ACCEPT_OFFER', offerId: id })}>{full ? 'Liste dolu' : 'Kabul et'}</button>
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
