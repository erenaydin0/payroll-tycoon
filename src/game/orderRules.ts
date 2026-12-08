/**
 * The standing orders at work. Each order is a pure rule that looks at the state at a week boundary and sends the
 * same actions a player would; the reducer checks them like any other action. Event cards and renewals are not
 * orders: they always get their default after a week (see defaultChoices.ts), or the clock could stall.
 */
import { projectedCash } from '../forecast'
import { priceIndex } from '../inflation'
import { capacityOf, catalogEntry, clientFee, monthCosts, newClient, utilizationPercent, weekPlan, workloadOf, type Portfolio } from '../portfolio'
import { computerPrice, piecePrice, teaPrice } from '../prices'
import { GEAR_LEVEL, PIECES, PIECE_IDS, computerState, pieceState } from '../shop'
import { TEA_ORDER_MORALE } from './orders'
import { hireSlots } from '../portfolio/capacity'
import { openVacancies, replacementFor } from '../portfolio/leavers'
import { PRODUCTS, creditOf, kmhLimit, minLoan } from '../portfolio/creditRules'
import { tl } from './shared'
import { DEFAULT_BID, leadOf } from '../portfolio/sales'
import type { AutoDecision, AutoDecisionKind } from './summary'
import type { GameState, StepAction } from './state'

/** At most this many purchases per week boundary: a long absence buys gear in small steps. */
const GEAR_BUYS_PER_WEEK = 6

type Reduce = (state: GameState, action: StepAction) => GameState

const lateCount = (pf: Portfolio) => weekPlan(pf).reduce((n, row) => n + row.deliveries.filter((d) => d.late).length, 0)

/**
 * Applies the standing orders at a week boundary. `reduce` is the decisions reducer: an order that the rules refuse
 * changes nothing. Returns the new state and what was decided, in words for the return summary.
 */
export function applyOrders(state: GameState, reduce: Reduce): { state: GameState; decisions: AutoDecision[] } {
  let s = state
  const decisions: AutoDecision[] = []
  const orders = s.orders
  const act = (action: StepAction, kind: AutoDecisionKind, text: string): boolean => {
    const next = reduce(s, action)
    if (next.portfolio === s.portfolio && next.cash === s.cash) return false
    s = next
    decisions.push({ month: s.month, week: s.portfolio!.week, kind, text })
    return true
  }
  const pf = () => s.portfolio!
  if (!s.portfolio || s.phase !== 'week') return { state, decisions }
  // With "KMH kullan" on, the office keeps working into the overdraft: the guard steps in only below its limit.
  const room = orders.kmh ? kmhLimit(s.portfolio) : 0
  const guarded = () => orders.cashGuard && projectedCash(s) < -room

  if (guarded() && pf().overtime > 0) act({ type: 'SET_OVERTIME', level: 0 }, 'cash', 'Kasa eksiye düşecekti: mesai kapatıldı.')
  else if (orders.overtime) {
    const atRisk = weekPlan(pf().overtime === 0 ? pf() : { ...pf(), overtime: 0 }).some((row) => row.risk)
    const want = atRisk ? 1 : 0
    if (want !== pf().overtime) act({ type: 'SET_OVERTIME', level: want }, 'overtime', atRisk ? 'Gecikme riski vardı: yoğun mesaiye geçildi.' : 'Risk kalmadı: normal tempoya dönüldü.')
  }

  // The marketing budget is billed at the close at the step in force: cutting it saves the whole month. Benefits
  // are billed for every week they ran, so switching them off would not save this month and only cost their build-up.
  if (guarded() && (pf().marketing ?? 0) > 0) act({ type: 'SET_MARKETING', step: 0 }, 'cash', 'Kasa eksiye düşecekti: pazarlama bütçesi kapatıldı.')

  if (orders.tea && pf().tekir && pf().tea === 0 && pf().employees.length > 0) {
    const mood = pf().employees.reduce((sum, e) => sum + e.morale, 0) / pf().employees.length
    const price = teaPrice(pf(), s.month, 1)
    if (mood < TEA_ORDER_MORALE && (!orders.cashGuard || projectedCash(s) - price >= 0)) act({ type: 'SET_TEA', level: 1 }, 'tea', `Moral düştü (ortalama ${Math.round(mood)}): sık çay molası başladı.`)
  }

  if (orders.offers && !guarded()) {
    const index = priceIndex(pf().seed, s.month)
    // F1: the sales team signs at the average result (ACCEPT_OFFER) and sends the default envelope to tenders; a
    // rival's client needs the player at the table.
    const offers = pf().offerIds.flatMap((id) => {
      const entry = catalogEntry(id)
      return entry && entry.deadline >= pf().week && leadOf(pf(), id, s.month).kind !== 'rival' ? [newClient(entry, s.month, pf().founderArchetype === 'sales', index)] : []
    }).sort((a, b) => clientFee(b) - clientFee(a))
    // Capacity and the late count only change when an offer is signed: work them out once per signing (a TICK
    // that catches up many months runs this every week).
    let capacity = offers.length ? capacityOf(pf()) : 0
    let late = offers.length ? lateCount(pf()) : 0
    for (const client of offers) {
      const clients = [...pf().clients, client]
      if (utilizationPercent(workloadOf(clients), capacity) > orders.maxLoad || lateCount({ ...pf(), clients }) > late) continue
      if (leadOf(pf(), client.id, s.month).kind === 'tender') {
        const next = reduce(s, { type: 'SUBMIT_TENDER', id: client.id, ...DEFAULT_BID })
        if (next.portfolio === s.portfolio) continue
        s = next
        decisions.push({ month: s.month, week: pf().week, kind: 'offer', text: next.feedback?.message ?? `${catalogEntry(client.id)!.name} ihalesine teklif verildi.` })
        capacity = capacityOf(pf())
        late = lateCount(pf())
        continue
      }
      if (act({ type: 'ACCEPT_OFFER', offerId: client.id }, 'offer', `${catalogEntry(client.id)!.name} ile sözleşme imzalandı.`)) {
        capacity = capacityOf(pf())
        late = lateCount(pf())
      }
    }
  }

  // A vacancy (retirement, resignation, a rival's offer taken) is filled from the pool, or by an agency hire at the
  // leaver's grade from the third floor, so an unattended office does not hollow out. A departure lowers the payroll,
  // so the cash guard only stops a replacement that would itself take the month below zero.
  if (orders.replace) {
    for (const vacancy of openVacancies(pf())) {
      if (hireSlots(pf()) <= 0) break
      const pick = replacementFor(pf(), s.month, vacancy)
      if (!pick) break
      const computer = s.cash - computerPrice(pf(), s.month, 'used') >= monthCosts(pf(), s.month).total ? 'used' : 'none'
      const action: StepAction = pick.kind === 'pool'
        ? { type: 'HIRE_EMPLOYEE', candidateId: pick.candidate.id, computer }
        : { type: 'HIRE_BULK', level: pick.level, count: 1, computer }
      const before = s
      const hired = act(action, 'people', pick.kind === 'pool' ? `${vacancy.name} yerine ${pick.candidate.name} işe alındı.` : `${vacancy.name} yerine ajanstan bir ${pick.title} işe alındı.`)
      if (!hired) break
      if (orders.cashGuard && projectedCash(s) < 0) {
        s = before
        decisions.pop()
        break
      }
    }
  }

  if (orders.gear && pf().level >= GEAR_LEVEL && !guarded()) {
    const reserve = orders.gearReserve * monthCosts(pf(), s.month).total
    const affordable = (price: number) => s.cash - price >= reserve && (!orders.cashGuard || projectedCash(s) - price >= 0)
    let buys = 0
    for (const employee of pf().employees) {
      if (buys >= GEAR_BUYS_PER_WEEK) break
      const condition = computerState(employee.gear, s.month)
      if ((condition === 'missing' || condition === 'worn') && affordable(computerPrice(pf(), s.month, 'used'))) {
        if (act({ type: 'BUY_COMPUTER', person: employee.id, computer: 'used' }, 'gear', `${employee.name} için ikinci el dizüstü alındı.`)) buys += 1
      }
    }
    // Then the capacity pieces, cheapest per capacity point first.
    const pieces = PIECE_IDS.filter((id) => PIECES[id].capacityPercent > 0)
      .sort((a, b) => PIECES[a].cost / PIECES[a].capacityPercent - PIECES[b].cost / PIECES[b].capacityPercent)
    for (const piece of pieces) {
      for (const employee of pf().employees) {
        if (buys >= GEAR_BUYS_PER_WEEK) break
        if (pieceState(employee.gear, piece, s.month) === 'active' || !affordable(piecePrice(pf(), s.month, piece))) continue
        if (act({ type: 'BUY_PIECE', person: employee.id, piece }, 'gear', `${employee.name} için ${PIECES[piece].short.toLocaleLowerCase('tr')} alındı.`)) buys += 1
      }
    }
  }
  // Early repayment: cash above the reserve (now and at the close) pays the dearest loan down; KOSGEB is interest free.
  if (orders.repay && !guarded()) {
    const reserve = orders.repayReserve * monthCosts(pf(), s.month).total
    const loans = creditOf(pf()).loans.filter((loan) => loan.rate > 0 && loan.grace === 0).sort((a, b) => b.rate - a.rate)
    for (const loan of loans) {
      const spare = Math.min(s.cash, projectedCash(s)) - reserve
      const amount = Math.min(loan.balance, spare)
      if (amount < Math.min(loan.balance, minLoan(pf().seed, s.month))) break
      act({ type: 'REPAY_LOAN', loanId: loan.id, amount }, 'credit', `${PRODUCTS[loan.product].label}: ${tl(amount)} erken ödendi${amount === loan.balance ? ', kredi kapandı' : ''}.`)
    }
  }
  return { state: s, decisions }
}
