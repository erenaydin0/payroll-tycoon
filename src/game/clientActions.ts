/** Client portfolio decisions: offers, dropping and raise negotiations. */
import { NO_PREPAYMENT_CASH, PREPAY_MONTHS, prepayInstallment, prepaymentUnavailable } from '../portfolio/prepayment'
import { nameOf, portfolioUpdater, tl } from './shared'
import { rejected, safeAdd, withFeedback, type GameAction, type GameState } from './state'
import { catalogEntry, clientFee, newClient, raiseAccepted, raisePreview } from '../portfolio/catalog'
import { MAX_RAISE, RAISE_ASKS, coolingOff, type Portfolio } from '../portfolio/model'

export type ClientAction = Extract<GameAction, { type: 'ACCEPT_OFFER' | 'OFFER_PREPAYMENT' | 'DROP_CLIENT' | 'NEGOTIATE' }>

export function clientActions(state: GameState, pf: Portfolio, action: ClientAction): GameState {
  const update = portfolioUpdater(state)
  switch (action.type) {
    case 'ACCEPT_OFFER': {
      const entry = pf.offerIds.includes(action.offerId) ? catalogEntry(action.offerId) : undefined
      if (!entry || coolingOff(pf, state.month).has(entry.id)) return rejected(state, 'UNKNOWN_OFFER', 'Bu teklif artık geçerli değil.')
      return update(
        {
          ...pf,
          clients: [...pf.clients, newClient(entry, state.month, pf.founderArchetype === 'sales')],
          offerIds: pf.offerIds.filter((id) => id !== entry.id),
        },
        'success',
        'OFFER_ACCEPTED',
        `${entry.name} portföye eklendi. Ödeme günü ${entry.deadline}. hafta.`,
      )
    }

    case 'OFFER_PREPAYMENT': {
      const client = pf.clients.find((item) => item.id === action.clientId)
      if (!client) return rejected(state, 'UNKNOWN_CLIENT', 'Bu müşteri portföyde yok.')
      const reason = prepaymentUnavailable(pf, client, state.month)
      if (reason) return rejected(state, 'PREPAYMENT_UNAVAILABLE', reason)
      const baseFee = clientFee(client)
      const amount = PREPAY_MONTHS * prepayInstallment(baseFee)
      const cash = safeAdd(state.cash, amount)
      const movement = pf.prepaymentCash ?? NO_PREPAYMENT_CASH
      const received = safeAdd(movement.received, amount)
      if (cash === null || received === null) return rejected(state, 'AMOUNT_OVERFLOW', 'Peşin ödeme güvenli tutar sınırını aşıyor.')
      return withFeedback({
        ...state, cash, portfolio: { ...pf,
          prepayments: { ...pf.prepayments, [client.id]: { started: state.month, baseFee, remaining: PREPAY_MONTHS } },
          prepaymentCash: { ...movement, received },
        },
      }, 'success', 'PREPAYMENT_ACCEPTED', `${nameOf(client.id)} üç ay için ${tl(amount)} peşin ödedi.`)
    }

    case 'DROP_CLIENT': {
      if (!pf.clients.some((client) => client.id === action.clientId)) {
        return rejected(state, 'UNKNOWN_CLIENT', 'Bu müşteri portföyde yok.')
      }
      return update(
        {
          ...pf,
          clients: pf.clients.filter((client) => client.id !== action.clientId),
        },
        'warning',
        'CLIENT_DROPPED',
        `${nameOf(action.clientId)} ile sözleşme sonlandırıldı.`,
      )
    }

    case 'NEGOTIATE': {
      if (state.month % 12 !== 1) return rejected(state, 'NEGOTIATION_CLOSED', 'Zam pazarlığı yalnızca Ocak ayı başında yapılır.')
      const client = pf.clients.find((item) => item.id === action.clientId)
      if (!client) return rejected(state, 'UNKNOWN_CLIENT', 'Bu müşteri portföyde yok.')
      if (!(RAISE_ASKS as readonly number[]).includes(action.ask)) return rejected(state, 'BAD_ASK', 'Geçersiz zam oranı.')
      if (client.asked) return rejected(state, 'ALREADY_ASKED', `${nameOf(client.id)} ile bu ay zaten pazarlık yapıldı.`)
      if (client.raise + action.ask > MAX_RAISE) return rejected(state, 'RAISE_CAP', `${nameOf(client.id)} için daha fazla zam istenemez.`)
      const ok = raiseAccepted(pf.seed, state.month, client.id, client.loyalty, action.ask, pf.founderArchetype === 'sales')
      const preview = raisePreview(client, action.ask)
      const loss = ok ? preview.acceptedLoss : preview.refusedLoss
      if (!ok && preview.leaves) return update({ ...pf, clients: pf.clients.filter((item) => item.id !== client.id),
        rivalDepartures: [...(pf.rivalDepartures ?? []), client.id] }, 'warning', 'RAISE_CLIENT_LEFT', `${nameOf(client.id)} yüksek zam talebini reddedip sözleşmeyi bitirdi.`)
      const next = pf.clients.map((item) =>
        item.id !== client.id ? item : ok
          ? { ...item, asked: true, raise: item.raise + action.ask, loyalty: Math.max(0, item.loyalty - loss) }
          : { ...item, asked: true, loyalty: Math.max(0, item.loyalty - loss) })
      return update(
        { ...pf, clients: next },
        ok ? 'success' : 'warning',
        ok ? 'RAISE_WON' : 'RAISE_REFUSED',
        ok ? `${nameOf(client.id)} %${action.ask} zammı kabul etti.` : `${nameOf(client.id)} zammı reddetti ve biraz küstü.`,
      )
    }
  }
}
