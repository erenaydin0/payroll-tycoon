/**
 * Read-only views for the screens: the wallet, the achievements, the price list, the league, the ceremonies and the
 * company value. Screens compute nothing themselves; every number they show comes from here.
 */
import type { GameState } from '../game'
import { finishCost, localDay, localWeek, localWeekStart } from '../game/clock'
import { CEREMONY_KASE, CEREMONY_TITLES, type CeremonyResult } from '../goals/ceremony'
import { unseenCeremony } from '../goals/career'
import { leagueTable, type LeagueRow } from '../goals/league'
import { RIVAL_PROFILES } from '../rivals'
import { VALUE_PART_IDS, VALUE_PART_LABELS, companyValueParts, type ValuePartId } from '../valuation'
import { ACHIEVEMENT_SERIES } from './achievements'
import { goalFacts } from './facts'
import { KASE_ADS_PER_DAY } from './placements'
import { KASE_ITEMS, type KaseItemKind } from './prices'
import { adKaseToday, ceremonyKaseThisWeek, type Wallet } from './wallet'

export const HIDDEN_NAME = 'Gizli başarım'
export const HIDDEN_TEXT = 'Kazanınca açılır.'

export interface WalletSummary {
  balance: number
  earned: number
  spent: number
  adKaseLeft: number // Kaşe-paying ads that still pay today
  adKaseMax: number
}

export function walletSummary(wallet: Wallet, now: number, utcOffset = 0): WalletSummary {
  const used = adKaseToday(wallet, localDay(now, utcOffset))
  return { balance: wallet.balance, earned: wallet.earned, spent: wallet.spent, adKaseLeft: Math.max(0, KASE_ADS_PER_DAY - used), adKaseMax: KASE_ADS_PER_DAY }
}

/** This local week's ceremony Kaşe: taken once a ceremony paid in it ("Bu haftanın tören Kaşesi alındı"). */
export interface CeremonyKaseWeek {
  taken: boolean
  paid: number // Kaşe already paid this week (a better rank later in the week pays the difference up to `max`)
  max: number
  nextWeekAt: number // epoch ms: Monday 00:00 local time, when the next paying week starts
}

export function ceremonyKaseWeek(wallet: Wallet, now: number, utcOffset = 0): CeremonyKaseWeek {
  const week = localWeek(now, utcOffset)
  const paid = ceremonyKaseThisWeek(wallet, week)
  return { taken: paid > 0, paid, max: CEREMONY_KASE[0], nextWeekAt: localWeekStart(Math.max(week, wallet.ceremony.week) + 1, utcOffset) }
}

export const CEREMONY_KASE_TAKEN = 'Bu haftanın tören Kaşesi alındı.'

export interface TierView {
  id: string
  title: string
  text: string
  kase: number
  target: number
  earned: boolean
  earnedAt: number | null // epoch ms (0 when the time was unknown)
  available: boolean
  needs: string | null
}

export interface SeriesView {
  id: string
  name: string
  hidden: boolean // a hidden series not earned yet: name and tiers are masked
  available: boolean
  needs: string | null
  earned: number
  total: number
  tiers: TierView[]
  /** The next tier to earn and how far the company is (null when all are earned, or nothing feeds it yet). */
  next: { id: string; title: string; text: string; kase: number; value: number; target: number } | null
}

export interface AchievementsView {
  series: SeriesView[]
  earned: number
  total: number // available tiers
  kaseEarned: number // from achievements
}

/** Every series with its tiers; `game` gives the progress (absent: no progress shown). */
export function achievementsView(wallet: Wallet, game?: Pick<GameState, 'portfolio' | 'career'>): AchievementsView {
  const facts = game ? goalFacts(game) : null
  let earnedTotal = 0
  let total = 0
  let kase = 0
  const series = ACHIEVEMENT_SERIES.map((s): SeriesView => {
    const tiers = s.tiers.map((tier): TierView => {
      const at = Object.hasOwn(wallet.achievements, tier.id) ? wallet.achievements[tier.id] : null
      return { id: tier.id, title: tier.title, text: tier.text, kase: tier.kase, target: tier.target, earned: at !== null, earnedAt: at, available: tier.available, needs: tier.needs ?? null }
    })
    const earned = tiers.filter((t) => t.earned).length
    earnedTotal += earned
    total += tiers.filter((t) => t.available).length
    kase += tiers.reduce((sum, t) => sum + (t.earned ? t.kase : 0), 0)
    const masked = s.hidden && earned === 0
    const nextTier = s.tiers.find((tier) => tier.available && tier.fact !== null && !Object.hasOwn(wallet.achievements, tier.id))
    return {
      id: s.id,
      name: masked ? HIDDEN_NAME : s.name,
      hidden: masked,
      available: s.available,
      needs: s.needs ?? null,
      earned,
      total: tiers.length,
      tiers: masked ? tiers.map((t) => ({ ...t, title: HIDDEN_NAME, text: HIDDEN_TEXT, target: 0 })) : tiers,
      next: nextTier && !masked && facts && nextTier.fact
        ? { id: nextTier.id, title: nextTier.title, text: nextTier.text, kase: nextTier.kase, value: Math.min(facts[nextTier.fact], nextTier.target), target: nextTier.target }
        : null,
    }
  })
  return { series, earned: earnedTotal, total, kaseEarned: kase }
}

export interface PriceRow {
  id: string
  name: string
  price: number // what it costs now (finishing the month: for the weeks left now)
  kind: KaseItemKind
  available: boolean
  needs: string | null
  owned: boolean
  affordable: boolean // the balance covers it (and an unlock is not owned yet)
}

/** Everything Kaşe can buy, with today's price for the month-finish (when a game with a running clock is given). */
export function kasePriceList(wallet: Wallet, game?: Pick<GameState, 'portfolio'>): PriceRow[] {
  return KASE_ITEMS.map((item) => {
    const price = item.id === 'finish-month' && game?.portfolio ? finishCost(game.portfolio) : item.price
    const owned = item.kind === 'unlock' && wallet.owned.includes(item.id)
    return { id: item.id, name: item.name, price, kind: item.kind, available: item.available, needs: item.needs ?? null, owned, affordable: item.available && !owned && wallet.balance >= price }
  })
}

/** The sector league now (null before the company exists). */
export function leagueView(game: Pick<GameState, 'portfolio' | 'cash' | 'month' | 'profile'>): LeagueRow[] | null {
  if (!game.portfolio) return null
  return leagueTable(game.portfolio, game.cash, game.month, game.profile?.companyName ?? 'Şirketin', game.profile?.founderName ?? 'Kurucu')
}

export interface CeremonyView {
  year: number
  month: number
  rank: number
  winner: string // the winning firm's name
  playerWon: boolean
  value: number
  title: string
  titleIndex: number // index in CEREMONY_TITLES (goals/ceremony.ts ceremonyTexts picks the texts)
  blurb: string
  kase: number // the reward this rank earns (the account pays ceremony Kaşe at most once per local week: ceremonyKaseWeek)
}

function ceremonyView(c: CeremonyResult, companyName: string): CeremonyView {
  const title = CEREMONY_TITLES[c.title]
  return { year: c.year, month: c.month, rank: c.rank, winner: c.winner === 'player' ? companyName : RIVAL_PROFILES[c.winner].name, playerWon: c.winner === 'player', value: c.value, title: title.title, titleIndex: c.title, blurb: title.blurb, kase: c.kase }
}

/** Past ceremonies, newest first. */
export function ceremonyHistory(game: Pick<GameState, 'career' | 'profile'>): CeremonyView[] {
  const name = game.profile?.companyName ?? 'Şirketin'
  return [...(game.career?.ceremonies ?? [])].reverse().map((c) => ceremonyView(c, name))
}

/** The newest ceremony the player has not been shown (send `ACK_CEREMONY` once it is shown); null if none. */
export function pendingCeremony(game: Pick<GameState, 'career' | 'profile'>): CeremonyView | null {
  const c = unseenCeremony(game.career)
  return c ? ceremonyView(c, game.profile?.companyName ?? 'Şirketin') : null
}

export interface CompanyValueView {
  total: number
  parts: { id: ValuePartId; label: string; value: number; available: boolean }[]
}

/** Company value with its parts (property is listed but not built yet: always 0). */
export function companyValueView(game: Pick<GameState, 'portfolio' | 'cash' | 'month'>): CompanyValueView | null {
  if (!game.portfolio) return null
  const value = companyValueParts(game.portfolio, game.cash, game.month)
  return { total: value.total, parts: VALUE_PART_IDS.map((id) => ({ id, label: VALUE_PART_LABELS[id], value: value.parts[id], available: id !== 'property' })) }
}
