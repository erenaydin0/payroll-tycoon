/**
 * Selectors of the sales screens (F1, for F2): the funnel, the negotiation table, the fair stand, the tender, the rival
 * client, the sales department and the standing order. Pure, from the game state; every text in Turkish. Screens load
 * this module lazily: it carries texts.ts with it.
 */
import type { GameState } from '../game'
import { tableTalk } from '../game/salesActions'
// The Kaşe sales services install their buyer into the account reducer on import (accountReducer.ts).
import '../account/paidSales'
import { tl } from '../game/shared'
import { leadClosed } from '../game/salesCore'
import { SECOND_CHANCES_PER_DAY } from '../game/clock'
import { lateItem } from '../lateGame'
import { latePrice } from '../prices'
import { priceIndex } from '../inflation'
import { RIVAL_PROFILES } from '../rivals'
import { SIZE_BANDS, sizeOf } from '../economy'
import { catalogEntry, clientFee, newClient, raisedClient } from '../portfolio/catalog'
import { MAX_RAISE, coolingOff, type Portfolio } from '../portfolio/model'
import { QUICK_PERCENT, dealRaise, type CardId } from '../portfolio/negotiation'
import { BAR_FULL, LAST_WORD_BAR, LAST_WORD_CUT } from '../portfolio/negotiate'
import { cardPoints, counters, negotiate, personalityHint } from '../portfolio/negotiate'
import { hasStaff } from '../portfolio/staff'
import { pendingRenewals, renewalOffer } from '../portfolio/renewal'
import { DEFAULT_BID, MAX_OPEN_LEADS, SALES_KASE, TENDER_COST, TENDER_EXTRAS_MAX, TENDER_PRICES, bidPercent, leadOf, leadPool, quickBonus, salesLeadsOf, salesSeats, salesTeam, tenderParts, weekIndex, type LeadKind, type LeadSource } from '../portfolio/sales'
import { CARDS_PER_LEAD, STAND_COST_PERCENT, STAND_LEADS_MAX, VISITOR_CARDS, type Visitor } from '../portfolio/salesTable'
import { deckFor, shuffleTable, standVisitors, tableClient, tableSeed } from '../portfolio/salesTable'
import { CARD_SHORT, CARD_TEXT, KIND_LABEL, OBJECTION_TEXT, ORDER_TEXT, PERSONALITY_TEXT, SALES_CLEARS_TEXT, SALES_TEAM_NOTE, SOURCE_LABEL, STAGE_LABEL, STAND_LABEL, TABLE_RESULT_TEXT, TENDER_REASON_TEXT, VISITOR_TEXT } from './texts'

const fee = (pf: Portfolio, month: number, id: string, raise: number) =>
  clientFee({ ...newClient(catalogEntry(id)!, month, pf.founderArchetype === 'sales', priceIndex(pf.seed, month)), raise })

// ---------------------------------------------------------------- the funnel

export interface LeadRow {
  id: string
  name: string
  sector: string
  payrolls: number
  size: string // Mikro .. Dev
  source: LeadSource
  sourceLabel: string
  kind: LeadKind | 'new'
  kindLabel: string
  weeksLeft: number // weeks the lead stays open (1 = closes with this week)
  deadline: number // the client's payday week
  paydayPassed: boolean // this month's payday is behind us: it can only be signed next month (if it is still open)
  listFee: number // kuruş a month at the list price (standard fee + 5 %)
  quickFee: number // kuruş a month at the average result (the quick path)
  quickText: string
  canQuick: boolean
  canTable: boolean
  canTender: boolean
  atTable: boolean
  prep: boolean // the preparation file was bought
  rivalName: string | null
}

export interface FunnelView {
  stages: { id: keyof typeof STAGE_LABEL; label: string; count: number }[]
  leads: LeadRow[]
  lapsed: { id: string; name: string; walked: boolean; recallable: boolean; kase: number }[]
  search: { available: boolean; kase: number; reason: string }
  prepKase: number
  full: boolean // the list holds MAX_OPEN_LEADS
}

export function funnelView(state: GameState): FunnelView | null {
  const pf = state.portfolio
  if (!pf) return null
  const month = state.month
  const now = weekIndex(month, pf.week)
  const table = pf.sales?.table
  const cooling = coolingOff(pf, month)
  const leads = pf.offerIds.flatMap((id): LeadRow[] => {
    const entry = catalogEntry(id)
    if (!entry) return []
    const lead = leadOf(pf, id, month)
    const kind = lead.kind ?? 'new'
    const passed = entry.deadline < pf.week
    const open = !passed && !cooling.has(id)
    const quick = fee(pf, month, id, dealRaise(QUICK_PERCENT + quickBonus(pf)))
    return [{
      id, name: entry.name, sector: entry.sector, payrolls: entry.payrolls, size: SIZE_BANDS[sizeOf(entry.payrolls)].label,
      source: lead.source, sourceLabel: SOURCE_LABEL[lead.source], kind, kindLabel: KIND_LABEL[kind],
      weeksLeft: Math.max(1, lead.until - now), deadline: entry.deadline, paydayPassed: passed,
      listFee: fee(pf, month, id, dealRaise(100)), quickFee: quick, quickText: `Hızlı kabul: ${tl(quick)}/ay (liste −%${100 - QUICK_PERCENT - quickBonus(pf)})`,
      canQuick: open && kind === 'new' && table?.id !== id,
      canTable: open && kind !== 'tender' && !table,
      canTender: open && kind === 'tender',
      atTable: table?.id === id,
      prep: !!lead.prep,
      rivalName: lead.rival ? RIVAL_PROFILES[lead.rival].name : null,
    }]
  })
  const signed = pf.clients.filter((c) => c.since === month).length
  const elif = hasStaff(pf, 'elif')
  const pool = leadPool(pf, month)
  const searched = pf.sales?.search === month
  return {
    stages: [
      { id: 'lead', label: STAGE_LABEL.lead, count: leads.filter((l) => !l.atTable).length },
      { id: 'meeting', label: STAGE_LABEL.meeting, count: leads.filter((l) => l.prep && !l.atTable).length },
      { id: 'table', label: STAGE_LABEL.table, count: table ? 1 : 0 },
      { id: 'signed', label: STAGE_LABEL.signed, count: signed },
    ],
    leads,
    lapsed: (pf.sales?.lapsed ?? []).filter((l) => l.until > now).map((l) => ({
      id: l.id, name: catalogEntry(l.id)?.name ?? l.id, walked: !!l.walked, recallable: elif && !l.walked && pool.includes(l.id) && pf.offerIds.length < MAX_OPEN_LEADS, kase: SALES_KASE.recall,
    })),
    search: {
      available: !searched && pool.length > 0 && pf.offerIds.length < MAX_OPEN_LEADS,
      kase: SALES_KASE.search,
      reason: searched ? 'Bu ay yeni fırsat arandı.' : pool.length === 0 ? 'Şu an aranacak yeni bir firma yok.' : pf.offerIds.length >= MAX_OPEN_LEADS ? 'Fırsat listesi dolu.' : '',
    },
    prepKase: SALES_KASE.prep,
    full: pf.offerIds.length >= MAX_OPEN_LEADS,
  }
}

// ---------------------------------------------------------------- the table

export interface HandCard {
  card: CardId
  name: string
  text: string
  short: string // a few words for the card face
  points: number | null // what it adds with this client, when the personality is known
  fan: boolean | null // it suits the client (null: not known yet)
  counters: boolean // it answers the open objection
  discount: boolean
}

export interface TableView {
  id: string
  name: string
  kind: keyof typeof KIND_LABEL
  kindLabel: string
  personality: { id: string; label: string } | null // known after the first card (or with the preparation file)
  hint: { words: string; options: string[] } // the client's first words: two personalities it may be
  budgetBand: { low: number; high: number } | null // with the preparation file: the hidden budget within ±5
  round: number
  patience: number
  roundsLeft: number
  persuasion: number
  bar: number
  price: number // percent of the list price (a raise or renewal: 100 = this year's prices)
  priceText: string
  objection: { id: string; label: string; line: string } | null
  hand: HandCard[]
  log: { name: string; points: number; fan: boolean; reaction: string }[]
  status: 'open' | 'deal' | 'walked'
  koksalAgain: { available: boolean; kase: number }
  fees: { now: number; list: number } // kuruş a month at the price on the table and at the list price (a raise or renewal: this year's price)
  lastWord: { bar: number; cut: number } // with this much persuasion when the rounds run out the client makes a last offer, this many percent lower
  closed: string // why the talk cannot go on ('' while it can): the lead's payday passed or it was closed
}

/** The monthly fee of a talk at a price on the table (percent): a new client at list-relative price, or a client's raised fee. */
function talkFee(pf: Portfolio, month: number, table: { id: string; kind: string }, percent: number): number {
  if (table.kind === 'new' || table.kind === 'rival') return fee(pf, month, table.id, dealRaise(percent))
  const client = pf.clients.find((c) => c.id === table.id)
  if (!client) return 0
  return clientFee(raisedClient(client, Math.max(0, Math.min(MAX_RAISE - client.raise, percent - 100)), priceIndex(pf.seed, month)))
}

const priceText = (kind: string, price: number) => kind === 'raise' || kind === 'renewal'
  ? (price === 100 ? 'Bu yılın fiyatı' : `Bu yılın fiyatına +%${price - 100}`)
  : price === 100 ? 'Liste fiyatı' : price > 100 ? `Liste fiyatının %${price - 100} üstü` : `Liste fiyatının %${100 - price} altı`

export function tableView(state: GameState): TableView | null {
  const pf = state.portfolio
  const table = pf?.sales?.table
  if (!pf || !table) return null
  const talk = tableTalk(pf, table)
  const client = tableClient(pf, table)
  const prep = !!pf.sales?.leads?.[table.id]?.prep
  const known = talk.round > 0 || prep
  const [a, b] = personalityHint(tableSeed(pf, table), client.personality)
  const entry = catalogEntry(table.id)
  return {
    id: table.id, name: entry?.name ?? table.id, kind: table.kind, kindLabel: KIND_LABEL[table.kind],
    personality: known ? { id: client.personality, label: PERSONALITY_TEXT[client.personality].label } : null,
    hint: { words: PERSONALITY_TEXT[client.personality].words, options: [PERSONALITY_TEXT[a].label, PERSONALITY_TEXT[b].label] },
    budgetBand: prep ? { low: talk.budget - 5, high: talk.budget + 5 } : null,
    round: talk.round, patience: talk.patience, roundsLeft: Math.max(0, talk.patience - talk.round),
    persuasion: Math.min(BAR_FULL, talk.persuasion), bar: BAR_FULL, price: talk.price, priceText: priceText(table.kind, talk.price),
    objection: talk.objection ? { id: talk.objection, ...OBJECTION_TEXT[talk.objection] } : null,
    hand: talk.hand.map((card) => {
      const effect = cardPoints(card, client.personality, client.corporate)
      return {
        card, ...CARD_TEXT[card], short: CARD_SHORT[card],
        points: known ? effect.points : null, fan: known ? effect.fan : null,
        counters: !!talk.objection && counters(card, talk.objection),
        discount: card === 'discount5' || card === 'discount10' || card === 'freeMonth',
      }
    }),
    log: talk.moves.map((move) => ({
      name: CARD_TEXT[move.card].name, points: move.points, fan: move.fan,
      reaction: move.raised ? OBJECTION_TEXT[move.raised].line : move.countered ? 'İtiraz karşılandı.' : move.fan ? 'Müşteri ilgilendi.' : 'Müşteri dinledi.',
    })),
    status: talk.status,
    koksalAgain: { available: pf.koksal && table.moves.includes('koksal') && table.deck.filter((c) => c === 'koksal').length < 2, kase: SALES_KASE.koksal },
    fees: { now: talkFee(pf, state.month, table, talk.price), list: talkFee(pf, state.month, table, 100) },
    lastWord: { bar: LAST_WORD_BAR, cut: LAST_WORD_CUT },
    closed: table.kind === 'new' || table.kind === 'rival' ? leadClosed(pf, state.month, table.id) : '',
  }
}

export interface TableOutcome {
  status: 'deal' | 'walked'
  id: string
  name: string
  kind: keyof typeof KIND_LABEL
  title: string
  lines: string[]
  fee: number // kuruş a month after the talk (a walk-away: what stays)
  list: number
  percent: number
}

/** What playing `card` at the open table ends in, if it ends the talk (read before the action is sent). Null while the talk goes on. */
export function tableOutcome(state: GameState, card: CardId): TableOutcome | null {
  const pf = state.portfolio
  const table = pf?.sales?.table
  if (!pf || !table) return null
  const talk = tableTalk(pf, { ...table, moves: [...table.moves, card] })
  if (talk.status === 'open') return null
  const name = catalogEntry(table.id)?.name ?? table.id
  const month = state.month
  const text = TABLE_RESULT_TEXT
  const list = talkFee(pf, month, table, 100)
  const newbie = table.kind === 'new' || table.kind === 'rival'
  if (talk.status === 'walked') {
    const lines = [text.walkedBar(talk.persuasion, LAST_WORD_BAR), text.walkedRule(LAST_WORD_BAR, LAST_WORD_CUT)]
    if (!newbie) lines.unshift(table.kind === 'renewal' ? text.walkedRenewal : text.walkedRaise)
    return { status: 'walked', id: table.id, name, kind: table.kind, title: text.walkedTitle(name), lines, fee: newbie ? 0 : list, list, percent: 0 }
  }
  const now = talkFee(pf, month, table, talk.percent)
  const lines = [newbie ? text.dealFee(tl(now), tl(list), talk.percent) : text.dealRaise(tl(now), tl(list))]
  if (newbie) lines.push(text.dealVsQuick(now - fee(pf, month, table.id, dealRaise(QUICK_PERCENT + quickBonus(pf)))))
  if (talk.lastWord) lines.push(text.lastWord(LAST_WORD_CUT))
  if (talk.freeMonth) lines.push(text.freeMonth)
  return { status: 'deal', id: table.id, name, kind: table.kind, title: text.dealTitle(name), lines, fee: now, list, percent: talk.percent }
}

/** Before the table: what the player knows of a lead's client (with the preparation file: the personality and the budget band). */
export function leadCardView(state: GameState, id: string): { words: string; options: string[]; personality: string | null; budgetBand: { low: number; high: number } | null } | null {
  const pf = state.portfolio
  if (!pf || !pf.offerIds.includes(id)) return null
  const lead = leadOf(pf, id, state.month)
  const kind = lead.kind === 'rival' ? 'rival' as const : 'new' as const
  const stub = { id, kind, stamp: lead.until, ...(lead.rival && { rival: lead.rival }) }
  const client = tableClient(pf, stub)
  const [a, b] = personalityHint(tableSeed(pf, stub), client.personality)
  const talk = lead.prep ? negotiate(tableSeed(pf, stub), client, shuffleTable(pf, stub, deckFor(pf, state.month, id, kind)), []) : null
  return {
    words: PERSONALITY_TEXT[client.personality].words, options: [PERSONALITY_TEXT[a].label, PERSONALITY_TEXT[b].label],
    personality: lead.prep ? PERSONALITY_TEXT[client.personality].label : null,
    budgetBand: talk ? { low: talk.budget - 5, high: talk.budget + 5 } : null,
  }
}

// ---------------------------------------------------------------- rival client, tender, fair

export function rivalView(state: GameState, id: string): { name: string; rival: string; founder: string; text: string; opening: string } | null {
  const pf = state.portfolio
  if (!pf) return null
  const lead = leadOf(pf, id, state.month)
  if (lead.kind !== 'rival' || !lead.rival) return null
  const profile = RIVAL_PROFILES[lead.rival]
  const name = catalogEntry(id)?.name ?? id
  return {
    name, rival: profile.name, founder: profile.founder,
    text: `Tekir Abi duymuş: ${name}, ${profile.name} ile hiç memnun değilmiş. Bir kahve daveti fena olmaz.`,
    opening: OBJECTION_TEXT.cheaper.line,
  }
}

export interface TenderView {
  id: string
  name: string
  prices: { price: number; text: string }[]
  extrasMax: number
  costs: { guarantee: number; extra: number }
  defaultBid: { price: number; guarantee: boolean; extras: number }
  /** Our score for a bid, by part (the rivals' bids stay sealed until the envelopes open). */
  score: (bid: { price: number; guarantee: boolean; extras: number }) => { total: number; parts: { label: string; points: number }[]; percent: number; fee: number }
}

export function tenderView(state: GameState, id: string): TenderView | null {
  const pf = state.portfolio
  if (!pf || leadOf(pf, id, state.month).kind !== 'tender') return null
  const month = state.month
  return {
    id, name: catalogEntry(id)?.name ?? id,
    prices: TENDER_PRICES.map((price) => ({ price, text: priceText('new', price) })),
    extrasMax: TENDER_EXTRAS_MAX, costs: { ...TENDER_COST }, defaultBid: { ...DEFAULT_BID },
    score: (bid) => {
      const parts = tenderParts(pf, month, id, bid)
      const percent = bidPercent(bid)
      return {
        total: parts.price + parts.reputation + parts.documents + parts.guarantee, percent, fee: fee(pf, month, id, dealRaise(percent)),
        parts: [{ label: 'Fiyat', points: parts.price }, { label: 'İtibar', points: parts.reputation }, { label: 'Belgeler', points: parts.documents }, { label: 'Garanti ve ek hizmet', points: parts.guarantee }],
      }
    },
  }
}

/** The last tender opened: who won, by how much and why. */
export function tenderReportView(state: GameState): { name: string; won: boolean; lines: string[] } | null {
  const report = state.portfolio?.sales?.tender
  if (!report) return null
  const name = catalogEntry(report.id)?.name ?? report.id
  const winner = report.winner ? RIVAL_PROFILES[report.winner].name : 'Sen'
  return {
    name, won: report.won,
    lines: [
      `Kazanan: ${winner}.`,
      report.won ? `Puanın ${report.ours}, en yakın rakip ${report.best}.` : `Puanın ${report.ours}, kazanan ${report.best}: ${report.best - report.ours} puan fark.`,
      TENDER_REASON_TEXT[report.reason],
    ],
  }
}

export interface FairView {
  fairId: string
  label: string
  played: boolean
  elif: boolean
  sizes: { size: number; label: string; visitors: number; cost: number; costText: string }[]
  visitors: (size: number) => { kind: Visitor; label: string; text: string; cards: number }[]
  cardsPerLead: number
  maxLeads: number
}

/** The fair stand of this month, if a fair was bought this month. */
export function fairView(state: GameState): FairView | null {
  const pf = state.portfolio
  if (!pf) return null
  const month = state.month
  const fairId = Object.entries(pf.late.last).find(([id, at]) => at === month && lateItem(id)?.kind === 'fair')?.[0]
  const item = fairId ? lateItem(fairId) : undefined
  if (!fairId || !item) return null
  const price = latePrice(pf, month, item)
  return {
    fairId, label: item.label, played: pf.sales?.stand === fairId, elif: hasStaff(pf, 'elif'),
    sizes: STAND_COST_PERCENT.map((percent, size) => {
      const cost = Math.round(price * percent / 100)
      return { size, label: STAND_LABEL[size], visitors: standVisitors(pf.seed, month, fairId, size).length, cost, costText: cost === 0 ? 'Ek ücret yok' : `+${tl(cost)}` }
    }),
    visitors: (size) => standVisitors(pf.seed, month, fairId, size).map((kind) => ({ kind, ...VISITOR_TEXT[kind], cards: VISITOR_CARDS[kind] })),
    cardsPerLead: CARDS_PER_LEAD, maxLeads: STAND_LEADS_MAX,
  }
}

// ---------------------------------------------------------------- sales department and orders

export interface SalesTeamView {
  available: boolean
  reason: string
  seats: number
  used: number
  leadsPerMonth: number
  quickBonus: number
  /** What putting a person in the sales department does to the payroll team (the same for everyone). */
  note: string
  rows: { id: string; name: string; communication: number; leads: number; on: boolean; canToggle: boolean; clears: string | null }[]
}

/** What moving this person to sales clears now: their client assignments and a department they head ("" when nothing). */
function salesClears(pf: Portfolio, id: string): string | null {
  const owned = Object.values(pf.assign ?? {}).filter((who) => (Array.isArray(who) ? who.includes(id) : who === id)).length
  const heads = Object.values(pf.departments ?? {}).filter((who) => who === id).length
  if (owned === 0 && heads === 0) return null
  return SALES_CLEARS_TEXT(owned, heads)
}

export function salesTeamView(state: GameState): SalesTeamView | null {
  const pf = state.portfolio
  if (!pf) return null
  const seats = salesSeats(pf)
  const team = salesTeam(pf)
  return {
    available: seats > 0,
    reason: seats > 0 ? '' : pf.level < 3 ? 'Satış departmanı 3. katta açılır.' : 'Satış departmanı için satış köşesi gerekir.',
    seats, used: team.length,
    leadsPerMonth: Math.min(4, team.reduce((n, e) => n + salesLeadsOf(e), 0)),
    quickBonus: quickBonus(pf),
    note: SALES_TEAM_NOTE,
    rows: pf.employees.map((e) => ({
      id: e.id, name: e.name, communication: e.card?.skills.communication ?? 0, leads: salesLeadsOf(e), on: !!e.sales,
      canToggle: seats > 0 && (!!e.sales || team.length < seats), clears: e.sales ? null : salesClears(pf, e.id),
    })),
  }
}

/** What the standing order does with each kind of lead (for the orders sheet). */
export function salesOrderRows(state: GameState): { id: 'offers' | 'tenders' | 'rival'; label: string; detail: string }[] {
  const pf = state.portfolio
  const bonus = pf ? quickBonus(pf) : 0
  return [
    { id: 'offers', label: ORDER_TEXT.offers.label, detail: ORDER_TEXT.offers.detail(QUICK_PERCENT + bonus) },
    { id: 'tenders', label: ORDER_TEXT.tenders.label, detail: ORDER_TEXT.tenders.detail(DEFAULT_BID.price) },
    { id: 'rival', label: ORDER_TEXT.rival.label, detail: ORDER_TEXT.rival.detail },
  ]
}

export interface ClientTalkRow { id: string; name: string; kind: 'raise' | 'renewal'; kindLabel: string }

/** The clients who can be taken to the table now (January raise or a renewal without a rival offer). */
export function clientTalks(state: GameState): ClientTalkRow[] {
  const pf = state.portfolio
  if (!pf || pf.sales?.table) return []
  const renewals = pendingRenewals(pf, state.month).map((c) => c.id)
  return pf.clients.flatMap((c): ClientTalkRow[] => {
    if (c.settled) return []
    if (renewals.includes(c.id)) return renewalOffer(pf, c).rival ? [] : [{ id: c.id, name: catalogEntry(c.id)?.name ?? c.id, kind: 'renewal', kindLabel: KIND_LABEL.renewal }]
    if (state.month % 12 !== 1 || c.asked || c.renewedAt === state.month) return []
    return [{ id: c.id, name: catalogEntry(c.id)?.name ?? c.id, kind: 'raise', kindLabel: KIND_LABEL.raise }]
  })
}

/** Second chances left today (rewarded ad). */
export function secondChanceView(state: GameState, day: number): { available: boolean; left: number } {
  const ads = state.clock?.ads
  const used = ads && ads.day === day ? ads.chances ?? 0 : 0
  return { available: !!state.portfolio?.sales?.lastWalk && used < SECOND_CHANCES_PER_DAY, left: SECOND_CHANCES_PER_DAY - used }
}
