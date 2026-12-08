/**
 * Customer acquisition actions (F1, src/portfolio/sales.ts and negotiation.ts): the negotiation table for new leads,
 * rival clients, the January raise and renewals; declining a lead; the sealed tender; the fair stand; the sales
 * department; and the Kaşe services (`PaidSalesAction`, only the account reducer sends them, src/account/paidSales.ts).
 * The second chance is a rewarded ad: clockActions.ts counts the day's uses and calls `secondChance`.
 */
import { priceIndex, risePercent } from '../inflation'
import { lateItem } from '../lateGame'
import { latePrice } from '../prices'
import { catalogEntry, clientFee, newClient, raisePreview, raisedClient } from '../portfolio/catalog'
import { MAX_RAISE, coolingOff, type Portfolio, type PortfolioClient } from '../portfolio/model'
import { negotiate, dealRaise, type CardId, type Talk } from '../portfolio/negotiation'
import { pendingRenewals, renewalOffer } from '../portfolio/renewal'
import {
  DEFAULT_BID, MAX_OPEN_LEADS, SALES_KASE, bidPercent, countWin, deckFor, leadOf, leadPool, leadWeeks, salesSeats, salesTeam,
  shuffleTable, standCards, standLeads, standPicks, standVisitors, tableClient, tableSeed, tenderResult, tidySales, validBid, weekIndex,
  STAND_COST_PERCENT, type Bid, type Lead, type SalesState, type TableState,
} from '../portfolio/sales'
import { hasStaff } from '../portfolio/staff'
import { restoreRivalFirms } from '../rivals'
import { nameOf, portfolioUpdater, tl } from './shared'
import { rejected, safeAdd, type GameAction, type GameState, type PaidSalesAction } from './state'

/** A paid sales action as a screen asks for it (the account reducer adds the `kase` it took). */
export type SalesRequest = PaidSalesAction extends infer A ? (A extends PaidSalesAction ? Omit<A, 'kase'> : never) : never

export type SalesAction = Extract<GameAction, { type: 'OPEN_TABLE' | 'PLAY_CARD' | 'DECLINE_LEAD' | 'SUBMIT_TENDER' | 'FAIR_STAND' | 'SET_SALES' }>

const withSales = (pf: Portfolio, sales: SalesState): Portfolio => ({ ...pf, sales: tidySales(sales) })

/** The table as it stands. */
export function tableTalk(pf: Portfolio, table: TableState): Talk {
  return negotiate(tableSeed(pf, table), tableClient(pf, table), table.deck, table.moves)
}

/** Why a lead cannot go to the table or be signed now ('' when it can). */
function leadClosed(pf: Portfolio, month: number, id: string): string {
  const entry = catalogEntry(id)
  if (!entry || !pf.offerIds.includes(id) || coolingOff(pf, month).has(id)) return 'Bu fırsat artık açık değil.'
  if (entry.deadline < pf.week) return `${entry.name} için bu ayın ödeme günü (${entry.deadline}. hafta) geçti; fırsat gelecek ay da açıksa yeniden değerlendirilebilir.`
  return ''
}

/** A new contract from the table or a tender: the deal's real raise, the talk's satisfaction change, the free month. */
function signNew(state: GameState, pf: Portfolio, id: string, percent: number, loyalty: number, freeMonth: boolean): { pf: Portfolio; free: number } | GameState {
  const entry = catalogEntry(id)!
  const base = newClient(entry, state.month, pf.founderArchetype === 'sales', priceIndex(pf.seed, state.month))
  const client: PortfolioClient = { ...base, raise: dealRaise(percent), loyalty: Math.max(0, Math.min(100, base.loyalty + loyalty)) }
  const free = freeMonth ? clientFee(client) : 0
  const eventNet = safeAdd(pf.eventNet, -free)
  if (eventNet === null) return rejected(state, 'AMOUNT_OVERFLOW', 'İndirim güvenli tutar sınırını aşıyor.')
  const leads = { ...pf.sales?.leads }
  delete leads[id]
  return { pf: { ...pf, eventNet, clients: [...pf.clients, client], offerIds: pf.offerIds.filter((item) => item !== id), sales: tidySales({ ...pf.sales, leads, table: undefined }) }, free }
}

const percentText = (percent: number) => percent === 100 ? 'liste fiyatından' : percent > 100 ? `liste fiyatının %${percent - 100} üstünden` : `liste fiyatının %${100 - percent} altından`

/** The talk is over: sign, raise, renew or let the client go, and say so. */
function finish(state: GameState, pf: Portfolio, table: TableState, talk: Talk): GameState {
  const update = portfolioUpdater(state)
  const name = nameOf(table.id)
  const month = state.month
  if (table.kind === 'new' || table.kind === 'rival') {
    if (talk.status === 'walked') {
      const now = weekIndex(month, pf.week)
      const leads = { ...pf.sales?.leads }
      delete leads[table.id]
      const lapsed = [...(pf.sales?.lapsed ?? []).filter((item) => item.id !== table.id), { id: table.id, until: now + 4, walked: true as const }].slice(-8)
      const sales = countWin({ ...pf.sales, leads, table: undefined, lastWalk: table, lapsed }, 'walked')
      return update(withSales({ ...pf, offerIds: pf.offerIds.filter((id) => id !== table.id) }, sales), 'warning', 'TABLE_WALKED', `${name} masadan kalktı; anlaşma olmadı.`)
    }
    const signed = signNew(state, pf, table.id, talk.percent, talk.loyalty, talk.freeMonth)
    if ('phase' in signed) return signed
    let next = signed.pf
    if (table.kind === 'rival' && table.rival) {
      const firms = restoreRivalFirms(next.late, next.seed, month, next.rivalOfferMonth)
      const firm = firms[table.rival]
      next = { ...next, late: { ...next.late, firms: { ...firms, [table.rival]: { ...firm, clients: Math.max(1, firm.clients - 1) } } } }
    }
    const keys = [table.kind === 'rival' ? 'rival' as const : 'table' as const, ...(talk.percent >= 100 ? ['atList' as const] : [])]
    next = withSales(next, countWin(next.sales, ...keys))
    const free = signed.free > 0 ? ` İlk ay ücretsiz (${tl(signed.free)}).` : ''
    const last = talk.lastWord ? ' Son teklifini kabul ettin.' : ''
    return update(next, 'success', 'TABLE_DEAL', `${name} ${percentText(talk.percent)} imzaladı.${last}${free}`)
  }
  const client = pf.clients.find((c) => c.id === table.id)!
  const index = priceIndex(pf.seed, month)
  const sales = { ...pf.sales, table: undefined }
  if (talk.status === 'walked') {
    // A walk-out keeps last year's price (a raise talk) or renews at this year's prices with no raise (a renewal).
    const loss = raisePreview(client, 0).refusedLoss
    const kept = table.kind === 'renewal' ? { ...raisedClient(client, 0, index), renewedAt: month } : client
    const next = { ...kept, asked: true, loyalty: Math.max(0, client.loyalty - loss) }
    return update(withSales({ ...pf, clients: pf.clients.map((c) => c.id === client.id ? next : c) }, sales), 'warning', 'TABLE_WALKED',
      table.kind === 'renewal' ? `${name} zam istemeden, bu yılın fiyatlarıyla yeniledi.` : `${name} zammı reddetti, ücreti geçen yılın fiyatında kaldı.`)
  }
  const ask = Math.max(0, Math.min(MAX_RAISE - client.raise, talk.percent - 100))
  const raised = { ...raisedClient(client, ask, index), asked: true, loyalty: Math.max(0, Math.min(100, client.loyalty + talk.loyalty)), ...(table.kind === 'renewal' && { renewedAt: month }) }
  return update(withSales({ ...pf, clients: pf.clients.map((c) => c.id === client.id ? raised : c) }, sales), 'success', 'TABLE_DEAL',
    `${name} %${risePercent(clientFee(client), clientFee(raised))} yeni ücreti kabul etti.`)
}

function openTable(state: GameState, pf: Portfolio, id: string): GameState {
  const month = state.month
  const busy = pf.sales?.table
  if (busy) return rejected(state, 'TABLE_BUSY', `Masada ${nameOf(busy.id)} oturuyor; önce o görüşmeyi bitir.`)
  const client = pf.clients.find((c) => c.id === id)
  let table: TableState
  if (client) {
    const renewal = pendingRenewals(pf, month).some((c) => c.id === id)
    if (renewal) {
      if (renewalOffer(pf, client).rival) return rejected(state, 'RIVAL_RENEWAL', `${nameOf(id)} rakip teklifi getirdi; karşıla ya da bırak.`)
    } else {
      if (month % 12 !== 1) return rejected(state, 'NEGOTIATION_CLOSED', 'Zam pazarlığı yalnızca Ocak ayında yapılır.')
      if (client.asked || client.renewedAt === month) return rejected(state, 'ALREADY_ASKED', `${nameOf(id)} ile bu ay zaten pazarlık yapıldı.`)
    }
    if (client.settled) return rejected(state, 'CLIENT_SETTLED', `${nameOf(id)} bordrosu teslim edildi; ücret bu teslimle kesinleşti.`)
    const kind = renewal ? 'renewal' as const : 'raise' as const
    table = { id, kind, stamp: month, deck: [], moves: [] }
    table.deck = shuffleTable(pf, table, deckFor(pf, month, id, kind))
  } else {
    const closed = leadClosed(pf, month, id)
    if (closed) return rejected(state, 'UNKNOWN_OFFER', closed)
    const lead = leadOf(pf, id, month)
    if (lead.kind === 'tender') return rejected(state, 'TENDER_ONLY', `${nameOf(id)} kapalı zarfla ihaleye çıktı; teklif zarfı ver.`)
    const kind = lead.kind === 'rival' ? 'rival' as const : 'new' as const
    table = { id, kind, stamp: lead.until, deck: [], moves: [], ...(lead.rival && { rival: lead.rival }) }
    table.deck = shuffleTable(pf, table, deckFor(pf, month, id, kind))
  }
  return portfolioUpdater(state)(withSales(pf, { ...pf.sales, table }), 'info', 'TABLE_OPENED', `${nameOf(id)} masaya oturdu.`)
}

function playCard(state: GameState, pf: Portfolio, card: CardId): GameState {
  const table = pf.sales?.table
  if (!table) return rejected(state, 'NO_TABLE', 'Masada kimse yok.')
  if (table.kind === 'new' || table.kind === 'rival') {
    const closed = leadClosed(pf, state.month, table.id)
    if (closed) return rejected(state, 'UNKNOWN_OFFER', closed)
  }
  const before = tableTalk(pf, table)
  if (!before.hand.includes(card)) return rejected(state, 'NOT_IN_HAND', 'Bu kart elinde yok.')
  const next = { ...table, moves: [...table.moves, card] }
  const talk = tableTalk(pf, next)
  if (talk.status !== 'open') return finish(state, pf, next, talk)
  const move = talk.moves.at(-1)!
  const said = move.raised ? ' Müşteri itiraz etti.' : move.countered ? ' İtirazı karşıladın.' : ''
  return portfolioUpdater(state)(withSales(pf, { ...pf.sales, table: next }), 'info', 'TABLE_MOVE', `İkna ${Math.min(100, talk.persuasion)}/100, ${talk.patience - talk.round} tur kaldı.${said}`)
}

function submitTender(state: GameState, pf: Portfolio, id: string, bid: Bid): GameState {
  const month = state.month
  const closed = leadClosed(pf, month, id)
  if (closed) return rejected(state, 'UNKNOWN_OFFER', closed)
  if (leadOf(pf, id, month).kind !== 'tender') return rejected(state, 'NOT_A_TENDER', `${nameOf(id)} ihaleye çıkmadı.`)
  if (!validBid(bid)) return rejected(state, 'BAD_BID', 'Geçersiz teklif zarfı.')
  const report = tenderResult(pf, month, id, bid)
  const update = portfolioUpdater(state)
  if (report.won) {
    const percent = bidPercent(bid)
    const signed = signNew(state, pf, id, percent, 0, false)
    if ('phase' in signed) return signed
    const sales = countWin({ ...signed.pf.sales, tender: report }, 'tender', ...(percent >= 100 ? ['atList' as const] : []))
    return update(withSales(signed.pf, sales), 'success', 'TENDER_WON', `Zarflar açıldı: ${nameOf(id)} ihalesini ${report.ours}–${report.best} kazandın.`)
  }
  const leads = { ...pf.sales?.leads }
  delete leads[id]
  const firms = restoreRivalFirms(pf.late, pf.seed, month, pf.rivalOfferMonth)
  const winner = report.winner!
  const late = { ...pf.late, firms: { ...firms, [winner]: { ...firms[winner], clients: firms[winner].clients + 1 } } }
  const sales = countWin({ ...pf.sales, leads, tender: report }, 'tenderLost')
  return update(withSales({ ...pf, late, offerIds: pf.offerIds.filter((item) => item !== id) }, sales), 'warning', 'TENDER_LOST', `Zarflar açıldı: ${nameOf(id)} ihalesi ${report.best}–${report.ours} kaybedildi.`)
}

function fairStand(state: GameState, pf: Portfolio, fairId: string, size: number, taps: readonly number[]): GameState {
  const month = state.month
  const item = lateItem(fairId)
  if (!item || item.kind !== 'fair') return rejected(state, 'UNKNOWN_FAIR', 'Böyle bir fuar yok.')
  if (pf.late.last[fairId] !== month) return rejected(state, 'NO_FAIR', `${item.label} için bu ay yer alınmadı.`)
  if (pf.sales?.stand) return rejected(state, 'STAND_DONE', 'Bu ayın fuar standı kuruldu.')
  if (!Number.isInteger(size) || size < 0 || size >= STAND_COST_PERCENT.length) return rejected(state, 'BAD_STAND', 'Geçersiz stand büyüklüğü.')
  const visitors = standVisitors(pf.seed, month, fairId, size)
  if (!Array.isArray(taps) || taps.length > visitors.length || new Set(taps).size !== taps.length || taps.some((i) => !Number.isInteger(i) || i < 0 || i >= visitors.length)) return rejected(state, 'BAD_TAPS', 'Geçersiz ziyaretçi listesi.')
  const cost = Math.round(latePrice(pf, month, item) * STAND_COST_PERCENT[size] / 100)
  if (state.cash < cost) return rejected(state, 'INSUFFICIENT_CASH', `Kasada ${tl(cost)} yok.`)
  const cards = standCards(visitors, taps, hasStaff(pf, 'elif'))
  const bosses = taps.filter((i) => visitors[i] === 'boss').length
  const room = Math.max(0, MAX_OPEN_LEADS - pf.offerIds.length)
  const picks = standPicks(pf, month, fairId, Math.min(room, standLeads(cards)), bosses)
  const until = weekIndex(month, pf.week) + leadWeeks(pf)
  const leads: Record<string, Lead> = { ...pf.sales?.leads }
  for (const id of picks) leads[id] = { source: 'fair', until }
  const wins = { ...pf.sales?.wins, fairCards: (pf.sales?.wins?.fairCards ?? 0) + cards, fairBest: Math.max(pf.sales?.wins?.fairBest ?? 0, cards) }
  const next = withSales({ ...pf, oneOff: pf.oneOff + cost, offerIds: [...pf.offerIds, ...picks] }, { ...pf.sales, leads, wins, stand: fairId })
  return portfolioUpdater({ ...state, cash: state.cash - cost })(next, 'success', 'FAIR_STAND', `${item.label} standı: ${cards} kartvizit, ${picks.length} yeni fırsat.`)
}

function setSales(state: GameState, pf: Portfolio, employeeId: string, on: boolean): GameState {
  const person = pf.employees.find((e) => e.id === employeeId)
  if (!person) return rejected(state, 'UNKNOWN_EMPLOYEE', 'Bu çalışan ekipte yok.')
  if (on === !!person.sales) return rejected(state, 'NO_CHANGE', on ? `${person.name} zaten satışta.` : `${person.name} satışta değil.`)
  if (on) {
    const seats = salesSeats(pf)
    if (seats === 0) return rejected(state, 'SALES_LOCKED', 'Satış departmanı 3. katta satış köşesiyle açılır.')
    if (salesTeam(pf).length >= seats) return rejected(state, 'SALES_FULL', `Satış departmanında ${seats} koltuk var.`)
  }
  const { sales: _was, ...rest } = person
  const employees = pf.employees.map((e) => e.id !== employeeId ? e : on ? { ...rest, sales: true as const } : rest)
  // A salesperson does no payroll: their assignments go back to the shared pool and a department they led loses its head.
  const assign = pf.assign && Object.fromEntries(Object.entries(pf.assign).filter(([, who]) => !(Array.isArray(who) ? who.includes(employeeId) : who === employeeId)))
  const departments = pf.departments && Object.fromEntries(Object.entries(pf.departments).filter(([, who]) => who !== employeeId))
  const next = on ? { ...pf, employees, ...(assign && { assign }), ...(departments && { departments }) } : { ...pf, employees }
  return portfolioUpdater(state)(next, 'success', 'SALES_SET', on ? `${person.name} satış departmanına geçti.` : `${person.name} bordro ekibine döndü.`)
}

export function salesActions(state: GameState, pf: Portfolio, action: SalesAction | PaidSalesAction): GameState {
  const month = state.month
  if ('kase' in action && action.kase !== salesPrice(action)) return rejected(state, 'NOT_PAID', 'Bu hizmet için Kaşe ödemesi gerekir.')
  const update = portfolioUpdater(state)
  switch (action.type) {
    case 'OPEN_TABLE': return openTable(state, pf, action.id)
    case 'PLAY_CARD': return playCard(state, pf, action.card)
    case 'DECLINE_LEAD': {
      if (!pf.offerIds.includes(action.id)) return rejected(state, 'UNKNOWN_OFFER', 'Bu fırsat artık açık değil.')
      const leads = { ...pf.sales?.leads }
      delete leads[action.id]
      const table = pf.sales?.table?.id === action.id ? undefined : pf.sales?.table
      return update(withSales({ ...pf, offerIds: pf.offerIds.filter((id) => id !== action.id) }, { ...pf.sales, leads, table }), 'info', 'LEAD_DECLINED', `${nameOf(action.id)} fırsatı kapatıldı.`)
    }
    case 'SUBMIT_TENDER': return submitTender(state, pf, action.id, { price: action.price, guarantee: action.guarantee, extras: action.extras })
    case 'FAIR_STAND': return fairStand(state, pf, action.fairId, action.size, action.taps)
    case 'SET_SALES': return setSales(state, pf, action.employeeId, action.on)
    case 'PREP_FILE': {
      if (leadClosed(pf, month, action.id)) return rejected(state, 'UNKNOWN_OFFER', 'Bu fırsat artık açık değil.')
      const lead = leadOf(pf, action.id, month)
      if (lead.kind === 'tender') return rejected(state, 'TENDER_ONLY', 'İhalede masaya oturulmaz.')
      if (lead.prep) return rejected(state, 'ALREADY_PREPARED', 'Hazırlık dosyası zaten masada.')
      return update(withSales(pf, { ...pf.sales, leads: { ...pf.sales?.leads, [action.id]: { ...lead, prep: true } } }), 'success', 'PREP_FILE', `${nameOf(action.id)} hazırlık dosyası hazır.`)
    }
    case 'RECALL_LEAD': {
      if (!hasStaff(pf, 'elif')) return rejected(state, 'NO_ELIF', 'Hatırlatma aramasını Ön büro Elif yapar.')
      const now = weekIndex(month, pf.week)
      const item = pf.sales?.lapsed?.find((l) => l.id === action.id && !l.walked && l.until > now)
      if (!item || !leadPool(pf, month).includes(action.id)) return rejected(state, 'NOT_LAPSED', 'Geri getirilecek bir fırsat yok.')
      if (pf.offerIds.length >= MAX_OPEN_LEADS) return rejected(state, 'LEADS_FULL', 'Fırsat listesi dolu.')
      const sales = { ...pf.sales, lapsed: pf.sales!.lapsed!.filter((l) => l.id !== action.id), leads: { ...pf.sales?.leads, [action.id]: { source: 'kase' as const, until: now + leadWeeks(pf) } } }
      return update(withSales({ ...pf, offerIds: [...pf.offerIds, action.id] }, sales), 'success', 'LEAD_RECALLED', `Elif ${nameOf(action.id)} ile yeniden görüştü; fırsat açıldı.`)
    }
    case 'FIND_LEAD': {
      if (pf.sales?.search === month) return rejected(state, 'SEARCHED', 'Bu ay yeni fırsat arandı.')
      const pool = leadPool(pf, month)
      if (pool.length === 0 || pf.offerIds.length >= MAX_OPEN_LEADS) return rejected(state, 'NO_LEAD', 'Şu an aranacak yeni bir firma yok.')
      const id = pool[(pf.seed + month * 31) % pool.length]
      const sales = { ...pf.sales, search: month, leads: { ...pf.sales?.leads, [id]: { source: 'kase' as const, until: weekIndex(month, pf.week) + leadWeeks(pf) } } }
      return update(withSales({ ...pf, offerIds: [...pf.offerIds, id] }, sales), 'success', 'LEAD_FOUND', `Yeni fırsat: ${nameOf(id)}.`)
    }
    case 'KOKSAL_AGAIN': {
      const table = pf.sales?.table
      if (!table || !pf.koksal || !table.moves.includes('koksal') || table.deck.filter((c) => c === 'koksal').length > 1) return rejected(state, 'NO_KOKSAL', 'Köksal Bey bu görüşmede masaya oturmadı.')
      if (tableTalk(pf, table).status !== 'open') return rejected(state, 'NO_TABLE', 'Masada kimse yok.')
      // His card goes back on top of the cards still to come, so it is in the hand at once.
      const left = [...table.deck]
      for (const card of table.moves) left.splice(left.indexOf(card), 1)
      const deck = [...table.moves, 'koksal' as const, ...left]
      return update(withSales(pf, { ...pf.sales, table: { ...table, deck } }), 'success', 'KOKSAL_AGAIN', 'Köksal Bey yeniden masada.')
    }
  }
}

/** The Kaşe price of a paid sales service (SALES_KASE). */
export function salesPrice(action: SalesRequest): number {
  switch (action.type) {
    case 'PREP_FILE': return SALES_KASE.prep
    case 'RECALL_LEAD': return SALES_KASE.recall
    case 'FIND_LEAD': return SALES_KASE.search
    case 'KOKSAL_AGAIN': return SALES_KASE.koksal
  }
}

/** The second chance (rewarded ad): the client who just walked away sits down for one more round. */
export function secondChance(state: GameState): GameState {
  const pf = state.portfolio!
  const walk = pf.sales?.lastWalk
  if (!walk || pf.sales?.table) return rejected(state, 'NO_WALK', 'İkinci şans için az önce masadan kalkan bir müşteri olmalı.')
  if (catalogEntry(walk.id)!.deadline < pf.week || pf.clients.some((c) => c.id === walk.id)) return rejected(state, 'UNKNOWN_OFFER', 'Bu fırsat artık açık değil.')
  const table = { ...walk, extra: (walk.extra ?? 0) + 1 }
  if (tableTalk(pf, table).status !== 'open') return rejected(state, 'NO_CARDS', 'Elde oynanacak kart kalmadı.')
  const lead: Lead = { source: 'referral', until: Math.max(walk.stamp, weekIndex(state.month, pf.week) + 1), ...(walk.rival && { kind: 'rival' as const, rival: walk.rival }) }
  const sales = { ...pf.sales, table, lastWalk: undefined, lapsed: pf.sales?.lapsed?.filter((l) => l.id !== walk.id), leads: { ...pf.sales?.leads, [walk.id]: lead } }
  return portfolioUpdater(state)(withSales({ ...pf, offerIds: [...pf.offerIds, walk.id] }, sales), 'success', 'SECOND_CHANCE', `${nameOf(walk.id)} bir tur daha dinlemeyi kabul etti.`)
}

export { DEFAULT_BID }
