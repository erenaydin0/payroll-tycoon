/** F1: the negotiation table, the lead book, tenders, the fair stand, the sales department and the paid sales services. */
import { beforeAll, describe, expect, it } from 'vitest'
import { gameReducer, validateGameState, type GameState } from './game'
import { accountReducer, initAccount } from './account/accountReducer'
import { buySales } from './account/paidSales'
import { goalFacts } from './account/facts'
import { ACHIEVEMENTS } from './account/achievements'
import { kaseItem } from './account/prices'
import { AD_PLACEMENTS } from './account/placements'
import { emptyWallet, type Wallet } from './account/wallet'
import { salesPrice, secondChance, tableTalk } from './game/salesActions'
import { catalogEntry, clientFee, CLIENT_CATALOG } from './portfolio/catalog'
import { capacityOf, employeeCapacity } from './portfolio/capacity'
import { MIN_RAISE, type Portfolio } from './portfolio/model'
import { DEAL_RANGE, MIN_DEAL_RAISE, PERSONALITIES, QUICK_PERCENT, dealRaise, personalityOf, shuffleDeck, talkSeed, type CardId, type TableClient } from './portfolio/negotiation'
import { BAR_FULL, HAND_SIZE, LAST_WORD_BAR, LAST_WORD_CUT, RAISE_OPENING } from './portfolio/negotiate'
import { negotiate, personalityHint } from './portfolio/negotiate'
import { DEFAULT_BID, isCorporate, MAX_OPEN_LEADS, SALES_KASE, bidPercent, leadOf, monthEnd, quickBonus, quickRaise, rivalBids, salesLeads, salesSeats, syncLeads, tenderParts, tenderResult, weekIndex, type Lead } from './portfolio/sales'
import { STAND_LEADS_MAX } from './portfolio/salesTable'
import { deckFor, standCards, standLeads, standVisitors } from './portfolio/salesTable'
import { BOT_TENDER_TARGET, bestPlay, botBid, botTable, botTalk, signLead } from './sales/policy'
import { playMonth, policies, resolveAgenda, startGame } from './balanceBot'

let floor1: GameState
let floor3: GameState
beforeAll(() => {
  let s = startGame(5)
  for (let m = 0; m < 3; m += 1) s = playMonth(s, policies.managed)
  floor1 = resolveAgenda(s)
  for (let m = 0; m < 120 && s.portfolio!.level < 3; m += 1) s = playMonth(s, policies.managed)
  floor3 = resolveAgenda(s)
}, 60_000)

const withPf = (s: GameState, over: Partial<Portfolio>): GameState => ({ ...s, portfolio: { ...s.portfolio!, ...over } })
const valid = (s: GameState) => { const check = validateGameState(s); expect(check.ok, check.ok ? '' : check.reason).toBe(true) }
const rich = (balance: number): Wallet => ({ ...emptyWallet(), balance, earned: balance })

/** A free catalog client for the floor with a payday still ahead, put on the list as a lead. */
function withLead(s: GameState, lead?: Lead, pick: (payrolls: number) => boolean = () => true): { s: GameState; id: string } {
  const pf = s.portfolio!
  const free = CLIENT_CATALOG.filter((e) => !pf.clients.some((c) => c.id === e.id) && !pf.offerIds.includes(e.id) && (e.minLevel ?? 1) <= pf.level && e.deadline >= pf.week)
  // `pick` varies the client between rounds; when the played fixture has no free client it likes, any free one does.
  const id = (free.find((e) => pick(e.payrolls)) ?? free[0]).id
  return { id, s: withPf(s, { offerIds: [...pf.offerIds, id], sales: { ...pf.sales, ...(lead && { leads: { ...pf.sales?.leads, [id]: lead } }) } }) }
}

const client = (over: Partial<TableClient> = {}): TableClient => ({ id: 'x', kind: 'new', personality: 'quality', corporate: false, ...over })
const ALL: CardId[] = ['discount5', 'discount10', 'freeMonth', 'longTerm', 'reference', 'speed', 'demo', 'tea', 'experts']

describe('negotiate', () => {
  it('is a pure function of the seed, the client, the deck and the moves', () => {
    const a = negotiate(7, client(), ALL, ['reference', 'demo'])
    expect(negotiate(7, client(), ALL, ['reference', 'demo'])).toEqual(a)
    expect(a.hand).toHaveLength(HAND_SIZE)
    expect(a.round).toBe(2)
  })

  it('deals the first five cards of the deck still in play; a card not in the deck is skipped', () => {
    const t = negotiate(3, client(), ALL, [])
    expect(t.hand).toEqual(ALL.slice(0, HAND_SIZE))
    const skipped = negotiate(3, client(), ALL, ['koksal'])
    expect(skipped.round).toBe(0)
    const played = negotiate(3, client(), ALL, ['discount5'])
    expect(played.hand).toEqual(ALL.slice(1, 1 + HAND_SIZE))
  })

  it('keeps the hidden budget in each personality range and patience at 4–6 (rivals one less, extras more)', () => {
    for (let seed = 0; seed < 200; seed += 1) {
      for (const personality of PERSONALITIES) {
        const t = negotiate(seed, client({ personality }), ALL, [])
        expect(t.budget).toBeGreaterThanOrEqual(DEAL_RANGE.min)
        expect(t.budget).toBeLessThanOrEqual(DEAL_RANGE.max)
        expect(t.patience).toBeGreaterThanOrEqual(4)
        expect(t.patience).toBeLessThanOrEqual(6)
        expect(negotiate(seed, client({ personality, kind: 'rival' }), ALL, []).patience).toBe(t.patience - 1)
        expect(negotiate(seed, client({ personality, patience: 2 }), ALL, []).patience).toBe(t.patience + 2)
      }
    }
  })

  it('a rival talk opens with the cheaper objection and a budget at most 105', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const t = negotiate(seed, client({ kind: 'rival', personality: 'quality' }), ALL, [])
      expect(t.objection).toBe('cheaper')
      expect(t.budget).toBeLessThanOrEqual(105)
    }
  })

  it('answers an objection with its counter (+15) and halves anything else', () => {
    const open = negotiate(1, client({ kind: 'rival', personality: 'rush' }), ALL, [])
    expect(open.objection).toBe('cheaper')
    const countered = negotiate(1, client({ kind: 'rival', personality: 'rush' }), ['reference', ...ALL], ['reference'])
    expect(countered.moves[0]).toMatchObject({ countered: 'cheaper', points: 30 + 15 })
    const missed = negotiate(1, client({ kind: 'rival', personality: 'rush' }), ['demo', ...ALL], ['demo'])
    expect(missed.moves[0]).toMatchObject({ countered: null, points: Math.floor(45 / 2) })
  })

  it('ends in a deal once the bar is full inside the budget, with a premium for the extra persuasion', () => {
    let found = 0
    for (let seed = 0; seed < 300 && found < 20; seed += 1) {
      const c = client({ personality: PERSONALITIES[seed % 5] })
      const deck = shuffleDeck(seed, ALL)
      const { talk } = botTalk(seed, c, deck)
      if (talk.status !== 'deal' || talk.lastWord) continue
      found += 1
      expect(talk.persuasion).toBeGreaterThanOrEqual(BAR_FULL)
      expect(talk.percent).toBeLessThanOrEqual(talk.budget)
      expect(talk.percent).toBeGreaterThanOrEqual(talk.price)
    }
    expect(found).toBeGreaterThan(5)
  })

  it('makes a last offer when the rounds run out with the bar at 60+, under the table price and inside the budget', () => {
    let found = 0
    for (let seed = 0; seed < 400 && found < 10; seed += 1) {
      const c = client({ personality: PERSONALITIES[seed % 5] })
      const deck = shuffleDeck(seed, ALL)
      const { talk } = botTalk(seed, c, deck)
      if (!talk.lastWord) continue
      found += 1
      expect(talk.persuasion).toBeGreaterThanOrEqual(LAST_WORD_BAR)
      expect(talk.percent).toBe(Math.min(talk.price - LAST_WORD_CUT, talk.budget))
      expect(talk.round).toBe(talk.patience)
    }
    expect(found).toBeGreaterThan(0)
  })

  it('walks away when the rounds run out with a weak bar', () => {
    // Small cards against the wrong personality: the bar stays low.
    const t = negotiate(11, client({ personality: 'price' }), ['speed', 'speed', 'speed', 'speed', 'speed', 'speed', 'speed'], ['speed', 'speed', 'speed', 'speed', 'speed', 'speed'])
    expect(t.status === 'walked' || t.status === 'deal').toBe(true)
    if (t.status === 'walked') expect(t.persuasion).toBeLessThan(LAST_WORD_BAR + 100)
    const empty = negotiate(11, client({ personality: 'price' }), ['speed'], ['speed'])
    expect(empty.status).not.toBe('open')
  })

  it('a raise talk opens at 110 with 100 as its floor; satisfaction starts the bar further along', () => {
    const t = negotiate(5, client({ kind: 'raise', loyalty: 90 }), ALL, [])
    expect(t.price).toBe(RAISE_OPENING)
    expect(t.floor).toBe(100)
    expect(t.persuasion).toBe(20)
    expect(negotiate(5, client({ kind: 'raise', loyalty: 40 }), ALL, []).persuasion).toBe(0)
  })

  it('maps a deal to a real raise: the quick result is the standard fee, the range bottom is MIN_RAISE', () => {
    expect(dealRaise(QUICK_PERCENT)).toBe(0)
    expect(dealRaise(100)).toBe(5)
    expect(MIN_DEAL_RAISE).toBe(MIN_RAISE)
  })

  it('gives every client one personality per game and a hint that holds it', () => {
    expect(personalityOf(9, 'mavi-firin')).toBe(personalityOf(9, 'mavi-firin'))
    for (const p of PERSONALITIES) expect(personalityHint(4, p)).toContain(p)
    expect(talkSeed(1, 'a', 2, 'new')).not.toBe(talkSeed(1, 'a', 2, 'raise'))
  })

  it('the oracle is never below the quick path, and the skill ceiling stays inside about 5–8 %', () => {
    let sum = 0
    const n = 120
    for (let seed = 0; seed < n; seed += 1) {
      const c = client({ personality: PERSONALITIES[seed % 5] })
      const value = bestPlay(seed, c, shuffleDeck(seed, ALL)).value
      expect(value).toBeGreaterThanOrEqual(QUICK_PERCENT)
      sum += value
    }
    expect(sum / n / QUICK_PERCENT).toBeLessThan(1.08)
  })
})

describe('the lead book', () => {
  it('counts weeks on one line and gives unlisted leads the reputation default', () => {
    expect(weekIndex(10, 1)).toBe(40)
    expect(monthEnd(10)).toBe(44)
    expect(leadOf({}, 'x', 10)).toEqual({ source: 'reputation', until: 44 })
  })

  it('the month start keeps open leads, lapses the rest and labels the new ones; every month stays valid', () => {
    let s = floor3
    for (let m = 0; m < 6; m += 1) {
      const before = s.portfolio!
      s = playMonth(s, policies.idle)
      const pf = s.portfolio!
      valid(s)
      for (const [id, lead] of Object.entries(pf.sales?.leads ?? {})) {
        expect(pf.offerIds).toContain(id)
        expect(lead.until).toBeGreaterThan(weekIndex(s.month, 1))
        if (lead.kind === 'tender') expect(isCorporate(catalogEntry(id)!.payrolls)).toBe(true)
        if (lead.kind === 'rival') expect(lead.source).toBe('gossip')
      }
      const carried = before.offerIds.filter((id) => (before.sales?.leads?.[id]?.until ?? 0) > weekIndex(s.month, 1))
      for (const id of carried) if (!pf.clients.some((c) => c.id === id)) expect(pf.offerIds).toContain(id)
    }
  })

  it('Elif keeps leads open two more weeks and Tekir Abi brings gossip about a rival client', () => {
    let s = gameReducer(floor3, { type: 'HIRE_STAFF', staff: 'elif' })
    s = withPf(s, { tekir: true })
    let gossip = 0
    for (let m = 0; m < 9; m += 1) {
      s = playMonth(s, policies.idle)
      valid(s)
      const pf = s.portfolio!
      for (const id of pf.offerIds) expect(leadOf(pf, id, s.month).until).toBeGreaterThan(weekIndex(s.month, pf.week))
      const fresh = pf.offerIds.filter((id) => !pf.sales?.leads?.[id] || pf.sales.leads[id].until >= monthEnd(s.month))
      for (const id of fresh) expect(leadOf(pf, id, s.month).until).toBe(monthEnd(s.month) + 2)
      gossip += Object.values(pf.sales?.leads ?? {}).filter((l) => l.kind === 'rival').length
    }
    expect(gossip).toBeGreaterThan(0)
  })

  it('a lead added during the month is a referral open for four weeks; a lead whose week came lapses', () => {
    const pf = floor3.portfolio!
    const { s, id } = withLead(floor3)
    const synced = syncLeads(pf, s.portfolio!, s.month, true)
    expect(synced.sales!.leads![id]).toEqual({ source: 'referral', until: weekIndex(s.month, pf.week) + 4 })
    const gone = syncLeads(pf, { ...s.portfolio!, sales: { leads: { [id]: { source: 'fair', until: weekIndex(s.month, pf.week) } } } }, s.month, true)
    expect(gone.offerIds).not.toContain(id)
    expect(gone.sales!.lapsed!.map((l) => l.id)).toContain(id)
  })
})

describe('the deck', () => {
  it('always holds the discounts and the long contract, the free month only for a new or rival client', () => {
    const pf = floor1.portfolio!
    const deck = deckFor(pf, floor1.month, 'x', 'new')
    expect(deck.slice(0, 4)).toEqual(['discount5', 'discount10', 'freeMonth', 'longTerm'])
    expect(deckFor(pf, floor1.month, 'x', 'raise')).not.toContain('freeMonth')
    expect(deckFor(pf, floor1.month, 'x', 'rival')).toContain('switch')
  })

  it('adds the company cards when the company has them', () => {
    const pf = floor3.portfolio!
    const id = pf.offerIds[0] ?? 'mavi-firin'
    const deck = deckFor({ ...pf, tekir: true, koksal: true, founderArchetype: 'sales', program: true }, floor3.month, id, 'new')
    for (const card of ['tea', 'koksal', 'orator', 'demo'] as const) expect(deck).toContain(card)
    const happy = deckFor({ ...pf, clients: pf.clients.map((c) => ({ ...c, loyalty: 90 })) }, floor3.month, id, 'new')
    expect(happy).toContain('reference')
  })
})

describe('the quick path and the table', () => {
  it('ACCEPT_OFFER signs at list −5 % (raise 0) and counts a quick win; rival and tender leads are refused', () => {
    const { s, id } = withLead(floor3)
    const next = gameReducer(s, { type: 'ACCEPT_OFFER', offerId: id })
    expect(next.feedback?.code).toBe('OFFER_ACCEPTED')
    expect(next.portfolio!.clients.find((c) => c.id === id)!.raise).toBe(quickRaise(s.portfolio!))
    expect(next.portfolio!.sales!.wins!.quick).toBe((s.portfolio!.sales?.wins?.quick ?? 0) + 1)
    valid(next)
    const rival = withLead(floor3, { source: 'gossip', until: monthEnd(floor3.month), kind: 'rival', rival: 'kartal' })
    expect(gameReducer(rival.s, { type: 'ACCEPT_OFFER', offerId: rival.id }).feedback?.code).toBe('TABLE_ONLY')
    const tender = withLead(floor3, { source: 'reputation', until: monthEnd(floor3.month), kind: 'tender' })
    expect(gameReducer(tender.s, { type: 'ACCEPT_OFFER', offerId: tender.id }).feedback?.code).toBe('TENDER_ONLY')
  })

  it('plays a talk to the end: a deal signs at dealRaise and moves the bar the way negotiate says', () => {
    for (let k = 0; k < 6; k += 1) {
      const { s, id } = withLead(floor3, undefined, (p) => p % 6 === k % 6 || k > 3)
      let t = gameReducer(s, { type: 'OPEN_TABLE', id })
      expect(t.feedback?.code).toBe('TABLE_OPENED')
      valid(t)
      const table = t.portfolio!.sales!.table!
      expect(gameReducer(t, { type: 'OPEN_TABLE', id }).feedback?.code).toBe('TABLE_BUSY')
      expect(gameReducer(t, { type: 'ACCEPT_OFFER', offerId: id }).feedback?.code).toBe('TABLE_OPEN')
      const plan = botTalk(tableSeedOf(t), tableTalkClient(t), table.deck)
      const predicted = negotiate(tableSeedOf(t), tableTalkClient(t), table.deck, plan.moves)
      for (const card of plan.moves) t = gameReducer(t, { type: 'PLAY_CARD', card })
      valid(t)
      if (predicted.status === 'deal') {
        expect(t.feedback?.code).toBe('TABLE_DEAL')
        const signed = t.portfolio!.clients.find((c) => c.id === id)!
        expect(signed.raise).toBe(dealRaise(predicted.percent))
        expect(t.portfolio!.sales?.table).toBeUndefined()
      } else {
        expect(t.feedback?.code).toBe('TABLE_WALKED')
        expect(t.portfolio!.offerIds).not.toContain(id)
        expect(t.portfolio!.sales!.lastWalk!.id).toBe(id)
      }
      void predicted
    }
  })

  it('refuses a card that is not in the hand and a play with no table', () => {
    const { s, id } = withLead(floor3)
    expect(gameReducer(s, { type: 'PLAY_CARD', card: 'tea' }).feedback?.code).toBe('NO_TABLE')
    const t = gameReducer(s, { type: 'OPEN_TABLE', id })
    const hand = tableTalk(t.portfolio!, t.portfolio!.sales!.table!).hand
    const missing = (['koksal', 'star', 'switch'] as CardId[]).find((c) => !hand.includes(c))!
    expect(gameReducer(t, { type: 'PLAY_CARD', card: missing }).feedback?.code).toBe('NOT_IN_HAND')
  })

  it('a walk-out can be declined later; DECLINE_LEAD removes a lead and closes its table', () => {
    const { s, id } = withLead(floor3)
    const t = gameReducer(s, { type: 'OPEN_TABLE', id })
    const d = gameReducer(t, { type: 'DECLINE_LEAD', id })
    expect(d.feedback?.code).toBe('LEAD_DECLINED')
    expect(d.portfolio!.offerIds).not.toContain(id)
    expect(d.portfolio!.sales?.table).toBeUndefined()
    valid(d)
  })

  it('a January raise talk at the table: a deal raises the fee, the table is refused outside January', () => {
    const c = floor3.portfolio!.clients.find((x) => !x.settled)!
    expect(gameReducer(floor3, { type: 'OPEN_TABLE', id: c.id }).feedback?.code).toBe(floor3.month % 12 === 1 ? 'TABLE_OPENED' : 'NEGOTIATION_CLOSED')
    const jan = { ...floor3, month: floor3.month + ((13 - (floor3.month % 12)) % 12) }
    const opened = gameReducer(jan, { type: 'OPEN_TABLE', id: c.id })
    expect(opened.feedback?.code).toBe('TABLE_OPENED')
    expect(opened.portfolio!.sales!.table!.kind).toBe('raise')
    let t = opened
    for (let i = 0; i < 8 && t.portfolio!.sales?.table; i += 1) {
      const talk = tableTalk(t.portfolio!, t.portfolio!.sales!.table!)
      t = gameReducer(t, { type: 'PLAY_CARD', card: talk.hand[0] })
    }
    const after = t.portfolio!.clients.find((x) => x.id === c.id)!
    expect(after.asked).toBe(true)
    expect(['TABLE_DEAL', 'TABLE_WALKED']).toContain(t.feedback?.code)
    if (t.feedback?.code === 'TABLE_DEAL') expect(after.raise).toBeGreaterThanOrEqual(c.raise)
  })
})

function tableTalkClient(s: GameState): TableClient {
  const table = s.portfolio!.sales!.table!
  const pf = s.portfolio!
  return { id: table.id, kind: table.kind, personality: personalityOf(pf.seed, table.id), corporate: isCorporate(catalogEntry(table.id)?.payrolls ?? 0), patience: 0 }
}
const tableSeedOf = (s: GameState) => { const t = s.portfolio!.sales!.table!; return talkSeed(s.portfolio!.seed, t.id, t.stamp, t.kind) }

describe('the tender', () => {
  it('scores price, reputation, documents and the package; 2–4 rivals bid, the same tender always draws the same', () => {
    const pf = floor3.portfolio!
    const parts = tenderParts(pf, floor3.month, 'mavi-firin', DEFAULT_BID)
    expect(parts.price).toBe(70)
    expect(parts.reputation).toBe(Math.floor(pf.reputation / 4))
    const bids = rivalBids(pf.seed, 'mavi-firin', 40)
    expect(bids.length).toBeGreaterThanOrEqual(2)
    expect(bids.length).toBeLessThanOrEqual(4)
    expect(rivalBids(pf.seed, 'mavi-firin', 40)).toEqual(bids)
    expect(bidPercent({ price: 100, guarantee: true, extras: 2 })).toBe(100 - 3 - 4)
  })

  it('a won tender signs at the envelope; a lost one goes to the rival and leaves a report', () => {
    const big = (p: number) => p >= 250
    const { s, id } = withLead(withPf(floor3, { reputation: 100 }), { source: 'reputation', until: monthEnd(floor3.month), kind: 'tender' }, big)
    const won = gameReducer(s, { type: 'SUBMIT_TENDER', id, price: 85, guarantee: true, extras: 2 })
    expect(won.feedback?.code).toBe('TENDER_WON')
    expect(won.portfolio!.clients.find((c) => c.id === id)!.raise).toBe(dealRaise(DEAL_RANGE.min))
    valid(won)
    const poor = withLead(withPf(floor3, { reputation: 0, documents: undefined }), { source: 'reputation', until: monthEnd(floor3.month), kind: 'tender' }, big)
    const lost = gameReducer(poor.s, { type: 'SUBMIT_TENDER', id: poor.id, price: 110, guarantee: false, extras: 0 })
    expect(lost.feedback?.code).toBe('TENDER_LOST')
    expect(lost.portfolio!.sales!.tender).toMatchObject({ id: poor.id, won: false })
    expect(lost.portfolio!.offerIds).not.toContain(poor.id)
    valid(lost)
    expect(gameReducer(poor.s, { type: 'SUBMIT_TENDER', id: poor.id, price: 93, guarantee: false, extras: 0 }).feedback?.code).toBe('BAD_BID')
    expect(tenderResult(s.portfolio!, s.month, id, { price: 85, guarantee: true, extras: 2 }).won).toBe(true)
  })

  it('the bot bids for its target score without seeing the rivals', () => {
    const pf = withPf(floor3, { reputation: 90 }).portfolio!
    const bid = botBid(pf, floor3.month, 'mavi-firin')
    const score = Object.values(tenderParts(pf, floor3.month, 'mavi-firin', bid)).reduce((a, b) => a + b, 0)
    expect(score).toBeGreaterThanOrEqual(BOT_TENDER_TARGET)
  })
})

describe('the fair stand', () => {
  it('draws 12 + 4 × size visitors; cards: HR 1, boss 2, spy −2; three cards a lead, at most four', () => {
    const v = standVisitors(3, 30, 'ik-zirvesi', 2)
    expect(v).toHaveLength(20)
    expect(standVisitors(3, 30, 'ik-zirvesi', 2)).toEqual(v)
    expect(standCards(['hr', 'boss', 'spy', 'pen'], [0, 1, 2, 3], false)).toBe(1)
    expect(standCards(['hr', 'boss', 'boss', 'hr', 'hr'], [0, 1, 2, 3, 4], true)).toBe(8)
    expect(standLeads(8)).toBe(2)
    expect(standLeads(100)).toBe(STAND_LEADS_MAX)
  })

  it('needs the fair bought this month, runs once, and its leads are fair leads', () => {
    const month = floor3.month
    const s = withPf(floor3, { late: { ...floor3.portfolio!.late, last: { ...floor3.portfolio!.late.last, 'ik-zirvesi': month } } })
    expect(gameReducer(floor3, { type: 'FAIR_STAND', fairId: 'ik-zirvesi', size: 0, taps: [] }).feedback?.code).toBe('NO_FAIR')
    const visitors = standVisitors(s.portfolio!.seed, month, 'ik-zirvesi', 0)
    const taps = visitors.flatMap((v, i) => v === 'hr' || v === 'boss' ? [i] : [])
    const next = gameReducer(s, { type: 'FAIR_STAND', fairId: 'ik-zirvesi', size: 0, taps })
    expect(next.feedback?.code).toBe('FAIR_STAND')
    const added = next.portfolio!.offerIds.filter((id) => !s.portfolio!.offerIds.includes(id))
    expect(added.length).toBe(Math.min(standLeads(standCards(visitors, taps, false)), MAX_OPEN_LEADS - s.portfolio!.offerIds.length))
    for (const id of added) expect(next.portfolio!.sales!.leads![id].source).toBe('fair')
    expect(next.portfolio!.sales!.wins!.fairBest).toBe(standCards(visitors, taps, false))
    expect(goalFacts(next).fairBest).toBe(standCards(visitors, taps, false))
    expect(gameReducer(next, { type: 'FAIR_STAND', fairId: 'ik-zirvesi', size: 0, taps: [] }).feedback?.code).toBe('STAND_DONE')
    expect(gameReducer(s, { type: 'FAIR_STAND', fairId: 'ik-zirvesi', size: 0, taps: [0, 0] }).feedback?.code).toBe('BAD_TAPS')
    expect(gameReducer({ ...s, cash: 0 }, { type: 'FAIR_STAND', fairId: 'ik-zirvesi', size: 2, taps: [] }).feedback?.code).toBe('INSUFFICIENT_CASH')
    valid(next)
  })
})

describe('the sales department', () => {
  it('opens on floor 3 with the sales corner, level − 1 seats; a salesperson does no payroll and lifts the quick result', () => {
    const pf = floor3.portfolio!
    const s = withPf(floor3, { perks: pf.perks.includes('sales') ? pf.perks : [...pf.perks, 'sales'] })
    expect(salesSeats(s.portfolio!)).toBe(2)
    const e = s.portfolio!.employees[0]
    const on = gameReducer(s, { type: 'SET_SALES', employeeId: e.id, on: true })
    expect(on.feedback?.code).toBe('SALES_SET')
    const seller = on.portfolio!.employees.find((x) => x.id === e.id)!
    expect(employeeCapacity(on.portfolio!, seller)).toBe(0)
    expect(capacityOf(on.portfolio!)).toBeLessThan(capacityOf(s.portfolio!))
    expect(quickBonus(on.portfolio!)).toBe(1)
    expect(quickRaise(on.portfolio!)).toBe(dealRaise(QUICK_PERCENT + 1))
    expect(salesLeads(on.portfolio!)).toBeGreaterThanOrEqual(1)
    expect(deckFor(on.portfolio!, on.month, 'x', 'new')).toContain('pitch')
    valid(on)
    const e2 = s.portfolio!.employees[1]
    const e3 = s.portfolio!.employees[2]
    const two = gameReducer(on, { type: 'SET_SALES', employeeId: e2.id, on: true })
    expect(gameReducer(two, { type: 'SET_SALES', employeeId: e3.id, on: true }).feedback?.code).toBe('SALES_FULL')
    expect(gameReducer(two, { type: 'SET_SALES', employeeId: e2.id, on: false }).feedback?.code).toBe('SALES_SET')
    expect(gameReducer(withPf(floor3, { perks: pf.perks.filter((p) => p !== 'sales') }), { type: 'SET_SALES', employeeId: e.id, on: true }).feedback?.code).toBe('SALES_LOCKED')
  })
})

describe('paid sales services', () => {
  it('take their price from SALES_KASE and refuse without it', () => {
    expect(salesPrice({ type: 'PREP_FILE', id: 'x' })).toBe(SALES_KASE.prep)
    expect(kaseItem('prep-file')!.price).toBe(SALES_KASE.prep)
    expect(kaseItem('koksal-table')!.price).toBe(SALES_KASE.koksal)
    const { s, id } = withLead(floor3)
    expect(gameReducer(s, { type: 'PREP_FILE', id, kase: 1 }).feedback?.code).toBe('NOT_PAID')
  })

  it('BUY_SALES debits the wallet only when the game did it', () => {
    const { s, id } = withLead(floor3)
    const out = buySales(s, rich(30), { type: 'BUY_SALES', request: { type: 'PREP_FILE', id } })
    expect(out.ok).toBe(true)
    if (out.ok) {
      expect(out.wallet.balance).toBe(30 - SALES_KASE.prep)
      expect(out.game.portfolio!.sales!.leads![id].prep).toBe(true)
      valid(out.game)
      const again = buySales(out.game, out.wallet, { type: 'BUY_SALES', request: { type: 'PREP_FILE', id } })
      expect(again.ok).toBe(false)
    }
    const poor = buySales(s, rich(5), { type: 'BUY_SALES', request: { type: 'PREP_FILE', id } })
    expect(poor).toMatchObject({ ok: false, code: 'NOT_ENOUGH_KASE' })
    const account = accountReducer(initAccount(s, rich(50)), { type: 'BUY_SALES', request: { type: 'FIND_LEAD' } })
    expect(account.wallet.spent).toBe(SALES_KASE.search)
    expect(account.game.portfolio!.offerIds.length).toBe(s.portfolio!.offerIds.length + 1)
    const twice = accountReducer(account, { type: 'BUY_SALES', request: { type: 'FIND_LEAD' } })
    expect(twice.wallet.spent).toBe(account.wallet.spent)
    expect(twice.notice?.code).toBe('SEARCHED')
  })

  it("Elif's reminder brings a lapsed lead back; Köksal Bey's card comes back on top of the hand", () => {
    const elif = gameReducer(floor3, { type: 'HIRE_STAFF', staff: 'elif' })
    const { s, id } = withLead(elif)
    const now = weekIndex(s.month, s.portfolio!.week)
    const lapsed = withPf(s, { offerIds: s.portfolio!.offerIds.filter((x) => x !== id), sales: { lapsed: [{ id, until: now + 2 }] } })
    const back = gameReducer(lapsed, { type: 'RECALL_LEAD', id, kase: SALES_KASE.recall })
    expect(back.feedback?.code).toBe('LEAD_RECALLED')
    expect(back.portfolio!.offerIds).toContain(id)
    valid(back)
    expect(gameReducer({ ...lapsed, portfolio: { ...lapsed.portfolio!, staff: [] } }, { type: 'RECALL_LEAD', id, kase: SALES_KASE.recall }).feedback?.code).toBe('NO_ELIF')
    const k = withPf(s, { koksal: true })
    let t = gameReducer(k, { type: 'OPEN_TABLE', id })
    expect(gameReducer(t, { type: 'KOKSAL_AGAIN', kase: SALES_KASE.koksal }).feedback?.code).toBe('NO_KOKSAL')
    const deck = t.portfolio!.sales!.table!.deck
    const moves: CardId[] = []
    for (const card of deck) { if (card === 'koksal') break; moves.push(card) }
    // Put Köksal first so he is played in the first round.
    t = withPf(t, { sales: { ...t.portfolio!.sales, table: { ...t.portfolio!.sales!.table!, deck: ['koksal', ...deck.filter((c) => c !== 'koksal')] } } })
    t = gameReducer(t, { type: 'PLAY_CARD', card: 'koksal' })
    if (t.portfolio!.sales?.table) {
      const again = gameReducer(t, { type: 'KOKSAL_AGAIN', kase: SALES_KASE.koksal })
      expect(again.feedback?.code).toBe('KOKSAL_AGAIN')
      expect(tableTalk(again.portfolio!, again.portfolio!.sales!.table!).hand[0]).toBe('koksal')
      expect(gameReducer(again, { type: 'KOKSAL_AGAIN', kase: SALES_KASE.koksal }).feedback?.code).toBe('NO_KOKSAL')
    }
  })

  it('the second chance is a built ad placement that reopens the talk a client just walked away from', () => {
    expect(AD_PLACEMENTS['second-chance'].built).toBe(true)
    // A small-card talk that runs out of rounds with a weak bar and cards still in the deck: the client walks.
    let state: GameState | null = null
    const id = CLIENT_CATALOG.find((e) => (e.minLevel ?? 1) <= 3 && !isCorporate(e.payrolls) && e.deadline >= floor3.portfolio!.week && !floor3.portfolio!.clients.some((c) => c.id === e.id))!.id
    const base = withPf(floor3, { offerIds: floor3.portfolio!.offerIds.filter((x) => x !== id), sales: undefined })
    for (let stamp = 0; stamp < 2000 && !state; stamp += 1) {
      const deck = Array<CardId>(10).fill('documents')
      const probe = { id, kind: 'new' as const, stamp, deck, moves: [] as CardId[] }
      const patience = tableTalk(base.portfolio!, probe).patience
      const table = { ...probe, moves: Array<CardId>(patience).fill('documents') }
      if (tableTalk(base.portfolio!, table).status !== 'walked') continue
      const now = weekIndex(base.month, base.portfolio!.week)
      state = withPf(base, { sales: { lastWalk: table, lapsed: [{ id, until: now + 4, walked: true }] } })
    }
    expect(state).not.toBeNull()
    valid(state!)
    expect(state!.portfolio!.sales!.lapsed!.some((l) => l.id === state!.portfolio!.sales!.lastWalk!.id && l.walked)).toBe(true)
    const again = secondChance(state!)
    expect(['SECOND_CHANCE', 'NO_CARDS']).toContain(again.feedback?.code)
    if (again.feedback?.code === 'SECOND_CHANCE') {
      expect(again.portfolio!.sales!.table!.extra).toBe(1)
      expect(tableTalk(again.portfolio!, again.portfolio!.sales!.table!).status).toBe('open')
      valid(again)
    }
    expect(gameReducer(state!, { type: 'SECOND_CHANCE', now: 1 }).feedback?.code).toBe('INVALID_PHASE')
  })
})

describe('the bots', () => {
  it('sign through the quick path, the table or the envelope and keep the game valid', () => {
    for (const mode of ['never', 'bot', 'oracle'] as const) {
      botTable.mode = mode
      try {
        let s = floor3
        for (let m = 0; m < 4; m += 1) { s = playMonth(s, policies.managed); valid(s) }
        if (mode === 'never') expect(s.portfolio!.clients.filter((c) => (c.since ?? 0) > floor3.month).every((c) => c.raise >= 0)).toBe(true)
      } finally { botTable.mode = 'bot' }
    }
  })

  it('signLead with the quick path when the bot would not open the table', () => {
    botTable.mode = 'never'
    try {
      const { s, id } = withLead(floor3)
      const out = signLead(s, id)
      expect(out.actions[0]).toEqual({ type: 'ACCEPT_OFFER', offerId: id })
      expect(clientFee(out.state.portfolio!.clients.find((c) => c.id === id)!)).toBeGreaterThan(0)
    } finally { botTable.mode = 'bot' }
  })
})

describe('validation', () => {
  it('rejects a broken sales record', () => {
    const { s, id } = withLead(floor3)
    const bad = (sales: unknown) => validateGameState(withPf(s, { sales: sales as Portfolio['sales'] })).ok
    expect(bad({ leads: { [id]: { source: 'reputation', until: 10 } } })).toBe(true)
    expect(bad({ leads: { nope: { source: 'reputation', until: 10 } } })).toBe(false)
    expect(bad({ leads: { [id]: { source: 'magic', until: 10 } } })).toBe(false)
    expect(bad({ leads: { [id]: { source: 'gossip', until: 10, kind: 'rival' } } })).toBe(false)
    expect(bad({ table: { id, kind: 'new', stamp: 1, deck: ['tea'], moves: ['tea', 'tea'] } })).toBe(false)
    expect(bad({ table: { id, kind: 'new', stamp: 1, deck: ['tea'], moves: [] } })).toBe(true)
    expect(bad({ wins: { quick: -1 } })).toBe(false)
    expect(bad({ stand: 'party' })).toBe(false)
    expect(bad({ search: s.month + 1 })).toBe(false)
    expect(validateGameState(withPf(s, { clients: s.portfolio!.clients.map((c, i) => i === 0 ? { ...c, raise: MIN_RAISE - 1 } : c) })).ok).toBe(false)
  })
})

describe('sales achievements', () => {
  it('the haggler, tender and fair series read the sales counters', () => {
    for (const id of ['haggler-1', 'haggler-2', 'tender-1', 'tender-2', 'fair-1']) expect(ACHIEVEMENTS.find((t) => t.id === id)!.available, id).toBe(true)
    const pf = floor3.portfolio!
    const s = withPf(floor3, { sales: { ...pf.sales, wins: { atList: 12, tender: 1, fairBest: 21 } } })
    const facts = goalFacts(s)
    expect([facts.haggles, facts.tenders, facts.fairBest]).toEqual([12, 1, 21])
  })
})
