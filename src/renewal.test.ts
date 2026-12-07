import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, validateGameState, type GameAction } from './game'
import { candidatesFor, catalogEntry, clientFee, coolingOff, newClient } from './portfolio'
import { prepayInstallment, serviceFee } from './portfolio/prepayment'
import { pendingRenewals, renewalOffer } from './portfolio/renewal'
import { restoreRivalFirms } from './rivals'

const month = 25
const large = 'mor-dershane'
const second = 'kuzey-market'

function anniversary(loyalty = 80) {
  const started = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  const bigClient = { ...newClient(catalogEntry(large)!, month - 12), loyalty }
  return {
    ...started, month, portfolio: {
      ...started.portfolio!,
      clients: [...started.portfolio!.clients, bigClient],
      candidates: candidatesFor(started.portfolio!.seed, month, []), // asking pay follows the minimum wage of the month
      offerIds: started.portfolio!.offerIds.filter((id) => id !== large),
    },
  }
}

const renew = (clientId: string, choice: Extract<GameAction, { type: 'RENEW_CONTRACT' }>['choice']): GameAction =>
  ({ type: 'RENEW_CONTRACT', clientId, choice })

describe('annual renewal for large clients', () => {
  it('uses the catalog size and the signing anniversary, including clients whose payroll has shrunk', () => {
    const { portfolio } = anniversary()
    const clients = portfolio.clients.map((client) => client.id === large ? { ...client, payrolls: 13 } : client)
    const small = newClient(catalogEntry('lale-eczanesi')!, month - 12)
    const younger = newClient(catalogEntry(second)!, month - 11)
    const office = { ...portfolio, clients: [...clients, { ...small, payrolls: 14 }, younger] }
    expect(pendingRenewals(office, month).map(({ id }) => id)).toEqual([large])
    expect(pendingRenewals({ ...office, week: 2 }, month)).toEqual([])
    expect(pendingRenewals(office, month + 1).map(({ id }) => id)).toEqual([second])
  })

  it('requires each decision before work and persists the raise without a second January negotiation', () => {
    const base = anniversary()
    const client = newClient(catalogEntry(second)!, month - 12)
    const state = { ...base, portfolio: {
      ...base.portfolio, clients: [...base.portfolio.clients, client],
      offerIds: base.portfolio.offerIds.filter((id) => id !== second),
    } }
    const blocked = gameReducer(state, { type: 'WORK_WEEK' })
    expect(blocked.portfolio!.week).toBe(1)
    expect(gameReducer(state, { type: 'NEGOTIATE', clientId: large, ask: 5 }).portfolio).toBe(state.portfolio)
    const raised = gameReducer(state, renew(large, 'raise'))
    expect(raised.portfolio!.clients.find(({ id }) => id === large)).toMatchObject({ raise: 5, renewedAt: month, asked: true })
    expect(validateGameState(raised).ok).toBe(true)
    const invalid = { ...raised, portfolio: { ...raised.portfolio!, clients: raised.portfolio!.clients.map((client) =>
      client.id === large ? { ...client, renewedAt: month - 1 } : client) } }
    expect(validateGameState(invalid).ok).toBe(false)
    expect(gameReducer(raised, renew(large, 'raise')).portfolio).toBe(raised.portfolio)
    expect(gameReducer(raised, { type: 'NEGOTIATE', clientId: large, ask: 5 }).portfolio).toBe(raised.portfolio)
    expect(gameReducer(raised, { type: 'WORK_WEEK' }).portfolio!.week).toBe(1)
    const kept = gameReducer(raised, renew(second, 'keep'))
    expect(pendingRenewals(kept.portfolio!, month)).toEqual([])
    expect(pendingRenewals(kept.portfolio!, month + 12).map(({ id }) => id)).toEqual([large, second])
    expect(gameReducer(kept, { type: 'WORK_WEEK' }).portfolio!.week).toBe(2)
  })

  it('only books the low-loyalty concession once and leaves prepaid service fees in place', () => {
    const state = anniversary(44)
    const client = state.portfolio.clients.find(({ id }) => id === large)!
    const baseFee = clientFee(client)
    const received = 3 * prepayInstallment(baseFee)
    const prepaid = {
      ...state, cash: state.cash + received, portfolio: {
        ...state.portfolio,
        prepayments: { [large]: { started: month, baseFee, feeIndex: client.feeIndex, remaining: 3 } },
        prepaymentCash: { received, refunded: 0 },
      },
    }
    const offer = renewalOffer(prepaid.portfolio, client).rival!
    expect(offer.amount).toBe(Math.round(serviceFee(prepaid.portfolio, client) * offer.percent / 100))
    expect(gameReducer(prepaid, renew(large, 'keep')).portfolio).toBe(prepaid.portfolio)
    const matched = gameReducer(prepaid, renew(large, 'match'))
    expect(matched.cash).toBe(prepaid.cash)
    expect(matched.portfolio!.eventNet).toBe(prepaid.portfolio.eventNet - offer.amount)
    expect(matched.portfolio!.prepayments).toEqual(prepaid.portfolio.prepayments)
    expect(validateGameState(matched).ok).toBe(true)
    expect(gameReducer(matched, renew(large, 'match')).portfolio).toBe(matched.portfolio)

    const declined = gameReducer(prepaid, renew(large, 'leave'))
    expect(declined.portfolio!.clients.some(({ id }) => id === large)).toBe(false)
    expect(declined.cash).toBe(prepaid.cash - received)
    expect(declined.portfolio!.rivalDepartures).toContain(large)
    const rivalsBefore = restoreRivalFirms(prepaid.portfolio.late, prepaid.portfolio.seed, month)
    expect(declined.portfolio!.late.firms![offer.id].clients).toBe(rivalsBefore[offer.id].clients + 1)
    expect(coolingOff(declined.portfolio!, month).has(large)).toBe(true)
    expect(validateGameState(declined).ok).toBe(true)
  })
})
