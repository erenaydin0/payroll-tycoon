/**
 * Customer acquisition (F1, docs/MOBIL_GECIS.md 7): offers are opportunities ("fırsat") that stay open for one game
 * month and carry where they came from. The rules here are pure and read by the reducer: the lead lifecycle (labels at
 * the month start, expiry week by week, the lapsed list a reminder call brings back), the deck the company brings to
 * the negotiation table, the sealed tender's scoring, the fair stand and the sales team.
 *
 * Weeks are counted on one absolute line: `weekIndex(month, week) = month * 4 + week - 1`. A lead is open while
 * `weekIndex(now) < lead.until`. A lead with no entry in `sales.leads` is a reputation lead that ends with its month.
 * Texts live in src/sales/texts.ts (screens only).
 */
import { minReputationFor } from '../shop'
import { SIZE_BANDS } from '../economy'
import { RIVAL_IDS, restoreRivalFirms, type RivalId } from '../rivals'
import { catalogEntry, CLIENT_CATALOG } from './catalog'
import { cardTraits } from './card'
import { mulberry32 } from './random'
import { hasStaff } from './staff'
import { sectorSpecialty } from './specialty'
import { docValid, docsRequired } from './spendingRules'
import { programDone } from '../dev'
import { coolingOff, type Employee, type Portfolio } from './model'
import { DEAL_RANGE, LIST_PREMIUM, QUICK_PERCENT, dealRaise, personalityOf, shuffleDeck, talkSeed, type CardId, type TableClient, type TalkKind } from './negotiation'

export const LEAD_SOURCES = ['reputation', 'marketing', 'sales', 'referral', 'fair', 'gossip', 'kase'] as const
export type LeadSource = (typeof LEAD_SOURCES)[number]
export type LeadKind = 'rival' | 'tender'

export interface Lead {
  source: LeadSource
  until: number // the absolute week index the lead closes at (open while weekIndex(now) < until)
  kind?: LeadKind // a rival's unhappy client (table only) or a sealed tender (bid only)
  rival?: RivalId // the rival firm the client is with (rival) or the strongest bidder (tender)
  prep?: true // the preparation file was bought: the client's card shows before the table (Kaşe)
}

/** The talk at the table: one at a time, for a lead (new or rival) or a client (January raise or renewal). */
export interface TableState {
  id: string // an offer id (new, rival) or a client id (raise, renewal)
  kind: TalkKind
  stamp: number // the talk seed's stamp: the lead's `until` for a lead, the month for a client
  deck: CardId[] // the company's cards in draw order, fixed when the table opened
  moves: CardId[]
  extra?: number // extra rounds bought: second chances (Elif's round is in tableClient)
  rival?: RivalId // a rival talk: the firm the client leaves
}

/** A lead that ran out or walked away: Elif's reminder call can bring it back until `until`. */
export interface LapsedLead { id: string; until: number; walked?: true }

export interface TenderReport {
  id: string
  month: number
  won: boolean
  ours: number // our score
  best: number // the best rival score
  winner: RivalId | null // the rival that took it (null: we won)
  price: number // our bid, percent of the list price
  reason: 'price' | 'reputation' | 'documents' | 'guarantee' // the part of the score that decided it
}

export const WIN_PATHS = ['quick', 'table', 'tender', 'rival'] as const
export type WinPath = (typeof WIN_PATHS)[number]
export const WIN_KEYS = [...WIN_PATHS, 'atList', 'walked', 'tenderLost', 'fairCards', 'fairBest'] as const
export type WinKey = (typeof WIN_KEYS)[number]

export interface SalesState {
  leads?: Record<string, Lead>
  table?: TableState
  lastWalk?: TableState // the talk a client just walked away from: the second-chance ad reopens it (this week only)
  lapsed?: LapsedLead[]
  wins?: Partial<Record<WinKey, number>> // lifetime counters: paths signed, deals at or above list, walks, tenders lost, fair cards; fairBest: most cards at one fair
  stand?: string // the fair whose stand was played this month
  search?: number // the month the paid lead search was used
  tender?: TenderReport // the last tender opened
}

/** Kaşe prices of the sales services (one source: prices.ts lists them from here). */
export const SALES_KASE = { prep: 10, recall: 10, search: 10, koksal: 40 } as const
export const WEEKS = 4
/** A lead stays open this many weeks; Ön büro Elif keeps them open ELIF_WEEKS longer and gives every talk a round more. */
export const LEAD_WEEKS = 4
export const ELIF_WEEKS = 2
export const MAX_LAPSED = 8
/** The most open leads a save may hold (offers, carried leads, gossip, fair and sales leads together). */
export const MAX_OPEN_LEADS = 30
/** A month brings Tekir Abi's gossip about a rival's unhappy client with this chance, from the second floor. */
export const GOSSIP_CHANCE = 1 / 3
export const GOSSIP_LEVEL = 2
/** A corporate or giant client's lead (floor 4 on) is a sealed tender with this chance. */
export const TENDER_CHANCE = 1 / 3
export const TENDER_LEVEL = 4
/** Corporate and giant clients (1,000+ payrolls): tenders, and the documents card speaks to them. */
export const isCorporate = (payrolls: number): boolean => payrolls >= SIZE_BANDS.corporate.min

export const weekIndex = (month: number, week: number): number => month * WEEKS + week - 1
export const monthEnd = (month: number): number => (month + 1) * WEEKS

export function leadOf(pf: Pick<Portfolio, 'sales'>, id: string, month: number): Lead {
  return pf.sales?.leads?.[id] ?? { source: 'reputation', until: monthEnd(month) }
}

/** Weeks a new lead gets (Elif adds two). */
export const leadWeeks = (pf: Pick<Portfolio, 'staff'>): number => LEAD_WEEKS + (hasStaff(pf, 'elif') ? ELIF_WEEKS : 0)

/** The sales state with nothing in it removed (undefined when empty), so a save without sales has no key. */
export function tidySales(sales: SalesState): SalesState | undefined {
  const out: SalesState = {}
  if (sales.leads && Object.keys(sales.leads).length > 0) out.leads = sales.leads
  if (sales.table) out.table = sales.table
  if (sales.lastWalk) out.lastWalk = sales.lastWalk
  if (sales.lapsed && sales.lapsed.length > 0) out.lapsed = sales.lapsed
  if (sales.wins && Object.keys(sales.wins).length > 0) out.wins = sales.wins
  if (sales.stand !== undefined) out.stand = sales.stand
  if (sales.search !== undefined) out.search = sales.search
  if (sales.tender) out.tender = sales.tender
  return Object.keys(out).length > 0 ? out : undefined
}

export const countWin = (sales: SalesState | undefined, ...keys: WinKey[]): SalesState => {
  const wins = { ...sales?.wins }
  for (const key of keys) wins[key] = (wins[key] ?? 0) + 1
  return { ...sales, wins }
}

function addLapsed(list: readonly LapsedLead[], add: readonly LapsedLead[]): LapsedLead[] {
  const ids = new Set(add.map((item) => item.id))
  return [...list.filter((item) => !ids.has(item.id)), ...add].slice(-MAX_LAPSED)
}

/** Catalog clients a new lead may name: not signed, not on the list, not cooling off, and right for the floor and reputation. */
export function leadPool(pf: Portfolio, month: number, offerIds: readonly string[] = pf.offerIds): string[] {
  const taken = new Set([...pf.clients.map((c) => c.id), ...offerIds, ...coolingOff(pf, month)])
  return CLIENT_CATALOG.filter((entry) => !taken.has(entry.id) && (entry.minLevel ?? 1) <= pf.level && minReputationFor(entry.payrolls) <= pf.reputation).map((entry) => entry.id)
}

/**
 * The lead book after a month start. `prev` is the portfolio as the month closed, `fresh` the month's new offers
 * (offersFor) and `labels` how many of them the fairs, the marketing budget and the sales team brought (they are the
 * tail of the list). Leads still open carry over; the rest lapse. Tekir Abi's gossip may add a rival's client, and
 * some corporate and giant clients' leads are tenders. The table and the second chance end with the month.
 */
export function rollLeads(prev: Portfolio, next: Portfolio, month: number, fresh: readonly string[], labels: { fair: number; marketing: number; sales: number }): Pick<Portfolio, 'offerIds' | 'sales'> {
  const now = weekIndex(month, 1)
  const old = prev.sales
  const signed = new Set(next.clients.map((c) => c.id))
  const cooling = coolingOff(prev, month)
  const keep = prev.offerIds.filter((id) => { const lead = old?.leads?.[id]; return !!lead && lead.until > now && !signed.has(id) && !cooling.has(id) })
  const expired = prev.offerIds.filter((id) => !keep.includes(id) && !signed.has(id))
  const weeks = leadWeeks(next)
  const until = now + weeks
  const leads: Record<string, Lead> = {}
  for (const id of keep) leads[id] = old!.leads![id]
  const added = fresh.filter((id) => !keep.includes(id))
  const tail = [...Array<LeadSource>(labels.fair).fill('fair'), ...Array<LeadSource>(labels.marketing).fill('marketing'), ...Array<LeadSource>(labels.sales).fill('sales')]
  const rand = mulberry32((next.seed * 613 + month * 7_177 + 99) >>> 0)
  added.forEach((id, i) => {
    const fromEnd = added.length - 1 - i
    const source: LeadSource = fromEnd < tail.length ? tail[fromEnd] : 'reputation'
    const big = isCorporate(catalogEntry(id)?.payrolls ?? 0)
    const tender = next.level >= TENDER_LEVEL && big && rand() < TENDER_CHANCE
    if (source !== 'reputation' || tender || until !== monthEnd(month)) leads[id] = { source, until, ...(tender && { kind: 'tender' as const }) }
  })
  const offerIds = [...keep, ...added]
  // Tekir Abi's gossip: one of the month's reputation leads turns out to be a rival's unhappy client. It does not add a
  // lead (the month brings as many as before); that client only comes over through the table.
  const plain = added.filter((id) => !leads[id] || (leads[id].source === 'reputation' && !leads[id].kind))
  if (next.tekir && next.level >= GOSSIP_LEVEL && plain.length > 0 && rand() < GOSSIP_CHANCE) {
    const firms = restoreRivalFirms(next.late, next.seed, month, next.rivalOfferMonth)
    const rivals = RIVAL_IDS.filter((id) => firms[id].clients >= 2)
    if (rivals.length > 0) {
      const id = plain[Math.floor(rand() * plain.length)]
      leads[id] = { source: 'gossip', until, kind: 'rival', rival: rivals[Math.floor(rand() * rivals.length)] }
    }
  }
  const lapsed = addLapsed((old?.lapsed ?? []).filter((item) => item.until > now), expired.map((id) => ({ id, until: now + LEAD_WEEKS })))
  const { table: _table, lastWalk: _walk, stand: _stand, leads: _leads, lapsed: _lapsed, ...rest } = old ?? {}
  return { offerIds: offerIds.slice(0, MAX_OPEN_LEADS), sales: tidySales({ ...rest, leads, lapsed }) }
}

/**
 * The lead book kept in step with the offer list after any action: entries for offers no longer listed go, offers
 * added during the month (stories, events, referrals) become referral leads open for LEAD_WEEKS, leads whose week has
 * come lapse, and a table whose lead or client is gone closes.
 */
export function syncLeads(prev: Portfolio, next: Portfolio, month: number, tagNew: boolean): Portfolio {
  const now = weekIndex(month, next.week)
  const listed = new Set(next.offerIds)
  const before = new Set(prev.offerIds)
  const sales = next.sales
  if (!sales && next.offerIds.every((id) => before.has(id))) return next
  const leads: Record<string, Lead> = {}
  for (const [id, lead] of Object.entries(sales?.leads ?? {})) if (listed.has(id)) leads[id] = lead
  if (tagNew) for (const id of next.offerIds) if (!before.has(id) && !leads[id]) leads[id] = { source: 'referral', until: now + leadWeeks(next) }
  const gone = next.offerIds.filter((id) => (leads[id]?.until ?? monthEnd(month)) <= now)
  const offerIds = gone.length > 0 ? next.offerIds.filter((id) => !gone.includes(id)) : next.offerIds
  for (const id of gone) delete leads[id]
  const table = sales?.table
  const client = table && next.clients.find((c) => c.id === table.id)
  const tableLive = !table || (table.kind === 'new' || table.kind === 'rival' ? offerIds.includes(table.id)
    : !!client && (table.kind === 'raise' ? !client.asked : client.renewedAt !== month))
  const tidy = tidySales({
    ...sales, leads,
    table: tableLive ? table : undefined,
    lastWalk: next.week === prev.week ? sales?.lastWalk : undefined,
    lapsed: gone.length > 0 ? addLapsed(sales?.lapsed ?? [], gone.map((id) => ({ id, until: now + LEAD_WEEKS }))) : sales?.lapsed,
  })
  const same = offerIds === next.offerIds && JSON.stringify(tidy) === JSON.stringify(sales)
  return same ? next : { ...next, offerIds, sales: tidy }
}

// ---------------------------------------------------------------- the deck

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

// ---------------------------------------------------------------- the sales team

/** The sales department (7.6): from the third floor with the sales corner, level − 1 seats. */
export const SALES_LEVEL = 3
export const SALES_LEADS_MAX = 4
/** A salesperson with this communication or more brings two leads a month, anyone else one. */
export const SALES_GOOD_COMMUNICATION = 12
/** Each salesperson lifts the absent result by a percent, up to QUICK_BONUS_MAX. */
export const QUICK_BONUS_MAX = 2

export const salesSeats = (pf: Pick<Portfolio, 'level' | 'perks'>): number => pf.level >= SALES_LEVEL && pf.perks.includes('sales') ? pf.level - 1 : 0
export const salesTeam = (pf: Pick<Portfolio, 'employees'>): Employee[] => pf.employees.filter((e) => e.sales)
export const salesLeadsOf = (e: Employee): number => (e.card?.skills.communication ?? 0) >= SALES_GOOD_COMMUNICATION ? 2 : 1
export const salesLeads = (pf: Pick<Portfolio, 'employees'>): number => Math.min(SALES_LEADS_MAX, salesTeam(pf).reduce((sum, e) => sum + salesLeadsOf(e), 0))
export const quickBonus = (pf: Pick<Portfolio, 'employees'>): number => Math.min(QUICK_BONUS_MAX, salesTeam(pf).length)
/** The real raise a quick (absent) signing carries: list −5 %, lifted by the sales team. */
export const quickRaise = (pf: Pick<Portfolio, 'employees'>): number => dealRaise(QUICK_PERCENT + quickBonus(pf))

// ---------------------------------------------------------------- the sealed tender

export const TENDER_PRICES = [85, 90, 95, 100, 105, 110] as const
export const TENDER_EXTRAS_MAX = 2
export const DEFAULT_BID = { price: QUICK_PERCENT, guarantee: false, extras: 0 } as const
export type Bid = { price: number; guarantee: boolean; extras: number }
/** Score parts: price (2 a percent under or over list), reputation / 4, each valid required document, the guarantee, each extra. */
export const TENDER_SCORE = { base: 60, pricePerPercent: 2, reputationDivisor: 4, document: 8, guarantee: 10, extra: 5 } as const
/** What the package costs off the fee: the delivery guarantee and each extra service, percent of the list price. */
export const TENDER_COST = { guarantee: 3, extra: 2 } as const
const RIVAL_SCORE = { min: 80, spread: 36 }

export const validBid = (bid: Bid): boolean =>
  (TENDER_PRICES as readonly number[]).includes(bid.price) && typeof bid.guarantee === 'boolean' && Number.isInteger(bid.extras) && bid.extras >= 0 && bid.extras <= TENDER_EXTRAS_MAX

/** The percent of the list price a bid signs at (the package's cost taken off). */
export const bidPercent = (bid: Bid): number => Math.max(DEAL_RANGE.min, bid.price - (bid.guarantee ? TENDER_COST.guarantee : 0) - bid.extras * TENDER_COST.extra)

export function tenderParts(pf: Pick<Portfolio, 'reputation' | 'documents'>, month: number, id: string, bid: Bid) {
  const payrolls = catalogEntry(id)?.payrolls ?? 0
  const docs = docsRequired(payrolls).filter((doc) => docValid(pf.documents, doc, month)).length
  return {
    price: TENDER_SCORE.base - (bid.price - 100) * TENDER_SCORE.pricePerPercent,
    reputation: Math.floor(pf.reputation / TENDER_SCORE.reputationDivisor),
    documents: docs * TENDER_SCORE.document,
    guarantee: (bid.guarantee ? TENDER_SCORE.guarantee : 0) + bid.extras * TENDER_SCORE.extra,
  }
}

/** The rival bids for a tender: 2–4 firms, seeded by the game and the lead (the same tender always draws the same). */
export function rivalBids(seed: number, id: string, until: number): { rival: RivalId; score: number }[] {
  const rand = mulberry32(talkSeed(seed, id, until, 'tender' as TalkKind))
  const count = 2 + Math.floor(rand() * 3)
  const ids = [...RIVAL_IDS]
  const out: { rival: RivalId; score: number }[] = []
  for (let i = 0; i < count && ids.length > 0; i += 1) {
    const rival = ids.splice(Math.floor(rand() * ids.length), 1)[0]
    out.push({ rival, score: RIVAL_SCORE.min + Math.floor(rand() * RIVAL_SCORE.spread) })
  }
  return out.sort((a, b) => b.score - a.score)
}

export function tenderResult(pf: Portfolio, month: number, id: string, bid: Bid): TenderReport {
  const lead = leadOf(pf, id, month)
  const parts = tenderParts(pf, month, id, bid)
  const ours = parts.price + parts.reputation + parts.documents + parts.guarantee
  const best = rivalBids(pf.seed, id, lead.until)[0]
  const won = ours >= best.score
  // The reason: our weakest part against a rival's typical one (price 60, reputation 20, documents 16, guarantee 5).
  const gaps = { price: parts.price - 60, reputation: parts.reputation - 20, documents: parts.documents - 16, guarantee: parts.guarantee - 5 }
  const reason = (Object.keys(gaps) as (keyof typeof gaps)[]).sort((a, b) => won ? gaps[b] - gaps[a] : gaps[a] - gaps[b])[0]
  return { id, month, won, ours, best: best.score, winner: won ? null : best.rival, price: bid.price, reason }
}

// ---------------------------------------------------------------- the fair stand

export const VISITORS = ['hr', 'boss', 'student', 'spy', 'pen'] as const
export type Visitor = (typeof VISITORS)[number]
/** Business cards each visitor gives when tapped (the rival's spy takes two of ours away). */
export const VISITOR_CARDS: Readonly<Record<Visitor, number>> = { hr: 1, boss: 2, student: 0, spy: -2, pen: 0 }
const VISITOR_WEIGHTS: Readonly<Record<Visitor, number>> = { hr: 35, boss: 15, student: 20, spy: 10, pen: 20 }
export const STAND_SIZES = [0, 1, 2] as const
/** Stand size: 4 more visitors a step, for this percent of the fair's price on top. */
export const STAND_COST_PERCENT = [0, 25, 50] as const
export const STAND_VISITORS = 12
export const STAND_VISITORS_PER_SIZE = 4
/** Three business cards make a lead, at most STAND_LEADS_MAX; Elif adds ELIF_CARDS_PERCENT to the cards. */
export const CARDS_PER_LEAD = 3
export const STAND_LEADS_MAX = 4
export const ELIF_CARDS_PERCENT = 20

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

/** The list price of a new client in percent of the standard fee, for the screens. */
export const LIST_PERCENT_OF_FEE = 100 + LIST_PREMIUM
