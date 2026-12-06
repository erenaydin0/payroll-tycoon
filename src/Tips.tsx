import { useState } from 'react'
import type { TabId } from './BottomNav'
import { gameStorage, tipsMuted } from './storage'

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

/** One short first-run hint at a time, as a modal; each is shown once per browser. */
export default function CoachModal({ tips, blocked = false, onGo }: { tips: readonly Tip[]; blocked?: boolean; onGo: (tab: TabId) => void }) {
  const [seen, setSeen] = useState<string[]>(readSeen)
  const left = tips.filter((item) => !seen.includes(item.id))
  const tip = left[0]
  if (!tip || blocked || tipsMuted()) return null
  const dismiss = (then?: () => void, all = false) => {
    const next = [...seen, ...(all ? left.map((item) => item.id) : [tip.id])]
    setSeen(next)
    try { gameStorage.setItem(KEY, JSON.stringify(next)) } catch { /* private mode: the tip may come back, harmless */ }
    then?.()
  }
  return (
    <div className="coach-backdrop" role="dialog" aria-modal="true" aria-label={tip.title}>
      <div className="coach-card">
        <span className="coach-eyebrow">İPUCU{left.length > 1 ? ` · ${left.length - 1} tane daha` : ''}</span>
        <h2>{tip.title}</h2>
        <p>{tip.text}</p>
        <div className="coach-actions">
          {tip.go && <button type="button" className="secondary-button" onClick={() => dismiss(() => onGo(tip.go!.tab))}>{tip.go.label}</button>}
          <button type="button" className="primary-button" onClick={() => dismiss()}>Anladım</button>
        </div>
        {left.length > 1 && <button type="button" className="link-button coach-skip" onClick={() => dismiss(undefined, true)}>İpuçlarını atla</button>}
      </div>
    </div>
  )
}
