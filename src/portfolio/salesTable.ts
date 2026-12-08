/**
 * The table and the fair stand of customer acquisition (F1): the deck the company brings to a talk, the client side of a
 * talk and the stand's visitors, cards and leads. Only the table screens, the table reducer half and the bot read it, so
 * the main chunk does not carry it (a lazy screen using an export of a module main already contains would pull that
 * export into main: docs/dev/MIMARI.md, "Ana paket sınırı"). The ledger, the tender and the sales team stay in sales.ts.
 */
import { programDone } from '../dev'
import { cardTraits } from './card'
import { catalogEntry } from './catalog'
import { mulberry32 } from './random'
import { hasStaff } from './staff'
import { sectorSpecialty } from './specialty'
import { docValid } from './spendingRules'
import type { Employee, Portfolio } from './model'
import { personalityOf, shuffleDeck, talkSeed, type CardId, type TableClient, type TalkKind } from './negotiation'
import { isCorporate, leadPool, type TableState } from './sales'

export const VISITORS = ['hr', 'boss', 'student', 'spy', 'pen'] as const
export type Visitor = (typeof VISITORS)[number]
/** Business cards each visitor gives when tapped (the rival's spy takes two of ours away). */
export const VISITOR_CARDS: Readonly<Record<Visitor, number>> = { hr: 1, boss: 2, student: 0, spy: -2, pen: 0 }
export const STAND_SIZES = [0, 1, 2] as const
/** Stand size: 4 more visitors a step, for this percent of the fair's price on top. */
export const STAND_COST_PERCENT = [0, 25, 50] as const
export const STAND_VISITORS = 12
export const STAND_VISITORS_PER_SIZE = 4
/** Three business cards make a lead, at most STAND_LEADS_MAX; Elif adds ELIF_CARDS_PERCENT to the cards. */
export const CARDS_PER_LEAD = 3
export const STAND_LEADS_MAX = 4
export const ELIF_CARDS_PERCENT = 20

const VISITOR_WEIGHTS: Readonly<Record<Visitor, number>> = { hr: 35, boss: 15, student: 20, spy: 10, pen: 20 }

const traitOf = (team: readonly Employee[], trait: string) => team.some((e) => !e.sales && (cardTraits(e) as string[]).concat(e.card?.hidden ?? []).includes(trait))

/** The cards the company brings to a talk with `id` (catalog order; the table shuffles them). */
export function deckFor(pf: Portfolio, month: number, id: string, kind: TalkKind): CardId[] {
  const entry = catalogEntry(id)
  const team = pf.employees
  const recent = pf.history.slice(-3)
  const cards: CardId[] = ['discount5', 'discount10']
  if (kind === 'new' || kind === 'rival') cards.push('freeMonth')
  cards.push('longTerm')
  if (pf.clients.some((c) => c.id !== id && c.loyalty >= 85)) cards.push('reference')
  if (recent.length >= 3 && recent.every((report) => report.lines.every((line) => !line.late))) cards.push('speed')
  if (entry && team.some((e) => !e.sales && e.specialty === sectorSpecialty(entry.sector))) cards.push('experts')
  if (pf.program || programDone(pf.dev)) cards.push('demo')
  if (docValid(pf.documents, 'kvkk', month) || docValid(pf.documents, 'iso', month)) cards.push('documents')
  if (pf.tekir) cards.push('tea')
  if (pf.koksal) cards.push('koksal')
  if (pf.founderArchetype === 'sales') cards.push('orator')
  if (traitOf(team, 'negotiator')) cards.push('closer')
  if (traitOf(team, 'starSeller')) cards.push('star')
  if (team.some((e) => e.sales)) cards.push('pitch')
  if (kind === 'rival') cards.push('switch')
  return cards
}

/** The client side of a talk: personality (fixed per game), corporate, satisfaction, extra rounds. */
export function tableClient(pf: Portfolio, table: Pick<TableState, 'id' | 'kind' | 'extra'>): TableClient {
  const client = pf.clients.find((c) => c.id === table.id)
  const payrolls = client?.payrolls ?? catalogEntry(table.id)?.payrolls ?? 0
  return {
    id: table.id, kind: table.kind, personality: personalityOf(pf.seed, table.id), corporate: isCorporate(payrolls),
    ...(client && { loyalty: client.loyalty }),
    patience: (hasStaff(pf, 'elif') ? 1 : 0) + (table.extra ?? 0),
  }
}

export const tableSeed = (pf: Pick<Portfolio, 'seed'>, table: Pick<TableState, 'id' | 'kind' | 'stamp'>): number => talkSeed(pf.seed, table.id, table.stamp, table.kind)
/** The company's cards in this talk's draw order. */
export const shuffleTable = (pf: Pick<Portfolio, 'seed'>, table: Pick<TableState, 'id' | 'kind' | 'stamp'>, cards: readonly CardId[]): CardId[] => shuffleDeck(tableSeed(pf, table), cards)

// ---------------------------------------------------------------- the fair stand

export function standVisitors(seed: number, month: number, fairId: string, size: number): Visitor[] {
  const rand = mulberry32(talkSeed(seed, fairId, month, 'new'))
  const total = Object.values(VISITOR_WEIGHTS).reduce((a, b) => a + b, 0)
  return Array.from({ length: STAND_VISITORS + STAND_VISITORS_PER_SIZE * size }, () => {
    let roll = rand() * total
    for (const kind of VISITORS) { roll -= VISITOR_WEIGHTS[kind]; if (roll < 0) return kind }
    return 'pen'
  })
}

export function standCards(visitors: readonly Visitor[], taps: readonly number[], elif: boolean): number {
  const raw = Math.max(0, [...new Set(taps)].reduce((sum, i) => sum + (visitors[i] ? VISITOR_CARDS[visitors[i]] : 0), 0))
  return elif ? Math.floor(raw * (100 + ELIF_CARDS_PERCENT) / 100) : raw
}

export const standLeads = (cards: number): number => Math.min(STAND_LEADS_MAX, Math.floor(cards / CARDS_PER_LEAD))

/** The leads a stand brings: the larger clients first when bosses took a card (a boss's card is worth more). */
export function standPicks(pf: Portfolio, month: number, fairId: string, count: number, bosses: number): string[] {
  const pool = leadPool(pf, month)
  const rand = mulberry32(talkSeed(pf.seed, fairId, month, 'rival'))
  for (let i = pool.length - 1; i > 0; i -= 1) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]] }
  const size = (id: string) => catalogEntry(id)?.payrolls ?? 0
  const big = [...pool].sort((a, b) => size(b) - size(a)).slice(0, Math.min(bosses, count))
  return [...big, ...pool.filter((id) => !big.includes(id))].slice(0, count)
}

