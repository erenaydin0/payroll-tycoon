import { describe, expect, it } from 'vitest'
import {
  STARTER_IDS,
  STARTING_CASH,
  createInitialState,
  formatMoney,
  gameReducer,
  validateGameState,
  type GameAction,
  type GameState,
} from './game'
import { catalogEntry } from './portfolio'

function acceptClient(state: GameState): GameState {
  return gameReducer(state, { type: 'ACCEPT_CLIENT' })
}

function cloneState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState
}

describe('initial state', () => {
  it('starts at the client choice with fictional money', () => {
    const state = createInitialState()
    expect(state.month).toBe(1)
    expect(state.phase).toBe('offer')
    expect(state.cash).toBe(STARTING_CASH)
    expect(state.monthStartingCash).toBe(STARTING_CASH)
    expect(state.portfolio).toBeUndefined()
    expect(validateGameState(state)).toEqual({ ok: true, state })
  })

  it('formats minor units for the Turkish UI', () => {
    expect(formatMoney(570_000)).toBe('5.700,00 TL')
    expect(formatMoney(-30_000)).toBe('-300,00 TL')
    expect(formatMoney(Number.NaN)).toBe('Geçersiz tutar')
  })
})

describe('starting the company', () => {
  it('the contract starts the real portfolio loop in February with the chosen client', () => {
    for (const id of STARTER_IDS) {
      const picked = gameReducer(createInitialState(), { type: 'SET_STARTER', catalogId: id })
      const started = acceptClient(picked)
      expect(started.month).toBe(2)
      expect(started.phase).toBe('week')
      expect(started.cash).toBe(STARTING_CASH)
      expect(started.portfolio!.clients.map((c) => c.id)).toEqual([id])
      expect(started.portfolio!.week).toBe(1)
      expect(validateGameState(started)).toEqual({ ok: true, state: started })
      expect(catalogEntry(id)).toBeTruthy()
    }
  })

  it('cannot be accepted twice or before the portfolio exists for later actions', () => {
    const started = acceptClient(createInitialState())
    const again = acceptClient(started)
    expect(again.portfolio).toEqual(started.portfolio)
    expect(again.feedback).toMatchObject({ code: 'INVALID_PHASE' })
    expect(gameReducer(createInitialState(), { type: 'WORK_WEEK' }).feedback).toMatchObject({ code: 'INVALID_PHASE' })
    expect(gameReducer(createInitialState(), { type: 'NEXT_MONTH' }).feedback).toMatchObject({ code: 'INVALID_PHASE' })
  })

  it('a first month plays out and the next one starts', () => {
    let state = acceptClient(createInitialState())
    for (let week = 0; week < 4; week += 1) state = gameReducer(state, { type: 'WORK_WEEK' })
    expect(state.phase).toBe('monthReport')
    expect(state.portfolio!.history).toHaveLength(1)
    const next = gameReducer(state, { type: 'NEXT_MONTH' })
    expect(next.month).toBe(3)
    expect(validateGameState(next).ok).toBe(true)
  })

  it('keeps a month-start payroll notice in the save until acknowledged', () => {
    // The month is played under each seed: the report's deposit interest follows the seed's policy rate.
    const closeWith = (seed: number) => {
      const accepted = acceptClient(createInitialState())
      let state: GameState = { ...accepted, portfolio: { ...accepted.portfolio!, seed } }
      for (let week = 0; week < 4; week += 1) state = gameReducer(state, { type: 'WORK_WEEK' })
      return state
    }
    const months = Array.from({ length: 32 }, (_, seed) => closeWith(seed))
    expect(months.every((state) => state.phase === 'monthReport')).toBe(true)
    const index = months.map((state) => gameReducer(state, { type: 'NEXT_MONTH' })).findIndex((state) => state.payrollNotice)
    const closed = months[index]
    const next = gameReducer(closed, { type: 'NEXT_MONTH' })
    expect(next.payrollNotice).toEqual([{ id: 'mavi-firin', from: closed.portfolio!.clients[0].payrolls, to: next.portfolio!.clients[0].payrolls }])
    const loaded = validateGameState(cloneState(next))
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    const acknowledged = gameReducer(loaded.state, { type: 'ACK_PAYROLL_NOTICE' })
    expect(acknowledged.payrollNotice).toBeUndefined()
    expect(acknowledged.portfolio).toBe(loaded.state.portfolio)
    expect(next.feedback?.message).not.toContain('Bordro sayısı değişti')
  })

  it('records payroll growth after a story choice', () => {
    const state = acceptClient(createInitialState())
    const portfolio = state.portfolio!
    const resolved = gameReducer({ ...state, portfolio: { ...portfolio, event: {
      id: 'story', clientId: 'mavi-firin', employeeId: null, amount: 0, story: { id: 'mavi-firin-ikinci-sube', chapter: 1 },
    } } }, { type: 'RESOLVE_EVENT', choice: 'a' })
    const from = portfolio.clients[0].payrolls
    expect(resolved.payrollNotice).toEqual([{ id: 'mavi-firin', from, to: from + 3 }])
    expect(validateGameState(cloneState(resolved)).ok).toBe(true)
  })

  it('accepts old founder profiles and persists valid hairstyle selections', () => {
    const state = createInitialState()
    const profile = { companyName: 'Bordro', founderName: 'Ayşe', style: 'f', skin: 1 } as const
    expect(validateGameState({ ...state, profile }).ok).toBe(true)
    const customized = gameReducer(state, { type: 'SET_PROFILE', ...profile, hairstyle: 3 })
    expect(customized.profile?.hairstyle).toBe(3)
    expect(validateGameState(cloneState(customized)).ok).toBe(true)
    expect(validateGameState({ ...customized, profile: { ...customized.profile, hairstyle: 99 } }).ok).toBe(false)
  })

  it('never mutates the input state', () => {
    const before = cloneState(createInitialState())
    const frozen = createInitialState()
    Object.freeze(frozen)
    const started = acceptClient(frozen)
    expect(frozen).toEqual(before)
    expect(started).not.toBe(frozen)
  })
})

describe('founder profile', () => {
  const setup = (over: Partial<Extract<GameAction, { type: 'SET_PROFILE' }>> = {}) =>
    gameReducer(createInitialState(), {
      type: 'SET_PROFILE',
      companyName: 'Aydın Bordro',
      founderName: 'Eren',
      style: 'f',
      skin: 2,
      ...over,
    })

  it('stores a cleaned profile without touching money or phase', () => {
    const base = createInitialState()
    const state = setup({ companyName: '  Aydın \n  Bordro  ' })
    expect(state.profile).toMatchObject({ companyName: 'Aydın Bordro', founderName: 'Eren', style: 'f', skin: 2 })
    expect(state.cash).toBe(base.cash)
    expect(state.phase).toBe('offer')
    expect(validateGameState(state)).toEqual({ ok: true, state })
  })

  it('falls back to defaults and caps length for odd input', () => {
    const state = setup({ companyName: '   ', founderName: 'x'.repeat(80), style: 'z' as never, skin: 9 as never })
    expect(state.profile?.companyName).toBe('Bordro Ofisi')
    expect(Array.from(state.profile!.founderName)).toHaveLength(18)
    expect(state.profile?.style).toBe('m')
    expect(state.profile?.skin).toBe(1)
  })

  it('keeps the profile across months and rejects corrupt profiles', () => {
    let state = setup()
    state = acceptClient(state)
    for (let week = 0; week < 4; week += 1) state = gameReducer(state, { type: 'WORK_WEEK' })
    state = gameReducer(state, { type: 'NEXT_MONTH' })
    expect(state.profile?.companyName).toBe('Aydın Bordro')
    const broken = { ...state, profile: { ...state.profile, skin: 7 } }
    expect(validateGameState(broken).ok).toBe(false)
  })

  it('accepts a state that has no profile yet', () => {
    expect(validateGameState(createInitialState()).ok).toBe(true)
  })
})

describe('Tepsigo milestone', () => {
  it('needs 24 months in a row with Tepsigo', async () => {
    const { newMilestones } = await import('./goals/milestones')
    const { createPortfolio, newClient, catalogEntry } = await import('./portfolio')
    const pf = createPortfolio(7, 10, 0)
    const withTepsigo = (since: number) => ({ ...pf, clients: [...pf.clients, newClient(catalogEntry('tepsigo')!, since)] })
    const ctx = (since: number, month: number) => ({ portfolio: withTepsigo(since), report: { month } as never, history: [], cash: 0, reputation: 0 })
    expect(newMilestones([], ctx(10, 32)).map((a) => a.id)).not.toContain('tepsigo2')
    expect(newMilestones([], ctx(10, 33)).map((a) => a.id)).toContain('tepsigo2')
  })
})
