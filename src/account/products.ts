/**
 * The store catalogue: what real money buys (docs/MOBIL_GECIS.md 8.1 and 10, docs/UYGULAMA_PLANI.md "Para kazanma").
 * Pure data. The ids are the product ids created in App Store Connect and Play Console and must never change.
 *
 * Binding limits: real money buys Kaşe and VIP only, never TL (the design's "2/6 aylık net TL" pack contents are
 * dropped); Kaşe never expires; no random contents. The price the player sees is always the store's own localized
 * string (`Product.priceText` from the platform); `referencePrice` is the suggested tier for docs and the test store.
 *
 * - 'kase': consumable packs, bought any number of times; restore never returns them.
 * - 'starter': the first-buyer pack, a NON-consumable so the store itself sells it once per account and restore
 *   brings back its ownership flag (not its Kaşe).
 * - 'vip': non-consumable, permanent; its Kaşe is paid once, on the purchase, never on a restore.
 * `bonus` is real extra Kaşe above the small pack's rate (150 Kaşe for the 59,99 TL tier), never a struck-out price.
 */
export type StoreProductKind = 'kase' | 'starter' | 'vip'

export interface StoreProduct {
  id: string
  kind: StoreProductKind
  /** What the platform store calls the product type. */
  storeType: 'consumable' | 'nonConsumable'
  title: string
  text: string
  kase: number // Kaşe credited on the purchase (base)
  bonus: number // extra Kaşe credited on the purchase, shown apart
  referencePrice: string // suggested App Store Türkiye tier (docs and test store only; never shown from here)
}

export const VIP_PRODUCT_ID = 'vip'
export const STARTER_PRODUCT_ID = 'starter_pack'
export const STORE_PRODUCTS: readonly StoreProduct[] = [
  { id: STARTER_PRODUCT_ID, kind: 'starter', storeType: 'nonConsumable', title: 'Çaycı Başlangıç Paketi', text: 'İlk alışverişe özel, hesap başına bir kez: 150 Kaşe. Süresi dolmaz.', kase: 150, bonus: 0, referencePrice: '29,99 TL' },
  { id: 'kase_small', kind: 'kase', storeType: 'consumable', title: 'Bir Avuç Kaşe', text: '150 Kaşe. Süresi dolmaz.', kase: 150, bonus: 0, referencePrice: '59,99 TL' },
  { id: 'kase_medium', kind: 'kase', storeType: 'consumable', title: 'Kaşe Kesesi', text: '300 Kaşe + 30 ek Kaşe. Süresi dolmaz.', kase: 300, bonus: 30, referencePrice: '119,99 TL' },
  { id: 'kase_large', kind: 'kase', storeType: 'consumable', title: 'Kaşe Çekmecesi', text: '600 Kaşe + 100 ek Kaşe. Süresi dolmaz.', kase: 600, bonus: 100, referencePrice: '239,99 TL' },
  { id: 'kase_huge', kind: 'kase', storeType: 'consumable', title: 'Kaşe Kasası', text: '1.000 Kaşe + 200 ek Kaşe. Süresi dolmaz.', kase: 1_000, bonus: 200, referencePrice: '399,99 TL' },
  { id: VIP_PRODUCT_ID, kind: 'vip', storeType: 'nonConsumable', title: 'Reklamsız Ofis VIP', text: 'Kalıcı: ödüller reklamsız, ay %25 kısa, ofis sen yokken 24 saat çalışır. İlk alışta 450 Kaşe.', kase: 450, bonus: 0, referencePrice: '199,99 TL' },
]

export const STORE_PRODUCT_IDS: readonly string[] = STORE_PRODUCTS.map((product) => product.id)

export function storeProduct(id: string): StoreProduct | undefined {
  return STORE_PRODUCTS.find((product) => product.id === id)
}

/** Products the store keeps for good and restore() returns (VIP, the starter pack's ownership). */
export const isNonConsumableId = (id: unknown): id is string => typeof id === 'string' && storeProduct(id)?.storeType === 'nonConsumable'
