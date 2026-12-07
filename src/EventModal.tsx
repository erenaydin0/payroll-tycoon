import { useEffect } from 'react'
import DecisionImpacts from './ImpactLabels'
import Avatar from './Avatar'
import { employeeLook } from './look'
import { RIVAL_PROFILES } from './rivals'
import { useDialogFocus } from './useDialogFocus'
import { sfx } from './sound'
import type { GameAction, GameState } from './game'
import { describeEvent } from './eventRules'

type Props = { state: GameState; dispatch: (action: GameAction) => void; onClose: () => void }

/** The event card, opened by the player from the scene. It can wait: closing it leaves the card for the clock's default. */
export default function EventModal({ state, dispatch, onClose }: Props) {
  const ref = useDialogFocus<HTMLDivElement>(onClose)
  const pf = state.portfolio
  const event = pf?.event
  useEffect(() => { if (event) sfx('event') }, [event])
  if (!pf || !pf.event) return null
  const view = describeEvent(pf.event, pf, state.month)
  const rival = RIVAL_PROFILES[pf.event.rivalId ?? 'kartal']
  return (
    <div className="sheet-backdrop event-backdrop" onClick={onClose}>
      <div ref={ref} tabIndex={-1} className="sheet event-sheet" role="dialog" aria-modal="true" aria-label={view.title} onClick={(event) => event.stopPropagation()}>
        <div className="event-head"><span className="eyebrow">{`OLAY · ${pf.week}. HAFTA`}</span><h2>{view.title}</h2>{view.story && <span className="story-tag">{view.story.tag} · {view.story.clientName}</span>}</div>
        <div className="sheet-body">
          {view.id === 'rival-attack' && <div className="rival-portrait"><Avatar look={employeeLook(rival.founder)} scale={2} label={rival.founder} /><strong>{rival.founder}<small>{rival.name}</small></strong></div>}
          <p className="event-body">{view.body}</p>
          <div className="event-choices">
            {view.choices.map((choice) => (
              <button key={choice.id} type="button" className="event-choice" onClick={() => dispatch({ type: 'RESOLVE_EVENT', choice: choice.id })}>
                <strong>{choice.label}</strong>
                <DecisionImpacts effects={choice.effects} />
              </button>
            ))}
          </div>
          <button type="button" className="secondary-button" onClick={onClose}>Sonra karar ver</button>
        </div>
      </div>
    </div>
  )
}
