import { useState } from 'react'
import type { AccountDispatch } from '../../account/accountReducer'
import type { Wallet } from '../../account/wallet'
import { SheetNote } from '../../app/SheetNote'
import EmptyState from '../../EmptyState'
import { canDecide, type GameState } from '../../game'
import { DEFAULT_BID } from '../../portfolio/sales'
import { clientTalks, fairView, funnelView, salesTeamView, tableView } from '../../sales/view'
import { KaseButton } from '../team/parts'
import SubHead from '../SubHead'
import FairSheet from './FairSheet'
import LeadCard from './LeadCard'
import SalesTeamSheet from './SalesTeamSheet'
import TenderSheet from './TenderSheet'
import { useSales } from './useSales'
import './sales.css'

type Props = { state: GameState; wallet: Wallet; dispatch: AccountDispatch; onTable: () => void; onKase: () => void; back: () => void }

/**
 * "Yeni müşteri": the funnel (Fırsat, Toplantı, Pazarlık, İmza). Every opportunity can be signed with one tap (quick
 * accept, the average result); the table, the sealed envelope, the fair stand and the sales team are optional paths.
 */
export default function SalesFunnel({ state, wallet, dispatch, onTable, onKase, back }: Props) {
  const pf = state.portfolio!
  const view = funnelView(state)!
  const { note, buy, run } = useSales(state, wallet, dispatch)
  const [tender, setTender] = useState<{ id: string; sent: boolean } | null>(null)
  const [fair, setFair] = useState(false)
  const [team, setTeam] = useState(false)
  const open = canDecide(state)
  const seated = tableView(state)
  const stand = fairView(state)
  const crew = salesTeamView(state)
  const talks = clientTalks(state)
  const meeting = view.leads.filter((l) => l.prep && !l.atTable)
  const fresh = view.leads.filter((l) => !l.prep && !l.atTable)
  const table = view.leads.filter((l) => l.atTable)

  const sit = (id: string) => { if (run({ type: 'OPEN_TABLE', id })) onTable() }
  const handlers = {
    onQuick: (id: string) => { run({ type: 'ACCEPT_OFFER', offerId: id }, { quiet: true }) },
    onTable: (id: string) => { if (seated?.id === id) onTable(); else sit(id) },
    onDefaultBid: (id: string) => { if (run({ type: 'SUBMIT_TENDER', id, ...DEFAULT_BID }, { quiet: true, done: ['TENDER_WON', 'TENDER_LOST'] })) setTender({ id, sent: true }) },
    onEnvelope: (id: string) => setTender({ id, sent: false }),
    onDecline: (id: string) => { run({ type: 'DECLINE_LEAD', id }, { quiet: true }) },
    onPrep: (id: string) => { buy({ type: 'PREP_FILE', id }) },
    onKase,
  }
  const card = (row: (typeof view.leads)[number]) => (
    <LeadCard key={row.id} pf={pf} state={state} row={row} open={open} balance={wallet.balance} prepKase={view.prepKase} handlers={handlers} />
  )
  const group = (title: string, rows: typeof view.leads, hint?: string) => rows.length > 0 && (
    <section className="sl-group" aria-label={title}>
      <h3 className="section-label">{title.toUpperCase()} · {rows.length}</h3>
      {hint && <p className="screen-note">{hint}</p>}
      <div className="card-list">{rows.map(card)}</div>
    </section>
  )
  return (
    <div className="screen sl-funnel">
      <SubHead title="Yeni müşteri" back={back} />
      <ol className="sl-stages" aria-label="Satış hunisi">
        {view.stages.map((stage) => <li key={stage.id}><b>{stage.count}</b><span>{stage.label}</span></li>)}
      </ol>
      <SheetNote note={note} />
      {!open && <p className="screen-note">Fırsatlar hafta içinde değerlendirilir.</p>}
      {seated && (
        <div className="sl-seated" role="group" aria-label="Masadaki görüşme">
          <span><b>{seated.name}</b> masada · {seated.roundsLeft} tur kaldı</span>
          <button type="button" className="chip chip-solid" onClick={onTable}>Masaya dön</button>
        </div>
      )}
      {(stand && !stand.played) && <button type="button" className="row-button sl-row" onClick={() => setFair(true)}>{stand.label}: stant kur <span className="tag">Kartvizit toplama</span></button>}
      {stand?.played && <p className="screen-note">{stand.label} standı bu ay kuruldu.</p>}
      {talks.length > 0 && <p className="screen-note sl-talks">{talks.length === 1 ? `${talks[0].name} (${talks[0].kindLabel.toLowerCase()})` : `${talks.length} müşteri`} ile masada pazarlık yapabilirsin: Ocak zam görüşmesi ya da sözleşme yenileme ekranından aç.</p>}
      {crew && crew.available
        ? <button type="button" className="row-button sl-row" onClick={() => setTeam(true)}>Satış ekibi <span className="tag">{crew.used}/{crew.seats} koltuk · +{crew.leadsPerMonth} fırsat/ay</span></button>
        : crew && pf.level >= 3 && <p className="screen-note">{crew.reason}</p>}
      {pf.week > 1 && view.leads.length > 0 && <p className="screen-note">Ay ortasında kabul edilen müşterinin işi bu hafta başlar; ödeme günü geçmiş teklifler gelecek aya kalır.</p>}
      {view.leads.length === 0 && <EmptyState quip="Telefon çalmıyor, kapı açılmıyor.">Bu ay başka teklif yok. Daha büyük müşteriler için itibarını artır (Yatırım sekmesi) ya da yeni fırsat ara.</EmptyState>}
      {group('Pazarlıkta', table)}
      {group('Toplantı', meeting, 'Hazırlık dosyası alınmış fırsatlar: kişilik ve bütçe aralığı belli.')}
      {group('Fırsat', fresh, fresh.some((l) => l.kind !== 'tender') ? `Dosya hazırla (${view.prepKase} Kaşe): masaya oturmadan müşterinin kişiliğini ve bütçe aralığını gösterir.` : undefined)}
      <div className="sl-find">
        <div><strong>Yeni fırsat ara</strong><small>{view.search.available ? 'Ayda bir kez; Kaşe ile bir firma bulunur.' : view.search.reason}</small></div>
        <KaseButton price={view.search.kase} balance={wallet.balance} label="Ara" solid={false} closed={!view.search.available || !open} onBuy={() => { buy({ type: 'FIND_LEAD' }) }} onKase={onKase} />
      </div>
      {view.lapsed.length > 0 && (
        <section className="sl-group" aria-label="Kaçan fırsatlar">
          <h3 className="section-label">KAÇAN FIRSATLAR</h3>
          <ul className="sl-lapsed">
            {view.lapsed.map((item) => (
              <li key={item.id}>
                <span><b>{item.name}</b><small>{item.walked ? 'Masadan kalktı' : 'Süresi doldu'}</small></span>
                {item.recallable && <KaseButton price={item.kase} balance={wallet.balance} label="Elif aratsın" solid={false} closed={!open} onBuy={() => { buy({ type: 'RECALL_LEAD', id: item.id }) }} onKase={onKase} />}
              </li>
            ))}
          </ul>
        </section>
      )}
      {tender && <TenderSheet state={state} id={tender.id} sent={tender.sent} dispatch={dispatch} wallet={wallet} onClose={() => setTender(null)} />}
      {fair && <FairSheet state={state} dispatch={dispatch} onClose={() => setFair(false)} />}
      {team && <SalesTeamSheet state={state} wallet={wallet} dispatch={dispatch} onClose={() => setTeam(false)} />}
    </div>
  )
}
