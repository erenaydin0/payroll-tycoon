import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer } from '../game'
import { SAVE_STORAGE_KEY, exportGameJson, importGameJson, loadGame, replaceWithFreshGame, saveGame, type SaveStorage } from '../save'
import { ownedThemeIds } from '../theme/ownership'
import { themeItemId } from './prices'
import { emptyWallet, walletReducer, type Wallet } from './wallet'
import { WALLET_BAD_KEY, WALLET_STORAGE_KEY, liveWallet, loadWallet, saveWallet, setAsideWallets } from './walletStore'

function memory(failingKeys: string[] = []): SaveStorage & { values: Map<string, string> } {
  const values = new Map<string, string>()
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      if (failingKeys.includes(key)) throw new Error('write failed')
      values.set(key, value)
    },
  }
}

function rich(): Wallet {
  let w = emptyWallet()
  for (const step of [
    { type: 'GRANT_PURCHASE', productId: 'kase_medium', transactionId: 'store-1', mode: 'purchase' },
    { type: 'GRANT_PURCHASE', productId: 'vip', transactionId: 'store-2', mode: 'restore' },
    { type: 'EARN', reason: 'achievement', id: 'floor-1', now: 10 },
    { type: 'SPEND', reason: 'unlock', itemId: themeItemId('nane'), amount: 150 },
  ] as const) {
    const r = walletReducer(w, step)
    if (!r.ok) throw new Error(r.refusal.code)
    w = r.wallet
  }
  return w
}

describe('wallet storage', () => {
  it('a missing wallet is an empty one; a saved wallet loads back as it was', () => {
    const store = memory()
    expect(loadWallet(store)).toEqual({ wallet: emptyWallet(), issue: null })
    expect(saveWallet(store, rich())).toEqual({ ok: true })
    expect(loadWallet(store)).toEqual({ wallet: rich(), issue: null })
  })

  it('a corrupt wallet is kept aside before an empty one starts, and the player is told', () => {
    for (const bad of ['{not json', JSON.stringify({ ...rich(), balance: -5 }), JSON.stringify({ ...rich(), version: 99 }), JSON.stringify({ ...rich(), extra: 1 })]) {
      const store = memory()
      store.values.set(WALLET_STORAGE_KEY, bad)
      const loaded = loadWallet(store)
      expect(loaded.wallet).toEqual(emptyWallet())
      expect(loaded.issue).toContain('ayrı saklandı')
      expect(setAsideWallets(store)).toEqual([bad])
      expect(store.values.get(WALLET_STORAGE_KEY)).toBe(bad) // untouched until the first save
      expect(saveWallet(store, emptyWallet())).toEqual({ ok: true })
      expect(setAsideWallets(store)).toEqual([bad])
    }
  })

  it('when the bad value cannot be kept aside it is never overwritten', () => {
    const store = memory([WALLET_BAD_KEY])
    store.values.set(WALLET_STORAGE_KEY, '{broken')
    expect(loadWallet(store).issue).toContain('üzerine yazılmayacak')
    expect(saveWallet(store, rich()).ok).toBe(false)
    expect(store.values.get(WALLET_STORAGE_KEY)).toBe('{broken')
  })

  it('refuses to write an invalid wallet', () => {
    const store = memory()
    expect(saveWallet(store, { ...rich(), balance: 1 }).ok).toBe(false)
    expect(store.values.has(WALLET_STORAGE_KEY)).toBe(false)
  })

  it('a new game, a restore point, a backup import and the save version leave the wallet alone', () => {
    const store = memory()
    saveWallet(store, rich())
    const raw = store.values.get(WALLET_STORAGE_KEY)
    let game = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
    expect(saveGame(store, game).ok).toBe(true)
    for (let i = 0; i < 6; i += 1) {
      game = gameReducer(game, game.phase === 'monthReport' ? { type: 'NEXT_MONTH' } : { type: 'WORK_WEEK' })
      if (game.portfolio?.event) game = gameReducer(game, { type: 'RESOLVE_EVENT', choice: 'a' })
      saveGame(store, game)
    }
    const loaded = loadGame(store)
    const backup = exportGameJson(game, loaded.ok ? loaded.restorePoints : [])
    if (!backup.ok) throw new Error(backup.error.message)
    expect(replaceWithFreshGame(store, createInitialState()).ok).toBe(true) // new game
    const imported = importGameJson(backup.json)
    expect(imported.ok).toBe(true)
    if (imported.ok) {
      expect(saveGame(store, imported.state).ok).toBe(true) // import
      expect(saveGame(store, imported.restorePoints.at(-1)!).ok).toBe(true) // restore to an older month
    }
    store.values.set(SAVE_STORAGE_KEY, JSON.stringify({ version: 1, current: {}, restorePoints: [] })) // an outdated save
    expect(loadGame(store).ok).toBe(false)
    expect(store.values.get(WALLET_STORAGE_KEY)).toBe(raw)
    expect(loadWallet(store)).toEqual({ wallet: rich(), issue: null })
  })

  it('theme ownership reads the wallet the app holds', () => {
    const store = memory()
    saveWallet(store, emptyWallet())
    expect(ownedThemeIds()).toEqual([])
    saveWallet(store, rich())
    expect(liveWallet()).toEqual(rich())
    expect(ownedThemeIds()).toEqual(['nane'])
    loadWallet(memory())
    expect(ownedThemeIds()).toEqual([])
  })
})
