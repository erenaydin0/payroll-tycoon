/** Which coach tips this browser has already shown (Tips.tsx writes it; the office counts the unseen ones). */
import { gameStorage, tipsMuted } from './storage'

export const TIPS_SEEN_KEY = 'payroll-tycoon-tips-v1'

export function readSeenTips(): string[] {
  try {
    const raw = gameStorage.getItem(TIPS_SEEN_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

/** How many of these tips the player has not seen yet (none while tips are muted). */
export function unseenTipCount(ids: readonly string[]): number {
  if (tipsMuted()) return 0
  const seen = readSeenTips()
  return ids.filter((id) => !seen.includes(id)).length
}
