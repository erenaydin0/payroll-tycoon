import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, type GameState, validateGameState } from './game'
import { forecast } from './forecast'
import { clientFee } from './portfolio'
import { prepayInstallment } from './portfolio/prepayment'
import { exportGameJson, importGameJson } from './save'

const id = 'mavi-firin'
const offer = { type: 'OFFER_PREPAYMENT', clientId: id } as const

function eligible(): GameState {
  const state = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  return { ...state, portfolio: { ...state.portfolio!, clients: state.portfolio!.clients.map((client) => ({ ...client, loyalty: 90 })) } }
}

function close(state: GameState): GameState {
  let next = { ...state, portfolio: { ...state.portfolio!, event: null, eventsThisMonth: 1 } }
  for (let week = next.portfolio.week; week <= 4; week++) {
    next = gameReducer(next, { type: 'WORK_WEEK' }) as typeof next
  }
  expect(next.phase).toBe('monthReport')
  expect(validateGameState(next).ok).toBe(true)
  return next
}

describe('refundable advance payments', () => {
  it('receives three discounted installments now and recognizes only earned service each month', () => {
    const original = eligible()
    const installment = prepayInstallment(clientFee(original.portfolio!.clients[0]))
    let state = gameReducer(original, offer)
    expect(state.cash).toBe(original.cash + 3 * installment)
    expect(forecast(state).cashChange - forecast(state).net).toBe(2 * installment)
    expect(gameReducer(state, offer).cash).toBe(state.cash)
    const saved = exportGameJson(state)
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    const restored = importGameJson(saved.json)
    expect(restored.ok).toBe(true)
    if (!restored.ok) return
    state = restored.state
    for (let index = 0; index < 3; index++) {
      state = close({ ...state, portfolio: { ...state.portfolio!, riskBoost: 0 } })
      const report = state.portfolio!.history.at(-1)!
      expect(report.income).toBe(installment)
      expect(report.prepayment).toEqual({ received: index === 0 ? 3 * installment : 0, applied: installment, refunded: 0 })
      expect(report.endingCash).toBe(report.startingCash + report.net + (index === 0 ? 2 : -1) * installment)
      expect(state.portfolio!.prepayments![id].remaining).toBe(2 - index)
      state = gameReducer(state, { type: 'NEXT_MONTH' })
    }
    expect(gameReducer({ ...state, portfolio: { ...state.portfolio!, event: null } }, offer).feedback?.code).toBe('PREPAYMENT_UNAVAILABLE')
  })

  it('refunds two remaining months immediately when the contract ends after month one', () => {
    const closed = close(gameReducer(eligible(), offer))
    const opened = gameReducer(closed, { type: 'NEXT_MONTH' })
    const next = { ...opened, portfolio: { ...opened.portfolio!, event: null } }
    const installment = prepayInstallment(next.portfolio.prepayments![id].baseFee)
    const dropped = gameReducer(next, { type: 'DROP_CLIENT', clientId: id })
    expect(dropped.cash).toBe(next.cash - 2 * installment)
    expect(dropped.portfolio!.prepayments![id].remaining).toBe(0)
    expect(validateGameState(dropped).ok).toBe(true)
    expect(close(dropped).portfolio!.history.at(-1)!.prepayment?.refunded).toBe(2 * installment)
  })

  it('refunds departures in the event system and at month close', () => {
    const accepted = gameReducer(eligible(), offer)
    const installment = prepayInstallment(accepted.portfolio!.prepayments![id].baseFee)
    const eventState: GameState = { ...accepted, portfolio: { ...accepted.portfolio!, level: 4, event: {
      id: 'rival-attack', clientId: id, employeeId: null, rivalId: 'kartal', amount: 20_000,
    } } }
    const rival = gameReducer(eventState, { type: 'RESOLVE_EVENT', choice: 'c' })
    expect(rival.cash).toBe(eligible().cash)
    expect(rival.portfolio!.prepaymentCash?.refunded).toBe(3 * installment)
    expect(validateGameState(rival).ok).toBe(true)

    const doomed = { ...accepted, portfolio: { ...accepted.portfolio!, clients: accepted.portfolio!.clients.map((client) => ({ ...client, loyalty: 0 })) } }
    const natural = close(doomed)
    expect(natural.portfolio!.history.at(-1)!.prepayment?.refunded).toBe(2 * installment)
    expect(natural.portfolio!.clients).toHaveLength(0)
  })

  it('requires loyalty and the opening week and records a reduced bill for partial work', () => {
    const state = eligible()
    const portfolio = state.portfolio!
    expect(gameReducer({ ...state, portfolio: { ...portfolio, week: 2 } }, offer).feedback?.code).toBe('PREPAYMENT_CLOSED')
    const offerWithLoyalty = (loyalty: number) => gameReducer({ ...state, portfolio: { ...portfolio, clients: [{ ...portfolio.clients[0], loyalty }] } }, offer)
    expect(offerWithLoyalty(84).feedback?.code).toBe('PREPAYMENT_UNAVAILABLE')
    expect(offerWithLoyalty(85).feedback?.code).toBe('PREPAYMENT_ACCEPTED')
    const accepted = gameReducer(state, offer)
    const pf = accepted.portfolio!
    const closed = close({ ...accepted, portfolio: { ...pf, week: 4, clients: [{ ...pf.clients[0], late: true }]} })
    const report = closed.portfolio!.history.at(-1)!
    expect(report.prepayment?.refunded).toBeGreaterThan(0)
    expect(report.prepayment?.applied).toBe(report.income)
  })
})
