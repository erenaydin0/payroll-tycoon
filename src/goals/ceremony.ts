/**
 * "Yılın Bordrocusu Ödülleri" (docs/MOBIL_GECIS.md 3): every December close ranks the player and the five rivals by
 * company value and gives the player a title from the ladder that used to crown the ten-year finale. The result is
 * recorded in the game (goals/career.ts) and shown when the player looks; the clock never waits for it. The Kaşe
 * reward by rank is paid by the account (account/wallet.ts, one payment per year number).
 */
import { programDone } from '../dev'
import { hasExactKeys, isInt, isPlainObject } from '../guards'
import { priceIndex, real } from '../inflation'
import type { Portfolio } from '../portfolio/model'
import { RIVAL_IDS } from '../rivals'
import { leagueTable, playerRank, type LeagueFirmId } from './league'

export interface CeremonyTitle { min: number; title: string; blurb: string }

/** The title ladder, best first: the score below picks the first one it reaches. */
export const CEREMONY_TITLES: readonly CeremonyTitle[] = [
  { min: 120, title: 'Bordro devi', blurb: 'Çok katlı bir ofis, geniş bir ekip ve sektörün en büyük müşterileri.' },
  { min: 90, title: 'Sektörün yıldızı', blurb: 'Büyük müşteriler, kalabalık bir ekip ve fuarlarda anılan bir ad.' },
  { min: 60, title: 'Güvenilir orta ölçek', blurb: 'Sağlam bir ekip, düzenli müşteriler ve zamanında ödenen maaşlar.' },
  { min: 35, title: 'Mahallenin bordrocusu', blurb: 'Küçük ama bilinen bir ofis; çevrede herkes seni tanıyor.' },
  { min: 0, title: 'Garajın inatçısı', blurb: 'Garajdan başlayan, kendi ayakları üstünde duran küçük bir şirket.' },
]

/** One line per rank (1..6). It speaks about the league only, never about the company's size. */
export const RANK_LINES: readonly string[] = [
  'Sektörün en iyi bordro şirketi sensin.',
  'Zirvenin hemen altındasın: ikinci sıra.',
  'Kürsüdesin: üçüncü sıra.',
  'İlk üçün hemen ardındasın.',
  'Sıralamanın ortasının altındasın; gelecek yıl yükselebilirsin.',
  'Sıralamanın sonundasın; gelecek yıl bir basamak çıkmak elinde.',
]

export interface CeremonyTexts {
  headline: string // the big title: about the rank
  rankLine: string // under it
  titleLine: string // "Unvan: …": the ladder title, secondary
  blurb: string // what the ladder title means for the company's size
}

/** The dialog's texts for a rank (1..6) and a ladder title index; every pair reads coherently. */
export function ceremonyTexts(rank: number, titleIndex: number): CeremonyTexts {
  const r = Math.min(RANK_LINES.length, Math.max(1, Math.round(rank)))
  const t = CEREMONY_TITLES[Math.min(CEREMONY_TITLES.length - 1, Math.max(0, Math.round(titleIndex)))]
  return { headline: r === 1 ? 'Yılın Bordrocusu' : `${r}. sıra`, rankLine: RANK_LINES[r - 1], titleLine: `Unvan: ${t.title}`, blurb: t.blurb }
}

/** Kaşe by ceremony rank, first to sixth (design 8.1: 5–15). */
export const CEREMONY_KASE: readonly number[] = [15, 12, 10, 8, 6, 5]
export const ceremonyKase = (rank: number): number => CEREMONY_KASE[Math.min(CEREMONY_KASE.length, Math.max(1, rank)) - 1]

export interface CeremonyResult {
  year: number // the company's year number: 1 for the first December
  month: number // the December that closed
  rank: number // 1..6
  winner: LeagueFirmId
  value: number // the player's company value at the close (kuruş)
  title: number // index in CEREMONY_TITLES
  kase: number // the reward this rank earns (the account pays it once per year number)
}

export const DECEMBER = 12
export const isDecember = (month: number): boolean => month % DECEMBER === 0
export const companyYear = (month: number): number => Math.floor(month / DECEMBER)

/** Score out of 135 (the finale's score without its achievement points): floor, reputation, real value, program, branch. */
export function ceremonyScore(pf: Pick<Portfolio, 'level' | 'reputation' | 'dev' | 'branch' | 'seed'>, value: number, month: number): number {
  // Value counts in first-year prices, so inflation alone does not lift the title.
  const realValue = real(value, priceIndex(pf.seed, month))
  const valuePoints = realValue >= 4_000_000_000 ? 15 : realValue >= 1_000_000_000 ? 10 : realValue >= 200_000_000 ? 5 : 0
  return pf.level * 15 + Math.min(25, Math.floor(pf.reputation / 4)) + valuePoints + (programDone(pf.dev) ? 10 : 0) + (pf.branch ? 10 : 0)
}

export function ceremonyTitleIndex(score: number): number {
  const index = CEREMONY_TITLES.findIndex((t) => score >= t.min)
  return index < 0 ? CEREMONY_TITLES.length - 1 : index
}

/** The ceremony of the December that just closed (`month`), from the closed portfolio and the cash after the close. */
export function holdCeremony(pf: Parameters<typeof leagueTable>[0] & Pick<Portfolio, 'dev'>, cash: number, month: number): CeremonyResult {
  const table = leagueTable(pf, cash, month, '', '')
  const rank = playerRank(table)
  const value = table.find((row) => row.player)!.value
  return { year: companyYear(month), month, rank, winner: table[0].id, value, title: ceremonyTitleIndex(ceremonyScore(pf, value, month)), kase: ceremonyKase(rank) }
}

const CEREMONY_KEYS = ['year', 'month', 'rank', 'winner', 'value', 'title', 'kase'] as const

export function isValidCeremony(value: unknown): value is CeremonyResult {
  if (!isPlainObject(value) || !hasExactKeys(value, CEREMONY_KEYS)) return false
  const { year, month, rank, winner, title, kase } = value
  return isInt(month) && month >= DECEMBER && isDecember(month) && year === companyYear(month) &&
    isInt(rank) && rank >= 1 && rank <= RIVAL_IDS.length + 1 &&
    (winner === 'player' ? rank === 1 : (RIVAL_IDS as readonly unknown[]).includes(winner) && rank > 1) &&
    isInt(value.value) && value.value >= 0 &&
    isInt(title) && title >= 0 && title < CEREMONY_TITLES.length &&
    kase === ceremonyKase(rank as number) && (kase as number) <= CEREMONY_KASE[0]
}
