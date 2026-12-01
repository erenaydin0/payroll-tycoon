import type { GameAction, GameState } from './game'
import { describeEvent } from './eventRules'

type Props = { state: GameState; dispatch: (action: GameAction) => void }

/** The event card. It cannot be dismissed: the week continues once one choice is made. */
export default function EventModal({ state, dispatch }: Props) {
  const pf = state.portfolio
  if (!pf || !pf.event) return null
  const view = describeEvent(pf.event, pf, state.month)
  return (
    <div className="sheet-backdrop event-backdrop">
      <div className="sheet event-sheet" role="alertdialog" aria-modal="true" aria-label={view.title}>
        <div className="event-head"><span className="eyebrow">OLAY · {pf.week}. HAFTA</span><h2>{view.title}</h2></div>
        <div className="sheet-body">
          <p className="event-body">{view.body}</p>
          <div className="event-choices">
            {view.choices.map((choice) => (
              <button key={choice.id} type="button" className="event-choice" onClick={() => dispatch({ type: 'RESOLVE_EVENT', choice: choice.id })}>
                <strong>{choice.label}</strong>
                <ul>{choice.effects.map((effect) => <li key={effect}>{effect}</li>)}</ul>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
