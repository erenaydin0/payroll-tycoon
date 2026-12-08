/**
 * The people lines of the "Gelişmeler" feed (E2): who left at a month start (the core's own reason line) and who
 * retires in three months. Pure, called by `diffFeed`; nothing here is stored in the game.
 */
import type { GameState } from '../game'
import { RETIRE_FEED_MONTHS, retiringIn } from '../portfolio/peopleNews'
import type { FeedItem } from './feed'

type Draft = Omit<FeedItem, 'id' | 'unread'>

export function peopleDrafts(prev: GameState, next: GameState): Draft[] {
  const before = prev.portfolio
  const after = next.portfolio
  if (!before || !after) return []
  const known = new Set((before.leavers ?? []).map((l) => `${l.month}:${l.id}`))
  const out: Draft[] = (after.leavers ?? [])
    .filter((l) => !known.has(`${l.month}:${l.id}`))
    .map((l) => ({ month: l.month, week: 1, kind: 'people', tone: 'warning', text: l.text }))
  if (next.month > prev.month) {
    for (const r of retiringIn(after, next.month, RETIRE_FEED_MONTHS)) {
      out.push({ month: next.month, week: 1, kind: 'people', tone: 'info', text: `${r.name} ${RETIRE_FEED_MONTHS} ay sonra emekli olacak.`, lines: ['Yerine bakmak için İşe al ekranındaki adaylara göz at.'] })
    }
  }
  return out
}
