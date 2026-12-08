/**
 * The people lines of the "Gelişmeler" feed (E2): who left at a month start (the core's own reason line), who retires
 * in three months, and (E3) Nermin Hanım's warning a week before the close when the SGK discount will not hold.
 * Pure, called by `diffFeed`; nothing here is stored in the game.
 */
import type { GameState } from '../game'
import { RETIRE_FEED_MONTHS, retiringIn } from '../portfolio/peopleNews'
import type { FeedItem } from './feed'
import { NERMIN_HEAD, nerminWarnings } from '../nerminNotes'
import { NERMIN } from '../portfolio/staff'

type Draft = Omit<FeedItem, 'id' | 'unread'>

export function peopleDrafts(prev: GameState, next: GameState): Draft[] {
  const after = next.portfolio
  if (!prev.portfolio || !after) return []
  const old = prev.portfolio.leavers ?? []
  const out: Draft[] = (after.leavers ?? [])
    .filter((l) => !old.some((k) => k.id === l.id && k.month === l.month))
    .map((l) => ({ month: l.month, week: 1, kind: 'people', tone: 'warning', text: l.text }))
  if (next.month > prev.month) {
    for (const r of retiringIn(after, next.month, RETIRE_FEED_MONTHS)) out.push({ month: next.month, week: 1, kind: 'people', tone: 'info', text: `${r.name} ${RETIRE_FEED_MONTHS} ay sonra emekli olacak.` })
  }
  // Once a month, when play reaches the warning week (a step that crosses it, or a new month already past it).
  const reached = after.week >= NERMIN.warnWeek && (next.month > prev.month || prev.portfolio.week < NERMIN.warnWeek)
  if (reached) {
    const lines = nerminWarnings(next)
    if (lines.length > 0) out.push({ month: next.month, week: after.week, kind: 'people', tone: 'warning', text: NERMIN_HEAD, lines })
  }
  return out
}
