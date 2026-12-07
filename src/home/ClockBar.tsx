import { useEffect, useState } from 'react'
import type { GameAction, GameState } from '../game'
import { AD_SKIPS_PER_DAY, AD_SKIP_LEVEL, COFFEE_PERIOD_MS, adsToday, clockView, coffeeAt, localDay } from '../game/clock'
import { ads } from '../platform'

const AD_PLACEMENT = 'week-skip'
const utcOffset = () => -new Date().getTimezoneOffset()

/** "12 dk", "1 sa 5 dk", "40 sn": time left as the office screen shows it. */
export function leftText(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  if (seconds < 60) return `${seconds} sn`
  const minutes = Math.ceil(seconds / 60)
  return minutes < 60 ? `${minutes} dk` : `${Math.floor(minutes / 60)} sa${minutes % 60 ? ` ${minutes % 60} dk` : ''}`
}

/** Re-renders once a second while mounted (the shell's clock hook does the ticking; this only redraws the bar). */
function useNow(now: () => number): number {
  const [at, setAt] = useState(now)
  useEffect(() => {
    const timer = window.setInterval(() => setAt(now()), 1000)
    return () => window.clearInterval(timer)
  }, [now])
  return at
}

/**
 * The month on the clock: the week in progress, how far it is and how long the month still runs. Also the states
 * where time stands still (office closed after a long absence, vacation) and the free garage coffee break.
 */
export default function ClockBar({ state, dispatch, now, onReport }: { state: GameState; dispatch: (action: GameAction) => void; now: () => number; onReport?: () => void }) {
  const at = useNow(now)
  const pf = state.portfolio!
  const clock = state.clock
  const report = onReport && <button type="button" className="chip" onClick={onReport}>Son ay raporu</button>
  if (!clock) {
    return <div className="clock-bar"><div className="clock-status"><span className="clock-text" role="status"><strong>{pf.week}. hafta</strong><small>Saat çalışmıyor</small></span></div>{report && <div className="clock-actions">{report}</div>}</div>
  }
  const view = clockView(clock, pf, at)
  const coffee = pf.level === 1 ? coffeeAt(clock, at) : null
  const skips = pf.level >= AD_SKIP_LEVEL ? adsToday(clock, localDay(at, utcOffset())).skips : AD_SKIPS_PER_DAY
  const canSkip = !view.closed && !view.vacation && skips < AD_SKIPS_PER_DAY && ads.isAvailable(AD_PLACEMENT)
  const skip = async () => {
    if ((await ads.show(AD_PLACEMENT)) === 'rewarded') dispatch({ type: 'AD_SKIP', now: now(), utcOffset: utcOffset() })
  }
  const status = view.closed ? 'Ofis kapalı: uzun süre uğramadın, saat durdu.'
    : view.vacation ? `Tatil modu: saat ${new Date(clock.vacationUntil!).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} tarihine kadar duruyor.`
    : `Ay sonuna ${leftText(view.monthLeftMs)}`
  return (
    <div className={`clock-bar${view.closed ? ' is-closed' : ''}`}>
      <div className="clock-status">
        <span className="clock-text" role="status"><strong>{pf.week}. hafta</strong><small>{status}</small></span>
        <span className="clock-track" role="meter" aria-label={`${pf.week}. hafta ilerleyişi`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(view.weekProgress * 100)}>
          <span style={{ width: `${view.weekProgress * 100}%` }} />
        </span>
      </div>
      <div className="clock-actions">
        {view.closed && <button type="button" className="chip chip-solid" onClick={() => dispatch({ type: 'APP_RESUME', now: now() })}>Ofisi aç</button>}
        {view.vacation && <button type="button" className="chip" onClick={() => dispatch({ type: 'END_VACATION', now: now() })}>Tatili bitir</button>}
        {coffee && !view.closed && !view.vacation && (coffee.stock > 0
          ? <button type="button" className="chip" onClick={() => dispatch({ type: 'COFFEE_BREAK', now: now() })}>Kahve molası · 1 hafta ileri ({coffee.stock})</button>
          : <small className="muted">Sonraki kahve {leftText(coffee.since + COFFEE_PERIOD_MS - at)} sonra</small>)}
        {canSkip && <button type="button" className="chip" onClick={() => { void skip() }}>Reklamla 1 hafta ileri ({AD_SKIPS_PER_DAY - skips})</button>}
        {report}
      </div>
    </div>
  )
}
