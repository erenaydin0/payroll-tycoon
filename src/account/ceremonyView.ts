/**
 * The ceremony views (past results and the one waiting to be shown). Kept apart from selectors.ts because the office
 * and the feed need them at startup, while the other views load with their sheets.
 */
import type { GameState } from '../game'
import { CEREMONY_TITLES, type CeremonyResult } from '../goals/ceremony'
import { unseenCeremony } from '../goals/career'
import { RIVAL_PROFILES } from '../rivals'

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
