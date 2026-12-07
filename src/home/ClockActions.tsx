import type { GameAction, GameState } from '../game'
import { coffeeStatus, leftText, weekSkipStatus } from '../game/timeView'
import { useNow } from '../app/useNow'
import { ads } from '../platform'
import './timeUi.css'

const AD_PLACEMENT = 'week-skip'
const utcOffset = () => -new Date().getTimezoneOffset()

type Props = {
  state: GameState
  dispatch: (action: GameAction) => void
  now: () => number
  speed: number
  active: boolean
  /** Opens the last month report; absent before the first close. */
  onReport?: () => void
}

/**
 * The month's speed-ups and the way back to the last report: the free coffee break in the garage (with its stock and
 * when the next one fills), the rewarded-ad week skip from the second floor (with today's uses left; hidden when no
 * ad can be shown). The month's own clock lives in the month strip.
 */
export default function ClockActions({ state, dispatch, now, speed, active, onReport }: Props) {
  const at = useNow(now, active && !!state.clock)
  const coffee = coffeeStatus(state, at, speed)
  const skip = weekSkipStatus(state, at, utcOffset())
  const canSkip = !!skip && skip.left > 0 && ads.isAvailable(AD_PLACEMENT)
  const watchAd = async () => {
    if ((await ads.show(AD_PLACEMENT)) === 'rewarded') dispatch({ type: 'AD_SKIP', now: now(), utcOffset: utcOffset() })
  }
  const report = onReport && <button type="button" className="chip" onClick={onReport}>Son ay raporu</button>
  const speedUps = coffee || canSkip
  return (
    <>
      {report && <div className="clock-report">{report}</div>}
      {speedUps && <div className="clock-actions">
        {coffee && (coffee.stock > 0
          ? <button type="button" className="chip chip-solid" onClick={() => dispatch({ type: 'COFFEE_BREAK', now: now() })}>Kahve molası · 1 hafta ileri ({coffee.stock}/{coffee.max})</button>
          : <small className="clock-muted">Kahve hakkı yok. Sonraki {coffee.nextInMs === null ? 'dolu' : `${leftText(coffee.nextInMs)} sonra`}</small>)}
        {coffee && coffee.stock > 0 && coffee.nextInMs !== null && <small className="clock-muted">Sonraki hak {leftText(coffee.nextInMs)} sonra</small>}
        {canSkip && <button type="button" className="chip" onClick={() => { void watchAd() }}>Reklam izle, 1 hafta ileri ({skip.left}/{skip.max} hak)</button>}
      </div>}
    </>
  )
}
