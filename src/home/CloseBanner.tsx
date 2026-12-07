import { useEffect, useRef, type CSSProperties } from 'react'
import { signedTl, tlShort } from '../format'
import { haptics } from '../platform'
import type { FeedItem } from '../app/feed'
import './timeUi.css'

/** How long the month-close card rests on the screen before it goes away on its own. */
export const BANNER_MS = 9000

/**
 * The month close the player watched: what happened in two numbers and a way to the report. It sits where the toast
 * does, never covers the cards and never blocks; the coins and the filled week bars come from the scene.
 */
export default function CloseBanner({ item, onReport, onDismiss }: { item: FeedItem; onReport: () => void; onDismiss: () => void }) {
  const dismiss = useRef(onDismiss)
  dismiss.current = onDismiss
  useEffect(() => {
    haptics.success()
    const timer = window.setTimeout(() => dismiss.current(), BANNER_MS)
    return () => window.clearTimeout(timer)
  }, [item.id])
  const net = item.figures?.net ?? 0
  return (
    <div className={`close-banner ${net >= 0 ? 'is-pos' : 'is-neg'}`} style={{ '--banner-ms': `${BANNER_MS}ms` } as CSSProperties} role="status" aria-label={item.text}>
      <div className="close-banner-body">
        <strong>{item.text.split(':')[0]}</strong>
        <span>Net <b className="num">{signedTl(net)}</b></span>
        <span>Kasa <b className="num">{tlShort(item.figures?.cash ?? 0)}</b></span>
      </div>
      <button type="button" className="chip chip-solid" onClick={onReport}>Raporu gör</button>
      <button type="button" className="close-banner-x" aria-label="Kapat" onClick={onDismiss}>×</button>
      <em className="close-banner-timer" aria-hidden="true" style={{ animationDuration: `${BANNER_MS}ms` }} />
    </div>
  )
}
