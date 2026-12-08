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
export const HAND_SIZE = 5
export const BAR_FULL = 100
/** Persuasion above a full bar turns into price: one percent for every PREMIUM_STEP points, up to the hidden budget. */
export const PREMIUM_STEP = 8
export const DEAL_RANGE = { min: 80, max: 120 } as const
/** A raise talk opens asking this real percent on top of the year's prices; a renewal asks RENEWAL_OPENING. */
export const RAISE_OPENING = 110
export const RENEWAL_OPENING = 105
const OBJECTION_CHANCE = 0.3
const MAX_OBJECTIONS = 2
const COUNTER_BONUS = 15
const BUDGET_SETBACK = 85
/** When the rounds run out with the bar at least this full, the client makes a last offer instead of walking. */
export const LAST_WORD_BAR = 60
/** The last offer: this many percent under the price on the table, never over the budget nor under the floor. */
export const LAST_WORD_CUT = 5

interface CardRule {
  points: number // persuasion for any personality
  fans?: Partial<Record<Personality, number>> // persuasion for the personalities it suits
  corporate?: number // persuasion with a corporate or giant client
  price?: number // percent off the price on the table
  counters?: readonly ObjectionId[]
}

export const CARD_RULES: Readonly<Record<CardId, CardRule>> = {
  discount5: { points: 30, fans: { price: 45 }, price: 5, counters: ['cheaper', 'budget'] },
  discount10: { points: 45, fans: { price: 60 }, price: 10, counters: ['cheaper', 'budget'] },
  freeMonth: { points: 30, fans: { skeptic: 55 }, counters: ['trouble', 'budget'] },
  longTerm: { points: 25, fans: { price: 45, relation: 45 }, counters: ['boss'] },
  reference: { points: 30, fans: { skeptic: 50, quality: 50 }, counters: ['trouble', 'cheaper'] },
  speed: { points: 25, fans: { rush: 55 }, counters: ['trouble'] },
  experts: { points: 30, fans: { quality: 55 }, counters: ['trouble'] },
  demo: { points: 25, fans: { quality: 45, rush: 45 } },
  documents: { points: 15, corporate: 55, counters: ['trouble'] },
  tea: { points: 25, fans: { relation: 65 } },
  koksal: { points: 50, counters: ['boss'] },
  orator: { points: 40, counters: ['boss'] },
  closer: { points: 45, counters: ['cheaper'] },
  star: { points: 55, counters: ['cheaper', 'boss'] },
  pitch: { points: 40 },
  switch: { points: 55, counters: ['trouble'] },
}

/** The objection each personality raises most (the rest of the time one of the three general ones). */
const MAIN_OBJECTION: Readonly<Record<Personality, ObjectionId>> = { price: 'cheaper', quality: 'trouble', rush: 'boss', relation: 'boss', skeptic: 'trouble' }
/** The hidden budget range (percent of the list price) of each personality for a new client. */
const BUDGETS: Readonly<Record<Personality, readonly [number, number]>> = { price: [80, 100], quality: [95, 118], rush: [90, 114], relation: [88, 112], skeptic: [85, 108] }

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

/** The two personalities the client's first words point to (theirs and one other), in catalog order. */
export function personalityHint(seed: number, personality: Personality): [Personality, Personality] {
  const others = PERSONALITIES.filter((p) => p !== personality)
  const other = others[Math.floor(mulberry32((seed * 13 + 5) >>> 0)() * others.length)]
  return PERSONALITIES.indexOf(other) < PERSONALITIES.indexOf(personality) ? [other, personality] : [personality, other]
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

/** What a card does with this client (points before objections). */
export function cardPoints(card: CardId, personality: Personality, corporate: boolean): { points: number; fan: boolean } {
  const rule = CARD_RULES[card]
  const fan = rule.fans?.[personality]
  if (corporate && rule.corporate !== undefined) return { points: rule.corporate, fan: true }
  return fan !== undefined ? { points: fan, fan: true } : { points: rule.points, fan: false }
}

export const counters = (card: CardId, objection: ObjectionId): boolean => CARD_RULES[card].counters?.includes(objection) ?? false

/** The client card a talk starts with: personality, budget, patience, the opening price and bar. */
function opening(seed: number, client: TableClient) {
  const rand = mulberry32(seed)
  const personality = client.personality
  const raiseTalk = client.kind === 'raise' || client.kind === 'renewal'
  const mood = Math.round(((client.loyalty ?? 50) - 50) / 3)
  const [low, high] = BUDGETS[personality]
  const budget = raiseTalk
    ? 100 + Math.max(-4, Math.min(10, mood)) + Math.floor(rand() * 5) - 2
    : client.kind === 'rival' ? Math.min(105, low + Math.floor(rand() * (high - low + 1))) : low + Math.floor(rand() * (high - low + 1))
  const patience = 4 + Math.floor(rand() * 3) + (client.kind === 'rival' ? -1 : 0) + (client.patience ?? 0)
  return {
    rand, personality, budget, patience,
    price: client.kind === 'raise' ? RAISE_OPENING : client.kind === 'renewal' ? RENEWAL_OPENING : 100,
    floor: raiseTalk ? 100 : DEAL_RANGE.min,
    persuasion: raiseTalk ? Math.max(0, Math.min(30, ((client.loyalty ?? 50) - 50) / 2 | 0)) : 0,
    // A rival's client opens with "the one we have is cheaper".
    objection: client.kind === 'rival' ? 'cheaper' as ObjectionId : null,
  }
}

/**
 * The table after `moves`. `seed` is the talk seed (talkSeed). Each move takes the
 * first copy of its card from the deck still in play; a card that is not there is skipped (the reducer only sends cards
 * from the hand). The talk ends with a deal as soon as the bar is full at a price inside the budget. When the rounds run
 * out, a client with the bar at LAST_WORD_BAR or more makes a last offer (LAST_WORD_CUT under the table price, inside
 * the budget); anyone else walks away.
 */
export function negotiate(seed: number, client: TableClient, deck: readonly CardId[], moves: readonly CardId[]): Talk {
  const start = opening(seed, client)
  const { rand, personality, budget, patience, floor } = start
  let { price, persuasion, objection } = start
  let objections = objection ? 1 : 0
  const left = [...deck]
  const log: Move[] = []
  let status: TalkStatus = 'open'
  let percent = price
  let freeMonth = false
  let loyalty = 0
  let lastWord = false
  for (const card of moves) {
    if (status !== 'open') break
    const at = left.indexOf(card)
    if (at < 0) continue
    left.splice(at, 1)
    const rule = CARD_RULES[card]
    let { points, fan } = cardPoints(card, personality, client.corporate)
    let countered: ObjectionId | null = null
    if (objection) {
      if (counters(card, objection)) { countered = objection; points += COUNTER_BONUS; objection = null } else points = Math.floor(points / 2)
    }
    if (rule.price) price = Math.max(floor, price - rule.price)
    if (card === 'freeMonth') freeMonth = true
    if (card === 'longTerm') loyalty += 5
    if (card === 'tea' && personality === 'relation') loyalty += 5
    persuasion += points
    let raised: ObjectionId | null = null
    if (persuasion >= BAR_FULL) {
      if (price <= budget) {
        status = 'deal'
        percent = Math.min(DEAL_RANGE.max, budget, price + Math.floor((persuasion - BAR_FULL) / PREMIUM_STEP))
      } else {
        // Convinced but over budget: "we cannot pay that". A cheaper offer or a softer start answers it.
        raised = objection = 'budget'
        persuasion = BUDGET_SETBACK
      }
    } else if (!objection && objections < MAX_OBJECTIONS && rand() < OBJECTION_CHANCE) {
      const others = OBJECTIONS.filter((id) => id !== 'budget')
      raised = objection = rand() < 0.7 ? MAIN_OBJECTION[personality] : others[Math.floor(rand() * others.length)]
      objections += 1
    }
    log.push({ card, points, fan, countered, raised })
    if (status === 'open' && (log.length >= patience || left.length === 0)) {
      // "Son söz": a client who is half convinced makes a last offer under the table price; otherwise they walk.
      const last = Math.min(price - LAST_WORD_CUT, budget)
      if (persuasion >= LAST_WORD_BAR && last >= floor) { status = 'deal'; percent = last; lastWord = true } else status = 'walked'
    }
  }
  if (status !== 'deal') percent = price
  if (status === 'deal' && percent > 100) loyalty -= Math.ceil((percent - 100) / 2)
  if (freeMonth) loyalty += 3
  return { personality, budget, patience, round: log.length, persuasion, price, floor, hand: left.slice(0, HAND_SIZE), objection, status, percent, lastWord, freeMonth, loyalty, moves: log }
}

/** A new client's real raise (percent over the standard fee) for a deal at `percent` of the list price. */
export function dealRaise(percent: number): number {
  return Math.round((100 + LIST_PREMIUM) * percent / 100) - 100
}

/** The lowest real raise a new contract can carry (a deal at DEAL_RANGE.min). */
export const MIN_DEAL_RAISE = dealRaise(DEAL_RANGE.min)
