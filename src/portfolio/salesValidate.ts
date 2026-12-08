/** The save check of the F1 sales state (sales.ts): every field, its range, and its ties to the offer list and the clients. */
import { hasExactKeys, hasKeys, isInt, isPlainObject } from '../guards'
import { lateItem } from '../lateGame'
import { RIVAL_IDS } from '../rivals'
import { catalogEntry } from './catalog'
import { CARD_IDS } from './negotiation'
import { LEAD_SOURCES, MAX_LAPSED, WIN_KEYS, type TableState } from './sales'

const isCard = (value: unknown): boolean => (CARD_IDS as readonly unknown[]).includes(value)
const isRival = (value: unknown): boolean => (RIVAL_IDS as readonly unknown[]).includes(value)
const isClient = (value: unknown): boolean => typeof value === 'string' && !!catalogEntry(value)
const TALK_KINDS = ['new', 'rival', 'raise', 'renewal']
const MAX_DECK = CARD_IDS.length + 1 // Köksal Bey can come back once (Kaşe)

function validTable(raw: unknown): raw is TableState {
  if (!isPlainObject(raw) || !hasKeys(raw, ['id', 'kind', 'stamp', 'deck', 'moves'], ['extra', 'rival'])) return false
  if (!isClient(raw.id) || !TALK_KINDS.includes(raw.kind as string) || !isInt(raw.stamp) || raw.stamp < 0) return false
  if (!Array.isArray(raw.deck) || raw.deck.length === 0 || raw.deck.length > MAX_DECK || !raw.deck.every(isCard)) return false
  if (!Array.isArray(raw.moves) || raw.moves.length > raw.deck.length || !raw.moves.every(isCard)) return false
  const count = (list: unknown[], card: unknown) => list.filter((item) => item === card).length
  if (raw.moves.some((card) => count(raw.moves as unknown[], card) > count(raw.deck as unknown[], card))) return false
  if ((raw.kind === 'rival') !== (raw.rival !== undefined) || (raw.rival !== undefined && !isRival(raw.rival))) return false
  return raw.extra === undefined || (isInt(raw.extra) && raw.extra >= 1 && raw.extra <= 4)
}

export function isValidSales(value: unknown, month: number, offerIds: readonly string[], clientIds: ReadonlySet<string>): boolean {
  if (value === undefined) return true
  if (!isPlainObject(value) || !hasKeys(value, [], ['leads', 'table', 'lastWalk', 'lapsed', 'wins', 'stand', 'search', 'tender'])) return false
  const listed = new Set(offerIds)
  const leads = value.leads
  if (leads !== undefined) {
    if (!isPlainObject(leads)) return false
    for (const [id, lead] of Object.entries(leads)) {
      if (!listed.has(id) || !isPlainObject(lead) || !hasKeys(lead, ['source', 'until'], ['kind', 'rival', 'prep'])) return false
      if (!(LEAD_SOURCES as readonly unknown[]).includes(lead.source) || !isInt(lead.until) || lead.until < 0) return false
      if (lead.kind !== undefined && lead.kind !== 'rival' && lead.kind !== 'tender') return false
      if ((lead.kind === 'rival') !== (lead.rival !== undefined) || (lead.rival !== undefined && !isRival(lead.rival))) return false
      if (lead.prep !== undefined && lead.prep !== true) return false
    }
  }
  const kindOf = (id: string) => (isPlainObject(leads) && isPlainObject(leads[id]) ? leads[id].kind : undefined)
  if (value.table !== undefined) {
    const table = value.table
    if (!validTable(table)) return false
    if (table.kind === 'new' || table.kind === 'rival') {
      if (!listed.has(table.id) || (table.kind === 'rival') !== (kindOf(table.id) === 'rival') || kindOf(table.id) === 'tender') return false
    } else if (!clientIds.has(table.id)) return false
  }
  const lapsed = value.lapsed
  if (lapsed !== undefined) {
    if (!Array.isArray(lapsed) || lapsed.length === 0 || lapsed.length > MAX_LAPSED) return false
    const seen = new Set<string>()
    for (const item of lapsed) {
      if (!isPlainObject(item) || !hasKeys(item, ['id', 'until'], ['walked']) || !isClient(item.id) || seen.has(item.id as string) || !isInt(item.until) || (item.walked !== undefined && item.walked !== true)) return false
      seen.add(item.id as string)
    }
  }
  if (value.lastWalk !== undefined) {
    const walk = value.lastWalk
    if (!validTable(walk) || (walk.kind !== 'new' && walk.kind !== 'rival') || !Array.isArray(lapsed) || !lapsed.some((item) => isPlainObject(item) && item.id === walk.id && item.walked === true)) return false
  }
  const wins = value.wins
  if (wins !== undefined && (!isPlainObject(wins) || !hasKeys(wins, [], WIN_KEYS) || !Object.values(wins).every((n) => isInt(n) && n >= 0))) return false
  if (value.stand !== undefined && (typeof value.stand !== 'string' || lateItem(value.stand)?.kind !== 'fair')) return false
  if (value.search !== undefined && (!isInt(value.search) || value.search < 1 || value.search > month)) return false
  const tender = value.tender
  if (tender !== undefined) {
    if (!isPlainObject(tender) || !hasExactKeys(tender, ['id', 'month', 'won', 'ours', 'best', 'winner', 'price', 'reason'])) return false
    if (!isClient(tender.id) || !isInt(tender.month) || tender.month > month || typeof tender.won !== 'boolean') return false
    if (!isInt(tender.ours) || !isInt(tender.best) || !isInt(tender.price)) return false
    if (tender.won ? tender.winner !== null : !isRival(tender.winner)) return false
    if (!['price', 'reputation', 'documents', 'guarantee'].includes(tender.reason as string)) return false
  }
  return true
}
