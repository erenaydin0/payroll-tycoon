import { ClockIcon } from '../icons'
import { OVERTIME_PLANS } from '../crew'
import type { GameState } from '../game'
import { speedUps } from '../game/timeView'
import { adPlacementRow } from '../account/adsView'
import type { Wallet } from '../account/wallet'
import { useNow } from '../app/useNow'
import { ads } from '../platform'
import './timeUi.css'

const AD_PLACEMENT = 'week-skip' as const
const utcOffset = () => -new Date().getTimezoneOffset()

type Props = {
  state: GameState
  wallet: Wallet
  now: () => number
  speed: number
  active: boolean
  onTempo: () => void
  /** Opens the "Hızlandır" sheet (a lazy sheet of the office, see HomeSheets). */
  onSpeedUps: () => void
  /** Opens the last month report; absent before the first close (the slot stays, disabled). */
  onReport?: () => void
}

/**
 * The dock's action row: always the same three slots, so the dock (and with it the office picture) never changes
 * height: the tempo, the last month's report (disabled until the first close) and "Hızlandır".
 */
export default function DockActions({ state, wallet, now, speed, active, onTempo, onSpeedUps, onReport }: Props) {
  const at = useNow(now, active && !!state.clock)
  const adReady = adPlacementRow(AD_PLACEMENT, { game: state, wallet, now: at, utcOffset: utcOffset(), isAdReady: ads.isAvailable }).available
  const up = speedUps(state, at, speed, utcOffset(), adReady)
  const pf = state.portfolio!
  return (
    <>
      <button type="button" className={`month-tempo${pf.overtime > 0 ? ' is-on' : ''}`} aria-haspopup="dialog" aria-label={`Tempo: ${OVERTIME_PLANS[pf.overtime].label}`} onClick={onTempo}>
        <span>{OVERTIME_PLANS[pf.overtime].short}</span><span aria-hidden="true">▾</span>
      </button>
      <button type="button" className="month-report" disabled={!onReport} onClick={onReport}>Son ay raporu</button>
      <button type="button" className={`month-speed${up.usable === 0 ? ' is-idle' : ''}`} aria-haspopup="dialog" onClick={onSpeedUps} aria-label={`Hızlandır, ${up.usable} hak`}>
        <ClockIcon /><span>Hızlandır</span>{<b className="speed-badge" aria-hidden="true">{up.usable}</b>}
      </button>
    </>
  )
}
