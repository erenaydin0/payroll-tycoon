import { useState } from 'react'
import type { TabId } from './BottomNav'
import type { GameState } from './game'
import { coachTip, type Tip } from './coachTexts'
import { gameStorage, tipsMuted } from './storage'
import { readSeenTips, TIPS_SEEN_KEY } from './tipsSeen'
import { useDialogFocus } from './useDialogFocus'

/** One short first-run hint at a time, as a modal; each is shown once per browser. `onDone` runs when the last one is dismissed. */
export default function CoachModal({ ids, state, blocked = false, onGo, onDone }: { ids: readonly string[]; state: GameState; blocked?: boolean; onGo: (tab: TabId) => void; onDone?: () => void }) {
  const [seen, setSeen] = useState<string[]>(readSeenTips)
  const left = ids.filter((id) => !seen.includes(id))
  const id = left[0]
  if (!id || blocked || tipsMuted()) return null
  const tip = coachTip(id, state)
  const dismiss = (then?: () => void, all = false) => {
    const next = [...seen, ...(all ? left : [id])]
    setSeen(next)
    try { gameStorage.setItem(TIPS_SEEN_KEY, JSON.stringify(next)) } catch { /* private mode: the tip may come back, harmless */ }
    then?.()
    if (all || left.length <= 1) onDone?.()
  }
  return <CoachCard key={tip.id} tip={tip} more={left.length - 1} onDismiss={dismiss} onGo={onGo} />
}

/** The card itself: a separate component so focus moves in (and Escape works) each time a tip appears. */
function CoachCard({ tip, more, onDismiss, onGo }: { tip: Tip; more: number; onDismiss: (then?: () => void, all?: boolean) => void; onGo: (tab: TabId) => void }) {
  const ref = useDialogFocus<HTMLDivElement>(() => onDismiss())
  return (
    <div className="coach-backdrop">
      <div ref={ref} tabIndex={-1} className="coach-card" role="dialog" aria-modal="true" aria-label={tip.title}>
        <span className="coach-eyebrow">İPUCU{more > 0 ? ` · ${more} tane daha` : ''}</span>
        <h2>{tip.title}</h2>
        <p>{tip.text}</p>
        <div className="coach-actions">
          {tip.go && <button type="button" className="secondary-button" onClick={() => onDismiss(() => onGo(tip.go!.tab))}>{tip.go.label}</button>}
          <button type="button" className="primary-button" data-autofocus onClick={() => onDismiss()}>Anladım</button>
        </div>
        {more > 0 && <button type="button" className="link-button coach-skip" onClick={() => onDismiss(undefined, true)}>İpuçlarını atla</button>}
      </div>
    </div>
  )
}
