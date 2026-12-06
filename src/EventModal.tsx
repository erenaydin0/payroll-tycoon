import { useEffect } from 'react'
import DecisionImpacts from './DecisionImpact'
import Avatar from './Avatar'
import { employeeLook } from './look'
import { RIVAL_PROFILES } from './rivals'
import { useDialogFocus } from './useDialogFocus'
import { sfx } from './sound'
import type { GameAction, GameState } from './game'
import { describeEvent } from './eventRules'

type Props = { state: GameState; dispatch: (action: GameAction) => void }

/** The event card. It cannot be dismissed: the week continues once one choice is made. */
export default function EventModal({ state, dispatch }: Props) {
  const ref = useDialogFocus<HTMLDivElement>()
  const pf = state.portfolio
  const event = pf?.event
  useEffect(() => { if (event) sfx('event') }, [event])
  if (!pf || !pf.event) return null
  const view = describeEvent(pf.event, pf, state.month)
  const rival = RIVAL_PROFILES[pf.event.rivalId ?? 'kartal']
  return (
    <div className="sheet-backdrop event-backdrop">
      <div ref={ref} tabIndex={-1} className="sheet event-sheet" role="alertdialog" aria-modal="true" aria-label={view.title}>
        <div className="event-head"><span className="eyebrow">{pf.week === 1 ? 'AY BAŞI GÜNDEMİ' : `OLAY · ${pf.week}. HAFTA`}</span><h2>{view.title}</h2>{view.story && <span className="story-tag">{view.story.tag} · {view.story.clientName}</span>}</div>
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
        </div>
      </div>
    </div>
  )
}
