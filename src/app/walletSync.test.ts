import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, type GameState } from '../game'
import { HOUR_MS, MINUTE_MS } from '../game/clock'
import { startClock } from '../game/clockActions'
import { createPortfolio } from '../portfolio'
import type { SaveStorage } from '../save'
import { emptyWallet, walletReducer, withEveryTheme, type Wallet } from '../account/wallet'
import { WALLET_STORAGE_KEY, liveWallet, loadWallet } from '../account/walletStore'
import { ownedThemeIds } from '../theme/ownership'
import { initShell, shellReducer } from './shell'
import { syncWallet } from './walletSync'

const T0 = Date.UTC(2026, 0, 5, 9, 0, 0)

function memory(failing = false): SaveStorage & { values: Map<string, string>; writes: number } {
  const store = {
    values: new Map<string, string>(),
    writes: 0,
    getItem: (key: string) => store.values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (failing) throw new Error('write failed')
      store.writes += 1
      store.values.set(key, value)
    },
  }
  return store
}

const funded = (amount: number): Wallet => {
  const r = walletReducer(emptyWallet(), { type: 'EARN', reason: 'purchase', amount, ref: 'test' })
  if (!r.ok) throw new Error('fund')
  return r.wallet
}

function secondFloor(): GameState {
  const signed = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  const pf = createPortfolio(7, signed.month, signed.cash)
  return startClock({ ...signed, portfolio: { ...pf, level: 2 } }, T0)
}

describe('wallet persistence from the shell', () => {
  it('writes a changed wallet once and follows it as the live wallet', () => {
    const store = memory()
    const start = emptyWallet()
    const rich = funded(5)
    let result = syncWallet(store, start, start, false)
    expect([store.writes, result.saved]).toEqual([0, start])
    result = syncWallet(store, result.saved, rich, false)
    expect([store.writes, result.saved, result.message]).toEqual([1, rich, null])
    expect(liveWallet()).toBe(rich)
    expect(syncWallet(store, result.saved, rich, false).saved).toBe(rich)
    expect(store.writes).toBe(1)
  })

  it('a stale tab never writes, but the live wallet still follows the app', () => {
    const store = memory()
    const theirs = JSON.stringify(funded(9))
    store.values.set(WALLET_STORAGE_KEY, theirs)
    const mine = withEveryTheme(emptyWallet())
    const result = syncWallet(store, null, mine, true)
    expect(store.values.get(WALLET_STORAGE_KEY)).toBe(theirs)
    expect(result).toEqual({ saved: null, message: null })
    expect(ownedThemeIds()).toEqual(['gece', 'sepya', 'nane', 'gunbatimi'])
  })

  it('a failed write keeps the last good copy and says so', () => {
    const result = syncWallet(memory(true), emptyWallet(), funded(3), false)
    expect(result.saved).toEqual(emptyWallet())
    expect(result.message).toContain('yazılamadı')
    // A corrupt stored wallet that cannot be kept aside is never written over.
    const store = memory()
    store.values.set(WALLET_STORAGE_KEY, '{broken')
    store.setItem = () => { throw new Error('full') }
    const load = loadWallet(store)
    expect(load.issue).toContain('üzerine yazılmayacak')
    expect(syncWallet(store, load.wallet, funded(2), false).message).not.toBeNull()
    expect(store.values.get(WALLET_STORAGE_KEY)).toBe('{broken')
  })
})

describe('the shell runs on the account', () => {
  it('an ad week-skip moves the week, pays 1 Kaşe and tells the toast', () => {
    const shell = initShell(secondFloor(), emptyWallet(), false)
    const next = shellReducer(shell, { type: 'AD_REWARD', placement: 'week-skip', now: T0 + MINUTE_MS, utcOffset: 180 })
    expect(next.game.feedback?.code).toBe('AD_SKIP')
    expect(next.wallet.ads.kase).toBe(1)
    expect(next.notice?.message).toContain('+1 Kaşe')
    // The next plain step clears the notice; a step that changes nothing keeps the same shell.
    const read = shellReducer(next, { type: 'FEED_READ' })
    expect(read.notice).toBe(next.notice)
    const quiet = shellReducer(next, { type: 'TICK', now: T0 + MINUTE_MS })
    expect(quiet.notice).toBeNull()
    expect(shellReducer(quiet, { type: 'TICK', now: T0 + MINUTE_MS })).toBe(quiet)
  })

  it('a return, a loaded game and an unlock: the wallet stays with the account', () => {
    let shell = initShell(secondFloor(), funded(200), false)
    shell = shellReducer(shell, { type: 'APP_PAUSE', now: T0 + 1000 })
    shell = shellReducer(shell, { type: 'APP_RESUME', now: T0 + 3 * HOUR_MS, utcOffset: 180 })
    expect(shell.game.away).toBeTruthy()
    const wallet = shell.wallet
    const loaded = shellReducer(shell, { type: 'LOAD_STATE', state: createInitialState() })
    expect(loaded.wallet).toBe(wallet)
    expect(loaded.feed.items).toEqual([])
    const bought = shellReducer(loaded, { type: 'BUY_ITEM', itemId: 'theme:gece' })
    expect(bought.wallet.owned).toEqual(['theme:gece'])
    expect(bought.game).toBe(loaded.game)
    expect(bought.notice?.code).toBe('UNLOCKED')
  })
})
