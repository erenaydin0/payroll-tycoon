/**
 * How the balance bots play the negotiation table: a competent but not perfect player. It reads the client's first
 * words (two possible personalities) before the first card and the personality after it, answers objections with a
 * card that counters them, keeps discounts for the budget objection or the last round, and otherwise plays the card
 * that suits the client best. It never sees the hidden budget. `bestPlay` is the oracle: it searches every line.
 */
import { BAR_FULL, CARD_RULES, LAST_WORD_BAR, QUICK_PERCENT, cardPoints, counters, negotiate, personalityHint, type CardId, type Personality, type TableClient, type Talk } from '../portfolio/negotiation'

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
