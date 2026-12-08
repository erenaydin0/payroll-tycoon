import { useState } from 'react'
import type { AccountDispatch } from '../../account/accountReducer'
import type { Wallet } from '../../account/wallet'
import { SheetNote } from '../../app/SheetNote'
import { tl } from '../../format'
import type { GameState } from '../../game'
import Sheet from '../../Sheet'
import { tenderReportView, tenderView } from '../../sales/view'
import { Stepper, Switch } from '../OrderControls'
import { useSales } from './useSales'
import './sales.css'

const SENT = ['TENDER_WON', 'TENDER_LOST']

type Props = { state: GameState; id: string; sent: boolean; wallet: Wallet; dispatch: AccountDispatch; onClose: () => void }

/**
 * A sealed-envelope tender: the price, the delivery guarantee and up to two extra services, with our score live (the
 * rivals' envelopes stay sealed until they are opened). After the envelope is sent the sheet shows the report: who won,
 * by how much and why. `sent` opens it on the report (the default envelope was sent from the funnel).
 */
export default function TenderSheet({ state, id, sent, wallet, dispatch, onClose }: Props) {
  const view = tenderView(state, id)
  const [bid, setBid] = useState(() => view?.defaultBid ?? { price: 95, guarantee: false, extras: 0 })
  const [done, setDone] = useState(sent)
  const { note, run } = useSales(state, wallet, dispatch)
  const report = tenderReportView(state)
  if (done || !view) {
    return (
      <Sheet title="İhale sonucu" onClose={onClose} footer={<button type="button" className="chip chip-solid sl-big" onClick={onClose}>Tamam</button>}>
        {report
          ? <section className={`sl-result is-${report.won ? 'deal' : 'walked'}`} aria-label="İhale raporu">
            <h3>{report.won ? `${report.name} ihalesini kazandın` : `${report.name} ihalesi kaybedildi`}</h3>
            <ul>{report.lines.map((line) => <li key={line}>{line}</li>)}</ul>
          </section>
          : <p className="screen-note">Bu ihale artık açık değil.</p>}
        <SheetNote note={note} />
      </Sheet>
    )
  }
  const score = view.score(bid)
  const index = view.prices.findIndex((p) => p.price === bid.price)
  const price = view.prices[index]
  const set = (change: Partial<typeof bid>) => setBid({ ...bid, ...change })
  const send = () => { if (run({ type: 'SUBMIT_TENDER', id, ...bid }, { quiet: true, done: SENT })) setDone(true) }
  return (
    <Sheet title={`İhale: ${view.name}`} onClose={onClose} footer={<button type="button" className="chip chip-solid sl-big" onClick={send}>Zarfı ver · %{score.percent}</button>}>
      <div className="sl-tender">
        <p className="screen-note">Kapalı zarf: 2–4 rakip de teklif verir, en yüksek puan kazanır. Puanın fiyattan, itibardan, belgelerden ve teslim garantisinden gelir.</p>
        <div className="sl-field">
          <span>Fiyat</span>
          <Stepper label="Fiyat" value={index} min={0} max={view.prices.length - 1} step={1} text={`%${price.price} · ${price.text}`} disabled={false} onChange={(i) => set({ price: view.prices[i].price })} />
        </div>
        <div className="sl-field sl-switch-row">
          <div><strong>Teslim garantisi</strong><small>Puan kazandırır; ücretten %{view.costs.guarantee} düşer.</small></div>
          <Switch on={bid.guarantee} label="Teslim garantisi" onChange={(guarantee) => set({ guarantee })} />
        </div>
        <div className="sl-field">
          <span>Ek hizmet (izin takibi, raporlama)</span>
          <Stepper label="Ek hizmet" value={bid.extras} min={0} max={view.extrasMax} step={1} text={bid.extras === 0 ? 'Yok' : `${bid.extras} ek hizmet · ücretten −%${bid.extras * view.costs.extra}`} disabled={false} onChange={(extras) => set({ extras })} />
        </div>
        <section className="sl-score" aria-label="Puanın">
          <div className="sl-score-total"><span>Puanın</span><b>{score.total}</b></div>
          <ul>{score.parts.map((p) => <li key={p.label}><span>{p.label}</span><b>{p.points}</b></li>)}</ul>
          <p>Zarf fiyatı liste fiyatının %{bid.price}'i; paket sonrası %{score.percent}. Kazanırsan aylık ücret <b>{tl(score.fee)}</b>.</p>
        </section>
      </div>
      <SheetNote note={note} />
    </Sheet>
  )
}
