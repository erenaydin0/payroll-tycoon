import { useState } from 'react'
import { countText, signedTl, tl } from '../format'
import type { GameAction, GameState } from '../game'
import type { AwaySummary } from '../game/summary'
import { awayBonusOffer, limitHours } from '../game/timeView'
import { catalogEntry } from '../portfolio'
import { ads } from '../platform'
import Dialog from './Dialog'
import './away.css'

const AD_PLACEMENT = 'away-bonus'
const SHOWN_DECISIONS = 8

const names = (ids: readonly string[]) => ids.map((id) => catalogEntry(id)?.name ?? id).join(', ')
const utcOffset = () => -new Date().getTimezoneOffset()
const clockText = (at: number) => new Date(at).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

type Props = {
  state: GameState
  summary: AwaySummary
  now: () => number
  /** When the office closed during the absence (epoch ms), if it did. */
  closedAt: number | null
  dispatch: (action: GameAction) => void
  /** Opens the standing-orders screen on top of this one. */
  onOrders: () => void
}

/**
 * What happened while the player was away, shown on return until acknowledged: the net profit first, then months,
 * deliveries, clients and the decisions the office took by its own orders. The "2×" offer plays a rewarded ad and
 * only a `rewarded` result pays; it is absent when the core offers nothing (a loss, used today, the cap), when no ad
 * can be shown and in the garage, which runs no ads.
 */
export default function AwaySummaryDialog({ state, summary, now, closedAt, dispatch, onOrders }: Props) {
  const [watching, setWatching] = useState(false)
  const bonus = awayBonusOffer(state, now(), utcOffset())
  const canDouble = bonus > 0 && ads.isAvailable(AD_PLACEMENT)
  const decisions = summary.decisions.slice(-SHOWN_DECISIONS).reverse()
  const hidden = summary.decisions.length - decisions.length
  const double = async () => {
    setWatching(true)
    const result = await ads.show(AD_PLACEMENT)
    setWatching(false)
    if (result === 'rewarded') dispatch({ type: 'CLAIM_AWAY_BONUS', now: now(), utcOffset: utcOffset() })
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
        {decisions.length > 0 && <>
          <h3 className="section-label">OFİSİN KENDİ KARARLARI</h3>
          <ul className="away-decisions">
            {decisions.map((d, i) => <li key={`${d.month}-${d.week}-${i}`}><small>{d.month}. ay {d.week}. hafta</small> {d.text}</li>)}
          </ul>
          {hidden > 0 && <p className="screen-note">{countText(hidden)} karar daha Gelişmeler’de.</p>}
        </>}
        <button type="button" className="link-button away-orders" onClick={onOrders}>Talimatları düzenle</button>
        {summary.bonus && <p className="screen-note">2× ödülü kasaya eklendi.</p>}
        {canDouble && !summary.bonus && <button type="button" className="secondary-button" disabled={watching} onClick={() => { void double() }}>2× al (reklam) · + {tl(bonus)}</button>}
        <button type="button" data-autofocus className="primary-button" onClick={() => dispatch({ type: 'ACK_AWAY_SUMMARY' })}>Ofise dön</button>
      </div>
    </Dialog>
  )
}
