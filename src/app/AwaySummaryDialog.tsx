import { useState } from 'react'
import { peopleLines } from '../portfolio/peopleNews'
import { adPlacementRow, adRowNote, adRowShown } from '../account/adsView'
import type { Wallet } from '../account/wallet'
import { countText, signedTl, tl } from '../format'
import type { GameState } from '../game'
import type { AccountDispatch } from '../account/accountReducer'
import type { AwaySummary } from '../game/summary'
import { awayBonusOffer, limitHours } from '../game/timeView'
import { catalogEntry } from '../portfolio'
import { adsEnabled, ads } from '../platform'
import Dialog from './Dialog'
import { SheetNote, useNote } from './SheetNote'
import { adNote, useAdWatcher } from './useAdWatcher'
import './away.css'

const AD_PLACEMENT = 'away-bonus' as const
const SHOWN_DECISIONS = 5
const SHOWN_NAMES = 3

/** At most three names, then the count of the rest ("A, B, C ve 7 müşteri daha"). */
const names = (ids: readonly string[]) => {
  const all = ids.map((id) => catalogEntry(id)?.name ?? id)
  return all.length <= SHOWN_NAMES ? all.join(', ') : `${all.slice(0, SHOWN_NAMES).join(', ')} ve ${all.length - SHOWN_NAMES} müşteri daha`
}
const utcOffset = () => -new Date().getTimezoneOffset()
const clockText = (at: number) => new Date(at).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

type Props = {
  state: GameState
  wallet: Wallet
  summary: AwaySummary
  now: () => number
  /** When the office closed during the absence (epoch ms), if it did. */
  closedAt: number | null
  dispatch: AccountDispatch
  /** Opens the standing-orders screen on top of this one. */
  onOrders: () => void
}

/**
 * What happened while the player was away, shown on return until acknowledged: the net profit first, then months,
 * deliveries, clients and the decisions the office took by its own orders. The "2×" offer plays a rewarded ad and
 * only a `rewarded` result pays; it is absent when the core offers nothing (a loss, used today, the cap), when no ad
 * can be shown and in the garage, which runs no ads.
 */
export default function AwaySummaryDialog({ state, wallet, summary, now, closedAt, dispatch, onOrders }: Props) {
  const [all, setAll] = useState(false)
  const bonus = awayBonusOffer(state, now(), utcOffset())
  const row = adPlacementRow(AD_PLACEMENT, { game: state, wallet, now: now(), utcOffset: utcOffset(), isAdReady: ads.isAvailable })
  const canDouble = bonus > 0 && !summary.bonus && adRowShown(row, adsEnabled())
  const { watch, watching } = useAdWatcher(dispatch, state, wallet, now)
  const [note, show] = useNote()
  const people = state.portfolio ? peopleLines(state.portfolio, state.month) : []
  const newest = [...summary.decisions].reverse()
  const decisions = all ? newest : newest.slice(0, SHOWN_DECISIONS)
  const hidden = newest.length - SHOWN_DECISIONS
  const double = async () => {
    const outcome = await watch(AD_PLACEMENT)
    show(outcome.status === 'rewarded' ? null : adNote(outcome, ''))
  }
  return (
    <Dialog className="sheet event-sheet away-summary" role="dialog" label="Sen yokken" backdropClass="sheet-backdrop event-backdrop">
      <div className="event-head"><span className="eyebrow">{summary.fromMonth}. AY → {state.month}. AY</span><h2>Sen yokken ofis çalıştı</h2></div>
      <div className="sheet-body">
        <div className={`away-hero ${summary.net >= 0 ? 'is-pos' : 'is-neg'}`}>
          <span>{summary.net >= 0 ? 'Yokluğunda kazandığın net kâr' : 'Yokluğundaki net sonuç'}</span>
          <strong className="num">{summary.net >= 0 ? `+ ${tl(summary.net)}` : signedTl(summary.net)}</strong>
        </div>
        {closedAt !== null && <p className="away-closed" role="note">Ofis {limitHours(!!state.vip)} saat sonra kapandı ({clockText(closedAt)}); sen dönünce yeniden açıldı. Kapalı geçen süre sayılmadı.</p>}
        <dl className="scene-facts">
          <div><dt>Kapanan ay</dt><dd>{countText(summary.months)}</dd></div>
          <div><dt>Teslim edilen bordro</dt><dd>{countText(summary.delivered)}{summary.late > 0 ? ` (${countText(summary.late)} gecikmeli)` : ''}</dd></div>
          <div><dt>Kazanılan müşteri</dt><dd>{summary.gained.length > 0 ? names(summary.gained) : 'Yok'}</dd></div>
          <div><dt>Kaybedilen müşteri</dt><dd>{summary.lost.length > 0 ? names(summary.lost) : 'Yok'}</dd></div>
        </dl>
        {summary.credit && <>
          <h3 className="section-label">KREDİ</h3>
          <dl className="scene-facts">
            <div><dt>Faiz ve gecikme bedeli</dt><dd>{tl(summary.credit.interest)}</dd></div>
            {summary.credit.overdraft > 0 && <div><dt>Esnek hesapla kapanan ay</dt><dd>{countText(summary.credit.overdraft)}</dd></div>}
            {summary.credit.paid > 0 && <div><dt>Ödenen taksit</dt><dd>{countText(summary.credit.paid)}</dd></div>}
            {summary.credit.missed > 0 && <div><dt>Ödenemeyen taksit</dt><dd>{countText(summary.credit.missed)}</dd></div>}
          </dl>
        </>}
        {people.length > 0 && <>
          <h3 className="section-label">EKİPTE NELER OLDU</h3>
          <ul className="away-decisions">{people.map((line) => <li key={line}>{line}</li>)}</ul>
        </>}
        {decisions.length > 0 && <>
          <h3 className="section-label">OFİSİN KENDİ KARARLARI</h3>
          <ul className="away-decisions">
            {decisions.map((d, i) => <li key={`${d.month}-${d.week}-${i}`}><small>{d.month}. ay {d.week}. hafta</small> {d.text}</li>)}
          </ul>
          {hidden > 0 && <button type="button" className="link-button away-more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Daha az göster' : `Tümünü gör (${countText(hidden)} karar daha)`}</button>}
        </>}
        <button type="button" className="link-button away-orders" onClick={onOrders}>Talimatları düzenle</button>
        <div className="away-actions">
          {summary.bonus && <p className="screen-note">2× ödülü kasaya eklendi.</p>}
          {canDouble && <>
            <button type="button" className="secondary-button" disabled={!row.available || watching} onClick={() => { void double() }}>2× al ({row.vipSkip ? 'reklamsız' : 'reklam'}) · + {tl(bonus)}</button>
            <small className="away-ad-note">{adRowNote(row)}</small>
          </>}
          <SheetNote note={note} />
          <button type="button" data-autofocus className="primary-button" onClick={() => dispatch({ type: 'ACK_AWAY_SUMMARY' })}>Ofise dön</button>
        </div>
      </div>
    </Dialog>
  )
}
