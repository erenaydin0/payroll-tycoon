/**
 * The table half of the negotiation rules (docs/MOBIL_GECIS.md 7.2): card rules, what a card does with a client, and the
 * replay `negotiate(seed, client, deck, moves)`. Only the table screens, the table reducer half and the bot read it, so
 * the main chunk (which only needs the constants and seeds of negotiation.ts) does not carry it: a lazy screen using an
 * export of a module that main already contains would pull that export into main (docs/dev/MIMARI.md, "Ana paket sınırı").
 */
import { mulberry32 } from './random'
import {
  DEAL_RANGE, OBJECTIONS, PERSONALITIES,
  type CardId, type Move, type ObjectionId, type Personality, type TableClient, type Talk, type TalkStatus,
} from './negotiation'

export const HAND_SIZE = 5
export const BAR_FULL = 100
/** Persuasion above a full bar turns into price: one percent for every PREMIUM_STEP points, up to the hidden budget. */
export const PREMIUM_STEP = 8
/** A raise talk opens asking this real percent on top of the year's prices; a renewal asks RENEWAL_OPENING. */
export const RAISE_OPENING = 110
export const RENEWAL_OPENING = 105
/** When the rounds run out with the bar at least this full, the client makes a last offer instead of walking. */
export const LAST_WORD_BAR = 60
/** The last offer: this many percent under the price on the table, never over the budget nor under the floor. */
export const LAST_WORD_CUT = 5
const OBJECTION_CHANCE = 0.3
const MAX_OBJECTIONS = 2
const COUNTER_BONUS = 15
const BUDGET_SETBACK = 85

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

/** The two personalities the client's first words point to (theirs and one other), in catalog order. */
export function personalityHint(seed: number, personality: Personality): [Personality, Personality] {
  const others = PERSONALITIES.filter((p) => p !== personality)
  const other = others[Math.floor(mulberry32((seed * 13 + 5) >>> 0)() * others.length)]
  return PERSONALITIES.indexOf(other) < PERSONALITIES.indexOf(personality) ? [other, personality] : [personality, other]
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

