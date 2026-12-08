/**
 * The table half of the customer acquisition actions (F1, src/portfolio/sales.ts and negotiation.ts): the negotiation
 * table for new leads, rival clients, the January raise and renewals; declining a lead; the fair stand; the sales
 * department; and the Kaşe services (`PaidSalesAction`, only the account reducer sends them, src/account/paidSales.ts).
 * The second chance is a rewarded ad: clockActions.ts counts the day's uses and calls `secondChance`.
 * The tender, signing and the Kaşe prices are in salesCore.ts.
 */
import { priceIndex, risePercent } from '../inflation'
import { lateItem } from '../lateGame'
import { latePrice } from '../prices'
import { catalogEntry, clientFee, raisePreview, raisedClient } from '../portfolio/catalog'
import { MAX_RAISE, type Portfolio } from '../portfolio/model'
import type { CardId, Talk } from '../portfolio/negotiation'
import { negotiate } from '../portfolio/negotiate'
import { pendingRenewals, renewalOffer } from '../portfolio/renewal'
import { DEFAULT_BID, MAX_OPEN_LEADS, countWin, leadOf, leadPool, leadWeeks, salesSeats, salesTeam, weekIndex, type Lead, type TableState } from '../portfolio/sales'
import { STAND_COST_PERCENT } from '../portfolio/salesTable'
import { deckFor, shuffleTable, standCards, standLeads, standPicks, standVisitors, tableClient, tableSeed } from '../portfolio/salesTable'
import { hasStaff } from '../portfolio/staff'
import { restoreRivalFirms } from '../rivals'
import { leadClosed, salesPrice, signNew, submitTender, withSales, type SalesAction, type SalesRequest, type TableAction } from './salesCore'
import { nameOf, portfolioUpdater, tl } from './shared'
import { rejected, type GameState, type PaidSalesAction } from './state'

export type { SalesAction, SalesRequest }
export { DEFAULT_BID, salesPrice }

/** The table as it stands. */
export function tableTalk(pf: Portfolio, table: TableState): Talk {
  return negotiate(tableSeed(pf, table), tableClient(pf, table), table.deck, table.moves)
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

function tableActions(state: GameState, pf: Portfolio, action: TableAction): GameState {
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

/** Every sales action: the tender in salesCore.ts, the rest at the table. */
export function salesActions(state: GameState, pf: Portfolio, action: SalesAction | PaidSalesAction): GameState {
  if (action.type === 'SUBMIT_TENDER') return submitTender(state, pf, action.id, { price: action.price, guarantee: action.guarantee, extras: action.extras })
  return tableActions(state, pf, action)
}
