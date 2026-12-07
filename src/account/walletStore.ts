/**
 * Where the wallet lives: its own key, `payroll-tycoon.wallet`, in the platform storage (never inside the game save,
 * so a new game, a restore, a backup import and a SAVE_VERSION bump leave it alone).
 *
 * Corruption follows the save's rule "nothing is silently reset": an unreadable, invalid or newer-version wallet is
 * copied aside to `payroll-tycoon.wallet.bad` (a list, newest last) before the game starts an empty one and says so.
 * If the copy cannot be written, the bad value stays in place and every wallet write is refused until it can be.
 */
import type { SaveStorage } from '../save'
import { emptyWallet, isValidWallet, walletProblem, type Wallet } from './wallet'

export const WALLET_STORAGE_KEY = 'payroll-tycoon.wallet'
export const WALLET_BAD_KEY = 'payroll-tycoon.wallet.bad'
/** Bad wallets kept aside; the oldest go first. */
export const WALLET_BAD_MAX = 5

export type WalletLoad = { wallet: Wallet; issue: string | null }
export type WalletSave = { ok: true } | { ok: false; message: string }

/** The wallet the running app holds, for synchronous readers outside React (theme ownership). */
let live: Wallet = emptyWallet()
export const liveWallet = (): Wallet => live
/** The app's wallet changed (also when it could not be written, e.g. in a stale tab): readers see what the player holds. */
export const setLiveWallet = (wallet: Wallet): void => { live = wallet }

function badList(storage: SaveStorage): string[] {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(WALLET_BAD_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

/** Keeps `raw` in the bad list (once). False when it could not be written. */
function setAside(storage: SaveStorage, raw: string): boolean {
  try {
    const list = badList(storage)
    if (!list.includes(raw)) storage.setItem(WALLET_BAD_KEY, JSON.stringify([...list, raw].slice(-WALLET_BAD_MAX)))
    return true
  } catch {
    return false
  }
}

/** Null when `raw` is a valid wallet; otherwise why not. */
function rawProblem(raw: string): string | null {
  try {
    return walletProblem(JSON.parse(raw))
  } catch {
    return 'Cüzdan geçersiz JSON içeriyor.'
  }
}

export function loadWallet(storage: SaveStorage): WalletLoad {
  let raw: string | null
  try {
    raw = storage.getItem(WALLET_STORAGE_KEY)
  } catch {
    live = emptyWallet()
    return { wallet: live, issue: 'Kaşe cüzdanı okunamadı; bu oturumda kazanılan Kaşe kaydedilemeyebilir.' }
  }
  if (raw === null) {
    live = emptyWallet()
    return { wallet: live, issue: null }
  }
  const problem = rawProblem(raw)
  if (problem === null) {
    const parsed: unknown = JSON.parse(raw)
    live = isValidWallet(parsed) ? parsed : emptyWallet()
    return { wallet: live, issue: null }
  }
  live = emptyWallet()
  return setAside(storage, raw)
    ? { wallet: live, issue: `Kaşe cüzdanı bozuk (${problem}) Eski kopya ayrı saklandı; cüzdan boş başladı.` }
    : { wallet: live, issue: `Kaşe cüzdanı bozuk (${problem}) Kopyası alınamadığı için üzerine yazılmayacak.` }
}

/** Writes a validated wallet. A stored value that is bad and not yet kept aside is never overwritten. */
export function saveWallet(storage: SaveStorage, wallet: Wallet): WalletSave {
  const problem = walletProblem(wallet)
  if (problem !== null) return { ok: false, message: `Geçersiz cüzdan: ${problem}` }
  try {
    const current = storage.getItem(WALLET_STORAGE_KEY)
    if (current !== null && rawProblem(current) !== null && !setAside(storage, current)) {
      return { ok: false, message: 'Bozuk cüzdanın kopyası alınamadı; üzerine yazılmadı.' }
    }
    storage.setItem(WALLET_STORAGE_KEY, JSON.stringify(wallet))
  } catch {
    return { ok: false, message: 'Kaşe cüzdanı yazılamadı; önceki hâli korunuyor.' }
  }
  live = wallet
  return { ok: true }
}

/** Bad wallets kept aside, oldest first (for support and recovery screens). */
export function setAsideWallets(storage: SaveStorage): string[] {
  return badList(storage)
}
