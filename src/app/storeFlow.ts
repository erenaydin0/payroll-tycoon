/**
 * The purchase flow (G1b): buy, settle unfinished purchases, restore. Plain async functions with injected
 * dependencies, so every rule is tested without React or a real store (storeFlow.test.ts).
 *
 * Order of every grant: the store hands a receipt → `grant` credits it into the wallet and the wallet is on disk →
 * only then `purchases.finish(transactionId)`. If the app dies anywhere before finish, the store returns the receipt
 * from `pending()` at the next start and `settlePendingPurchases` grants it; the wallet's receipt ledger makes every
 * repeat (double callback, restart after the grant, restore after the purchase, another tab) a no-op that is
 * finished again. Nothing is granted without a receipt; a cancelled, failed or pending purchase changes nothing.
 */
import type { Purchases, Receipt } from '../platform/purchases'
import type { SaveStorage } from '../save'
import { storeProduct } from '../account/products'
import { isValidWallet, walletReducer, type GrantMode, type Wallet } from '../account/wallet'
import { WALLET_STORAGE_KEY, saveWallet } from '../account/walletStore'
import { grantMessage } from '../account/accountReducer'

/** What a grant did. `stored`: the wallet holding this receipt is on disk, so the store may be told (finish). */
export type GrantOutcome =
  | { status: 'granted'; kase: number; added: boolean; stored: true } // added: a non-consumable newly owned
  | { status: 'duplicate'; stored: true }
  | { status: 'refused'; code: string; message: string; stored: false }
  | { status: 'unsaved'; message: string; stored: false }

export interface StoreDeps {
  purchases: Purchases
  /** Credits a receipt into the account wallet and writes it to disk (createWalletGrant). */
  grant: (receipt: Receipt, mode: GrantMode) => Promise<GrantOutcome>
}

export const STORE_TEXT = {
  cancelled: 'Satın alma iptal edildi.',
  failed: 'Satın alma tamamlanamadı.',
  pending: 'Ödeme onay bekliyor. Onaylanınca ürün kendiliğinden eklenir.',
  unavailable: 'Bu ürün şu an satın alınamıyor.',
  owned: 'Bu ürüne zaten sahipsin.',
  busy: 'Başka bir satın alma sürüyor.',
  duplicate: 'Bu satın alma zaten eklenmişti.',
  unsaved: 'Ödeme alındı ama kaydedilemedi. Oyun yeniden açılınca ürün eklenecek.',
  restoreNone: 'Geri yüklenecek yeni satın alma bulunamadı.',
  restoreFailed: 'Satın almalar geri yüklenemedi. Bağlantını kontrol edip yeniden dene.',
} as const

export type PurchaseOutcome =
  | { status: 'granted'; productId: string; kase: number; message: string }
  | { status: 'duplicate' | 'cancelled' | 'pending' | 'unavailable' | 'owned' | 'busy' | 'unsaved'; message: string }
  | { status: 'failed'; message: string }

export type RestoreOutcome =
  | { status: 'restored'; productIds: string[]; message: string }
  | { status: 'nothing'; message: string }
  | { status: 'failed'; message: string }

let buying = false

/**
 * One purchase, start to finish. `wallet` is the account wallet now (to refuse a non-consumable already owned
 * before the store sheet opens). Returns a typed result; `message` is the toast text.
 */
export async function buyProduct(productId: string, wallet: Wallet, deps: StoreDeps): Promise<PurchaseOutcome> {
  const product = storeProduct(productId)
  if (!product) return { status: 'unavailable', message: STORE_TEXT.unavailable }
  if (product.storeType === 'nonConsumable' && wallet.iap.includes(productId)) return { status: 'owned', message: STORE_TEXT.owned }
  if (buying) return { status: 'busy', message: STORE_TEXT.busy }
  buying = true
  try {
    const listed = await deps.purchases.products([productId])
    if (!listed.some((p) => p.id === productId)) return { status: 'unavailable', message: STORE_TEXT.unavailable }
    const result = await deps.purchases.buy(productId)
    if (result.status === 'cancelled') return { status: 'cancelled', message: STORE_TEXT.cancelled }
    if (result.status === 'pending') return { status: 'pending', message: STORE_TEXT.pending }
    if (result.status === 'failed') return { status: 'failed', message: result.reason || STORE_TEXT.failed }
    // A receipt for another product than asked is still a paid receipt: grant what it says.
    const receipt = result.receipt
    const outcome = await grantAndFinish(receipt, 'purchase', deps)
    if (outcome.status === 'granted') return { status: 'granted', productId: receipt.productId, kase: outcome.kase, message: grantMessage(receipt.productId, outcome.kase, 'purchase') }
    if (outcome.status === 'duplicate') return { status: 'duplicate', message: STORE_TEXT.duplicate }
    if (outcome.status === 'unsaved') return { status: 'unsaved', message: STORE_TEXT.unsaved }
    return { status: 'failed', message: outcome.message }
  } catch {
    return { status: 'failed', message: STORE_TEXT.failed }
  } finally {
    buying = false
  }
}

async function grantAndFinish(receipt: Receipt, mode: GrantMode, deps: StoreDeps): Promise<GrantOutcome> {
  const outcome = await deps.grant(receipt, mode)
  if (outcome.stored) await deps.purchases.finish(receipt.transactionId)
  return outcome
}

/**
 * The boot step (and before a restore): every paid but unfinished transaction is granted once and finished.
 * Receipts of unknown products stay unfinished (a newer catalogue may know them). Returns the grants made.
 */
export async function settlePendingPurchases(deps: StoreDeps): Promise<{ receipt: Receipt; outcome: GrantOutcome }[]> {
  const done: { receipt: Receipt; outcome: GrantOutcome }[] = []
  let pending: Receipt[]
  try {
    pending = await deps.purchases.pending()
  } catch {
    return done
  }
  for (const receipt of pending) {
    if (!storeProduct(receipt.productId)) continue
    done.push({ receipt, outcome: await grantAndFinish(receipt, 'purchase', deps) })
  }
  return done
}

/**
 * "Satın alımları geri yükle": settles unfinished purchases first (so a paid VIP gets its Kaşe), then re-grants the
 * non-consumables the store returns. Consumed Kaşe packs are never re-credited (the wallet refuses them).
 */
export async function restorePurchases(deps: StoreDeps): Promise<RestoreOutcome> {
  await settlePendingPurchases(deps)
  let receipts: Receipt[]
  try {
    receipts = await deps.purchases.restore()
  } catch {
    return { status: 'failed', message: STORE_TEXT.restoreFailed }
  }
  const restored: string[] = []
  for (const receipt of receipts) {
    const product = storeProduct(receipt.productId)
    if (!product || product.storeType !== 'nonConsumable') continue
    const outcome = await grantAndFinish(receipt, 'restore', deps)
    if (outcome.status === 'granted' && outcome.added && !restored.includes(product.id)) restored.push(product.id)
  }
  if (restored.length === 0) return { status: 'nothing', message: STORE_TEXT.restoreNone }
  return { status: 'restored', productIds: restored, message: `Geri yüklendi: ${restored.map((id) => storeProduct(id)!.title).join(', ')}.` }
}

export interface WalletGrantDeps {
  storage: SaveStorage
  /** Resolves once storage writes are on disk (the platform storage's flush). */
  flush: () => Promise<void>
  /** The wallet the app holds now (liveWallet()). */
  current: () => Wallet
  /** Tells the app (the shell's GRANT_PURCHASE) so screens show the grant; called after the write. */
  publish: (receipt: Receipt, mode: GrantMode) => void
}

function storedWallet(storage: SaveStorage): Wallet | null {
  try {
    const raw = storage.getItem(WALLET_STORAGE_KEY)
    const parsed: unknown = raw === null ? null : JSON.parse(raw)
    return isValidWallet(parsed) ? parsed : null
  } catch {
    return null
  }
}

/**
 * The grant used by the app: the receipt is checked against the STORED wallet too (another tab may have granted it),
 * credited into the app's wallet, written and flushed; only a wallet on disk counts as granted.
 */
export function createWalletGrant({ storage, flush, current, publish }: WalletGrantDeps) {
  return async (receipt: Receipt, mode: GrantMode): Promise<GrantOutcome> => {
    if (storedWallet(storage)?.receipts.includes(receipt.transactionId)) return { status: 'duplicate', stored: true }
    const base = current()
    const result = walletReducer(base, { type: 'GRANT_PURCHASE', productId: receipt.productId, transactionId: receipt.transactionId, mode })
    // Granted in memory before but never written (a failed write): write it now, then it may be finished.
    if (!result.ok && result.refusal.code !== 'RECEIPT_USED') return { status: 'refused', code: result.refusal.code, message: result.refusal.message, stored: false }
    const next = result.ok ? result.wallet : base
    const saved = saveWallet(storage, next)
    if (!saved.ok) return { status: 'unsaved', message: saved.message, stored: false }
    try {
      await flush()
    } catch {
      return { status: 'unsaved', message: STORE_TEXT.unsaved, stored: false }
    }
    if (!result.ok) return { status: 'duplicate', stored: true }
    publish(receipt, mode)
    return { status: 'granted', kase: result.amount, added: next.iap.length > base.iap.length, stored: true }
  }
}
