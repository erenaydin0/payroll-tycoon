import { useState } from 'react'
import { countText, signedTl } from '../format'
import type { GameAction, GameState } from '../game'
import type { AwaySummary } from '../game/summary'
import { awayBonus } from '../game/summary'
import { catalogEntry } from '../portfolio'
import { ads } from '../platform'
import Dialog from './Dialog'

const AD_PLACEMENT = 'away-bonus'
const SHOWN_DECISIONS = 8

const names = (ids: readonly string[]) => ids.map((id) => catalogEntry(id)?.name ?? id).join(', ')
const utcOffset = () => -new Date().getTimezoneOffset()

/** What happened while the player was away; shown on return until acknowledged. */
export default function AwaySummaryDialog({ state, summary, now, dispatch }: { state: GameState; summary: AwaySummary; now: () => number; dispatch: (action: GameAction) => void }) {
  const [watching, setWatching] = useState(false)
  const bonus = awayBonus(summary, state.portfolio?.history.at(-1)?.net ?? 0)
  // The 2× offer needs a rewarded ad; without an ad provider the button does not appear at all.
  const canDouble = bonus > 0 && ads.isAvailable(AD_PLACEMENT)
  const decisions = summary.decisions.slice(-SHOWN_DECISIONS).reverse()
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
        <dl className="scene-facts">
          <div><dt>Kapanan ay</dt><dd>{countText(summary.months)}</dd></div>
          <div><dt>Net sonuç</dt><dd>{signedTl(summary.net)}</dd></div>
          <div><dt>Teslim edilen bordro</dt><dd>{countText(summary.delivered)}{summary.late > 0 ? ` (${countText(summary.late)} gecikmeli)` : ''}</dd></div>
          {summary.gained.length > 0 && <div><dt>Yeni müşteri</dt><dd>{names(summary.gained)}</dd></div>}
          {summary.lost.length > 0 && <div><dt>Ayrılan müşteri</dt><dd>{names(summary.lost)}</dd></div>}
        </dl>
        {decisions.length > 0 && <>
          <h3 className="section-label">OFİSİN KENDİ KARARLARI</h3>
          <ul className="away-decisions">
            {decisions.map((d, i) => <li key={`${d.month}-${d.week}-${i}`}><small>{d.month}. ay {d.week}. hafta</small> {d.text}</li>)}
          </ul>
        </>}
        {summary.bonus && <p className="screen-note">2× ödülü kasaya eklendi.</p>}
        {canDouble && !summary.bonus && <button type="button" className="secondary-button" disabled={watching} onClick={() => { void double() }}>Reklam izle, {signedTl(bonus)} daha kazan</button>}
        <button type="button" data-autofocus className="primary-button" onClick={() => dispatch({ type: 'ACK_AWAY_SUMMARY' })}>Ofise dön</button>
      </div>
    </Dialog>
  )
}
