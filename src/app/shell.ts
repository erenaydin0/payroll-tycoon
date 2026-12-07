/**
 * The app shell's state: the game plus the "Gelişmeler" feed (feed.ts). The feed is derived from the game's own
 * transitions by one reducer step, so it needs no effects and no clock of its own. Only the feed's items are
 * stored (key below, outside the save); a loaded or fresh game starts an empty feed.
 */
import { gameReducer, type GameState } from '../game'
import { gameStorage } from '../storage'
import { awayItems, diffFeed, emptyFeed, storedFeed, toastPick, FEED_CAP, type FeedItem, type FeedState } from './feed'
import type { AppAction } from './boot'

export const FEED_STORAGE_KEY = 'payroll-tycoon.feed'

export interface Shell {
  game: GameState
  feed: FeedState
}

export type ShellAction = AppAction | { type: 'FEED_READ' }

export function initShell(game: GameState, restore = true): Shell {
  let feed = emptyFeed()
  if (restore) {
    try {
      const raw = gameStorage.getItem(FEED_STORAGE_KEY)
      if (raw) feed = storedFeed(JSON.parse(raw))
    } catch { /* an unreadable feed is only history: start empty */ }
  }
  return { game, feed }
}

function add(feed: FeedState, drafts: Omit<FeedItem, 'id' | 'unread'>[], unread: boolean): FeedState {
  if (drafts.length === 0) return feed
  const items = drafts.map((draft, i): FeedItem => ({ ...draft, id: String(feed.serial + i), unread }))
  return { ...feed, items: [...feed.items, ...items].slice(-FEED_CAP), serial: feed.serial + items.length, announce: unread ? toastPick(items) ?? feed.announce : feed.announce }
}

export function shellReducer(shell: Shell, action: ShellAction): Shell {
  if (action.type === 'FEED_READ') {
    return shell.feed.items.some((item) => item.unread) ? { ...shell, feed: { ...shell.feed, items: shell.feed.items.map((item) => (item.unread ? { ...item, unread: false } : item)) } } : shell
  }
  if (action.type === 'LOAD_STATE') return { game: action.state, feed: emptyFeed() }
  const game = gameReducer(shell.game, action)
  if (game === shell.game) return shell
  let feed = shell.feed
  if (action.type === 'ACK_AWAY_SUMMARY') {
    feed = add(feed, awayItems(shell.game), false)
    feed = { ...feed, closedAway: null }
  } else {
    feed = add(feed, diffFeed(shell.game, game, action), true)
    // A long absence: the office closed before the player came back (the return summary says since when).
    if (action.type === 'APP_RESUME' && shell.game.clock && action.now > shell.game.clock.closesAt && game.away) feed = { ...feed, closedAway: shell.game.clock.closesAt }
  }
  return { game, feed }
}
