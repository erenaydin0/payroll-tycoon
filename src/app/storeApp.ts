/**
 * The store and ad flows wired to the real platform, storage and shell (thin; the rules are in storeFlow.ts and
 * adFlow.ts, tested there). main.tsx imports this module lazily, only when a store provider is active.
 */
import type { AccountDispatch } from '../account/accountReducer'
import { STORE_PRODUCTS } from '../account/products'
import type { Wallet } from '../account/wallet'
import { liveWallet, setLiveWallet } from '../account/walletStore'
import type { GameState } from '../game'
import { adConsent, ads, isTestStore, purchases, setTestCatalogue, storage, type Product } from '../platform'
import { gameStorage } from '../storage'
import { createAdWatcher } from './adFlow'
import { STORE_TEXT, createWalletGrant, settlePendingPurchases, type StoreDeps } from './storeFlow'

/** How long the boot step waits for the store before the game starts anyway (it retries at the next start). */
export const STORE_BOOT_TIMEOUT_MS = 3_000

const utcOffset = () => -new Date().getTimezoneOffset()

/** The test store's catalogue: the reference prices (development and VITE_STORE_MODE=test builds only). */
export function testCatalogue(): Product[] {
  return STORE_PRODUCTS.map((p) => ({ id: p.id, kind: p.storeType, title: p.title, description: p.text, priceText: `₺${p.referencePrice.replace(' TL', '')}` }))
}

/** The deps a store screen passes to buyProduct / restorePurchases. */
export function storeDeps(dispatch: AccountDispatch): StoreDeps {
  return {
    purchases,
    grant: createWalletGrant({
      storage: gameStorage,
      flush: () => storage.flush(),
      current: liveWallet,
      publish: (receipt, mode) => dispatch({ type: 'GRANT_PURCHASE', receipt, mode }),
    }),
  }
}

/** `watchAd(placement)` for screens; `account` reads the shell's current game and wallet. */
export function adWatcher(dispatch: AccountDispatch, account: () => { game: GameState; wallet: Wallet }, now: () => number = Date.now) {
  return createAdWatcher({ ads, consent: adConsent, account, dispatch, now, utcOffset })
}

/**
 * Boot step, before the first render: gives the test store its catalogue and grants every paid but unfinished
 * purchase into the wallet (written before the store is told). Returns the wallet to start the app with.
 */
export async function bootStore(wallet: Wallet): Promise<Wallet> {
  if (isTestStore()) setTestCatalogue(testCatalogue())
  let current = wallet
  let open = true
  setLiveWallet(current)
  const grant = createWalletGrant({
    storage: gameStorage,
    flush: () => storage.flush(),
    current: () => current,
    publish: () => { current = liveWallet() }, // saveWallet made the granted wallet live
  })
  // After the timeout the app owns the wallet: a late answer is not granted here (it would be written over and
  // already finished); it stays pending for the next start or a restore.
  const deps: StoreDeps = {
    purchases,
    grant: (receipt, mode) => (open ? grant(receipt, mode) : Promise.resolve({ status: 'unsaved', message: STORE_TEXT.unsaved, stored: false })),
  }
  const timeout = new Promise<void>((resolve) => { setTimeout(resolve, STORE_BOOT_TIMEOUT_MS) })
  await Promise.race([settlePendingPurchases(deps), timeout])
  open = false
  return current
}
