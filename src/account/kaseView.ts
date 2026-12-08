/**
 * What the Kaşe screens ask beyond selectors.ts: the paid time actions' state (can it be bought now, and if not why),
 * the shelf of things Kaşe buys today, a theme's offer, and what a ceremony's reward line says. Pure; screens only
 * draw these, the account reducer still decides every purchase.
 */
import type { GameState } from '../game'
import { VACATION_KASE, VACATION_MAX_DAYS, finishCost, onVacation } from '../game/clock'
import { isPeopleItem } from './paidPeople'
import { isSalesItem } from './paidSales'
import { THEME_KASE, themeItemId } from './prices'
import { CEREMONY_KASE_TAKEN, ceremonyKaseWeek, kasePriceList, type CeremonyView, type PriceRow } from './selectors'
import type { Wallet } from './wallet'

/** "120 Kaşe gerekiyor, 45 var": one sentence for every short balance. */
export const shortKaseText = (price: number, balance: number): string => `${price} Kaşe gerekiyor, ${balance} var`

/** "14 Ara 12:30": a moment for a line of text (device local time). */
export const whenText = (ms: number): string => new Date(ms).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export interface PaidAction {
  price: number // Kaşe
  usable: boolean
  reason: string | null // why not (null when usable)
}

export interface TimeKaseView {
  finish: PaidAction
  vacation: PaidAction & { days: number }
  /** While on vacation: when the clock starts again (epoch ms); the buy row turns into "Tatili bitir". */
  vacationUntil: number | null
}

/** The two Kaşe-paid time actions (null without a running clock: step mode and before the first client). */
export function timeKaseView(game: Pick<GameState, 'clock' | 'portfolio' | 'phase'>, wallet: Pick<Wallet, 'balance'>): TimeKaseView | null {
  const { clock, portfolio } = game
  if (!clock || !portfolio) return null
  const vacationUntil = onVacation(clock) ? clock.vacationUntil! : null
  const closing = game.phase !== 'week'
  const gate = (price: number, blockedBy: string | null): PaidAction => {
    const reason = blockedBy ?? (wallet.balance < price ? shortKaseText(price, wallet.balance) : null)
    return { price, usable: reason === null, reason }
  }
  return {
    finish: gate(finishCost(portfolio), vacationUntil !== null ? 'Tatildeyken saat ileri sarılmaz.' : closing ? 'Ay kapanışı sürüyor.' : null),
    vacation: { ...gate(VACATION_KASE, closing ? 'Ay kapanışı sürüyor.' : null), days: VACATION_MAX_DAYS },
    vacationUntil,
  }
}

export interface KaseShelf {
  unlocks: PriceRow[] // owned for good (themes today)
  services: PriceRow[] // used up when bought (the time actions)
}

/** Only what exists today: unavailable rows (things not built yet) are never listed; people services live on the Team screen. */
export function kaseShelf(wallet: Wallet, game?: Pick<GameState, 'portfolio'>): KaseShelf {
  const rows = kasePriceList(wallet, game).filter((row) => row.available && !isPeopleItem(row.id) && !isSalesItem(row.id))
  return { unlocks: rows.filter((row) => row.kind === 'unlock'), services: rows.filter((row) => row.kind === 'service') }
}

export interface ThemeOffer {
  itemId: string | null // null: the default theme, which is free
  owned: boolean
  price: number | null
  affordable: boolean
  reason: string | null // why the buy button is off (null when it can be pressed or there is nothing to buy)
}

export function themeOffer(wallet: Wallet, themeId: string, isDefault: boolean): ThemeOffer {
  const itemId = themeItemId(themeId)
  const price = THEME_KASE[themeId]
  if (isDefault || price === undefined) return { itemId: null, owned: true, price: null, affordable: false, reason: null }
  if (wallet.owned.includes(itemId)) return { itemId, owned: true, price, affordable: false, reason: null }
  const affordable = wallet.balance >= price
  return { itemId, owned: false, price, affordable, reason: affordable ? null : shortKaseText(price, wallet.balance) }
}

export type CeremonyReward =
  | { kind: 'taken'; paid: number; nextWeekAt: number; text: string } // this week's ceremony Kaşe is already in the wallet
  | { kind: 'reward'; kase: number } // not paid yet this week
  | { kind: 'none' }

/** The reward line of the ceremony dialog: the account pays once per local week, so most of the time it says so. */
export function ceremonyReward(wallet: Wallet, ceremony: Pick<CeremonyView, 'kase'>, now: number, utcOffset = 0): CeremonyReward {
  const week = ceremonyKaseWeek(wallet, now, utcOffset)
  if (week.taken) return { kind: 'taken', paid: week.paid, nextWeekAt: week.nextWeekAt, text: CEREMONY_KASE_TAKEN }
  return ceremony.kase > 0 ? { kind: 'reward', kase: ceremony.kase } : { kind: 'none' }
}
