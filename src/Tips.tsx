import { useState } from 'react'
import type { TabId } from './BottomNav'
import { gameStorage, tipsMuted } from './storage'
import { useDialogFocus } from './useDialogFocus'

const KEY = 'payroll-tycoon-tips-v1'

export interface Tip {
  id: string
  title: string
  text: string
  /** When the tip talks about another page, a button takes the player there. */
  go?: { label: string; tab: TabId }
}

function readSeen(): string[] {
  try {
    const raw = gameStorage.getItem(KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

/** How many of these tips the player has not seen yet (none while tips are muted). */
export function unseenTipCount(tips: readonly Tip[]): number {
  if (tipsMuted()) return 0
  const seen = readSeen()
  return tips.filter((item) => !seen.includes(item.id)).length
}

/** One short first-run hint at a time, as a modal; each is shown once per browser. `onDone` runs when the last one is dismissed. */
export default function CoachModal({ tips, blocked = false, onGo, onDone }: { tips: readonly Tip[]; blocked?: boolean; onGo: (tab: TabId) => void; onDone?: () => void }) {
  const [seen, setSeen] = useState<string[]>(readSeen)
  const left = tips.filter((item) => !seen.includes(item.id))
  const tip = left[0]
  if (!tip || blocked || tipsMuted()) return null
  const dismiss = (then?: () => void, all = false) => {
    const next = [...seen, ...(all ? left.map((item) => item.id) : [tip.id])]
    setSeen(next)
    try { gameStorage.setItem(KEY, JSON.stringify(next)) } catch { /* private mode: the tip may come back, harmless */ }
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
