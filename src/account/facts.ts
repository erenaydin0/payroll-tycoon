/**
 * The facts the account achievements read from a game: the career records written at every month close, raised by the
 * few values that are cheap to read now (client and team counts, floor, reputation, branch, program). So a decision
 * that crosses a tier (the fifth client, a move) is rewarded at once, and nothing heavy runs between month closes.
 */
import { peopleFacts } from '../portfolio/castView'
import { programDone } from '../dev'
import type { GameState } from '../game'
import { emptyCareer } from '../goals/career'
import type { GoalFacts } from './achievements'

export function goalFacts(game: Pick<GameState, 'portfolio' | 'career'>, nightOwl = false): GoalFacts {
  const best = (game.career ?? emptyCareer()).best
  const pf = game.portfolio
  const live = pf
    ? {
        clients: pf.clients.length,
        people: pf.employees.length + 1,
        level: pf.level,
        reputation: pf.reputation,
        branches: pf.branch ? 1 : 0,
        program: programDone(pf.dev) ? 1 : 0,
        modules: pf.dev.modules.length,
        recovered: pf.restructuring ? pf.restructuring.count - (pf.restructuring.debt > 0 ? 1 : 0) : 0,
        ...peopleFacts(pf),
      }
    : { clients: 0, people: 0, level: 0, reputation: 0, branches: 0, program: 0, modules: 0, recovered: 0, stars: 0, masters: 0, cast: 0 }
  return {
    ...best,
    clients: Math.max(best.clients, live.clients),
    people: Math.max(best.people, live.people),
    level: Math.max(best.level, live.level),
    reputation: Math.max(best.reputation, live.reputation),
    branches: Math.max(best.branches, live.branches),
    program: Math.max(best.program, live.program),
    modules: Math.max(best.modules, live.modules),
    recovered: Math.max(best.recovered, live.recovered),
    stars: Math.max(best.stars, live.stars),
    masters: Math.max(best.masters, live.masters),
    cast: Math.max(best.cast, live.cast),
    nightOwl: Number(nightOwl),
    // F1 sales counters live in the game (lifetime of this company); a tier passed stays earned on the account.
    haggles: pf?.sales?.wins?.atList ?? 0,
    tenders: pf?.sales?.wins?.tender ?? 0,
    fairBest: pf?.sales?.wins?.fairBest ?? 0,
    // E3: the pets of Tekir's cat are counted in the game; once 100 is passed the tier stays earned on the account.
    catPets: pf?.cat ?? 0,
  }
}
