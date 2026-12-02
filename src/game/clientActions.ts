/** Client portfolio decisions: priority, offers, dropping and raise negotiations. */
import { nameOf, portfolioUpdater } from './shared'
import { rejected, type GameAction, type GameState } from './state'
import { catalogEntry, newClient, raiseAccepted } from '../portfolio/catalog'
import { MAX_CLIENTS, MAX_RAISE, RAISE_ASKS, type Portfolio } from '../portfolio/model'

export type ClientAction = Extract<GameAction, { type: 'SET_PRIORITY' | 'ACCEPT_OFFER' | 'DROP_CLIENT' | 'NEGOTIATE' }>

export function clientActions(state: GameState, pf: Portfolio, action: ClientAction): GameState {
  const update = portfolioUpdater(state)
  switch (action.type) {
    case 'SET_PRIORITY': {
      if (action.clientId !== null && !pf.clients.some((client) => client.id === action.clientId)) {
        return rejected(state, 'UNKNOWN_CLIENT', 'Bu müşteri portföyde yok.')
      }
      return update(
        { ...pf, priorityId: action.clientId },
        'info',
        'PRIORITY_SET',
        action.clientId ? `${nameOf(action.clientId)} bu ay öncelikli.` : 'Öncelik kaldırıldı; iş ödeme gününe göre sıralanır.',
      )
    }

    case 'ACCEPT_OFFER': {
      const entry = pf.offerIds.includes(action.offerId) ? catalogEntry(action.offerId) : undefined
      if (!entry) return rejected(state, 'UNKNOWN_OFFER', 'Bu teklif artık geçerli değil.')
      if (pf.clients.length >= MAX_CLIENTS[pf.level]) {
        return rejected(state, 'CLIENT_LIMIT', `Bu ofiste aynı anda en fazla ${MAX_CLIENTS[pf.level]} müşteri yönetebilirsin.`)
      }
      return update(
        {
          ...pf,
          clients: [...pf.clients, newClient(entry, state.month)],
          offerIds: pf.offerIds.filter((id) => id !== entry.id),
        },
        'success',
        'OFFER_ACCEPTED',
        `${entry.name} portföye eklendi. Ödeme günü ${entry.deadline}. hafta.`,
      )
    }

    case 'DROP_CLIENT': {
      if (!pf.clients.some((client) => client.id === action.clientId)) {
        return rejected(state, 'UNKNOWN_CLIENT', 'Bu müşteri portföyde yok.')
      }
      return update(
        {
          ...pf,
          clients: pf.clients.filter((client) => client.id !== action.clientId),
          priorityId: pf.priorityId === action.clientId ? null : pf.priorityId,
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
      const ok = raiseAccepted(pf.seed, state.month, client.id, client.loyalty, action.ask)
      const next = pf.clients.map((item) =>
        item.id !== client.id ? item : ok
          ? { ...item, asked: true, raise: item.raise + action.ask, loyalty: Math.max(0, item.loyalty - 3) }
          : { ...item, asked: true, loyalty: Math.max(0, item.loyalty - 12) })
      return update(
        { ...pf, clients: next },
        ok ? 'success' : 'warning',
        ok ? 'RAISE_WON' : 'RAISE_REFUSED',
        ok ? `${nameOf(client.id)} %${action.ask} zammı kabul etti.` : `${nameOf(client.id)} zammı reddetti ve biraz küstü.`,
      )
    }
  }
}
