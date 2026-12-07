import { decisionLock, NEXT_WEEK_NOTE } from '../game/timeView'
import { CheckIcon, FinanceIcon, HeartIcon, ShieldIcon } from '../icons'
import { sbText } from '../format'
import { OVERTIME_PLANS } from '../crew'
import { capacityOutlook, errorRisk } from '../portfolio'
import { canDecide, type GameAction, type GameState } from '../game'

/** How hard the team works: changeable at any time; a month close bills the busiest plan any worked week used. */
export default function OvertimePicker({ state, dispatch, close }: { state: GameState; dispatch: (action: GameAction) => void; close: () => void }) {
  const pf = state.portfolio!
  const open = canDecide(state)
  const normal = { ...pf, overtime: 0 }
  const normalCapacity = capacityOutlook(normal).capacityLeft
  const normalRisk = errorRisk(normal)
  return (
    <div className="overtime-picker">
      <p className="sheet-note">{open ? `${NEXT_WEEK_NOTE}. Etkiler normal tempoya göre gösteriliyor; ay sonunda bu ay çalışılan en yoğun tempo hesaba katılır.` : decisionLock(state)}</p>
      <div className="overtime-options" role="group" aria-label="Mesai seçenekleri">
        {OVERTIME_PLANS.map((plan, level) => {
          const view = { ...pf, overtime: level }
          const capacity = capacityOutlook(view).capacityLeft
          const risk = errorRisk(view)
          const extraCapacity = capacity - normalCapacity
          const extraRisk = risk - normalRisk
          const selected = pf.overtime === level
          return (
            <button key={plan.label} type="button" className={`overtime-option${selected ? ' is-selected' : ''}`} disabled={!open} aria-pressed={selected} onClick={() => dispatch({ type: 'SET_OVERTIME', level })}>
              <span className="overtime-option-head">
                <strong>{plan.label}</strong>
                {selected && <span className="overtime-selected" aria-hidden="true"><CheckIcon />Seçili</span>}
              </span>
              <span className="overtime-metrics">
                <span>
                  <span className="overtime-metric-label"><FinanceIcon />Kalan kapasite</span>
                  <b>{sbText(capacity)}</b>
                  {extraCapacity !== 0 && <small className={`impact-tone-${extraCapacity > 0 ? 'gain' : 'loss'}`}>{extraCapacity > 0 ? '+' : '−'}{sbText(Math.abs(extraCapacity))}</small>}
                </span>
                <span>
                  <span className="overtime-metric-label"><ShieldIcon />Hata riski</span>
                  <b>%{risk}</b>
                  {extraRisk !== 0 && <small className={`impact-tone-${extraRisk > 0 ? 'caution' : 'gain'}`}>{extraRisk > 0 ? '+' : '−'}{Math.abs(extraRisk)} puan</small>}
                </span>
                <span>
                  <span className="overtime-metric-label" title="Ay sonunda uygulanır"><HeartIcon />Moral kesintisi</span>
                  <b className={plan.morale > 0 ? 'impact-tone-loss' : undefined}>{plan.morale > 0 ? `−${plan.morale} puan` : 'Kesinti yok'}</b>
                </span>
              </span>
            </button>
          )
        })}
      </div>
      <button type="button" className="primary-button" onClick={close}>Tamam</button>
    </div>
  )
}
