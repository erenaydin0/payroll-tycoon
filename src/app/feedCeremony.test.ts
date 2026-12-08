/** The yearly ceremony reaches the Gelişmeler feed once, whether or not the player was away. */
import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, type GameState } from '../game'
import { startClock } from '../game/clockActions'
import { emptyCareer } from '../goals/career'
import { createPortfolio } from '../portfolio'
import { diffFeed } from './feed'

const T0 = Date.UTC(2026, 0, 5, 9, 0, 0)

function begin(): GameState {
  const signed = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  return startClock({ ...signed, portfolio: createPortfolio(7, signed.month, signed.cash) }, T0)
}

describe('the yearly ceremony in the feed', () => {
  it('adds one item when a ceremony is recorded and none when it was already there', () => {
    const before = begin()
    const result = { year: 1, month: 12, rank: 2, winner: 'player' as const, value: 1, title: 2, kase: 12 }
    const after: GameState = { ...before, career: { ...emptyCareer(), ceremonies: [result] } }
    const items = diffFeed(before, after, { type: 'TICK', now: T0 + 1 })
    expect(items.filter((i) => i.kind === 'ceremony')).toHaveLength(1)
    expect(items.find((i) => i.kind === 'ceremony')!.text).toContain('2. sıra')
    expect(diffFeed(after, after, { type: 'TICK', now: T0 + 2 }).filter((i) => i.kind === 'ceremony')).toHaveLength(0)
  })

  it('tells it also when the step is a return from an absence', () => {
    const before = { ...begin(), away: undefined }
    const result = { year: 1, month: 12, rank: 1, winner: 'player' as const, value: 1, title: 0, kase: 15 }
    const after: GameState = { ...before, career: { ...emptyCareer(), ceremonies: [result] } }
    expect(diffFeed(before, after, { type: 'APP_RESUME', now: T0 + 5 }).some((i) => i.kind === 'ceremony')).toBe(true)
  })
})
