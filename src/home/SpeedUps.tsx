import { useState } from 'react'
import Sheet from '../Sheet'
import { ClockIcon } from '../icons'
import { OVERTIME_PLANS } from '../crew'
import type { GameState } from '../game'
import type { AccountDispatch } from '../account/accountReducer'
import { leftText, speedUps } from '../game/timeView'
import { useNow } from '../app/useNow'
import { ads } from '../platform'
import './timeUi.css'

const AD_PLACEMENT = 'week-skip' as const
const utcOffset = () => -new Date().getTimezoneOffset()

type Props = {
  state: GameState
  dispatch: AccountDispatch
  now: () => number
  speed: number
  active: boolean
  onTempo: () => void
  /** Opens the last month report; absent before the first close (the slot stays, disabled). */
  onReport?: () => void
}

/**
 * The dock's action row: always the same three slots, so the dock (and with it the office picture) never changes
 * height: the tempo, the last month's report (disabled until the first close) and "Hızlandır".
 */
export default function DockActions({ state, dispatch, now, speed, active, onTempo, onReport }: Props) {
  const [open, setOpen] = useState(false)
  const at = useNow(now, active && !!state.clock)
  const up = speedUps(state, at, speed, utcOffset(), ads.isAvailable(AD_PLACEMENT))
  const pf = state.portfolio!
  return (
    <>
      <button type="button" className={`month-tempo${pf.overtime > 0 ? ' is-on' : ''}`} aria-haspopup="dialog" onClick={onTempo}>
        <span>{OVERTIME_PLANS[pf.overtime].label}</span><span aria-hidden="true">▾</span>
      </button>
      <button type="button" className="month-report" disabled={!onReport} onClick={onReport}>Son ay raporu</button>
      <button type="button" className={`month-speed${up.usable === 0 ? ' is-idle' : ''}`} aria-haspopup="dialog" onClick={() => setOpen(true)} aria-label={`Hızlandır, ${up.usable} hak`}>
        <ClockIcon /><span>Hızlandır</span>{<b className="speed-badge" aria-hidden="true">{up.usable}</b>}
      </button>
      {open && <SpeedUpSheet state={state} dispatch={dispatch} now={now} speed={speed} onClose={() => setOpen(false)} />}
    </>
  )
}

function SpeedUpSheet({ state, dispatch, now, speed, onClose }: Pick<Props, 'state' | 'dispatch' | 'now' | 'speed'> & { onClose: () => void }) {
  const at = useNow(now, true)
  const up = speedUps(state, at, speed, utcOffset(), ads.isAvailable(AD_PLACEMENT))
  const watchAd = async () => {
    if ((await ads.show(AD_PLACEMENT)) === 'rewarded') dispatch({ type: 'AD_REWARD', placement: AD_PLACEMENT, now: now(), utcOffset: utcOffset() }) // the account pays 1 Kaşe under the daily cap
  }
  return (
    <Sheet title="Hızlandır" onClose={onClose}>
      <p className="sheet-note">Haftayı bir adım ileri alır; ay daha çabuk kapanır.</p>
      <ul className="speed-list">
        {up.coffee && (
          <li className="speed-row">
            <span><strong>Kahve molası</strong><small>{up.coffee.stock}/{up.coffee.max} hak{up.coffee.nextInMs !== null ? ` · sıradaki ${leftText(up.coffee.nextInMs)} sonra` : ''}</small></span>
            <button type="button" className="chip chip-solid" disabled={up.coffee.stock === 0} onClick={() => dispatch({ type: 'COFFEE_BREAK', now: now() })}>1 hafta ileri</button>
          </li>
        )}
        {up.skip && ads.isAvailable(AD_PLACEMENT) && (
          <li className="speed-row">
            <span><strong>Reklam izle</strong><small>{up.skip.left}/{up.skip.max} hak bugün{up.skip.left === 0 ? ' · yarın yenilenir' : ''}</small></span>
            <button type="button" className="chip chip-solid" disabled={up.skip.left === 0} onClick={() => { void watchAd() }}>1 hafta ileri</button>
          </li>
        )}
        {/* D2 adds "Ayı bitir" (FINISH_MONTH) and "Tatil" (START_VACATION) rows here; their payment comes from the wallet. */}
      </ul>
      {up.usable === 0 && <p className="sheet-note" role="status">{up.nextInMs !== null ? `Şu an hak yok. Sıradaki ${leftText(up.nextInMs)} sonra geliyor.` : 'Şu an hak yok. Haklar yarın yenilenir.'}</p>}
      {!up.coffee && !up.skip && <p className="sheet-note">Bu katta kullanılabilir hızlandırma yok.</p>}
    </Sheet>
  )
}
