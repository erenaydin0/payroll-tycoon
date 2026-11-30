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

  it('never mutates the input state', () => {
    const before = cloneState(createInitialState())
    const frozen = createInitialState()
    Object.freeze(frozen)
    const started = acceptClient(frozen)
    expect(frozen).toEqual(before)
    expect(started).not.toBe(frozen)
  })
})

describe('saves from the old guided month', () => {
  const guided = (phase: string, cash: number) => {
    const s = cloneState(createInitialState()) as unknown as Record<string, unknown> & { invoice: { paid: boolean }; payroll: Record<string, unknown> }
    s.phase = phase
    s.cash = cash
    if (phase === 'collection') s.invoice.paid = false
    return s
  }

  it('become a real portfolio at month 2 instead of being rejected', () => {
    for (const phase of ['documents', 'calculation', 'approval', 'collection']) {
      const result = validateGameState(guided(phase, STARTING_CASH))
      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.state.phase).toBe('week')
        expect(result.state.month).toBe(2)
        expect(result.state.portfolio!.clients).toHaveLength(1)
      }
    }
  })

  it('keeps the chosen starter client', () => {
    const base = guided('documents', STARTING_CASH) as Record<string, unknown>
    base.client = { id: 'client-yesil-oto', name: 'Yeşil Oto Yıkama' }
    ;(base.payroll as Record<string, unknown>).employeeName = 'Yeşil Oto Yıkama Çalışanı'
    const result = validateGameState(base)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.state.portfolio!.clients[0].id).toBe('yesil-oto')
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

  it('still accepts old saves that have no profile', () => {
    expect(validateGameState(createInitialState()).ok).toBe(true)
  })
})
