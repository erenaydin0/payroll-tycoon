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
 */
import { CEREMONY_KASE, ceremonyKase } from '../goals/ceremony'
import { hasExactKeys, isInt, isPlainObject } from '../guards'
import { ACHIEVEMENT_IDS, achievementById } from './achievements'
import { AD_PLACEMENTS, KASE_ADS_PER_DAY, KASE_PER_AD, type AdPlacementId } from './placements'
import { THEME_KASE, isUnlockId, kaseItem, themeItemId } from './prices'

export const WALLET_VERSION = 2 as const

export interface Wallet {
  version: typeof WALLET_VERSION
  balance: number
  earned: number // lifetime
  spent: number // lifetime
  achievements: Record<string, number> // earned achievement id -> when (epoch ms; 0 when the time was unknown)
  ceremony: { week: number; kase: number } // the local week of the last ceremony payment and the Kaşe paid in it
  owned: string[] // unlocks bought or granted (KASE_ITEMS ids of kind 'unlock')
  ads: { day: number; kase: number } // the local day number and the Kaşe-paying ads rewarded on it
}

export function emptyWallet(): Wallet {
  return { version: WALLET_VERSION, balance: 0, earned: 0, spent: 0, achievements: {}, ceremony: { week: -1, kase: 0 }, owned: [], ads: { day: -1, kase: 0 } }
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

export type SpendReason = 'speed-up' | 'service' | 'unlock'

export type WalletAction =
  | { type: 'EARN'; reason: 'achievement'; id: string; now: number }
  | { type: 'EARN'; reason: 'ceremony'; rank: number; week: number }
  | { type: 'EARN'; reason: 'ad'; placement: AdPlacementId; day: number }
  | { type: 'EARN'; reason: 'purchase'; amount: number; ref: string } // store packages (the purchase layer, G1)
  | { type: 'SPEND'; reason: SpendReason; itemId: string; amount: number }
  | { type: 'GRANT_UNLOCK'; itemId: string }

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
        case 'purchase': {
          if (!isInt(action.amount) || action.amount <= 0) return refuse(wallet, 'BAD_AMOUNT', 'Kaşe tutarı geçersiz.')
          return credit(wallet, action.amount, {})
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
    case 'GRANT_UNLOCK': {
      if (!isUnlockId(action.itemId)) return refuse(wallet, 'UNKNOWN_ITEM', 'Böyle bir ürün yok.')
      if (wallet.owned.includes(action.itemId)) return refuse(wallet, 'ALREADY_OWNED', 'Bu zaten sende.')
      return { ok: true, amount: 0, wallet: { ...wallet, owned: [...wallet.owned, action.itemId] } }
    }
  }
  return refuse(wallet, 'UNKNOWN_ACTION', 'Geçersiz cüzdan işlemi.')
}

const WALLET_KEYS = ['version', 'balance', 'earned', 'spent', 'achievements', 'ceremony', 'owned', 'ads'] as const
const nonNegative = (value: unknown): value is number => isInt(value) && value >= 0

/** Strict: unknown fields, unknown ids, broken arithmetic and impossible counters are refused. Null when valid. */
export function walletProblem(value: unknown): string | null {
  if (!isPlainObject(value) || !hasExactKeys(value, WALLET_KEYS)) return 'Cüzdan yapısı geçersiz.'
  if (value.version !== WALLET_VERSION) return `Desteklenmeyen cüzdan sürümü (${String(value.version)}).`
  const { balance, earned, spent, achievements, ceremony, owned, ads } = value
  if (!nonNegative(balance) || !nonNegative(earned) || !nonNegative(spent) || earned - spent !== balance) return 'Kaşe bakiyesi tutarsız.'
  if (!isPlainObject(achievements) || !Object.entries(achievements).every(([id, at]) => ACHIEVEMENT_IDS.has(id) && nonNegative(at))) return 'Başarım listesi geçersiz.'
  if (!isPlainObject(ceremony) || !hasExactKeys(ceremony, ['week', 'kase']) || !isInt(ceremony.week) || ceremony.week < -1 || !nonNegative(ceremony.kase) || ceremony.kase > CEREMONY_KASE[0] || (ceremony.week === -1 && ceremony.kase > 0)) return 'Tören ödemesi geçersiz.'
  if (!Array.isArray(owned) || !owned.every(isUnlockId) || new Set(owned).size !== owned.length) return 'Açılan ürünler geçersiz.'
  if (!isPlainObject(ads) || !hasExactKeys(ads, ['day', 'kase']) || !isInt(ads.day) || ads.day < -1 || !nonNegative(ads.kase) || ads.kase > KASE_ADS_PER_DAY) return 'Reklam sayacı geçersiz.'
  return null
}

export const isValidWallet = (value: unknown): value is Wallet => walletProblem(value) === null
