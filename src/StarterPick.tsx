import { STARTER_IDS, type GameAction, type GameState } from './game'
import { countText, tl } from './format'
import { catalogEntry, feeFor } from './portfolio'
import { BackIcon } from './sheetIcons'

/** Full-screen first-client choice: every starter fits on one screen. */
export default function StarterPick({ state, dispatch, onClose }: { state: GameState; dispatch: (action: GameAction) => void; onClose: () => void }) {
  return (
    <div className="fullscreen-pick" role="dialog" aria-modal="true" aria-label="İlk müşteri">
      <header className="screen-head">
        <button type="button" className="back-button" onClick={onClose} aria-label="Geri"><BackIcon /></button>
        <h2>İlk müşterini seç</h2>
      </header>
      <p className="screen-note">Son adım · Aylık ücret, bordro yükü ve ödeme gününü karşılaştırarak ilk müşterini seç.</p>
      <div className="starter-list" role="radiogroup" aria-label="İlk müşteri">
        {STARTER_IDS.map((id) => {
          const entry = catalogEntry(id)!
          return (
            <button key={id} type="button" role="radio" className="starter" aria-checked={state.client.name === entry.name} onClick={() => dispatch({ type: 'SET_STARTER', catalogId: id })}>
              <strong>{entry.name} <small>· {entry.sector}</small></strong>
              <small>{countText(entry.payrolls)} bordro · {tl(feeFor(entry, entry.payrolls))}/ay · ödeme günü {entry.deadline}. hafta</small>
            </button>
          )
        })}
      </div>
      <div className="task-footer">
        <button type="button" className="primary-button" onClick={() => { dispatch({ type: 'ACCEPT_CLIENT' }); onClose() }}>{state.client.name} ile başla</button>
      </div>
    </div>
  )
}
