/**
 * The app shell's state: the account (the game and the Kaşe wallet, run by accountReducer) plus the "Gelişmeler"
 * feed (feed.ts). The feed is derived from the game's own transitions by one reducer step, so it needs no effects and
 * no clock of its own. Only the feed's items are stored (key below, outside the save); a loaded or fresh game starts
 * an empty feed. The wallet is written by useSaveSync (walletSync.ts); the account's notice reaches the toast.
 */
import type { CoreAction, GameState } from '../game'
import { accountReducer, withVipEntitlement, type AccountAction, type AccountNotice } from '../account/accountReducer'
import type { Wallet } from '../account/wallet'
import { gameStorage } from '../storage'
import { awayItems, diffFeed, emptyFeed, storedFeed, toastPick, FEED_CAP, type FeedItem, type FeedState } from './feed'

export const FEED_STORAGE_KEY = 'payroll-tycoon.feed'

export interface Shell {
  game: GameState
  wallet: Wallet
  feed: FeedState
  /** What the account layer did in the last step (Kaşe paid or earned, a refusal), for the toast. */
  notice: AccountNotice | null
}

export type ShellAction = AccountAction | { type: 'FEED_READ' }
export type ShellDispatch = (action: ShellAction) => void

export function initShell(game: GameState, wallet: Wallet, restore = true): Shell {
  let feed = emptyFeed()
  if (restore) {
    try {
      const raw = gameStorage.getItem(FEED_STORAGE_KEY)
      if (raw) feed = storedFeed(JSON.parse(raw))
    } catch { /* an unreadable feed is only history: start empty */ }
  }
  // VIP comes from the wallet, never from the save (accountReducer.ts).
  return { game: withVipEntitlement(game, wallet), wallet, feed, notice: null }
}

function add(feed: FeedState, drafts: Omit<FeedItem, 'id' | 'unread'>[], unread: boolean): FeedState {
  if (drafts.length === 0) return feed
  const items = drafts.map((draft, i): FeedItem => ({ ...draft, id: String(feed.serial + i), unread }))
  return { ...feed, items: [...feed.items, ...items].slice(-FEED_CAP), serial: feed.serial + items.length, announce: unread ? toastPick(items) ?? feed.announce : feed.announce }
}

/** The game action an account action stands for, as the feed reads it (an unlock changes no game). */
export function feedAction(action: AccountAction): CoreAction | null {
  switch (action.type) {
    case 'BUY_FINISH_MONTH': return { type: 'FINISH_MONTH', now: action.now, kase: 0 }
    case 'BUY_VACATION': return { type: 'START_VACATION', now: action.now, days: 0, kase: 0 }
    case 'AD_REWARD': return action.placement === 'away-bonus' ? { type: 'CLAIM_AWAY_BONUS', now: action.now } : action.placement === 'second-chance' ? { type: 'SECOND_CHANCE', now: action.now } : { type: 'AD_SKIP', now: action.now }
    case 'BUY_ITEM': return null
    case 'BUY_PEOPLE': return { ...action.request, kase: 0 } as CoreAction
    case 'BUY_SALES': return { ...action.request, kase: 0 } as CoreAction
    case 'GRANT_PURCHASE': return null
    case 'LOAD_STATE': return null
    default: return action
  }
}

export function shellReducer(shell: Shell, action: ShellAction): Shell {
  if (action.type === 'FEED_READ') {
    return shell.feed.items.some((item) => item.unread) ? { ...shell, feed: { ...shell.feed, items: shell.feed.items.map((item) => (item.unread ? { ...item, unread: false } : item)) } } : shell
  }
  const { game, wallet, notice } = accountReducer({ game: shell.game, wallet: shell.wallet, notice: null, awarded: [] }, action)
  if (action.type === 'LOAD_STATE') return { game, wallet, feed: emptyFeed(), notice }
  if (game === shell.game && wallet === shell.wallet && notice === null) return shell.notice === null ? shell : { ...shell, notice: null }
  let feed = shell.feed
  const step = feedAction(action)
  if (game !== shell.game && step) {
    if (step.type === 'ACK_AWAY_SUMMARY') {
      feed = add(feed, awayItems(shell.game), false)
      feed = { ...feed, closedAway: null }
    } else {
      feed = add(feed, diffFeed(shell.game, game, step), true)
      // A long absence: the office closed before the player came back (the return summary says since when).
      if (step.type === 'APP_RESUME' && shell.game.clock && step.now > shell.game.clock.closesAt && game.away) feed = { ...feed, closedAway: shell.game.clock.closesAt }
    }
  }
  return { game, wallet, feed, notice }
}
