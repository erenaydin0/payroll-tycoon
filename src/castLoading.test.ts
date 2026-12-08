/**
 * E3: the cast's Kaşe services are not in the main chunk. Without src/game/castActions.ts loaded (this file does not
 * import it, and vitest isolates test files), a service is refused with CAST_LOADING and changes nothing, while petting
 * the cat (a step action from the office scene) still runs.
 */
import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer } from './game'
import { createPortfolio } from './portfolio'
import { CAST_KASE } from './portfolio/castRules'

describe('the cast services before they are loaded', () => {
  it('refuses a service with CAST_LOADING and keeps the state; PET_CAT is in the main chunk', async () => {
    const first = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
    const pf = { ...createPortfolio(3, first.month, first.cash), tekir: true }
    const s = { ...first, portfolio: pf }
    const refused = gameReducer(s, { type: 'TEKIR_CAT', kase: CAST_KASE.cat })
    expect(refused.feedback?.code).toBe('CAST_LOADING')
    expect(refused.portfolio).toBe(s.portfolio)
    expect(gameReducer(s, { type: 'PET_CAT' }).feedback?.code).toBe('NO_CAT')
    await import('./game/castActions')
    const came = gameReducer(s, { type: 'TEKIR_CAT', kase: CAST_KASE.cat })
    expect(came.feedback?.code).toBe('CAT_CAME')
    expect(gameReducer(came, { type: 'PET_CAT' }).portfolio!.cat).toBe(1)
  })
})
