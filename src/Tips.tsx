import { useState } from 'react'

const KEY = 'payroll-tycoon-tips-v1'

export interface Tip { id: string; title: string; text: string }

function readSeen(): string[] {
  try {
    const raw = window.localStorage.getItem(KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

/** One short first-run hint at a time; each is shown once per browser. */
export default function Tips({ tips }: { tips: readonly Tip[] }) {
  const [seen, setSeen] = useState<string[]>(readSeen)
  const tip = tips.find((item) => !seen.includes(item.id))
  if (!tip) return null
  const dismiss = () => {
    const next = [...seen, tip.id]
    setSeen(next)
    try { window.localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* private mode: the tip may come back, harmless */ }
  }
  return (
    <div className="tip-card" role="note">
      <div><strong>{tip.title}</strong><p>{tip.text}</p></div>
      <button type="button" className="chip chip-solid" onClick={dismiss}>Anladım</button>
    </div>
  )
}
