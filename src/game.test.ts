import { describe, expect, it } from 'vitest'
import {
  CORRECT_DOCUMENT_ISSUE_ID,
  CORRECT_NET,
  INVOICE_AMOUNT,
  MONTHLY_EXPENSES,
  STARTING_CASH,
  createInitialState,
  formatMoney,
  gameReducer,
  validateGameState,
  type GameAction,
  type GameState,
} from './game'

function acceptClient(state: GameState): GameState {
  return gameReducer(state, { type: 'ACCEPT_CLIENT' })
}

function chooseCorrectDocument(state: GameState): GameState {
  return gameReducer(state, {
    type: 'CHECK_DOCUMENTS',
    issueId: CORRECT_DOCUMENT_ISSUE_ID,
  })
}

function calculateCorrectly(state: GameState): GameState {
  return gameReducer(state, { type: 'CALCULATE', net: CORRECT_NET })
}

function approve(state: GameState): GameState {
  return gameReducer(state, { type: 'APPROVE_PAYROLL' })
}

function collect(state: GameState): GameState {
  return gameReducer(state, { type: 'COLLECT_PAYMENT' })
}

function close(state: GameState): GameState {
  return gameReducer(state, { type: 'CLOSE_MONTH' })
}

function nextMonth(state: GameState): GameState {
  return gameReducer(state, { type: 'NEXT_MONTH' })
}

function readyToCollect(): GameState {
  let state = createInitialState()
  state = acceptClient(state)
  state = chooseCorrectDocument(state)
  state = calculateCorrectly(state)
  state = approve(state)
  return state
}

function paidMonth(): GameState {
  return collect(readyToCollect())
}

function closedMonth(): GameState {
  return close(paidMonth())
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    for (const key of Object.keys(value)) {
      deepFreeze((value as Record<string, unknown>)[key])
    }
    Object.freeze(value)
  }
  return value
}

function cloneState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState
}

describe('initial state', () => {
  it('starts at the documented offer with fictional money', () => {
    const state = createInitialState()

    expect(state.month).toBe(1)
    expect(state.phase).toBe('offer')
    expect(state.cash).toBe(500_000)
    expect(state.monthStartingCash).toBe(500_000)
    expect(state.invoice).toEqual({
      id: 'invoice-m1',
      amount: 150_000,
      paid: false,
    })
    expect(state.payroll.id).toBe('payroll-m1')
    expect(state.payroll.worksheet).toEqual({
      basePay: 300_000,
      bonus: 25_000,
      deductions: 40_000,
      net: 285_000,
    })
    expect(state.reports).toEqual([])
    expect(validateGameState(state)).toEqual({ ok: true, state })
  })

  it('formats minor units for the Turkish UI', () => {
    expect(formatMoney(570_000)).toBe('5.700,00 TL')
    expect(formatMoney(-30_000)).toBe('-300,00 TL')
    expect(formatMoney(Number.NaN)).toBe('Geçersiz tutar')
  })
})

describe('complete month', () => {
  it('reaches 570000 cash once and starts a fresh next month', () => {
    let state = createInitialState()

    state = acceptClient(state)
    expect(state.phase).toBe('documents')
    expect(state.cash).toBe(500_000)

    state = chooseCorrectDocument(state)
    expect(state.phase).toBe('calculation')
    expect(state.payroll.documentIssue).toBe(CORRECT_DOCUMENT_ISSUE_ID)

    state = calculateCorrectly(state)
    expect(state.phase).toBe('approval')
    expect(state.payroll.calculatedNet).toBe(285_000)

    state = approve(state)
    expect(state.phase).toBe('collection')
    expect(state.payroll.approved).toBe(true)
    expect(state.invoice.paid).toBe(false)
    expect(state.cash).toBe(500_000)

    state = collect(state)
    expect(state.phase).toBe('collection')
    expect(state.invoice.paid).toBe(true)
    expect(state.cash).toBe(650_000)

    state = close(state)
    expect(state.phase).toBe('report')
    expect(state.cash).toBe(570_000)
    expect(state.reports).toHaveLength(1)
    expect(state.reports[0]).toEqual({
      month: 1,
      invoiceId: 'invoice-m1',
      payrollId: 'payroll-m1',
      income: INVOICE_AMOUNT,
      rentExpense: 35_000,
      founderExpense: 45_000,
      expenses: MONTHLY_EXPENSES,
      net: 70_000,
      startingCash: 500_000,
      endingCash: 570_000,
    })
    expect(startingReportSum(state)).toBe(570_000)
    expect(validateGameState(state).ok).toBe(true)

    state = nextMonth(state)
    expect(state.phase).toBe('offer')
    expect(state.month).toBe(2)
    expect(state.cash).toBe(570_000)
    expect(state.monthStartingCash).toBe(570_000)
    expect(state.invoice.id).toBe('invoice-m2')
    expect(state.invoice.paid).toBe(false)
    expect(state.payroll.id).toBe('payroll-m2')
    expect(state.payroll.documentIssue).toBeNull()
    expect(state.payroll.calculatedNet).toBeNull()
    expect(state.payroll.approved).toBe(false)
    expect(state.reports).toHaveLength(1)
    expect(validateGameState(state).ok).toBe(true)

    state = acceptClient(state)
    state = chooseCorrectDocument(state)
    state = calculateCorrectly(state)
    state = approve(state)
    state = collect(state)
    expect(state.cash).toBe(720_000)
    state = close(state)
    expect(state.cash).toBe(640_000)
    expect(state.reports).toHaveLength(2)
    expect(state.reports[1].month).toBe(2)
    expect(state.reports[1].startingCash).toBe(570_000)
    expect(state.reports[1].endingCash).toBe(640_000)
    expect(validateGameState(state).ok).toBe(true)
  })

  it('keeps wrong answers in the same phase with a correction route', () => {
    let state = acceptClient(createInitialState())

    state = gameReducer(state, {
      type: 'CHECK_DOCUMENTS',
      issueId: 'old-address',
    })
    expect(state.phase).toBe('documents')
    expect(state.payroll.documentIssue).toBeNull()
    expect(state.cash).toBe(STARTING_CASH)
    expect(state.feedback).toMatchObject({
      kind: 'error',
      code: 'WRONG_DOCUMENT',
    })
    expect(state.feedback?.message).toContain('imza')

    state = chooseCorrectDocument(state)
    expect(state.phase).toBe('calculation')

    state = gameReducer(state, { type: 'CALCULATE', net: 275_000 })
    expect(state.phase).toBe('calculation')
    expect(state.payroll.calculatedNet).toBeNull()
    expect(state.cash).toBe(STARTING_CASH)
    expect(state.feedback).toMatchObject({
      kind: 'error',
      code: 'WRONG_CALCULATION',
    })
    expect(state.feedback?.message).toContain('Temel ücret')

    state = gameReducer(state, { type: 'CALCULATE', net: Number.NaN })
    expect(state.phase).toBe('calculation')
    expect(state.feedback).toMatchObject({ code: 'INVALID_PAYLOAD' })

    state = calculateCorrectly(state)
    expect(state.phase).toBe('approval')
  })
})

describe('illegal, out-of-order and repeated actions', () => {
  it('does not progress or move money before the offer is accepted', () => {
    const initial = createInitialState()
    const actions: GameAction[] = [
      { type: 'CHECK_DOCUMENTS', issueId: CORRECT_DOCUMENT_ISSUE_ID },
      { type: 'CALCULATE', net: CORRECT_NET },
      { type: 'APPROVE_PAYROLL' },
      { type: 'COLLECT_PAYMENT' },
      { type: 'CLOSE_MONTH' },
      { type: 'NEXT_MONTH' },
    ]

    for (const action of actions) {
      const state = gameReducer(initial, action)
      expect(state.phase).toBe('offer')
      expect(state.cash).toBe(500_000)
      expect(state.invoice.paid).toBe(false)
      expect(state.reports).toEqual([])
      expect(state.feedback).toMatchObject({ kind: 'warning' })
    }
  })

  it('does not let double actions double-charge or duplicate reports', () => {
    let state = readyToCollect()

    state = collect(state)
    expect(state.cash).toBe(650_000)
    const afterFirstCollect = collect(state)
    expect(afterFirstCollect.cash).toBe(650_000)
    expect(afterFirstCollect.reports).toEqual([])
    expect(afterFirstCollect.feedback).toMatchObject({
      code: 'ALREADY_PAID',
    })

    state = close(afterFirstCollect)
    expect(state.cash).toBe(570_000)
    expect(state.reports).toHaveLength(1)
    const afterSecondClose = close(state)
    expect(afterSecondClose.cash).toBe(570_000)
    expect(afterSecondClose.reports).toHaveLength(1)
    expect(afterSecondClose.feedback).toMatchObject({
      code: 'ALREADY_CLOSED',
    })

    state = nextMonth(afterSecondClose)
    expect(state.month).toBe(2)
    const afterSecondNext = nextMonth(state)
    expect(afterSecondNext.month).toBe(2)
    expect(afterSecondNext.phase).toBe('offer')
    expect(afterSecondNext.reports).toHaveLength(1)
  })

  it('does not close before collecting the invoice', () => {
    const state = close(readyToCollect())
    expect(state.phase).toBe('collection')
    expect(state.cash).toBe(500_000)
    expect(state.reports).toEqual([])
    expect(state.feedback).toMatchObject({ code: 'PAYMENT_REQUIRED' })
  })
})

describe('money safety and valid losses', () => {
  it('refuses an overflowing collection without changing the state', () => {
    const nearLimit: GameState = {
      ...readyToCollect(),
      monthStartingCash: Number.MAX_SAFE_INTEGER,
      cash: Number.MAX_SAFE_INTEGER,
    }
    expect(validateGameState(nearLimit).ok).toBe(true)

    const after = collect(nearLimit)
    expect(after.cash).toBe(Number.MAX_SAFE_INTEGER)
    expect(after.invoice.paid).toBe(false)
    expect(after.feedback).toMatchObject({ code: 'AMOUNT_OVERFLOW' })
  })

  it('accepts and preserves a closed month with negative cash', () => {
    const closed = closedMonth()
    const loss: GameState = deepFreeze({
      ...closed,
      monthStartingCash: -100_000,
      cash: -30_000,
      reports: [
        {
          ...closed.reports[0],
          startingCash: -100_000,
          endingCash: -30_000,
        },
      ],
    })

    expect(validateGameState(loss)).toEqual({ ok: true, state: loss })

    const repeatedClose = close(loss)
    expect(repeatedClose.cash).toBe(-30_000)
    expect(repeatedClose.reports).toHaveLength(1)
    expect(repeatedClose.feedback).toMatchObject({
      code: 'ALREADY_CLOSED',
    })

    const next = nextMonth(loss)
    expect(next.phase).toBe('offer')
    expect(next.month).toBe(2)
    expect(next.cash).toBe(-30_000)
    expect(next.monthStartingCash).toBe(-30_000)
    expect(next.reports).toHaveLength(1)
    expect(validateGameState(next).ok).toBe(true)
  })

  it('accepts negative mid-period cash and rejects broken report arithmetic', () => {
    const midPeriod: GameState = {
      ...createInitialState(),
      monthStartingCash: -5_000,
      cash: -5_000,
    }
    expect(validateGameState(midPeriod).ok).toBe(true)

    const closed = closedMonth()
    const broken = cloneState(closed)
    broken.reports[0].expenses = 1
    expect(validateGameState(broken).ok).toBe(false)

    const brokenWorksheet = cloneState(midPeriod)
    brokenWorksheet.payroll.worksheet.net = 1
    expect(validateGameState(brokenWorksheet).ok).toBe(false)

    const brokenPhase = cloneState(midPeriod)
    brokenPhase.phase = 'calculation'
    expect(validateGameState(brokenPhase).ok).toBe(false)
  })
})

describe('purity', () => {
  it('never mutates the input state or actions', () => {
    const initial = deepFreeze(createInitialState())
    const initialJson = JSON.stringify(initial)
    const actions = deepFreeze<GameAction[]>([
      { type: 'ACCEPT_CLIENT' },
      { type: 'CHECK_DOCUMENTS', issueId: 'old-address' },
      { type: 'CHECK_DOCUMENTS', issueId: CORRECT_DOCUMENT_ISSUE_ID },
      { type: 'CALCULATE', net: 275_000 },
      { type: 'CALCULATE', net: CORRECT_NET },
      { type: 'APPROVE_PAYROLL' },
      { type: 'COLLECT_PAYMENT' },
      { type: 'COLLECT_PAYMENT' },
      { type: 'CLOSE_MONTH' },
      { type: 'CLOSE_MONTH' },
      { type: 'NEXT_MONTH' },
    ])

    let state = initial
    for (const action of actions) {
      state = deepFreeze(gameReducer(state, action))
    }

    expect(JSON.stringify(initial)).toBe(initialJson)
    expect(initial.phase).toBe('offer')
    expect(state.month).toBe(2)
    expect(state.reports).toHaveLength(1)
  })
})

function startingReportSum(state: GameState): number {
  const report = state.reports[state.reports.length - 1]
  return report.startingCash + report.net
}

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
    expect(state.profile).toEqual({ companyName: 'Aydın Bordro', founderName: 'Eren', style: 'f', skin: 2 })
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
    state = chooseCorrectDocument(state)
    state = calculateCorrectly(state)
    state = gameReducer(state, { type: 'APPROVE_PAYROLL' })
    state = gameReducer(state, { type: 'COLLECT_PAYMENT' })
    state = gameReducer(state, { type: 'CLOSE_MONTH' })
    state = gameReducer(state, { type: 'NEXT_MONTH' })
    expect(state.profile?.companyName).toBe('Aydın Bordro')
    const broken = { ...state, profile: { ...state.profile, skin: 7 } }
    expect(validateGameState(broken).ok).toBe(false)
  })

  it('still accepts old saves that have no profile', () => {
    expect(validateGameState(createInitialState()).ok).toBe(true)
  })
})
