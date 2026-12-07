/** Client portfolio decisions: offers, dropping and raise negotiations. */
import { NO_PREPAYMENT_CASH, PREPAY_MONTHS, prepayInstallment, prepaymentUnavailable } from '../portfolio/prepayment'
import { nameOf, portfolioUpdater, tl } from './shared'
import { rejected, safeAdd, withFeedback, type GameAction, type GameState } from './state'
import { catalogEntry, clientFee, newClient, raiseAccepted, raisePreview, raisedClient } from '../portfolio/catalog'
import { priceIndex, risePercent } from '../inflation'
import { MAX_RAISE, RAISE_ASKS, coolingOff, type Portfolio } from '../portfolio/model'
import { pendingRenewals, renewalOffer, RENEWAL_RAISE } from '../portfolio/renewal'
import { restoreRivalFirms } from '../rivals'

export type ClientAction = Extract<GameAction, { type: 'ACCEPT_OFFER' | 'OFFER_PREPAYMENT' | 'DROP_CLIENT' | 'NEGOTIATE' | 'RENEW_CONTRACT' }>

export function clientActions(state: GameState, pf: Portfolio, action: ClientAction): GameState {
  const update = portfolioUpdater(state)
  switch (action.type) {
    case 'ACCEPT_OFFER': {
      const entry = pf.offerIds.includes(action.offerId) ? catalogEntry(action.offerId) : undefined
      if (!entry || coolingOff(pf, state.month).has(entry.id)) return rejected(state, 'UNKNOWN_OFFER', 'Bu teklif artık geçerli değil.')
      return update(
        {
          ...pf,
          clients: [...pf.clients, newClient(entry, state.month, pf.founderArchetype === 'sales', priceIndex(pf.seed, state.month))],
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
          prepayments: { ...pf.prepayments, [client.id]: { started: state.month, baseFee, feeIndex: client.feeIndex, remaining: PREPAY_MONTHS } },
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
      if (pendingRenewals(pf, state.month).some(({ id }) => id === client.id)) return rejected(state, 'RENEWAL_PENDING', 'Önce bu müşterinin sözleşme yenileme kararını ver.')
      if (client.asked || client.renewedAt === state.month) return rejected(state, 'ALREADY_ASKED', `${nameOf(client.id)} ile bu ay zaten pazarlık yapıldı.`)
      if (action.ask > 0 && client.raise + action.ask > MAX_RAISE) return rejected(state, 'RAISE_CAP', `${nameOf(client.id)} için enflasyon farkından fazlası istenemez.`)
      const ok = raiseAccepted(pf.seed, state.month, client.id, client.loyalty, action.ask, pf.founderArchetype === 'sales')
      const preview = raisePreview(client, action.ask)
      const loss = ok ? preview.acceptedLoss : preview.refusedLoss
      if (!ok && preview.leaves) return update({ ...pf, clients: pf.clients.filter((item) => item.id !== client.id),
        rivalDepartures: [...(pf.rivalDepartures ?? []), client.id] }, 'warning', 'RAISE_CLIENT_LEFT', `${nameOf(client.id)} yüksek zam talebini reddedip sözleşmeyi bitirdi.`)
      const index = priceIndex(pf.seed, state.month)
      const raised = raisedClient(client, action.ask, index)
      const next = pf.clients.map((item) =>
        item.id !== client.id ? item : ok
          ? { ...raised, asked: true, loyalty: Math.max(0, item.loyalty - loss) }
          : { ...item, asked: true, loyalty: Math.max(0, item.loyalty - loss) })
      return update(
        { ...pf, clients: next },
        ok ? 'success' : 'warning',
        ok ? 'RAISE_WON' : 'RAISE_REFUSED',
        ok ? `${nameOf(client.id)} %${risePercent(clientFee(client), clientFee(raised))} zammı kabul etti.` : `${nameOf(client.id)} zammı reddetti, ücreti geçen yılın fiyatında kaldı.`,
      )
    }

    case 'RENEW_CONTRACT': {
      const client = pendingRenewals(pf, state.month).find((item) => item.id === action.clientId)
      if (!client) return rejected(state, 'RENEWAL_UNAVAILABLE', 'Bu müşteri için şu anda yenileme kararı yok.')
      const { canRaise, rival } = renewalOffer(pf, client)
      const choices = rival ? ['match', 'leave'] : canRaise ? ['keep', 'raise'] : ['keep']
      if (!choices.includes(action.choice)) return rejected(state, 'BAD_RENEWAL_CHOICE', 'Bu müşteri için bu yenileme seçeneği geçerli değil.')
      if (action.choice === 'leave' && rival) {
        const firms = restoreRivalFirms(pf.late, pf.seed, state.month, pf.rivalOfferMonth)
        const firm = firms[rival.id]
        return update({
          ...pf,
          clients: pf.clients.filter((item) => item.id !== client.id),
          rivalDepartures: [...(pf.rivalDepartures ?? []), client.id],
          late: { ...pf.late, firms: { ...firms, [rival.id]: { ...firm, clients: firm.clients + 1 } } },
        }, 'warning', 'RENEWAL_LOST', `${nameOf(client.id)}, ${rival.name} ile anlaştı.`)
      }
      const matched = action.choice === 'match' ? rival : null
      const eventNet = safeAdd(pf.eventNet, -(matched?.amount ?? 0))
      if (eventNet === null) return rejected(state, 'AMOUNT_OVERFLOW', 'İndirim güvenli tutar sınırını aşıyor.')
      // Renewing a contract brings its fee up to this year's prices; a raise adds real percent on top.
      const nextClient = { ...raisedClient(client, action.choice === 'raise' ? RENEWAL_RAISE : 0, priceIndex(pf.seed, state.month)), renewedAt: state.month, asked: true,
        ...(matched ? { loyalty: Math.min(100, client.loyalty + 5) } : {}),
      }
      const text = matched ? `${matched.name} teklifini karşılayıp yeniledin.` : action.choice === 'raise' ? `bu yılın fiyatına ek %${RENEWAL_RAISE} zamla yeniledin.` : 'bu yılın fiyatlarıyla yeniledin.'
      return update({ ...pf, eventNet, clients: pf.clients.map((item) => item.id === client.id ? nextClient : item) }, 'success', 'CONTRACT_RENEWED', `${nameOf(client.id)} ${text}`)
    }
  }
}
