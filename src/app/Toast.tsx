import type { TabId } from '../BottomNav'
import type { GameState } from '../game'
import { FEEDBACK_VISIBLE_MS } from './useToast'

const TOAST_ICON = { info: 'i', success: '✓', warning: '!', error: '×' } as const

type Feedback = NonNullable<GameState['feedback']>

/** Which tab a toast leads to when tapped; null closes it. */
export function toastTarget(toast: Feedback, offerBadge: number): TabId | null {
  return toast.code === 'NEXT_MONTH_STARTED' && offerBadge > 0 ? 'clients' : toast.code === 'MONTH_CLOSED' ? 'finance' : toast.code === 'EMPLOYEE_HIRED' ? 'team' : toast.code === 'OFFER_ACCEPTED' ? 'clients' : null
}

/** Render with `key={toast.message}` so each new message replays the entry and timer animations. */
export default function Toast({ toast, target, onTap }: { toast: Feedback; target: TabId | null; onTap: () => void }) {
  return (
    <button type="button" className={`toast toast-${toast.kind}`} onClick={onTap} aria-label={`${toast.message} ${target ? '(bildirime git)' : '(kapat)'}`}>
      <i className="toast-icon" aria-hidden="true">{TOAST_ICON[toast.kind]}</i>
      <span>{toast.message}</span>{target && <b className="toast-go" aria-hidden="true">Git ›</b>}
      <em className="toast-timer" aria-hidden="true" style={{ animationDuration: `${FEEDBACK_VISIBLE_MS}ms` }} />
    </button>
  )
}
