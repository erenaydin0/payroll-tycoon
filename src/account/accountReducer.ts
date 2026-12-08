/**
 * The app-level reducer: it owns the game and the account wallet together, so an action that costs Kaşe takes the
 * payment and makes the game change in one step, or does neither. Everything a screen sends goes through here.
 *
 * - Paid time actions (`BUY_FINISH_MONTH`, `BUY_VACATION`): time is processed up to `now`, the price is read from that
 *   state, the wallet must hold it (otherwise game and wallet stay exactly as they were), the game takes the paid
 *   action with the amount, and only a game success debits the wallet.
 * - `AD_REWARD`: the screen reports a rewarded ad (or a VIP skip); the placement's game reward runs, then 1 Kaşe when
 *   the placement pays Kaşe and the account's daily cap allows it.
 * - After every step the account collects what the game earned: ceremony Kaşe for the ceremonies held in this step
 *   (the best rank among them, at most once per local week, see wallet.ts), and achievements newly satisfied (each
 *   once). Ceremony Kaşe needs the real time of the step: an action without `now` (step mode, LOAD_STATE) pays none. This reads records the game keeps at month close, so it
 *   is cheap, and a long `TICK` cannot skip a tier.
 * Bots and step-mode tests keep calling `gameReducer` directly; the account layer is not needed to play.
 */
import { gameReducer, type GameAction, type GameState } from '../game'
import type { AppAction } from '../app/boot'
import { DAY_MS, HOUR_MS, MINUTE_MS, VACATION_KASE, VACATION_MAX_DAYS, finishCost, localDay, localWeek, officeClosed } from '../game/clock'
import type { CeremonyResult } from '../goals/ceremony'
import { achievementById, newAchievements } from './achievements'
import { goalFacts } from './facts'
import { AD_PLACEMENTS, isAdPlacementId, type AdPlacementId } from './placements'
import { kaseItem } from './prices'
import { buyPeople, type BuyPeopleAction } from './paidPeople'
import { walletReducer, type Wallet, type WalletAction } from './wallet'

export interface AccountNotice {
  kind: 'success' | 'info' | 'warning'
  code: string
  message: string
}

export interface Account {
  game: GameState
  wallet: Wallet
  /** What the account layer did in the last step (a payment, a refusal, Kaşe earned), for a toast. */
  notice: AccountNotice | null
  /** Achievement ids awarded by the last step, in catalog order. */
  awarded: string[]
}

export type AccountAction =
  | AppAction
  | { type: 'BUY_FINISH_MONTH'; now: number; utcOffset?: number }
  | { type: 'BUY_VACATION'; now: number; utcOffset?: number }
  | { type: 'AD_REWARD'; placement: AdPlacementId; now: number; utcOffset?: number }
  | { type: 'BUY_ITEM'; itemId: string } // an unlock (a theme today)
  | BuyPeopleAction // a Kaşe-paid people service (paidPeople.ts)

/** The dispatch the app shell hands to screens: every game action plus the account's own (paid time, ads, unlocks). */
export type AccountDispatch = (action: AccountAction) => void

/** The hour of the day when watching a month close earns "Gece kuşu". */
export const NIGHT_OWL_HOUR = 3

export function initAccount(game: GameState, wallet: Wallet): Account {
  return { game, wallet, notice: null, awarded: [] }
}

const refuse = (account: Account, code: string, message: string): Account => ({ ...account, notice: { kind: 'warning', code, message }, awarded: [] })

const actionNow = (action: AccountAction, game: GameState): number => ('now' in action && typeof action.now === 'number' ? action.now : game.clock?.lastTickAt ?? 0)

const actionOffset = (action: AccountAction): number => ('utcOffset' in action && typeof action.utcOffset === 'number' ? action.utcOffset : 0)

const ceremonyKey = (c: CeremonyResult) => `${c.year}:${c.month}`

/** Ceremonies recorded by this step (not the history the state already held). */
export function newCeremonies(before: GameState, after: GameState): CeremonyResult[] {
  const list = after.career?.ceremonies ?? []
  if (after.career === before.career || list.length === 0) return []
  const known = new Set((before.career?.ceremonies ?? []).map(ceremonyKey))
  return list.filter((c) => !known.has(ceremonyKey(c)))
}

/** The player watched a month close at NIGHT_OWL_HOUR local time: the app was in front, the office open. */
function watchedNightClose(before: GameState, after: GameState, action: AccountAction): boolean {
  if (!('now' in action) || typeof action.now !== 'number' || action.type === 'APP_RESUME') return false
  if (!before.clock || !after.clock || before.clock.away || after.clock.away || officeClosed(before.clock) || after.month <= before.month) return false
  const ms = action.now + actionOffset(action) * MINUTE_MS
  return Math.floor((((ms % DAY_MS) + DAY_MS) % DAY_MS) / HOUR_MS) === NIGHT_OWL_HOUR
}

/** Ceremony Kaşe still due, then achievements newly satisfied. */
function collect(before: Account, game: GameState, start: Wallet, action: AccountAction, notice: AccountNotice | null): Account {
  let wallet = start
  const earnedText: string[] = []
  const earn = (walletAction: WalletAction, text: (amount: number) => string) => {
    const result = walletReducer(wallet, walletAction)
    if (!result.ok) return false
    wallet = result.wallet
    earnedText.push(text(result.amount))
    return true
  }
  const held = 'now' in action && typeof action.now === 'number' ? newCeremonies(before.game, game) : []
  if (held.length > 0 && 'now' in action && typeof action.now === 'number') {
    const best = held.reduce((top, c) => (c.rank < top.rank ? c : top))
    earn({ type: 'EARN', reason: 'ceremony', rank: best.rank, week: localWeek(action.now, actionOffset(action)) }, (amount) => `Yılın Bordrocusu ${best.year}. yıl: +${amount} Kaşe`)
  }
  const awarded: string[] = []
  const nightOwl = watchedNightClose(before.game, game, action)
  if (nightOwl || game.portfolio !== before.game.portfolio || game.career !== before.game.career) {
    const now = actionNow(action, game)
    for (const tier of newAchievements(goalFacts(game, nightOwl), wallet.achievements)) {
      if (earn({ type: 'EARN', reason: 'achievement', id: tier.id, now }, (amount) => `Başarım: ${achievementById(tier.id)!.title} +${amount} Kaşe`)) awarded.push(tier.id)
    }
  }
  const message = [notice?.message, ...earnedText].filter(Boolean).join(' · ')
  return {
    game,
    wallet,
    awarded,
    notice: earnedText.length > 0 ? { kind: notice?.kind ?? 'success', code: notice?.code ?? 'KASE_EARNED', message } : notice,
  }
}

const running = (game: GameState) => !!game.clock && !!game.portfolio && game.phase === 'week'

function buyFinishMonth(account: Account, action: Extract<AccountAction, { type: 'BUY_FINISH_MONTH' }>): Account {
  const { now, utcOffset } = action
  const ticked = gameReducer(account.game, { type: 'TICK', now, utcOffset })
  if (!running(ticked)) return refuse(account, 'INVALID_PHASE', 'Saat henüz çalışmıyor.')
  const cost = finishCost(ticked.portfolio!)
  if (account.wallet.balance < cost) return refuse(account, 'NOT_ENOUGH_KASE', `Ayı bitirmek için ${cost} Kaşe gerekiyor; ${account.wallet.balance} Kaşe var.`)
  const next = gameReducer(ticked, { type: 'FINISH_MONTH', now, kase: cost })
  if (next.feedback?.code !== 'MONTH_FINISHED') return collect(account, next, account.wallet, { type: 'TICK', now, utcOffset }, null)
  const paid = walletReducer(account.wallet, { type: 'SPEND', reason: 'speed-up', itemId: 'finish-month', amount: cost })
  if (!paid.ok) return refuse(account, paid.refusal.code, paid.refusal.message)
  return collect(account, next, paid.wallet, action, { kind: 'success', code: 'KASE_SPENT', message: `${cost} Kaşe ödendi.` })
}

function buyVacation(account: Account, action: Extract<AccountAction, { type: 'BUY_VACATION' }>): Account {
  const { now, utcOffset } = action
  if (account.wallet.balance < VACATION_KASE) return refuse(account, 'NOT_ENOUGH_KASE', `Tatil modu için ${VACATION_KASE} Kaşe gerekiyor; ${account.wallet.balance} Kaşe var.`)
  const next = gameReducer(account.game, { type: 'START_VACATION', now, days: VACATION_MAX_DAYS, kase: VACATION_KASE })
  if (next.feedback?.code !== 'VACATION_STARTED') return collect(account, next, account.wallet, { type: 'TICK', now, utcOffset }, null)
  const paid = walletReducer(account.wallet, { type: 'SPEND', reason: 'speed-up', itemId: 'vacation', amount: VACATION_KASE })
  if (!paid.ok) return refuse(account, paid.refusal.code, paid.refusal.message)
  return collect(account, next, paid.wallet, action, { kind: 'success', code: 'KASE_SPENT', message: `${VACATION_KASE} Kaşe ödendi.` })
}

/** The game reward of each built placement and the feedback code that means it was given. */
const AD_GAME_REWARD: Partial<Record<AdPlacementId, { action: (now: number, utcOffset?: number) => GameAction; success: string }>> = {
  'week-skip': { action: (now, utcOffset) => ({ type: 'AD_SKIP', now, utcOffset }), success: 'AD_SKIP' },
  'away-bonus': { action: (now, utcOffset) => ({ type: 'CLAIM_AWAY_BONUS', now, utcOffset }), success: 'AWAY_BONUS' },
}

function adReward(account: Account, action: Extract<AccountAction, { type: 'AD_REWARD' }>): Account {
  if (!isAdPlacementId(action.placement)) return refuse(account, 'UNKNOWN_PLACEMENT', 'Böyle bir reklam noktası yok.')
  const placement = AD_PLACEMENTS[action.placement]
  const reward = AD_GAME_REWARD[action.placement]
  if (!placement.built || !reward) return refuse(account, 'PLACEMENT_UNAVAILABLE', 'Bu reklam noktası henüz yok.')
  if ((account.game.portfolio?.level ?? 1) < placement.minLevel) return refuse(account, 'AD_LOCKED', 'Garajda reklam yok.')
  const next = gameReducer(account.game, reward.action(action.now, action.utcOffset))
  if (next.feedback?.code !== reward.success) return collect(account, next, account.wallet, action, null)
  if (!placement.paysKase) return collect(account, next, account.wallet, action, null)
  const kase = walletReducer(account.wallet, { type: 'EARN', reason: 'ad', placement: placement.id, day: localDay(action.now, action.utcOffset) })
  return kase.ok
    ? collect(account, next, kase.wallet, action, { kind: 'success', code: 'AD_KASE', message: `+${kase.amount} Kaşe` })
    : collect(account, next, account.wallet, action, { kind: 'info', code: kase.refusal.code, message: kase.refusal.message })
}

function buyItem(account: Account, itemId: string): Account {
  const item = kaseItem(itemId)
  if (!item) return refuse(account, 'UNKNOWN_ITEM', 'Böyle bir ürün yok.')
  if (item.kind !== 'unlock') return refuse(account, 'NOT_AN_UNLOCK', 'Bu ürün kendi düğmesinden alınır.')
  if (itemId === 'tekir') return refuse(account, 'USE_HIRE', 'Tekir Abi Ekip ekranından işe alınır.')
  const paid = walletReducer(account.wallet, { type: 'SPEND', reason: 'unlock', itemId, amount: item.price })
  if (!paid.ok) return refuse(account, paid.refusal.code, paid.refusal.message)
  return { ...account, wallet: paid.wallet, awarded: [], notice: { kind: 'success', code: 'UNLOCKED', message: `${item.name} açıldı · ${item.price} Kaşe ödendi.` } }
}

export function accountReducer(account: Account, action: AccountAction): Account {
  switch (action.type) {
    case 'BUY_FINISH_MONTH': return buyFinishMonth(account, action)
    case 'BUY_VACATION': return buyVacation(account, action)
    case 'AD_REWARD': return adReward(account, action)
    case 'BUY_ITEM': return buyItem(account, action.itemId)
    case 'BUY_PEOPLE': {
      const out = buyPeople(account.game, account.wallet, action)
      if (!out.ok) return out.game ? { ...collect(account, out.game, account.wallet, action, null), notice: { kind: 'warning', code: out.code, message: out.message } } : refuse(account, out.code, out.message)
      return collect(account, out.game, out.wallet, action, { kind: 'success', code: 'KASE_SPENT', message: `${out.game.feedback?.message ?? ''} · ${out.price} Kaşe ödendi.` })
    }
    case 'LOAD_STATE': return collect(account, action.state, account.wallet, action, null)
    default: {
      const game = gameReducer(account.game, action)
      if (game === account.game) return account.notice || account.awarded.length > 0 ? { ...account, notice: null, awarded: [] } : account
      return collect(account, game, account.wallet, action, null)
    }
  }
}
