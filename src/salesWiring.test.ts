/**
 * H3b: the reducers know every action statically. This file imports only the game and the account reducer (vitest
 * isolates test files, so no screen module, selector or bot is loaded): the negotiation table, the Kaşe sales and
 * people services, the named cast's services (E3) and a table left open across an app restart all work on the first
 * action, and nothing answers with a "still loading" refusal.
 */
import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, type GameState } from './game'
import { createPortfolio } from './portfolio'
import { accountReducer, initAccount } from './account/accountReducer'
import { emptyWallet } from './account/wallet'
import { startClock } from './game/clockActions'
import { RECRUIT_FLOOR } from './portfolio/recruiting'
import { exportGameJson, importGameJson } from './save'
import { CAST_KASE } from './portfolio/castRules'

const T0 = Date.UTC(2026, 2, 2, 10)
const rich = (balance: number) => ({ ...emptyWallet(), balance, earned: balance })

function started(): { s: GameState; id: string } {
  const first = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  const s = { ...first, portfolio: createPortfolio(3, first.month, first.cash) }
  return { s, id: s.portfolio.offerIds[0] }
}

const handOf = (s: GameState) => {
  const table = s.portfolio!.sales?.table
  expect(table).toBeDefined()
  const left = [...table!.deck]
  for (const card of table!.moves) left.splice(left.indexOf(card), 1)
  return left
}

describe('sales and paid services without any lazy module', () => {
  it('opens a table and plays a card in the game reducer', () => {
    const { s, id } = started()
    const open = gameReducer(s, { type: 'OPEN_TABLE', id })
    expect(open.feedback?.code).toBe('TABLE_OPENED')
    const played = gameReducer(open, { type: 'PLAY_CARD', card: handOf(open)[0] })
    expect(['TABLE_MOVE', 'TABLE_DEAL', 'TABLE_WALKED']).toContain(played.feedback?.code)
  })

  it('sells the Kaşe sales and people services through the account reducer', () => {
    const { s, id } = started()
    const account = initAccount(s, rich(100))
    const prep = accountReducer(account, { type: 'BUY_SALES', request: { type: 'PREP_FILE', id } })
    expect(prep.notice?.code).toBe('KASE_SPENT')
    expect(prep.wallet.balance).toBeLessThan(100)
    expect(prep.game.portfolio!.sales?.leads?.[id]?.prep).toBe(true)
    const upstairs = { ...prep, game: { ...prep.game, portfolio: { ...prep.game.portfolio!, level: RECRUIT_FLOOR as 2 } } }
    const refresh = accountReducer(upstairs, { type: 'BUY_PEOPLE', request: { type: 'REFRESH_CANDIDATES' } })
    expect(refresh.notice?.code).toBe('KASE_SPENT')
    expect(refresh.wallet.balance).toBeLessThan(prep.wallet.balance)
  })

  it('resumes a table left open before an app restart on the first tap', () => {
    const { s, id } = started()
    const open = gameReducer(startClock(s, T0), { type: 'OPEN_TABLE', id })
    expect(open.feedback?.code).toBe('TABLE_OPENED')
    const saved = exportGameJson(open)
    expect(saved.ok).toBe(true)
    const loaded = importGameJson(saved.ok ? saved.json : '')
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    const resumed = accountReducer(initAccount(loaded.state, emptyWallet()), { type: 'APP_RESUME', now: T0 + 60_000 })
    const card = handOf(resumed.game)[0]
    const played = accountReducer(resumed, { type: 'PLAY_CARD', card })
    expect(['TABLE_MOVE', 'TABLE_DEAL', 'TABLE_WALKED']).toContain(played.game.feedback?.code)
  })

  it('runs the cast services and petting the cat with nothing else loaded', () => {
    const { s } = started()
    const office = { ...s, portfolio: { ...s.portfolio!, tekir: true } }
    expect(gameReducer(office, { type: 'PET_CAT' }).feedback?.code).toBe('NO_CAT')
    const came = gameReducer(office, { type: 'TEKIR_CAT', kase: CAST_KASE.cat })
    expect(came.feedback?.code).toBe('CAT_CAME')
    expect(gameReducer(came, { type: 'PET_CAT' }).portfolio!.cat).toBe(1)
  })
})
