/**
 * F1: the table half of the sales actions is not in the main chunk. Without src/game/salesActions.ts loaded (this file
 * does not import it, and vitest isolates test files), a table action is refused and changes nothing, while the
 * tender — which the standing order sends while the player is away — still runs.
 */
import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer } from './game'
import { createPortfolio } from './portfolio'
import { accountReducer, initAccount } from './account/accountReducer'
import { emptyWallet } from './account/wallet'

describe('the sales table before it is loaded', () => {
  it('refuses table actions with SALES_LOADING and keeps the state; the tender is in the main chunk', async () => {
    const first = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
    const s = { ...first, portfolio: createPortfolio(3, first.month, first.cash) }
    const id = s.portfolio.offerIds[0]
    const refused = gameReducer(s, { type: 'OPEN_TABLE', id })
    expect(refused.feedback?.code).toBe('SALES_LOADING')
    expect(refused.portfolio).toBe(s.portfolio)
    expect(gameReducer(s, { type: 'SUBMIT_TENDER', id, price: 95, guarantee: false, extras: 0 }).feedback?.code).toBe('NOT_A_TENDER')
    const account = initAccount(s, { ...emptyWallet(), balance: 100, earned: 100 })
    for (const type of ['BUY_SALES', 'BUY_PEOPLE'] as const) {
      const request = type === 'BUY_SALES' ? { type: 'PREP_FILE' as const, id } : { type: 'REFRESH_CANDIDATES' as const }
      const out = accountReducer(account, { type, request } as Parameters<typeof accountReducer>[1])
      expect(out.notice?.code).toBe('SERVICE_LOADING')
      expect(out.wallet).toBe(account.wallet)
    }
    await import('./game/salesActions')
    expect(gameReducer(s, { type: 'OPEN_TABLE', id }).feedback?.code).toBe('TABLE_OPENED')
  })
})
