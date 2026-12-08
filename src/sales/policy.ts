/**
 * How the balance bots play the negotiation table: a competent but not perfect player. It reads the client's first
 * words (two possible personalities) before the first card and the personality after it, answers objections with a
 * card that counters them, keeps discounts for the budget objection or the last round, and otherwise plays the card
 * that suits the client best. It never sees the hidden budget. `bestPlay` is the oracle: it searches every line.
 */
import { gameReducer, type CoreAction, type GameState } from '../game'
// The table half of the sales actions installs itself into the reducer on import (salesCore.ts).
import '../game/salesActions'
import type { Portfolio } from '../portfolio/model'
import { DEFAULT_BID, TENDER_EXTRAS_MAX, TENDER_PRICES, bidPercent, leadOf, tenderParts, type Bid } from '../portfolio/sales'
import { deckFor, shuffleTable, tableClient, tableSeed } from '../portfolio/salesTable'
import { QUICK_PERCENT, type CardId, type Personality, type TableClient, type Talk } from '../portfolio/negotiation'
import { BAR_FULL, LAST_WORD_BAR } from '../portfolio/negotiate'
import { CARD_RULES, cardPoints, counters, negotiate, personalityHint } from '../portfolio/negotiate'

/** What a card is expected to add, as far as the player can tell. */
function expected(card: CardId, talk: Talk, known: readonly Personality[], corporate: boolean): number {
  const base = known.reduce((sum, p) => sum + cardPoints(card, p, corporate).points, 0) / known.length
  if (!talk.objection) return base
  return counters(card, talk.objection) ? base + 15 : base / 2
}

const isDiscount = (card: CardId) => CARD_RULES[card].price !== undefined || card === 'freeMonth'

/** The card the bot plays next (null when the talk is over). */
export function botCard(seed: number, client: TableClient, talk: Talk): CardId | null {
  if (talk.status !== 'open' || talk.hand.length === 0) return null
  const known = talk.round > 0 ? [client.personality] : personalityHint(seed, client.personality)
  const value = (card: CardId) => expected(card, talk, known, client.corporate)
  const hand = [...talk.hand]
  if (talk.objection === 'budget') {
    const cheap = hand.filter((card) => counters(card, 'budget')).sort((a, b) => (CARD_RULES[a].price ?? 0) - (CARD_RULES[b].price ?? 0))
    if (cheap.length > 0) return cheap[0]
  }
  const need = BAR_FULL - talk.persuasion
  if (talk.patience - talk.round <= 1) {
    const reaching = hand.filter((card) => value(card) >= need).sort((a, b) => Number(isDiscount(a)) - Number(isDiscount(b)) || value(a) - value(b))
    if (reaching.length > 0) return reaching[0]
    // Nothing fills the bar: the client's last offer comes off the table price, so keep the price up.
    const plainBest = hand.filter((card) => !isDiscount(card)).sort((a, b) => value(b) - value(a))[0]
    if (plainBest && talk.persuasion + value(plainBest) >= LAST_WORD_BAR) return plainBest
    return hand.sort((a, b) => value(b) - value(a))[0]
  }
  const plain = hand.filter((card) => !isDiscount(card)).sort((a, b) => value(b) - value(a))
  return plain[0] ?? hand.sort((a, b) => value(b) - value(a))[0]
}

/** The bot's whole talk from `moves` on: where the table ends and the moves it played. */
export function botTalk(seed: number, client: TableClient, deck: readonly CardId[], moves: readonly CardId[] = []): { talk: Talk; moves: CardId[] } {
  let played = [...moves]
  let talk = negotiate(seed, client, deck, played)
  for (let guard = 0; guard < 16; guard += 1) {
    const card = botCard(seed, client, talk)
    if (!card) break
    played = [...played, card]
    talk = negotiate(seed, client, deck, played)
  }
  return { talk, moves: played }
}

/** What a deal is worth in percent of the list price, with the free first month spread over two years. */
export const dealValue = (talk: Talk): number => talk.status !== 'deal' ? 0 : talk.percent * (talk.freeMonth ? 23 / 24 : 1)

/** The oracle: the best value any line of play reaches, and its moves (null: the quick path, when nothing beats it). */
export function bestPlay(seed: number, client: TableClient, deck: readonly CardId[]): { value: number; moves: CardId[] | null } {
  let best: { value: number; moves: CardId[] | null } = { value: QUICK_PERCENT, moves: null }
  const walk = (moves: CardId[]) => {
    const talk = negotiate(seed, client, deck, moves)
    if (talk.status === 'deal') {
      const value = dealValue(talk)
      if (value > best.value) best = { value, moves }
      return
    }
    if (talk.status !== 'open') return
    for (const card of new Set(talk.hand)) walk([...moves, card])
  }
  walk([])
  return best
}

/** How the balance bots sign leads: 'never' takes the quick path only, 'bot' plays the table, 'oracle' plays it perfectly. */
export const botTable: { mode: 'never' | 'bot' | 'oracle' } = { mode: 'bot' }

/**
 * The bot reaches for the table from the third floor (where the sales department opens), when the company brings at
 * least two cards beyond the four every office has. Below that it signs at the average result: the gate measures the
 * economy for a player who negotiates like the average, and a careful table player on floors 1–2 moves floor 3 earlier.
 */
export const TABLE_LEVEL = 3
export const TABLE_DECK_MIN = 6
/** The bot's envelope aims for this score: it sees its own score, never the rival bids. */
export const BOT_TENDER_TARGET = 108

/** The bot's tender envelope: the best fee whose score reaches the target, else the highest score. */
export function botBid(pf: Portfolio, month: number, id: string): Bid {
  const bids: Bid[] = []
  for (const price of TENDER_PRICES) for (const guarantee of [false, true]) for (let extras = 0; extras <= TENDER_EXTRAS_MAX; extras += 1) bids.push({ price, guarantee, extras })
  const score = (bid: Bid) => Object.values(tenderParts(pf, month, id, bid)).reduce((a, b) => a + b, 0)
  const good = bids.filter((bid) => score(bid) >= BOT_TENDER_TARGET).sort((a, b) => bidPercent(b) - bidPercent(a))
  return good[0] ?? bids.sort((a, b) => score(b) - score(a) || bidPercent(b) - bidPercent(a))[0]
}

/**
 * Signs one lead the way the bot (`botTable.mode`) would: a tender gets an envelope, a rival's client and, with a
 * strong enough deck, any lead goes to the table; otherwise the quick path. Returns the state and the actions taken.
 */
export function signLead(state: GameState, id: string): { state: GameState; actions: CoreAction[] } {
  let s = state
  const actions: CoreAction[] = []
  const act = (action: CoreAction) => {
    const next = gameReducer(s, action)
    if (next.portfolio === s.portfolio) return false
    s = next
    actions.push(action)
    return true
  }
  const pf = s.portfolio!
  const lead = leadOf(pf, id, s.month)
  if (lead.kind === 'tender') {
    act({ type: 'SUBMIT_TENDER', id, ...(botTable.mode === 'never' ? DEFAULT_BID : botBid(pf, s.month, id)) })
    return { state: s, actions }
  }
  const kind = lead.kind === 'rival' ? 'rival' as const : 'new' as const
  if (botTable.mode === 'never') {
    if (kind === 'new') act({ type: 'ACCEPT_OFFER', offerId: id })
    return { state: s, actions }
  }
  const stub = { id, kind, stamp: lead.until, ...(lead.rival && { rival: lead.rival }) }
  const deck = shuffleTable(pf, stub, deckFor(pf, s.month, id, kind))
  const client = tableClient(pf, stub)
  const seed = tableSeed(pf, stub)
  let plan: CardId[] | null = null
  if (botTable.mode === 'oracle') plan = bestPlay(seed, client, deck).moves
  else if (kind === 'rival' || (pf.level >= TABLE_LEVEL && deck.length >= TABLE_DECK_MIN)) plan = botTalk(seed, client, deck).moves
  if (!plan) {
    if (kind === 'new') act({ type: 'ACCEPT_OFFER', offerId: id })
    return { state: s, actions }
  }
  if (!act({ type: 'OPEN_TABLE', id })) return { state: s, actions }
  for (const card of plan) if (!act({ type: 'PLAY_CARD', card })) break
  return { state: s, actions }
}
