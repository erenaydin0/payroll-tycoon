/**
 * In-app purchases of the premium currency (Kaşe) and one-off unlocks. The default provider has no products and
 * every purchase fails; a real store plugin is one adapter file away (docs/MAGAZA_HAZIRLIK.md).
 *
 * Crash safety: buy() returns a receipt that stays "pending" until the game has granted the goods and calls
 * finish(transactionId). Receipts that were paid but never finished come back from pending() on the next start, so
 * a crash between payment and grant loses nothing. The game must make granting idempotent per transactionId.
 */
export interface Product {
  id: string
  kind: 'consumable' | 'nonConsumable'
  title: string
  description: string
  /** The price as the store formats it for the player's country, for example "₺49,99". */
  priceText: string
}

export interface Receipt {
  productId: string
  transactionId: string
  /** Epoch milliseconds. */
  purchasedAt: number
}

export type BuyResult =
  | { status: 'purchased'; receipt: Receipt }
  | { status: 'cancelled' }
  /** Waiting for approval (Ask to Buy, a delayed payment): nothing to grant yet; the receipt comes back from pending(). */
  | { status: 'pending' }
  /** reason is a short Turkish sentence that can be shown to the player as it is. */
  | { status: 'failed'; reason: string }

export interface Purchases {
  /** The known products among `ids`, with the store's own titles and prices. Unknown ids are left out. */
  products(ids: string[]): Promise<Product[]>
  buy(id: string): Promise<BuyResult>
  /** Receipts of non-consumable products the player owns (a new install or device). */
  restore(): Promise<Receipt[]>
  /** Paid for but not yet finished. */
  pending(): Promise<Receipt[]>
  /** The goods are granted: acknowledge the transaction so it is not returned again. Unknown ids are ignored. */
  finish(transactionId: string): Promise<void>
}

export const NO_STORE_REASON = 'Mağaza bu sürümde etkin değil.'

/** The production default and the fallback before boot: nothing for sale. */
export const noPurchases: Purchases = {
  products: () => Promise.resolve([]),
  buy: () => Promise.resolve({ status: 'failed', reason: NO_STORE_REASON }),
  restore: () => Promise.resolve([]),
  pending: () => Promise.resolve([]),
  finish: () => Promise.resolve(),
}
