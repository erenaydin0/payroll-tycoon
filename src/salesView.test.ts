/** F1: the selectors of the sales screens (src/sales/view.ts) and their Turkish texts. */
import { beforeAll, describe, expect, it } from 'vitest'
import { gameReducer, type GameState } from './game'
import { CLIENT_CATALOG } from './portfolio/catalog'
import type { Portfolio } from './portfolio/model'
import { QUICK_PERCENT } from './portfolio/negotiation'
import { DEFAULT_BID, MAX_OPEN_LEADS, SALES_KASE, type Lead } from './portfolio/sales'
import { STAND_COST_PERCENT } from './portfolio/salesTable'
import { playMonth, policies, resolveAgenda, startGame } from './balanceBot'
import {
  clientTalks, fairView, funnelView, leadCardView, rivalView, salesOrderRows, salesTeamView, secondChanceView, tableOutcome, tableView, tenderReportView, tenderView,
} from './sales/view'

let floor1: GameState
let floor3: GameState
beforeAll(() => {
  let s = startGame(11)
  for (let m = 0; m < 3; m += 1) s = playMonth(s, policies.managed)
  floor1 = resolveAgenda(s)
  for (let m = 0; m < 120 && s.portfolio!.level < 3; m += 1) s = playMonth(s, policies.managed)
  floor3 = resolveAgenda(s)
}, 60_000)

const withPf = (s: GameState, over: Partial<Portfolio>): GameState => ({ ...s, portfolio: { ...s.portfolio!, ...over } })

function withLead(s: GameState, lead?: Lead, pick: (payrolls: number) => boolean = () => true): { s: GameState; id: string } {
  const pf = s.portfolio!
  const id = CLIENT_CATALOG.find((e) => !pf.clients.some((c) => c.id === e.id) && !pf.offerIds.includes(e.id) && (e.minLevel ?? 1) <= pf.level && e.deadline >= pf.week && pick(e.payrolls))!.id
  return { id, s: withPf(s, { offerIds: [...pf.offerIds, id], sales: { ...pf.sales, ...(lead && { leads: { ...pf.sales?.leads, [id]: lead } }) } }) }
}

describe('funnelView', () => {
  it('lists every lead with its source, kind, list and quick fee; four stages', () => {
    const view = funnelView(floor1)!
    expect(view.stages.map((x) => x.label)).toEqual(['Fırsat', 'Toplantı', 'Pazarlık', 'İmza'])
    expect(view.leads.map((l) => l.id)).toEqual(floor1.portfolio!.offerIds.filter((id) => CLIENT_CATALOG.some((e) => e.id === id)))
    for (const l of view.leads) {
      expect(l.quickFee).toBeLessThan(l.listFee)
      expect(l.sourceLabel.length).toBeGreaterThan(0)
      expect(l.quickText).toContain(`liste −%${100 - QUICK_PERCENT}`)
      expect(l.weeksLeft).toBeGreaterThanOrEqual(1)
    }
    expect(view.prepKase).toBe(SALES_KASE.prep)
    expect(view.full).toBe(floor1.portfolio!.offerIds.length >= MAX_OPEN_LEADS)
    expect(funnelView({ ...floor1, portfolio: undefined } as GameState)).toBeNull()
  })

  it('a rival lead goes to the table only, a tender to the envelope only', () => {
    const rival = withLead(floor3, { source: 'gossip', until: 1e6, kind: 'rival', rival: 'kartal' })
    const row = funnelView(rival.s)!.leads.find((l) => l.id === rival.id)!
    expect(row.sourceLabel).toBe("Tekir Abi'nin dedikodusu")
    expect(row.kindLabel).toBe('Rakipten müşteri')
    expect(row.canQuick).toBe(false)
    expect(row.rivalName).not.toBeNull()
    const tender = withLead(floor3, { source: 'reputation', until: 1e6, kind: 'tender' })
    const t = funnelView(tender.s)!.leads.find((l) => l.id === tender.id)!
    expect(t.kindLabel).toBe('İhale')
    expect([t.canQuick, t.canTable]).toEqual([false, false])
  })

  it('a lead at the table counts in the Pazarlık stage and no other table can open', () => {
    const { s, id } = withLead(floor3)
    const t = gameReducer(s, { type: 'OPEN_TABLE', id })
    expect(t.feedback?.code).toBe('TABLE_OPENED')
    const view = funnelView(t)!
    expect(view.stages.find((x) => x.id === 'table')!.count).toBe(1)
    expect(view.leads.find((l) => l.id === id)!.atTable).toBe(true)
    expect(view.leads.every((l) => !l.canTable)).toBe(true)
  })
})

describe('tableView and leadCardView', () => {
  it('shows the hand with Turkish card texts; the personality is hidden until the first card', () => {
    const { s, id } = withLead(floor3)
    const t = gameReducer(s, { type: 'OPEN_TABLE', id })
    const view = tableView(t)!
    expect(view.kindLabel).toBe('Yeni müşteri')
    expect(view.personality).toBeNull()
    expect(view.hint.options).toHaveLength(2)
    expect(view.hand.length).toBeGreaterThan(0)
    expect(view.hand.every((c) => c.name.length > 0 && c.points === null)).toBe(true)
    expect(view.priceText).toBe('Liste fiyatı')
    expect(view.budgetBand).toBeNull()
    const played = gameReducer(t, { type: 'PLAY_CARD', card: view.hand[0].card })
    const after = tableView(played)
    if (after) {
      expect(after.personality).not.toBeNull()
      expect(after.log).toHaveLength(1)
      expect(after.hand.every((c) => c.points !== null)).toBe(true)
    } else expect(['TABLE_DEAL', 'TABLE_WALKED']).toContain(played.feedback?.code)
    expect(tableView(floor3)).toBeNull()
  })

  it('the preparation file reveals the personality and a ±5 budget band before the table', () => {
    const { s, id } = withLead(floor3, { source: 'reputation', until: 1e6, prep: true })
    const card = leadCardView(s, id)!
    expect(card.personality).not.toBeNull()
    expect(card.budgetBand!.high - card.budgetBand!.low).toBe(10)
    const plain = withLead(floor3)
    expect(leadCardView(plain.s, plain.id)!.personality).toBeNull()
    const t = tableView(gameReducer(s, { type: 'OPEN_TABLE', id }))!
    expect(t.personality!.label).toBe(card.personality)
    expect(t.budgetBand).toEqual(card.budgetBand)
  })
})

describe('table screen data (F2)', () => {
  it('tableView carries the running fee, the list fee, the last-word rule and no closed note while the lead lives', () => {
    const { s, id } = withLead(floor3)
    const view = tableView(gameReducer(s, { type: 'OPEN_TABLE', id }))!
    expect(view.fees.list).toBeGreaterThan(0)
    expect(view.fees.now).toBeGreaterThan(0)
    expect(view.lastWord.bar).toBeGreaterThan(0)
    expect(view.lastWord.cut).toBeGreaterThan(0)
    expect(view.closed).toBe('')
  })

  it('tableOutcome is null while the talk goes on and names the end once a card finishes it', () => {
    const { s, id } = withLead(floor3)
    const open = gameReducer(s, { type: 'OPEN_TABLE', id })
    expect(tableOutcome(floor3, 'tea')).toBeNull() // no table
    let state = open
    let outcome = null as ReturnType<typeof tableOutcome>
    for (let turn = 0; turn < 12 && !outcome; turn += 1) {
      const view = tableView(state)!
      const card = view.hand[0].card
      outcome = tableOutcome(state, card)
      state = gameReducer(state, { type: 'PLAY_CARD', card })
    }
    expect(outcome).not.toBeNull()
    expect(['deal', 'walked']).toContain(outcome!.status)
    expect(outcome!.id).toBe(id)
    expect(outcome!.lines.length).toBeGreaterThan(0)
    expect(outcome!.list).toBeGreaterThan(0)
    expect(tableView(state)).toBeNull() // the game forgot the table: only the outcome kept it
  })
})

describe('rival, tender and fair views', () => {
  it('rivalView names the rival firm; null for a plain lead', () => {
    const { s, id } = withLead(floor3, { source: 'gossip', until: 1e6, kind: 'rival', rival: 'kartal' })
    const view = rivalView(s, id)!
    expect(view.text).toContain('Tekir Abi duymuş')
    expect(view.opening).toBe('"Bize daha ucuz teklif var."')
    const plain = withLead(floor3)
    expect(rivalView(plain.s, plain.id)).toBeNull()
  })

  it('tenderView scores a bid by part; a cheaper bid scores more on price', () => {
    const { s, id } = withLead(floor3, { source: 'reputation', until: 1e6, kind: 'tender' })
    const view = tenderView(s, id)!
    expect(view.defaultBid).toEqual(DEFAULT_BID)
    const cheap = view.score({ price: 85, guarantee: false, extras: 0 })
    const dear = view.score({ price: 110, guarantee: false, extras: 0 })
    expect(cheap.parts.map((p) => p.label)).toEqual(['Fiyat', 'İtibar', 'Belgeler', 'Garanti ve ek hizmet'])
    expect(cheap.total).toBeGreaterThan(dear.total)
    expect(cheap.fee).toBeLessThan(dear.fee)
    expect(view.score({ price: 95, guarantee: true, extras: 2 }).percent).toBeLessThan(95)
    const plain = withLead(floor3)
    expect(tenderView(plain.s, plain.id)).toBeNull()
  })

  it('tenderReportView explains the last tender in Turkish', () => {
    const pf = floor3.portfolio!
    const s = withPf(floor3, { sales: { ...pf.sales, tender: { id: CLIENT_CATALOG[0].id, month: floor3.month, won: false, ours: 70, best: 82, winner: 'kartal', price: 95, reason: 'price' } } })
    const view = tenderReportView(s)!
    expect(view.won).toBe(false)
    expect(view.lines[1]).toContain('12 puan fark')
    expect(view.lines[2]).toBe('Fiyat farkı belirleyici oldu.')
    expect(tenderReportView(floor1)).toBeNull()
  })

  it('fairView appears only in the month the fair was bought, with three stand sizes', () => {
    expect(fairView(floor3)).toBeNull()
    const month = floor3.month
    const s = withPf(floor3, { late: { ...floor3.portfolio!.late, last: { ...floor3.portfolio!.late.last, 'ik-zirvesi': month } } })
    const view = fairView(s)!
    expect(view.sizes).toHaveLength(STAND_COST_PERCENT.length)
    expect(view.sizes.map((x) => x.visitors)).toEqual([12, 16, 20])
    expect(view.sizes[0].costText).toBe('Ek ücret yok')
    expect(view.sizes.every((x) => x.label.length > 0)).toBe(true)
    expect(view.visitors(0).every((v) => v.label.length > 0)).toBe(true)
    expect(view.played).toBe(false)
  })
})

describe('sales team, orders, client talks, second chance', () => {
  it('salesTeamView explains why the department is closed below floor 3', () => {
    const view = salesTeamView(floor1)!
    expect(view.available).toBe(false)
    expect(view.reason).toBe('Satış departmanı 3. katta açılır.')
    const pf = floor3.portfolio!
    const open = salesTeamView(withPf(floor3, { perks: [...pf.perks.filter((p) => p !== 'sales'), 'sales'] }))!
    expect(open.available).toBe(true)
    expect(open.seats).toBe(2)
    expect(open.rows.length).toBe(pf.employees.length)
    expect(open.note.length).toBeGreaterThan(0)
    expect(open.rows.every((row) => row.on ? row.clears === null : typeof row.clears === 'string' || row.clears === null)).toBe(true)
  })

  it('salesOrderRows describe the standing order in Turkish', () => {
    const rows = salesOrderRows(floor1)
    expect(rows.map((r) => r.id)).toEqual(['offers', 'tenders', 'rival'])
    expect(rows[0].detail).toContain(`%${QUICK_PERCENT}`)
    expect(rows[1].detail).toContain(`%${DEFAULT_BID.price}`)
  })

  it('clientTalks offers January raises only in January', () => {
    const jan = { ...floor3, month: floor3.month + ((13 - (floor3.month % 12)) % 12) }
    const talks = clientTalks(jan)
    expect(talks.length).toBeGreaterThan(0)
    expect(talks.every((t) => t.kindLabel === (t.kind === 'raise' ? 'Ocak zammı' : 'Sözleşme yenileme'))).toBe(true)
    const feb = { ...jan, month: jan.month + 1 }
    expect(clientTalks(feb).every((t) => t.kind === 'renewal')).toBe(true)
  })

  it('secondChanceView needs a walk and counts the day’s ads', () => {
    expect(secondChanceView(floor1, 5)).toEqual({ available: false, left: 2 })
    const used = { ...floor1, clock: { ...floor1.clock!, ads: { ...floor1.clock?.ads, day: 5, chances: 2 } } } as GameState
    expect(secondChanceView(used, 5).left).toBe(0)
    expect(secondChanceView(used, 6).left).toBe(2)
  })
})
