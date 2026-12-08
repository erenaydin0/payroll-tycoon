import { PEOPLE_KASE } from './portfolio/recruiting'
import { describe, expect, it } from 'vitest'
import {
  STARTER_IDS,
  createInitialState,
  gameReducer,
  validateGameState,
  type CoreAction,
  type GameState,
} from './game'
import {
  MAX_RAISE,
  TEKIR_SALARY,
  salaryTotal,
  catalogEntry,
  clientFee,
  closeMonth,
  createPortfolio,
  feeFor,
  raiseAccepted,
  raiseChance,
  startMonth,
  weekCapacityBudget,
  type OfficeLevel,
} from './portfolio'
import { resolveEvent, rollEvent } from './eventRules'
import { describeEvent } from './eventView'

const run = (state: GameState, ...actions: CoreAction[]) => actions.reduce((s, a) => gameReducer(s, a), state)
const week = (s: GameState) => gameReducer(s.portfolio?.event ? gameReducer(s, { type: 'RESOLVE_EVENT', choice: 'a' }) : s, { type: 'WORK_WEEK' })

function tutorial(starter?: string): GameState {
  const s0 = createInitialState()
  const s = starter ? run(s0, { type: 'SET_STARTER', catalogId: starter }) : s0
  return run(s, { type: 'ACCEPT_CLIENT' })
}

function atMonth(month: number, level: OfficeLevel = 2): GameState {
  const s = tutorial()
  const portfolio = { ...createPortfolio(3, month, s.cash), level }
  return { ...s, month, cash: s.cash + 20_000_000, monthStartingCash: s.monthStartingCash + 20_000_000, portfolio }
}

describe('first client choice', () => {
  it('lets the player pick a starter, carries it into the portfolio and keeps the save valid', () => {
    expect(STARTER_IDS.length).toBeGreaterThanOrEqual(4)
    for (const id of STARTER_IDS) {
      const picked = run(createInitialState(), { type: 'SET_STARTER', catalogId: id })
      expect(picked.client.name).toBe(catalogEntry(id)!.name)
      expect(validateGameState(picked).ok).toBe(true)
    }
    const s = tutorial('cicek-atolyesi')
    expect(s.portfolio!.clients.map((c) => c.id)).toEqual(['cicek-atolyesi'])
    expect(validateGameState(s).ok).toBe(true)
  })

  it('refuses unknown starters and picking after the contract', () => {
    expect(run(createInitialState(), { type: 'SET_STARTER', catalogId: 'kuzey-market' }).feedback?.code).toBe('UNKNOWN_CLIENT')
    const accepted = run(createInitialState(), { type: 'ACCEPT_CLIENT' })
    expect(run(accepted, { type: 'SET_STARTER', catalogId: 'yesil-oto' }).feedback?.code).toBe('INVALID_PHASE')
  })
})

describe('Tekir Abi', () => {
  it('is hired once at level 2 or higher and paid monthly with the salaries', () => {
    const s = atMonth(5)
    const hired = run(s, { type: 'HIRE_TEKIR', kase: PEOPLE_KASE.tekir })
    expect(hired.portfolio!.tekir).toBe(true)
    expect(hired.cash).toBe(s.cash)
    expect(salaryTotal(hired.portfolio!)).toBe(salaryTotal(s.portfolio!) + TEKIR_SALARY)
    expect(validateGameState(hired).ok).toBe(true)
    expect(run(hired, { type: 'HIRE_TEKIR', kase: PEOPLE_KASE.tekir }).feedback?.code).toBe('TEKIR_HIRED_ALREADY')
    expect(run(atMonth(5, 1), { type: 'HIRE_TEKIR', kase: PEOPLE_KASE.tekir }).feedback?.code).toBe('LEVEL_REQUIRED')
  })

  it('a level 1 save cannot claim him', () => {
    const s = JSON.parse(JSON.stringify(atMonth(5, 1))) as { portfolio: { tekir: boolean } }
    s.portfolio.tekir = true
    expect(validateGameState(s).ok).toBe(false)
  })
})

describe('loyalty and raises', () => {
  it('rises with on-time months, falls with late ones, and unhappy clients leave', () => {
    const pf = createPortfolio(1, 3, 0)
    const done = { ...pf, clients: pf.clients.map((c) => ({ ...c, remaining: 0, settled: true, paid: clientFee(c) })) }
    expect(closeMonth(done, 3, 0).survivors[0].loyalty).toBeGreaterThan(pf.clients[0].loyalty)
    const late = { ...pf, clients: pf.clients.map((c) => ({ ...c, late: true })) }
    expect(closeMonth(late, 3, 0).survivors[0].loyalty).toBeLessThan(pf.clients[0].loyalty)
    const grumpy = { ...pf, clients: pf.clients.map((c) => ({ ...c, loyalty: 16, late: true })) }
    expect(closeMonth(grumpy, 3, 0).report.departed).toEqual([pf.clients[0].id])
  })

  it('a raise lifts the fee and stays inside the cap; chances fall with the ask', () => {
    const entry = catalogEntry('mavi-firin')!
    expect(feeFor(entry, 6, 10)).toBeGreaterThan(feeFor(entry, 6))
    expect(feeFor(entry, 6, MAX_RAISE)).toBeLessThanOrEqual(Math.round(feeFor(entry, 6) * 1.31))
    expect(raiseChance(60, 5)).toBeGreaterThan(raiseChance(60, 15))
    expect(raiseChance(0, 15)).toBeGreaterThanOrEqual(5)
    expect(raiseChance(100, 5)).toBeLessThanOrEqual(95)
    expect(raiseAccepted(1, 13, 'mavi-firin', 50, 10)).toBe(raiseAccepted(1, 13, 'mavi-firin', 50, 10))
  })

  it('can only be negotiated in the first week of a January, once per client', () => {
    expect(run(atMonth(6), { type: 'NEGOTIATE', clientId: 'mavi-firin', ask: 5 }).feedback?.code).toBe('NEGOTIATION_CLOSED')
    const s = atMonth(13)
    const tried = run({ ...s, portfolio: { ...s.portfolio!, clients: s.portfolio!.clients.map((c) => ({ ...c, loyalty: 95 })) } }, { type: 'NEGOTIATE', clientId: 'mavi-firin', ask: 5 })
    expect(tried.portfolio!.clients[0].asked).toBe(true)
    expect(validateGameState(tried).ok).toBe(true)
    expect(run(tried, { type: 'NEGOTIATE', clientId: 'mavi-firin', ask: 5 }).feedback?.code).toBe('ALREADY_ASKED')
    expect(startMonth(tried.portfolio!, 14, tried.cash).portfolio.clients[0].asked).toBe(false)
  })

  it('an agreed raise pays out and the books still balance', () => {
    let s = atMonth(13)
    s = { ...s, portfolio: { ...s.portfolio!, clients: s.portfolio!.clients.map((c) => ({ ...c, loyalty: 100, raise: 10 })) } }
    for (let w = 0; w < 4; w += 1) s = week(s)
    const line = s.portfolio!.history.at(-1)!.lines[0]
    expect(line.fee).toBe(feeFor(catalogEntry('mavi-firin')!, line.payrolls, 10, line.feeIndex))
    expect(validateGameState(s).ok).toBe(true)
  })

  it('rejects an impossible raise in a save', () => {
    const s = JSON.parse(JSON.stringify(atMonth(5))) as { portfolio: { clients: { raise: number }[] } }
    s.portfolio.clients[0].raise = MAX_RAISE + 1
    expect(validateGameState(s).ok).toBe(false)
  })
})

describe('employee stories', () => {
  it('the three new cards describe and resolve', () => {
    const s = atMonth(5)
    const hired = run(s, { type: 'HIRE_EMPLOYEE', candidateId: s.portfolio!.candidates[0].id })
    const pf = hired.portfolio!
    const who = pf.employees[0].id
    for (const id of ['wedding', 'birthday', 'idea'] as const) {
      const ev = { id, clientId: null, employeeId: who, amount: id === 'wedding' ? 6 : id === 'birthday' ? 50_000 : 80_000 }
      const view = describeEvent(ev, pf)
      expect(view.choices).toHaveLength(2)
      for (const choice of ['a', 'b'] as const) {
        const out = resolveEvent({ ...pf, event: ev }, choice, 5)
        expect(out).not.toBeNull()
        expect(out!.portfolio.event).toBeNull()
      }
    }
    const cost = resolveEvent({ ...pf, event: { id: 'birthday', clientId: null, employeeId: who, amount: 50_000 } }, 'a', 5)!
    expect(cost.money).toBe(-50_000)
    expect(rollEvent(pf, 5, 2) === null || typeof rollEvent(pf, 5, 2)?.id === 'string').toBe(true)
  })
})

describe('events move client satisfaction', () => {
  const pf = () => {
    const s = atMonth(5)
    return s.portfolio!
  }
  const urgent = (clientId: string) => ({ id: 'urgent' as const, clientId, employeeId: null, amount: 30_000 })

  it('accepting an urgent job pleases the client, refusing it annoys them', () => {
    const base = pf()
    const id = base.clients[0].id
    const before = base.clients[0].loyalty
    const accepted = resolveEvent({ ...base, event: urgent(id) }, 'a', 5)!
    const refused = resolveEvent({ ...base, event: urgent(id) }, 'b', 5)!
    expect(accepted.portfolio.clients[0].loyalty).toBeGreaterThan(before)
    expect(refused.portfolio.clients[0].loyalty).toBeLessThan(before)
    expect(describeEvent({ ...urgent(id) }, base).choices[1].effects.map((effect) => effect.text).join(' ')).toContain('memnuniyeti')
    expect(describeEvent(urgent(id), base).choices[0].effects.map(({ kind, tone }) => [kind, tone])).toEqual([
      ['cash', 'gain'], ['capacity', 'loss'], ['risk', 'caution'], ['morale', 'gain'],
    ])
  })

  it('previews the exact week-three budget after accepting an urgent job', () => {
    const base = { ...pf(), week: 3, weekMod: -2 }
    const event = urgent(base.clients[0].id)
    const after = resolveEvent({ ...base, event }, 'a', 5)!.portfolio
    const effect = describeEvent(event, base, 5).choices[0].effects.find((item) => item.kind === 'capacity')
    expect(effect?.text).toBe(`Bu hafta kapasite ${weekCapacityBudget(base)} → ${weekCapacityBudget(after)} sb`)
  })

  it('a discount calms a rival offer; legal action sours the relationship', () => {
    const base = pf()
    const id = base.clients[0].id
    const rival = { id: 'rival' as const, clientId: id, employeeId: null, amount: 15_000 }
    expect(resolveEvent({ ...base, event: rival }, 'a', 5)!.portfolio.clients[0].loyalty).toBeGreaterThan(base.clients[0].loyalty)
    const paid = { ...base, clients: base.clients.map((c) => ({ ...c, settled: true, paid: 100_000 })) }
    const collection = { id: 'collection' as const, clientId: id, employeeId: null, amount: 100_000 }
    const out = resolveEvent({ ...paid, event: collection }, 'a', 5)!
    expect(out.portfolio.clients[0].loyalty).toBeLessThan(base.clients[0].loyalty)
  })
})
