/**
 * Which coach tips apply right now (ids only, most important first). Their words are in coachTexts.ts, which loads with
 * the tip card (Tips.tsx); the office needs only the ids, to count the unseen ones and decide whether to show the card.
 */
import type { GameState } from './game'

/** The worked example in the first tip: a small bakery's monthly job. */
export const EXAMPLE_CLIENT = 'mavi-firin'

const OPENING_TIPS: readonly string[] = ['coach-start', 'coach-job', 'coach-work', 'coach-rep', 'coach-costs', 'coach-offers', 'coach-journey']

/**
 * A tip that appears because time passed (a later month began) waits behind a quiet "ipucu" badge on the scene; time
 * never opens a card. Only the first month's introduction and the move-in news follow the player's own action.
 */
export const isQuietTip = (id: string): boolean => !OPENING_TIPS.includes(id) && !id.startsWith('level-')

/** The ids of the tips that apply right now, most important first. Each is shown once (see Tips.tsx). */
export function coachTipIds(state: GameState): string[] {
  const pf = state.portfolio
  if (!pf) return []
  const ids: string[] = []
  if (state.month === 2 && state.phase === 'week') ids.push(...OPENING_TIPS)
  if (state.month === 3 && state.phase === 'week') ids.push('coach-overtime', 'coach-soon')
  if (pf.level >= 2 && state.phase === 'week') ids.push(`level-${pf.level}`, `level-${pf.level}-next`)
  // The general tips wait until the first months' own introduction (and its events) is over.
  if (state.month < 5) return ids
  ids.push('goals', 'load', 'invest')
  if (pf.employees.length > 0) ids.push('morale')
  return ids
}
