import { useState } from 'react'
import type { GameAction, GameState } from '../game'
import { tl } from '../format'
import { PlusIcon } from '../icons'
import SubHead from './SubHead'
import ConfirmChip from '../ConfirmChip'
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
import './lists.css'

type Props = { state: GameState; dispatch: (action: GameAction) => void; openOffers?: boolean; onPickStarter?: () => void }
type View = 'main' | 'offers'

export default function ClientsScreen({ state, dispatch, openOffers = false, onPickStarter }: Props) {
  const pf = state.portfolio
  const [view, setView] = useState<View>(openOffers ? 'offers' : 'main')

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
  // The client whose pay day is closest and who still has the most work left, when the weekly plan is already tight.
  const tight = state.phase === 'week' ? weekPlan(pf).find((row) => row.risk) : undefined
  const suggestion = tight && pf.priorityId === null
    ? pf.clients.filter((c) => !c.settled && !c.late && catalogEntry(c.id)!.deadline === tight.week).sort((a, b) => b.remaining - a.remaining)[0]
    : undefined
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
      {suggestion && (
        <button type="button" className="home-hint hint-warn" onClick={() => dispatch({ type: 'SET_PRIORITY', clientId: suggestion.id })}>
          <span>Öneri: {catalogEntry(suggestion.id)!.name} gecikebilir</span><b>Öncelik ver ›</b>
        </button>
      )}
      {pf.clients.length > 0 && state.phase === 'week' && (
        <div className="screen-note">{pf.priorityId ? `Bu ay öncelik: ${catalogEntry(pf.priorityId)?.name}.` : 'Bir müşteriye “Öncelik ata” dersen her haftanın ilk kapasitesi ona ayrılır.'} {plannedDone.length ? `Plana göre biter: ${plannedDone.join(', ')}.` : ''}{plannedLate.length ? ` Gecikme riski: ${plannedLate.join(', ')}.` : ''} <HelpButton title="Öncelik"><p>Haftalık kapasite önce seçtiğin müşteriye, sonra ödeme günü en yakın olana dağıtılır. Planda adı geçen gecikme riski seçilen sırayla tahmin edilir.</p><p>Öncelik ay boyunca sürer; ay bitince sıfırlanır.</p></HelpButton></div>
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
          const isPriority = pf.priorityId === client.id
          return (
            <div key={client.id} className={`client-card${isPriority ? ' is-priority' : ''}`}>
              <div className="client-top">
                <div className="card-ident"><SectorIcon sector={entry.sector} size={40} /><div>
                  <strong>{entry.name}{isPriority && <span className="star-badge" aria-label="Öncelikli">★</span>}{storyOpen(pf, client.id) && <span className="story-mark" title="Bu müşteriyle devam eden bir hikâye var">hikâye</span>}</strong>
                  <div className="client-facts">
                    <span>{client.payrolls} bordro · {tl(clientFee(client))}/ay{client.raise > 0 ? ` (+%${client.raise})` : ''}</span>
                    <span className={`loyalty loyalty-${loyaltyBand(client.loyalty)}`} aria-label={`Memnuniyet ${client.loyalty}`}>Memnuniyet <i><b style={{ width: `${client.loyalty}%` }} /></i> {client.loyalty}</span>
                  </div>
                </div></div>
                {client.settled ? <span className="tag tag-ok">Teslim edildi</span> : client.late ? <span className="tag tag-warn">Gecikti</span> : client.lateStreak > 0 ? <span className="tag tag-warn">Geçen ay gecikti</span> : null}
              </div>
              <div className="client-actions">
                {client.settled ? <small className="client-progress">Tahsil edildi {tl(client.paid)}</small> : (
                  <div className="client-progress">
                    <div className="bar bar-small" role="progressbar" aria-label={`${entry.name} ilerleme`} aria-valuemin={0} aria-valuemax={workload} aria-valuenow={done}><span style={{ width: `${(done / workload) * 100}%` }} /></div>
                    <small>{done}/{workload}</small>
                  </div>
                )}
                <div>
                  {!client.settled && state.phase === 'week' && <button type="button" className="chip chip-small" aria-pressed={isPriority} onClick={() => dispatch({ type: 'SET_PRIORITY', clientId: isPriority ? null : client.id })}>{isPriority ? '★ Öncelikli' : '☆ Öncelik'}</button>}
                  {firstWeek && <ConfirmChip label="Bitir" className="chip chip-quiet chip-small" onConfirm={() => dispatch({ type: 'DROP_CLIENT', clientId: client.id })} />}
                </div>
              </div>
            </div>
          )
          })}
        </div>
      </section>
    ))}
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
      <p className="screen-note">{state.month === 3 ? 'Bu ay iki teklifi karşılaştır: aylık ücret, bordro yükü, ödeme günü ve öncelik verilirse gecikecek dosyalar.' : 'Aynı haftaya çok teslim yığma; ödeme günlerini dağıt.'}</p>
      {pf.offerIds.length === 0 && <EmptyState quip="Telefon çalmıyor, kapı açılmıyor.">Bu ay başka teklif yok. Daha büyük müşteriler için itibarını artır (Yatırım sekmesi).</EmptyState>}
      <div className="card-list">
        {pf.offerIds.map((id) => {
          const entry = catalogEntry(id)!
          const after = utilizationPercent(workload + workloadFor(entry, entry.payrolls), capacity)
          const full = pf.clients.length >= MAX_CLIENTS[pf.level]
          const newRisk = riskWeeks({ ...pf, clients: [...pf.clients, newClient(entry)] }).filter((week) => !before.includes(week))
          const preview = state.month === 3 ? weekPlan({ ...pf, clients: [...pf.clients, newClient(entry)] }, id)[0] : undefined
          const threatened = preview?.deliveries.filter((item) => item.late).map((item) => catalogEntry(item.clientId)?.name ?? item.clientId) ?? []
          return (
            <div key={id} className="offer-card kartvizit">
              <div className="card-ident"><SectorIcon sector={entry.sector} size={40} /><div><strong>{entry.name}</strong><small>{entry.sector}</small></div></div>
              <ul className="kv-info"><li>{tl(feeFor(entry, entry.payrolls))}/ay</li><li>{entry.payrolls} bordro</li><li>ödeme {entry.deadline}. hafta</li></ul>
              {preview && <small className="offer-forecast">Bu teklife öncelik verirsen: {threatened.length ? `gecikme riski ${threatened.join(', ')}` : 'haftalık planda yeni gecikme görünmüyor'}.</small>}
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

