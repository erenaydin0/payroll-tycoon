/**
 * The negotiation table (docs/MOBIL_GECIS.md 7.2): a pure, seeded card game. `negotiate(seed, client, deck, moves)`
 * replays the moves and returns the table as it stands: the client's personality, hidden budget and patience, the
 * persuasion bar, the price on the table, the hand of five, the open objection and, when it is over, the result.
 * The same seed and client always give the same client card: reading the client and the deck wins, not luck.
 *
 * Prices are percents of the list price. A new client's list price is the standard fee + LIST_PREMIUM percent, so the
 * average result (list −5%, QUICK_PERCENT, what the sales team signs without the player) is exactly the standard fee.
 * In a January raise talk or a renewal the price is 100 + the real percent asked on top of the year's price level.
 *
 * Texts (card names, personality hints, objection lines) live in src/sales/texts.ts, which only screens load.
 */
import { mulberry32 } from './random'

export const PERSONALITIES = ['price', 'quality', 'rush', 'relation', 'skeptic'] as const
export type Personality = (typeof PERSONALITIES)[number]
export const CARD_IDS = ['discount5', 'discount10', 'freeMonth', 'longTerm', 'reference', 'speed', 'experts', 'demo', 'documents', 'tea', 'koksal', 'orator', 'closer', 'star', 'pitch', 'switch'] as const
export type CardId = (typeof CARD_IDS)[number]
export const OBJECTIONS = ['cheaper', 'trouble', 'boss', 'budget'] as const
export type ObjectionId = (typeof OBJECTIONS)[number]
export type TalkKind = 'new' | 'rival' | 'raise' | 'renewal'

/** The list price is the standard fee + this percent; the average result, list −5%, is the standard fee. */
export const LIST_PREMIUM = 5
/** The average result in percent of the list price: what the quick path and the standing order sign. */
export const QUICK_PERCENT = 95
export const DEAL_RANGE = { min: 80, max: 120 } as const
export interface TableClient {
  id: string
  kind: TalkKind
  personality: Personality // personalityOf(game seed, client id)
  corporate: boolean // a corporate or giant client: the documents card works on everyone
  loyalty?: number // raise and renewal talks: a happy client starts further along and pays more
  patience?: number // extra rounds: Ön büro Elif (+1) and second chances
}

export interface Move {
  card: CardId
  points: number
  fan: boolean // the card suits the client's personality
  countered: ObjectionId | null // the objection it answered
  raised: ObjectionId | null // the objection the client raised after it
}

export type TalkStatus = 'open' | 'deal' | 'walked'

export interface Talk {
  personality: Personality
  budget: number // hidden: the most the client will pay, percent of the list price
  patience: number // rounds the client sits through
  round: number // cards played
  persuasion: number // 0..; the bar is full at BAR_FULL
  price: number // the price on the table
  floor: number // the lowest price the talk can reach (80 for a new client, 100 in a raise talk)
  hand: CardId[]
  objection: ObjectionId | null
  status: TalkStatus
  percent: number // the agreed price when status is 'deal'
  lastWord: boolean // the deal is the client's last offer (the rounds ran out)
  freeMonth: boolean // the free first month was promised
  loyalty: number // the change to the client's starting satisfaction
  moves: Move[]
}

/** A stable small hash of a text, for seeds. */
export function textHash(text: string): number {
  let hash = 0
  for (const char of text) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 1_000_003
  return hash
}

/** A client's personality in this game: the same in every talk with them. */
export function personalityOf(gameSeed: number, clientId: string): Personality {
  return PERSONALITIES[Math.floor(mulberry32((gameSeed * 7_919 + textHash(clientId) * 31) >>> 0)() * PERSONALITIES.length)]
}

/** The seed of one talk: the game, the client, the month it opened and the kind of talk. */
export function talkSeed(gameSeed: number, clientId: string, opened: number, kind: TalkKind): number {
  return (gameSeed * 104_729 + textHash(clientId) * 7_907 + opened * 337 + kind.length * 13) >>> 0
}

/** The cards in the order they are drawn: a seeded shuffle of the cards the company brings to the table. */
export function shuffleDeck(seed: number, cards: readonly CardId[]): CardId[] {
  const rand = mulberry32((seed * 31 + 17) >>> 0)
  const deck = [...cards]
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

/** A new client's real raise (percent over the standard fee) for a deal at `percent` of the list price. */
export function dealRaise(percent: number): number {
  return Math.round((100 + LIST_PREMIUM) * percent / 100) - 100
}

/** The lowest real raise a new contract can carry (a deal at DEAL_RANGE.min). */
export const MIN_DEAL_RAISE = dealRaise(DEAL_RANGE.min)
