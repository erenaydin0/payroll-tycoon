/**
 * The Kaşe wallet: account-level, outside the game save (docs/MOBIL_GECIS.md 8.3). A new game, a restore point, a
 * backup import and a save-version bump never touch it. Pure data and a pure reducer; storage is walletStore.ts.
 *
 * Invariant: `balance === earned − spent`, every number a non-negative safe integer, so a negative balance cannot be
 * represented (the validator refuses it) and a spend above the balance is refused by the reducer.
 *
 * Ceremony rule (decision S9): Kaşe for the "Yılın Bordrocusu" ceremony is paid at most once per LOCAL WEEK (weeks
 * start on Monday, `localWeek`), whatever game or company year it comes from: the reward of the best rank held that
 * week. A better rank later in the same week pays only the difference; a week earlier than the stored one (the clock
 * set back) counts as the same week. The amounts stay 15/12/10/8/6/5; the weekly cap keeps the faucet near the design
 * month (about 2 ceremonies a real day would otherwise pay 450–900 Kaşe a month).
 *
 * Store purchases (G1b): `GRANT_PURCHASE` is the only way real money reaches the wallet, and only with a store
 * receipt. Every granted transaction id is kept in `receipts`, so the same receipt never credits twice (a double
 * callback, a restart before the store was told, a restore, a second tab). Non-consumables owned (VIP, the starter
 * pack) are in `iap`: the wallet, not the game save, is the source of truth for VIP. A restore re-grants ownership
 * only; Kaşe is credited on a purchase alone.
 */
import { CEREMONY_KASE, ceremonyKase } from '../goals/ceremony'
import { hasExactKeys, isInt, isPlainObject } from '../guards'
import { ACHIEVEMENT_IDS, achievementById } from './achievements'
import { AD_PLACEMENTS, KASE_ADS_PER_DAY, KASE_PER_AD, type AdPlacementId } from './placements'
import { THEME_KASE, isUnlockId, kaseItem, themeItemId } from './prices'
import { VIP_PRODUCT_ID, isNonConsumableId, storeProduct } from './products'

export const WALLET_VERSION = 3 as const
/** Longest store transaction id accepted (StoreKit and Play ids are far shorter). */
export const RECEIPT_ID_MAX = 256

export interface Wallet {
  version: typeof WALLET_VERSION
  balance: number
  earned: number // lifetime
  spent: number // lifetime
  achievements: Record<string, number> // earned achievement id -> when (epoch ms; 0 when the time was unknown)
  ceremony: { week: number; kase: number } // the local week of the last ceremony payment and the Kaşe paid in it
  owned: string[] // unlocks bought or granted (KASE_ITEMS ids of kind 'unlock')
  ads: { day: number; kase: number } // the local day number and the Kaşe-paying ads rewarded on it
  receipts: string[] // store transaction ids already granted, oldest first (never trimmed: that is the idempotency)
  iap: string[] // non-consumable store products owned (STORE_PRODUCTS ids: 'vip', 'starter_pack')
}

export function emptyWallet(): Wallet {
  return { version: WALLET_VERSION, balance: 0, earned: 0, spent: 0, achievements: {}, ceremony: { week: -1, kase: 0 }, owned: [], ads: { day: -1, kase: 0 }, receipts: [], iap: [] }
}

/**
 * Tooling only (a `?scenario=` debug session, the native probe): every paid theme granted, so a screenshot run can
 * pick any theme. A normal player's wallet never goes through this.
 */
export function withEveryTheme(wallet: Wallet): Wallet {
  let next = wallet
  for (const id of Object.keys(THEME_KASE)) {
    const result = walletReducer(next, { type: 'GRANT_UNLOCK', itemId: themeItemId(id) })
    if (result.ok) next = result.wallet
  }
  return next
}

/** The account holds the VIP entitlement (bought or restored). */
export const hasVip = (wallet: Wallet): boolean => wallet.iap.includes(VIP_PRODUCT_ID)

/** 'purchase': a new or pending store transaction (credits its Kaşe); 'restore': ownership only, never Kaşe. */
export type GrantMode = 'purchase' | 'restore'

export type SpendReason = 'speed-up' | 'service' | 'unlock'

export type WalletAction =
  | { type: 'EARN'; reason: 'achievement'; id: string; now: number }
  | { type: 'EARN'; reason: 'ceremony'; rank: number; week: number }
  | { type: 'EARN'; reason: 'ad'; placement: AdPlacementId; day: number }
  | { type: 'SPEND'; reason: SpendReason; itemId: string; amount: number }
  | { type: 'GRANT_UNLOCK'; itemId: string }
  | { type: 'GRANT_PURCHASE'; productId: string; transactionId: string; mode: GrantMode }

export interface WalletRefusal { code: string; message: string }
export type WalletResult = { ok: true; wallet: Wallet; amount: number } | { ok: false; wallet: Wallet; refusal: WalletRefusal }

const refuse = (wallet: Wallet, code: string, message: string): WalletResult => ({ ok: false, wallet, refusal: { code, message } })

/** Ceremony Kaşe already paid in local week `week` (an earlier week than the stored one counts as the same week). */
export function ceremonyKaseThisWeek(wallet: Wallet, week: number): number {
  return week > wallet.ceremony.week ? 0 : wallet.ceremony.kase
}

/** The Kaşe-paying ads already rewarded on local day `day` (an earlier day than the stored one counts as the same day). */
export function adKaseToday(wallet: Wallet, day: number): number {
  return day > wallet.ads.day ? 0 : wallet.ads.kase
}

function credit(wallet: Wallet, amount: number, change: Partial<Wallet>): WalletResult {
  const balance = wallet.balance + amount
  const earned = wallet.earned + amount
  if (!Number.isSafeInteger(balance) || !Number.isSafeInteger(earned)) return refuse(wallet, 'AMOUNT_OVERFLOW', 'Kaşe tutarı sınırı aştı.')
  return { ok: true, wallet: { ...wallet, ...change, balance, earned }, amount }
}

function grantPurchase(wallet: Wallet, { productId, transactionId, mode }: Extract<WalletAction, { type: 'GRANT_PURCHASE' }>): WalletResult {
  const product = storeProduct(productId)
  if (!product) return refuse(wallet, 'UNKNOWN_PRODUCT', 'Bu ürün oyunda yok.')
  if (!isReceiptId(transactionId)) return refuse(wallet, 'BAD_RECEIPT', 'Satın alma makbuzu geçersiz.')
  if (wallet.receipts.includes(transactionId)) return refuse(wallet, 'RECEIPT_USED', 'Bu satın alma zaten eklenmişti.')
  const receipts = [...wallet.receipts, transactionId]
  if (product.storeType === 'consumable') {
    if (mode === 'restore') return refuse(wallet, 'NOT_RESTORABLE', 'Harcanan Kaşe paketleri geri yüklenmez.')
    return credit(wallet, product.kase + product.bonus, { receipts })
  }
  // A non-consumable already owned (a restore after the purchase, a second receipt for it) only records the receipt.
  if (wallet.iap.includes(productId)) return { ok: true, wallet: { ...wallet, receipts }, amount: 0 }
  const iap = [...wallet.iap, productId]
  return mode === 'purchase' ? credit(wallet, product.kase + product.bonus, { receipts, iap }) : { ok: true, wallet: { ...wallet, receipts, iap }, amount: 0 }
}

const isReceiptId = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= RECEIPT_ID_MAX

export function walletReducer(wallet: Wallet, action: WalletAction): WalletResult {
  switch (action.type) {
    case 'EARN': {
      switch (action.reason) {
        case 'achievement': {
          const tier = achievementById(action.id)
          if (!tier || !tier.available) return refuse(wallet, 'UNKNOWN_ACHIEVEMENT', 'Böyle bir başarım yok.')
          if (Object.hasOwn(wallet.achievements, action.id)) return refuse(wallet, 'ALREADY_EARNED', 'Bu başarım zaten kazanıldı.')
          return credit(wallet, tier.kase, { achievements: { ...wallet.achievements, [action.id]: Math.max(0, Math.trunc(action.now)) } })
        }
        case 'ceremony': {
          if (!isInt(action.rank) || action.rank < 1 || !isInt(action.week) || action.week < 0) return refuse(wallet, 'BAD_CEREMONY', 'Tören bilgisi geçersiz.')
          const paid = ceremonyKaseThisWeek(wallet, action.week)
          const due = ceremonyKase(action.rank) - paid
          if (due <= 0) return refuse(wallet, 'CEREMONY_PAID', 'Bu haftanın tören Kaşesi alındı.')
          return credit(wallet, due, { ceremony: { week: Math.max(action.week, wallet.ceremony.week), kase: paid + due } })
        }
        case 'ad': {
          const placement = AD_PLACEMENTS[action.placement]
          if (!placement?.paysKase) return refuse(wallet, 'AD_NO_KASE', 'Bu reklam Kaşe vermez.')
          if (!isInt(action.day) || action.day < 0) return refuse(wallet, 'BAD_DAY', 'Gün bilgisi geçersiz.')
          const today = adKaseToday(wallet, action.day)
          if (today >= KASE_ADS_PER_DAY) return refuse(wallet, 'AD_KASE_LIMIT', `Bugün reklamdan en çok ${KASE_ADS_PER_DAY} Kaşe kazanılır.`)
          return credit(wallet, KASE_PER_AD, { ads: { day: Math.max(action.day, wallet.ads.day), kase: today + 1 } })
        }
      }
      break
    }
    case 'SPEND': {
      const item = kaseItem(action.itemId)
      if (!item) return refuse(wallet, 'UNKNOWN_ITEM', 'Böyle bir ürün yok.')
      if (!item.available) return refuse(wallet, 'ITEM_UNAVAILABLE', 'Bu ürün henüz açılmadı.')
      if (!isInt(action.amount) || action.amount <= 0) return refuse(wallet, 'BAD_AMOUNT', 'Kaşe tutarı geçersiz.')
      if (item.kind === 'unlock' && wallet.owned.includes(item.id)) return refuse(wallet, 'ALREADY_OWNED', 'Bu zaten sende.')
      if (action.amount > wallet.balance) return refuse(wallet, 'NOT_ENOUGH_KASE', `Yeterli Kaşe yok: ${action.amount} gerekiyor, ${wallet.balance} var.`)
      return {
        ok: true,
        amount: action.amount,
        wallet: { ...wallet, balance: wallet.balance - action.amount, spent: wallet.spent + action.amount, ...(item.kind === 'unlock' && { owned: [...wallet.owned, item.id] }) },
      }
    }
    case 'GRANT_PURCHASE': return grantPurchase(wallet, action)
    case 'GRANT_UNLOCK': {
      if (!isUnlockId(action.itemId)) return refuse(wallet, 'UNKNOWN_ITEM', 'Böyle bir ürün yok.')
      if (wallet.owned.includes(action.itemId)) return refuse(wallet, 'ALREADY_OWNED', 'Bu zaten sende.')
      return { ok: true, amount: 0, wallet: { ...wallet, owned: [...wallet.owned, action.itemId] } }
    }
  }
  return refuse(wallet, 'UNKNOWN_ACTION', 'Geçersiz cüzdan işlemi.')
}

const WALLET_KEYS = ['version', 'balance', 'earned', 'spent', 'achievements', 'ceremony', 'owned', 'ads', 'receipts', 'iap'] as const
const nonNegative = (value: unknown): value is number => isInt(value) && value >= 0

/** Strict: unknown fields, unknown ids, broken arithmetic and impossible counters are refused. Null when valid. */
export function walletProblem(value: unknown): string | null {
  if (!isPlainObject(value) || !hasExactKeys(value, WALLET_KEYS)) return 'Cüzdan yapısı geçersiz.'
  if (value.version !== WALLET_VERSION) return `Desteklenmeyen cüzdan sürümü (${String(value.version)}).`
  const { balance, earned, spent, achievements, ceremony, owned, ads, receipts, iap } = value
  if (!nonNegative(balance) || !nonNegative(earned) || !nonNegative(spent) || earned - spent !== balance) return 'Kaşe bakiyesi tutarsız.'
  if (!isPlainObject(achievements) || !Object.entries(achievements).every(([id, at]) => ACHIEVEMENT_IDS.has(id) && nonNegative(at))) return 'Başarım listesi geçersiz.'
  if (!isPlainObject(ceremony) || !hasExactKeys(ceremony, ['week', 'kase']) || !isInt(ceremony.week) || ceremony.week < -1 || !nonNegative(ceremony.kase) || ceremony.kase > CEREMONY_KASE[0] || (ceremony.week === -1 && ceremony.kase > 0)) return 'Tören ödemesi geçersiz.'
  if (!Array.isArray(owned) || !owned.every(isUnlockId) || new Set(owned).size !== owned.length) return 'Açılan ürünler geçersiz.'
  if (!isPlainObject(ads) || !hasExactKeys(ads, ['day', 'kase']) || !isInt(ads.day) || ads.day < -1 || !nonNegative(ads.kase) || ads.kase > KASE_ADS_PER_DAY) return 'Reklam sayacı geçersiz.'
  if (!Array.isArray(receipts) || !receipts.every(isReceiptId) || new Set(receipts).size !== receipts.length) return 'Satın alma makbuzları geçersiz.'
  if (!Array.isArray(iap) || !iap.every(isNonConsumableId) || new Set(iap).size !== iap.length || iap.length > receipts.length) return 'Satın alınan ürünler geçersiz.'
  return null
}

export const isValidWallet = (value: unknown): value is Wallet => walletProblem(value) === null
