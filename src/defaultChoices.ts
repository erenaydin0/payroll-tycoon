/**
 * The default answers to decisions that would otherwise wait for the player: an event card after one game week,
 * a due contract renewal. One rule set: the clock applies it, the balance bots and the screenshot scenarios call it.
 */
import type { GameState } from './game/state'
import type { EventChoice } from './events'
import { resolveEvent } from './eventRules'
import { priceIndex } from './inflation'
import { catalogEntry, newClient, weekPlan, type Portfolio, type PortfolioClient } from './portfolio'
import { incentiveStatus } from './portfolio/incentives'
import { renewalOffer, type RenewalChoice } from './portfolio/renewal'
import { monthCosts } from './portfolio/costs'
import { cardOf, rarityRank } from './portfolio/card'

const onTime = (pf: Portfolio) => weekPlan(pf).every((row) => !row.risk)

/** The careful answer to the waiting event card: keep deliveries on time, take cheap help, avoid needless spending. */
export function defaultEventChoice(s: Pick<GameState, 'portfolio' | 'month'> & { orders?: Pick<GameState['orders'], 'counter'>; cash?: number }): EventChoice {
  const deputy = koksalChoice(s)
  if (deputy) return deputy
  const pf = s.portfolio!
  const ev = pf.event!
  switch (ev.id) {
    case 'referral': {
      const entry = catalogEntry(ev.clientId!)
      return entry && onTime({ ...pf, clients: [...pf.clients, newClient(entry, s.month, false, priceIndex(pf.seed, s.month))] }) ? 'a' : 'b'
    }
    case 'rival-attack': {
      const service = resolveEvent(pf, 'b', s.month)
      return service && onTime(service.portfolio) ? 'b' : 'a'
    }
    case 'intern':
      // From the third floor İŞKUR pays the intern while the office qualifies for incentives: free help.
      return incentiveStatus(pf, s.month).prerequisites ? 'a' : 'b'
    case 'informal':
    case 'opportunity': // paying for clients is the player's call: unanswered, the offer lapses
    case 'rush':
    case 'idea':
      return 'b'
    case 'outage':
      return 'a'
    case 'collection':
      return 'b'
    case 'headhunt': {
      // A rival's offer: the `counter` order (on by default) keeps a card above Sıradan with the counter raise. A common
      // card leaves with a reference: an agency hire (the `replace` order) costs less than the raise (H1).
      const person = pf.employees.find((e) => e.id === ev.employeeId)
      return s.orders?.counter !== false && person && rarityRank(cardOf(person).rarity) > 0 ? 'a' : 'b'
    }
    case 'promotion':
      return pf.level >= 3 && pf.employees.find((e) => e.id === ev.employeeId)?.level === 3 ? 'b' : 'a'
    case 'sick':
    case 'wedding':
    case 'urgent':
    case 'story': {
      const first = resolveEvent(pf, 'a', s.month)
      const second = resolveEvent(pf, 'b', s.month)
      return first && second && !onTime(first.portfolio) && onTime(second.portfolio) ? 'b' : 'a'
    }
    default:
      return 'a'
  }
}

/** A due renewal: meet a rival's offer, otherwise renew at this year's prices (with the raise when `raises` and the client agrees). */
export function renewalChoice(pf: Portfolio, client: PortfolioClient, raises = false): RenewalChoice {
  const { rival, canRaise } = renewalOffer(pf, client)
  return rival ? 'match' : raises && canRaise ? 'raise' : 'keep'
}

/**
 * Köksal Bey as deputy (MOBIL_GECIS.md 6.2, E1, partly built): with him in the office an unanswered card is decided by
 * him where a better answer than the careful default is clear. Today that is the opportunity card: he takes the closing
 * office's clients when the team still delivers every payroll on time and the cash keeps a month of costs after the
 * price. Other cards keep the careful default.
 */
export function koksalChoice(s: Pick<GameState, 'portfolio' | 'month'> & { cash?: number }): EventChoice | null {
  const pf = s.portfolio
  if (!pf?.koksal || !pf.event || s.cash === undefined) return null
  if (pf.event.id === 'opportunity') {
    const taken = resolveEvent(pf, 'a', s.month)
    if (!taken || !onTime(taken.portfolio)) return null
    return s.cash - (taken.cost ?? 0) >= monthCosts(pf, s.month).total ? 'a' : null
  }
  return null
}
