import { describe, expect, it } from 'vitest'
import { describeEvent } from './eventRules'
import { createInitialState, gameReducer, validateGameState } from './game'
import { DEPARTED_COOLDOWN, coolingOff, createPortfolio, offersFor } from './portfolio'
import { exportGameJson, importGameJson } from './save'

describe('departed clients cool off', () => {
  const past = { history: [{ month: 5, departed: ['simit-sarnici'] }] }

  it('keeps a client who walked away off the list for the cooldown, then lets them back', () => {
    expect(coolingOff(past, 6)).toContain('simit-sarnici')
    expect(coolingOff(past, 5 + DEPARTED_COOLDOWN)).toContain('simit-sarnici')
    expect(coolingOff(past, 6 + DEPARTED_COOLDOWN)).not.toContain('simit-sarnici')
  })

  it('offers skip cooling-off clients', () => {
    for (let month = 6; month < 6 + DEPARTED_COOLDOWN; month += 1) {
      expect(offersFor(1, month, [...coolingOff(past, month)], 100, [], 5)).not.toContain('simit-sarnici')
    }
  })

  it('does not refer the client who just left after a January raise request, even from an older save', () => {
    const started = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
    let state = { ...started, portfolio: createPortfolio(213, started.month, started.cash) }
    for (let week = 1; week <= 4; week += 1) state = gameReducer(state, { type: 'WORK_WEEK' }) as typeof state
    const id = state.portfolio.clients[0].id
    const january = gameReducer({ ...state, month: 12, portfolio: { ...state.portfolio,
      history: state.portfolio.history.map((report) => ({ ...report, month: 12 })),
      clients: state.portfolio.clients.map((client) => ({ ...client, loyalty: 30 })),
    } }, { type: 'NEXT_MONTH' })
    expect(validateGameState(january).ok).toBe(true)
    const departed = gameReducer(january, { type: 'NEGOTIATE', clientId: id, ask: 15 })
    expect(departed.feedback?.code).toBe('RAISE_CLIENT_LEFT')
    const next = gameReducer(departed, { type: 'WORK_WEEK' })
    expect(next.portfolio?.event).not.toMatchObject({ id: 'referral', clientId: id })

    const referral = { id: 'referral', clientId: id, employeeId: null, amount: 75_000 } as const
    const saved = exportGameJson({ ...next, portfolio: { ...next.portfolio!, event: referral } })
    if (!saved.ok) throw new Error(saved.error.message)
    const loaded = importGameJson(saved.json)
    if (!loaded.ok) throw new Error(loaded.error.message)
    expect(describeEvent(referral, loaded.state.portfolio!, loaded.state.month).choices.map(({ id }) => id)).toEqual(['b'])
    const after = gameReducer(loaded.state, { type: 'RESOLVE_EVENT', choice: 'a' })
    expect(after.portfolio?.clients).toHaveLength(0)
    expect(after.portfolio?.eventNet).toBe(0)
    expect(exportGameJson(after).ok).toBe(true)
  })

  it('carries a voluntary cancellation from this month into the next four months', () => {
    const started = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
    const id = started.portfolio!.clients[0].id
    let dropped = gameReducer(started, { type: 'DROP_CLIENT', clientId: id })
    expect(coolingOff(dropped.portfolio!, dropped.month)).toContain(id)
    for (let week = 1; week <= 4; week += 1) dropped = gameReducer(dropped, { type: 'WORK_WEEK' })
    expect(dropped.portfolio?.history[0].departed).toContain(id)
    const next = gameReducer(dropped, { type: 'NEXT_MONTH' })
    expect(next.portfolio?.offerIds).not.toContain(id)
    expect(coolingOff(next.portfolio!, next.month + DEPARTED_COOLDOWN - 1)).toContain(id)
    expect(coolingOff(next.portfolio!, next.month + DEPARTED_COOLDOWN)).not.toContain(id)
    expect(validateGameState(next).ok).toBe(true)
  })
})
