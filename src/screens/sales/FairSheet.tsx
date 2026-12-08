import { useEffect, useRef, useState } from 'react'
import type { AccountDispatch } from '../../account/accountReducer'
import { gameReducer, type GameState } from '../../game'
import { tl } from '../../format'
import Sheet from '../../Sheet'
import { fairView } from '../../sales/view'
import './sales.css'

/** How long each visitor stands in front of the stand. */
export const VISITOR_MS = 1400
const INITIALS = { hr: 'İK', boss: 'P', student: 'Ö', spy: 'C', pen: 'K' } as const

type Props = { state: GameState; dispatch: AccountDispatch; onClose: () => void }

/**
 * The fair stand: pick the size, then the visitors pass one by one and the player taps "Kartvizit ver" for the right
 * ones (HR managers and bosses, not students, pen hunters or the rival's spy). The tapped visitor numbers go to
 * `FAIR_STAND.taps`; three business cards make an opportunity. The timer only moves while the app is visible.
 */
export default function FairSheet({ state, dispatch, onClose }: Props) {
  const view = fairView(state)
  const [size, setSize] = useState(0)
  const [phase, setPhase] = useState<'choose' | 'play' | 'done'>(view?.played ? 'done' : 'choose')
  const [at, setAt] = useState(0)
  const [taps, setTaps] = useState<number[]>([])
  const [message, setMessage] = useState('')
  const sent = useRef(false)
  const visitors = view ? view.visitors(size) : []

  const finish = (given: number[]) => {
    if (sent.current || !view) return
    sent.current = true
    const action = { type: 'FAIR_STAND' as const, fairId: view.fairId, size, taps: given }
    setMessage(gameReducer(state, action).feedback?.message ?? '')
    dispatch(action)
    setPhase('done')
  }
  useEffect(() => {
    if (phase !== 'play') return
    const timer = window.setInterval(() => { if (!document.hidden) setAt((i) => i + 1) }, VISITOR_MS)
    return () => window.clearInterval(timer)
  }, [phase])
  useEffect(() => { if (phase === 'play' && at >= visitors.length) finish(taps) })

  if (!view) return <Sheet title="Fuar standı" onClose={onClose}><p className="screen-note">Bu ay fuar yok.</p></Sheet>
  const cards = Math.max(0, taps.reduce((sum, i) => sum + (visitors[i]?.cards ?? 0), 0))
  if (phase === 'done') {
    const given = taps.map((i) => visitors[i])
    return (
      <Sheet title={view.label} onClose={onClose} footer={<button type="button" className="chip chip-solid sl-big" onClick={onClose}>Tamam</button>}>
        <section className="sl-result is-deal" aria-label="Fuar sonucu">
          <h3>{message || `${view.label} standı bu ay kuruldu.`}</h3>
          {given.length > 0 && <ul>{given.map((v, i) => <li key={i}>{v.label}: {v.cards > 0 ? `+${v.cards}` : v.cards} kartvizit</li>)}</ul>}
          <p className="sl-note">Üç kartvizit bir fırsat olur (en çok {view.maxLeads}); fırsatlar Yeni müşteri listesine düşer.</p>
        </section>
      </Sheet>
    )
  }
  if (phase === 'play') {
    const current = visitors[Math.min(at, visitors.length - 1)]
    const given = taps.includes(at)
    return (
      <Sheet title={view.label} onClose={() => finish(taps)} footer={
        <button type="button" className="chip chip-solid sl-big sl-give" disabled={given || at >= visitors.length} onClick={() => setTaps([...taps, at])}>{given ? 'Verildi' : 'Kartvizit ver'}</button>
      }>
        <div className="sl-fair">
          <div className="sl-meter-head"><span>Ziyaretçi {Math.min(at + 1, visitors.length)}/{visitors.length}</span><b>Kartvizit: {cards}</b></div>
          <div className="sl-visitor" key={at} data-kind={current.kind}>
            <i aria-hidden="true">{INITIALS[current.kind]}</i>
            <strong>{current.label}</strong>
            <small>{current.text}</small>
            <span className="sl-visitor-timer" aria-hidden="true" style={{ animationDuration: `${VISITOR_MS}ms` }} />
          </div>
          <p className="sl-note">Sıradaki: {visitors[at + 1]?.label ?? 'son ziyaretçiydi'}. Yalnızca doğru kişilere kartvizit ver; casus iki kartvizitini götürür.</p>
        </div>
      </Sheet>
    )
  }
  const chosen = view.sizes[size]
  return (
    <Sheet title={view.label} onClose={onClose} footer={
      <button type="button" className="chip chip-solid sl-big" disabled={state.cash < chosen.cost} onClick={() => { setAt(0); setTaps([]); setPhase('play') }}>Standı aç{chosen.cost > 0 ? ` · ${tl(chosen.cost)}` : ''}</button>
    }>
      <div className="sl-fair">
        <p className="screen-note">Ziyaretçiler tek tek geçer; doğru kişilere kartvizit ver. {view.cardsPerLead} kartvizit bir fırsat olur (en çok {view.maxLeads}).{view.elif ? ' Elif ile kartvizitler %20 artar.' : ''}</p>
        <div className="sl-sizes" role="radiogroup" aria-label="Stand büyüklüğü">
          {view.sizes.map((item) => (
            <button key={item.size} type="button" role="radio" aria-checked={size === item.size} className={`sl-size${size === item.size ? ' is-picked' : ''}`} onClick={() => setSize(item.size)}>
              <b>{item.label}</b><span>{item.visitors} ziyaretçi</span><small>{item.costText}</small>
            </button>
          ))}
        </div>
        {state.cash < chosen.cost && <p className="screen-note">Kasada {tl(chosen.cost)} yok; daha küçük bir stand seç.</p>}
        <ul className="sl-legend" aria-label="Ziyaretçi türleri">
          {[...new Map(visitors.map((v) => [v.kind, v])).values()].map((v) => <li key={v.kind}><i aria-hidden="true">{INITIALS[v.kind]}</i><span><b>{v.label}</b> {v.text}</span></li>)}
        </ul>
      </div>
    </Sheet>
  )
}
