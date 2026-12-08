/**
 * Read-only views for the store screen (G2): the shop rows and what VIP gives. Pure; the localized prices come in
 * from the platform store (`purchases.products(STORE_PRODUCT_IDS)`), never from the catalogue.
 */
import { STORE_PRODUCTS, VIP_PRODUCT_ID, storeProduct, type StoreProductKind } from './products'
import type { AdConsent } from '../platform/consent'
import { hasVip, type Wallet } from './wallet'
import { VIP_OFFLINE_LIMIT_MS, VIP_SHORTER, HOUR_MS } from '../game/clock'

/** The platform `Product` as this view needs it (structurally compatible). */
export interface PricedProduct { id: string; priceText: string }

export interface ShopRow {
  id: string
  kind: StoreProductKind
  title: string
  text: string
  kase: number // Kaşe credited on the purchase, bonus excluded
  bonus?: number // extra Kaşe, only when there is some
  priceLabel: string | null // the store's localized price; null while unknown
  owned: boolean // a non-consumable the account holds (VIP, the starter pack)
  available: boolean // the buy button works
  reason: string | null // why not, when it does not
}

export const SHOP_LOADING = 'Fiyatlar yükleniyor.'
export const SHOP_MISSING = 'Bu ürün şu an satın alınamıyor.'
export const SHOP_OWNED = 'Sende var.'
export const RESTORE_LABEL = 'Satın alımları geri yükle'

/**
 * Every product in catalogue order. `products` is the platform's answer (null while loading). The starter pack is
 * offered until the account owns it, whatever else was bought.
 */
export function shopRows(wallet: Wallet, products: readonly PricedProduct[] | null): ShopRow[] {
  return STORE_PRODUCTS.map((product): ShopRow => {
    const owned = product.storeType === 'nonConsumable' && wallet.iap.includes(product.id)
    const priced = products?.find((p) => p.id === product.id) ?? null
    const reason = owned ? SHOP_OWNED : products === null ? SHOP_LOADING : priced ? null : SHOP_MISSING
    return {
      id: product.id,
      kind: product.kind,
      title: product.title,
      text: product.text,
      kase: product.kase,
      ...(product.bonus > 0 && { bonus: product.bonus }),
      priceLabel: priced?.priceText ?? null,
      owned,
      available: reason === null,
      reason,
    }
  })
}

export interface VipView {
  owned: boolean
  perks: { title: string; text: string }[]
}

/** What VIP gives (docs/MOBIL_GECIS.md 10 and 11); the numbers come from the rules that apply them. */
export function vipView(wallet: Wallet): VipView {
  return {
    owned: hasVip(wallet),
    perks: [
      { title: 'Reklamsız ödüller', text: 'Ödüllü reklamların ödülü reklam izlemeden gelir; günlük sınırlar aynı.' },
      { title: `Ay %${VIP_SHORTER} kısa`, text: 'Oyun ayı daha çabuk kapanır (sıradaki haftadan geçerli).' },
      { title: `Ofis ${VIP_OFFLINE_LIMIT_MS / HOUR_MS} saat çalışır`, text: 'Sen yokken ofis kapanmadan önce daha uzun çalışır.' },
      { title: `${storeProduct(VIP_PRODUCT_ID)!.kase} Kaşe`, text: 'İlk satın almada bir kez; geri yüklemede verilmez.' },
    ],
  }
}

export interface AdPreferenceView {
  on: boolean // personalised ads allowed
  note: string
}

const AD_PREFERENCE_NOTE = 'Kapalıyken de bir reklam düğmesine basarsan reklam görürsün; yalnızca ilgi alanına göre seçilmez.'

/** The "Reklam tercihi" switch for the three consent states ('unknown' = not asked yet, shown as off). */
export function adPreferenceView(consent: AdConsent): AdPreferenceView {
  if (consent === 'granted') return { on: true, note: 'Açık · reklamlar ilgi alanına göre seçilebilir. İstediğin an kapatırsın.' }
  if (consent === 'denied') return { on: false, note: `Kapalı · ${AD_PREFERENCE_NOTE}` }
  return { on: false, note: `Henüz sorulmadı, kapalı sayılır · ${AD_PREFERENCE_NOTE}` }
}

/** The status line of the Profile "Satın alımlar" group. */
export const VIP_STATUS_TEXT = { owned: 'VIP sende · reklamsız ödüller, kısa ay, 24 saat çalışan ofis', none: 'VIP yok · Kaşe sayfasındaki mağazadan alınır' } as const
