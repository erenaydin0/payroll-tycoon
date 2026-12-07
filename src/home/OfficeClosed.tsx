import type { GameAction, GameState } from '../game'
import { limitHours } from '../game/timeView'
import './timeUi.css'

/**
 * The office stopped after a long absence while the app stayed open: a sign over the scene and one button. The core
 * reopens the office when the player is present again, which `APP_RESUME` says without any time passing.
 */
export default function OfficeClosed({ state, dispatch, now }: { state: GameState; dispatch: (action: GameAction) => void; now: () => number }) {
  const hours = limitHours(!!state.vip)
  return (
    <div className="office-closed" role="alert">
      <div className="office-closed-card">
        <span className="office-closed-sign" aria-hidden="true">KAPALI</span>
        <strong>Ofis kapalı</strong>
        <p>{hours} saat uğramadığın için ofis kapandı ve saat durdu. Döndüğünde kaldığın yerden devam edersin; kapalı geçen süre sayılmaz.</p>
        <button type="button" className="primary-button" data-autofocus onClick={() => dispatch({ type: 'APP_RESUME', now: now() })}>Ofisi aç</button>
      </div>
    </div>
  )
}
