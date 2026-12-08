import { useState } from 'react'
import { countText, tl } from '../format'
import type { GameAction } from '../game'
import { SHOWN_REASONS, bandEffectText, nextBandText, overdraftView, pointsText, ratePercent, scoreBar } from '../game/creditView'
import type { CreditStatus } from '../portfolio/credit'
import { SCORE_MAX } from '../portfolio/creditRules'
import { Switch } from './OrderControls'
import './credit.css'

/** The credit score: the number and its band, the 0–1.900 bar with the five bands, what the next band gives and why the score moved. */
export function ScoreCard({ status }: { status: CreditStatus }) {
  const [all, setAll] = useState(false)
  const { score } = status
  const bar = scoreBar(status)
  const reasons = all ? score.reasons : score.reasons.slice(0, SHOWN_REASONS)
  return (
    <section className="cr-card" aria-label="Kredi notu">
      <div className="cr-score-head">
        <strong className="cr-score">{countText(score.value)}</strong>
        <span className="cr-score-max">/ {countText(SCORE_MAX)}</span>
        <span className="cr-band"><i className={`cr-dot is-${score.band.id}`} aria-hidden="true" />{score.band.label}</span>
      </div>
      <div className="cr-bar" role="img" aria-label={`Kredi notu ${countText(score.value)}, ${score.band.label} bandı`}>
        {bar.segments.map((seg) => <span key={seg.id} className={`cr-seg is-${seg.id}${seg.current ? ' is-current' : ''}`} style={{ width: `${seg.percent}%` }} />)}
        <i className="cr-marker" style={{ left: `${bar.marker}%` }} />
      </div>
      <p className="cr-next"><b>{score.band.label}:</b> {bandEffectText(score.band.id)}.</p>
      <p className="cr-note">{nextBandText(status)}</p>
      <details className="cr-details">
        <summary>Bantlar ve etkileri</summary>
        <ul className="cr-bands">
        {bar.segments.map((seg) => (
          <li key={seg.id} className={seg.current ? 'is-current' : ''}>
            <span><i className={`cr-dot is-${seg.id}`} aria-hidden="true" /><b>{seg.label}</b> {countText(seg.from)}–{countText(seg.to)}</span>
            <small>{bandEffectText(seg.id)}</small>
          </li>
        ))}
        </ul>
      </details>
      <h4 className="cr-sub">Son kapanışta not neden değişti</h4>
      {reasons.length === 0
        ? <p className="cr-note">Henüz kapanış yok ya da not değişmedi.</p>
        : <ul className="cr-reasons">{reasons.map((r) => <li key={r.text}><span>{r.text}</span><b className={r.points < 0 ? 'is-neg' : 'is-pos'}>{pointsText(r.points)}</b></li>)}</ul>}
      {score.reasons.length > SHOWN_REASONS && <button type="button" className="link-button cr-more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Daha az göster' : `Tümünü gör (${countText(score.reasons.length - SHOWN_REASONS)} neden daha)`}</button>}
    </section>
  )
}

/** The overdraft (KMH): state, limit and use, the rate and next month's interest; the order's switch and, when it is off, what that costs. */
export function OverdraftCard({ status, dispatch }: { status: CreditStatus; dispatch: (action: GameAction) => void }) {
  const { overdraft } = status
  const view = overdraftView(status)
  return (
    <section className={`cr-card${overdraft.on ? '' : ' is-off'}`} aria-label="Esnek hesap">
      <div className="cr-row-head">
        <div><strong>Esnek hesap (KMH)</strong><small>{overdraft.on ? 'Açık: kasa eksiye düşünce devreye girer' : 'Kapalı'}</small></div>
        <Switch on={overdraft.on} label="KMH kullan" onChange={(kmh) => dispatch({ type: 'SET_ORDERS', orders: { kmh } })} />
      </div>
      <dl className="cr-facts">
        <div><dt>Limit</dt><dd>{overdraft.on ? tl(overdraft.limit) : 'Kapalı'}</dd></div>
        <div><dt>Kullanılan</dt><dd>{tl(view.used)}{overdraft.on && overdraft.limit > 0 ? ` (%${view.usedPercent})` : ''}</dd></div>
        <div><dt>Faiz (yıllık)</dt><dd>{ratePercent(overdraft.rate)}</dd></div>
        <div><dt>Gelecek ay faizi</dt><dd>{tl(view.nextInterest)}</dd></div>
      </dl>
      {overdraft.on && overdraft.limit > 0 && (
        <span className="cr-use" role="progressbar" aria-label="Esnek hesap kullanımı" aria-valuemin={0} aria-valuemax={100} aria-valuenow={view.usedPercent} aria-valuetext={`%${view.usedPercent}`}>
          <span className={view.usedPercent > 80 ? 'is-hot' : view.usedPercent > 50 ? 'is-warm' : ''} style={{ width: `${view.usedPercent}%` }} />
        </span>
      )}
      {view.offText && <p className="cr-warning" role="note">{view.offText}</p>}
    </section>
  )
}

/** The central bank's rate, last year's and the January decision when there is one. */
export function PolicyCard({ status }: { status: CreditStatus }) {
  const { policy } = status
  return (
    <section className="cr-card" aria-label="Politika faizi">
      <dl className="cr-facts">
        <div><dt>Politika faizi</dt><dd>{ratePercent(policy.rate * 100)}</dd></div>
        <div><dt>Geçen yıl</dt><dd>{ratePercent(policy.previous * 100)}</dd></div>
      </dl>
      <p className="cr-note">{policy.news ?? 'Merkez Bankası her Ocak politika faizini açıklar; yeni kredilerin ve değişken faizli kredilerin faizi buna bağlıdır.'}</p>
    </section>
  )
}
