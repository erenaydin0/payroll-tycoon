import { monthName } from '../calendar'
import { countText } from '../format'
import type { GameAction, GameState } from '../game'
import { catalogEntry } from '../portfolio'
import Dialog from './Dialog'

type Notice = NonNullable<GameState['payrollNotice']>

/** Client payroll counts changed at the month start; it owns the screen until acknowledged. */
export default function PayrollNoticeDialog({ state, notice, dispatch }: { state: GameState; notice: Notice; dispatch: (action: GameAction) => void }) {
  return (
    <Dialog className="sheet event-sheet payroll-notice" role="dialog" label="Müşteri bordroları değişti" backdropClass="sheet-backdrop event-backdrop">
      <div className="event-head"><span className="eyebrow">{state.month}. AY · {monthName(state.month)}</span><h2>Müşteri bordroları değişti</h2></div>
      <div className="sheet-body">
        {state.feedback?.code === 'EVENT_RESOLVED' && <p className="event-body">{state.feedback.message}</p>}
        <ul className="payroll-notice-list">
          {notice.map(({ id, from, to }) => (
            <li key={id}><strong>{catalogEntry(id)?.name ?? id}</strong><span>{countText(from)} → <b>{countText(to)} bordro</b></span><span className={`tag${to > from ? ' tag-ok' : ''}`} aria-label={`${countText(Math.abs(to - from))} bordro ${to > from ? 'artış' : 'azalış'}`}>{to > from ? '+' : '−'}{countText(Math.abs(to - from))}</span></li>
          ))}
        </ul>
        <button type="button" data-autofocus className="primary-button" onClick={() => dispatch({ type: 'ACK_PAYROLL_NOTICE' })}>Anladım</button>
      </div>
    </Dialog>
  )
}
