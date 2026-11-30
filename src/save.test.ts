import { describe, expect, it } from 'vitest'
import {
  CORRECT_DOCUMENT_ISSUE_ID,
  CORRECT_NET,
  createInitialState,
  gameReducer,
  validateGameState,
  type GameState,
} from './game'
import {
  MAX_RESTORE_POINTS,
  SAVE_STORAGE_KEY,
  exportGameJson,
  importGameJson,
  loadGame,
  saveGame,
  type LoadResult,
  type SaveStorage,
} from './save'

interface TestStorage extends SaveStorage {
  raw(): string | null
  failRead(): void
  failWrite(): void
}

function createTestStorage(initialRaw?: string): TestStorage {
  const values = new Map<string, string>()
  if (initialRaw !== undefined) {
    values.set(SAVE_STORAGE_KEY, initialRaw)
  }
  let readFails = false
  let writeFails = false
  return {
    getItem(key) {
      if (readFails) {
        throw new Error('read failed')
      }
      return values.get(key) ?? null
    },
    setItem(key, value) {
      if (writeFails) {
        throw new Error('write failed')
      }
      values.set(key, value)
    },
    raw() {
      return values.get(SAVE_STORAGE_KEY) ?? null
    },
    failRead() {
      readFails = true
    },
    failWrite() {
      writeFails = true
    },
  }
}

function accepted(): GameState {
  return gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
}

function documentsChecked(): GameState {
  return gameReducer(accepted(), {
    type: 'CHECK_DOCUMENTS',
    issueId: CORRECT_DOCUMENT_ISSUE_ID,
  })
}

function calculated(): GameState {
  return gameReducer(documentsChecked(), {
    type: 'CALCULATE',
    net: CORRECT_NET,
  })
}

function approved(): GameState {
  return gameReducer(calculated(), { type: 'APPROVE_PAYROLL' })
}

function collected(): GameState {
  return gameReducer(approved(), { type: 'COLLECT_PAYMENT' })
}

function closedMonth(): GameState {
  return gameReducer(collected(), { type: 'CLOSE_MONTH' })
}

function lossMonth(): GameState {
  const closed = closedMonth()
  return {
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
  }
}

function cloneState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState
}

function payload(
  current: unknown,
  restorePoints: unknown[] = [],
  version: unknown = 1,
): string {
  return JSON.stringify({ version, current, restorePoints })
}

function expectLoaded(result: LoadResult): Extract<LoadResult, { ok: true }> {
  if (!result.ok) {
    throw new Error(`Expected a load, got ${result.error.code}`)
  }
  return result
}

function expectLoadFailure(
  result: LoadResult,
): Extract<LoadResult, { ok: false }> {
  if (result.ok) {
    throw new Error('Expected a load failure')
  }
  return result
}

describe('save and load', () => {
  it('round-trips a mid-period state without replaying payment', () => {
    const state = collected()
    expect(state.cash).toBe(650_000)
    expect(state.reports).toEqual([])

    const storage = createTestStorage()
    expect(saveGame(storage, state)).toMatchObject({ ok: true })

    const loaded = expectLoaded(loadGame(storage))
    expect(loaded.recovered).toBe(false)
    expect(loaded.state).toEqual(state)
    expect(loaded.state.cash).toBe(650_000)
    expect(loaded.state.reports).toEqual([])

    const closed = gameReducer(loaded.state, { type: 'CLOSE_MONTH' })
    expect(closed.cash).toBe(570_000)
    expect(closed.reports).toHaveLength(1)

    expect(saveGame(storage, closed)).toMatchObject({ ok: true })
    const reloaded = expectLoaded(loadGame(storage))
    expect(reloaded.state.cash).toBe(570_000)
    expect(reloaded.state.reports).toHaveLength(1)

    const staleClose = gameReducer(reloaded.state, { type: 'CLOSE_MONTH' })
    expect(staleClose.cash).toBe(570_000)
    expect(staleClose.reports).toHaveLength(1)
    expect(staleClose.feedback).toMatchObject({ code: 'ALREADY_CLOSED' })
  })

  it('keeps exactly the current state and the last three restore points', () => {
    const states: GameState[] = []
    const storage = createTestStorage()

    let state = createInitialState()
    states.push(state)
    expect(saveGame(storage, state)).toMatchObject({ ok: true })

    state = gameReducer(state, { type: 'ACCEPT_CLIENT' })
    states.push(state)
    saveGame(storage, state)

    state = gameReducer(state, {
      type: 'CHECK_DOCUMENTS',
      issueId: CORRECT_DOCUMENT_ISSUE_ID,
    })
    states.push(state)
    saveGame(storage, state)

    state = gameReducer(state, { type: 'CALCULATE', net: CORRECT_NET })
    states.push(state)
    saveGame(storage, state)

    state = gameReducer(state, { type: 'APPROVE_PAYROLL' })
    states.push(state)
    saveGame(storage, state)

    const firstLoad = expectLoaded(loadGame(storage))
    expect(firstLoad.state).toEqual(states[4])
    expect(firstLoad.restorePoints).toEqual([
      states[3],
      states[2],
      states[1],
    ])
    expect(firstLoad.restorePoints).toHaveLength(MAX_RESTORE_POINTS)

    // Saving the same state again must not consume a restore point.
    saveGame(storage, state)
    expect(expectLoaded(loadGame(storage)).restorePoints).toEqual([
      states[3],
      states[2],
      states[1],
    ])

    state = gameReducer(state, { type: 'COLLECT_PAYMENT' })
    states.push(state)
    saveGame(storage, state)

    const secondLoad = expectLoaded(loadGame(storage))
    expect(secondLoad.state).toEqual(states[5])
    expect(secondLoad.restorePoints).toEqual([
      states[4],
      states[3],
      states[2],
    ])
  })

  it('exports and imports a round-trip backup with restore points', () => {
    const state = calculated()
    const restorePoints = [accepted(), createInitialState()]

    const exported = exportGameJson(state, restorePoints)
    expect(exported.ok).toBe(true)
    if (!exported.ok) {
      throw new Error(exported.error.message)
    }

    const imported = expectLoaded(importGameJson(exported.json))
    expect(imported.state).toEqual(state)
    expect(imported.restorePoints).toEqual(restorePoints)
    expect(imported.recovered).toBe(false)
    expect(imported.warnings).toEqual([])
  })
})

describe('closed-month regression', () => {
  it('validates, exports/imports and saves/loads a clean closed month', () => {
    const closed = closedMonth()
    expect(closed.cash).toBe(570_000)
    expect(closed.reports[0].startingCash).toBe(500_000)
    expect(closed.reports[0].endingCash).toBe(570_000)
    expect(validateGameState(closed)).toEqual({ ok: true, state: closed })

    const exported = exportGameJson(closed)
    expect(exported.ok).toBe(true)
    if (!exported.ok) {
      throw new Error(exported.error.message)
    }
    const imported = expectLoaded(importGameJson(exported.json))
    expect(imported.state).toEqual(closed)

    const storage = createTestStorage()
    expect(saveGame(storage, closed)).toMatchObject({ ok: true })
    const loaded = expectLoaded(loadGame(storage))
    expect(loaded.state).toEqual(closed)
    expect(loaded.state.reports[0].startingCash).toBe(500_000)
    expect(loaded.state.reports[0].endingCash).toBe(570_000)

    const next = gameReducer(loaded.state, { type: 'NEXT_MONTH' })
    expect(next.month).toBe(2)
    expect(next.phase).toBe('offer')
    expect(next.cash).toBe(570_000)
    expect(next.monthStartingCash).toBe(570_000)
    expect(validateGameState(next)).toEqual({ ok: true, state: next })
  })

  it('validates and round-trips a domain-valid loss month', () => {
    const loss = lossMonth()
    expect(loss.cash).toBe(-30_000)
    expect(loss.reports[0].startingCash).toBe(-100_000)
    expect(loss.reports[0].endingCash).toBe(-30_000)
    expect(validateGameState(loss)).toEqual({ ok: true, state: loss })

    const exported = exportGameJson(loss)
    expect(exported.ok).toBe(true)
    if (!exported.ok) {
      throw new Error(exported.error.message)
    }
    expect(expectLoaded(importGameJson(exported.json)).state).toEqual(loss)

    const storage = createTestStorage()
    expect(saveGame(storage, loss)).toMatchObject({ ok: true })
    const loaded = expectLoaded(loadGame(storage))
    expect(loaded.state).toEqual(loss)
    expect(loaded.state.cash).toBe(-30_000)

    const next = gameReducer(loaded.state, { type: 'NEXT_MONTH' })
    expect(next.cash).toBe(-30_000)
    expect(next.monthStartingCash).toBe(-30_000)
    expect(validateGameState(next)).toEqual({ ok: true, state: next })
  })
})

describe('untrusted input validation', () => {
  it('rejects a payload that only looks like a state', () => {
    const result = loadGame(
      createTestStorage(
        payload({ month: 1, phase: 'offer', cash: 500_000 }),
      ),
    )
    const failure = expectLoadFailure(result)
    expect(failure.error.code).toBe('NOT_RECOVERABLE')
    expect(failure.restorePoints).toEqual([])
  })

  it('rejects missing history, invalid versions and invalid JSON', () => {
    const state = createInitialState()

    const missingHistory = expectLoadFailure(
      loadGame(
        createTestStorage(
          JSON.stringify({ version: 1, current: state }),
        ),
      ),
    )
    expect(missingHistory.error.code).toBe('INVALID_SAVE')

    const unsupported = expectLoadFailure(
      loadGame(createTestStorage(payload(state, [], 2))),
    )
    expect(unsupported.error.code).toBe('UNSUPPORTED_VERSION')
    expect(unsupported.error.message).toContain('2')

    const badVersion = expectLoadFailure(
      loadGame(createTestStorage(payload(state, [], '1'))),
    )
    expect(badVersion.error.code).toBe('INVALID_SAVE')

    const badJson = expectLoadFailure(
      loadGame(createTestStorage('{not json')),
    )
    expect(badJson.error.code).toBe('INVALID_JSON')

    const badImport = expectLoadFailure(importGameJson(''))
    expect(badImport.error.code).toBe('INVALID_JSON')
  })

  it('rejects tampered nested worksheet and report data', () => {
    const tamperedWorksheet = cloneState(calculated())
    tamperedWorksheet.payroll.worksheet.net = 1
    expect(validateGameState(tamperedWorksheet).ok).toBe(false)

    const tamperedReport = cloneState(closedMonth())
    tamperedReport.reports[0].endingCash = 999_999
    expect(validateGameState(tamperedReport).ok).toBe(false)

    const tamperedId = cloneState(closedMonth())
    tamperedId.invoice.id = 'invoice-m9'
    expect(validateGameState(tamperedId).ok).toBe(false)

    const tamperedExpense = cloneState(closedMonth())
    tamperedExpense.reports[0].expenses = 1
    expect(validateGameState(tamperedExpense).ok).toBe(false)
  })

  it('recovers the newest valid restore point from a corrupt current state', () => {
    const goodOlder = closedMonth()
    const goodNewest = calculated()
    const badNewest = cloneState(goodNewest)
    badNewest.payroll.worksheet.net = 1
    const badCurrent = cloneState(goodNewest)
    badCurrent.cash = '650000' as unknown as number

    const storage = createTestStorage(
      payload(badCurrent, [badNewest, goodNewest]),
    )
    const loaded = expectLoaded(loadGame(storage))
    expect(loaded.recovered).toBe(true)
    expect(loaded.state).toEqual(goodNewest)
    expect(loaded.restorePoints).toEqual([])
    expect(loaded.warnings[0]).toMatchObject({
      code: 'RECOVERED_FROM_HISTORY',
    })
    expect(loaded.warnings[0].message).toContain('kurtarma noktası')
    expect(loaded.warnings.some((warning) => {
      return warning.code === 'SKIPPED_INVALID_RESTORE_POINT'
    })).toBe(true)

    const cleanPayload = expectLoaded(
      loadGame(createTestStorage(payload(goodOlder, [badNewest], 1))),
    )
    expect(cleanPayload.recovered).toBe(false)
    expect(cleanPayload.state).toEqual(goodOlder)
    expect(cleanPayload.restorePoints).toEqual([])
    expect(cleanPayload.warnings[0]).toMatchObject({
      code: 'SKIPPED_INVALID_RESTORE_POINT',
    })
  })

  it('does not reset data when nothing is recoverable', () => {
    const storage = createTestStorage(
      payload({ cash: 1 }, [null, { month: 1 }]),
    )
    const rawBefore = storage.raw()
    const failure = expectLoadFailure(loadGame(storage))
    expect(failure.error.code).toBe('NOT_RECOVERABLE')
    expect(failure.error.message).toContain('Veriler silinmedi')
    expect(storage.raw()).toBe(rawBefore)
  })
})

describe('storage failures', () => {
  it('reports a missing save without writing anything', () => {
    const storage = createTestStorage()
    const failure = expectLoadFailure(loadGame(storage))
    expect(failure.error.code).toBe('NO_SAVE')
    expect(storage.raw()).toBeNull()
  })

  it('does not overwrite the old save when reading for a write fails', () => {
    const storage = createTestStorage()
    saveGame(storage, createInitialState())
    const rawBefore = storage.raw()
    storage.failRead()

    const result = saveGame(storage, accepted())
    expect(result).toMatchObject({
      ok: false,
      error: { code: 'STORAGE_READ_FAILED' },
    })
    expect(storage.raw()).toBe(rawBefore)

    const failure = expectLoadFailure(loadGame(storage))
    expect(failure.error.code).toBe('STORAGE_READ_FAILED')
  })

  it('keeps the previous good save when writing fails', () => {
    const storage = createTestStorage()
    const first = closedMonth()
    expect(saveGame(storage, first)).toMatchObject({ ok: true })
    const rawBefore = storage.raw()

    storage.failWrite()
    const result = saveGame(storage, collected())
    expect(result).toMatchObject({
      ok: false,
      error: { code: 'STORAGE_WRITE_FAILED' },
    })
    expect(storage.raw()).toBe(rawBefore)

    const loaded = expectLoaded(loadGame(storage))
    expect(loaded.state).toEqual(first)
  })

  it('refuses an invalid state without touching the save', () => {
    const storage = createTestStorage()
    saveGame(storage, createInitialState())
    const rawBefore = storage.raw()

    const invalid = cloneState(createInitialState())
    invalid.cash = Number.POSITIVE_INFINITY
    const result = saveGame(storage, invalid)
    expect(result).toMatchObject({
      ok: false,
      error: { code: 'INVALID_STATE' },
    })
    expect(storage.raw()).toBe(rawBefore)
  })

  it('does not overwrite an unsupported save version', () => {
    const storage = createTestStorage(
      payload(createInitialState(), [], 2),
    )
    const rawBefore = storage.raw()

    const result = saveGame(storage, createInitialState())
    expect(result).toMatchObject({
      ok: false,
      error: { code: 'UNSUPPORTED_VERSION' },
    })
    expect(storage.raw()).toBe(rawBefore)
  })

  it('does not overwrite a malformed or missing save version', () => {
    const state = createInitialState()
    const malformedVersions = [
      { label: 'string version', raw: payload(state, [], '2') },
      {
        label: 'missing version',
        raw: JSON.stringify({ current: state, restorePoints: [] }),
      },
      { label: 'non-integer version', raw: payload(state, [], 1.5) },
      { label: 'null version', raw: payload(state, [], null) },
    ]

    for (const { label, raw } of malformedVersions) {
      const storage = createTestStorage(raw)

      const loadFailure = expectLoadFailure(loadGame(storage))
      expect(loadFailure.error.code, label).toBe('INVALID_SAVE')

      const result = saveGame(storage, accepted())
      expect(result.ok, label).toBe(false)
      if (result.ok) {
        throw new Error(`${label} unexpectedly saved`)
      }
      expect(result.error.code, label).toBe('INVALID_SAVE')
      expect(storage.raw(), label).toBe(raw)
    }
  })

  it('does not overwrite unreadable existing storage', () => {
    const raw = '{broken'
    const storage = createTestStorage(raw)

    expect(expectLoadFailure(loadGame(storage)).error.code).toBe(
      'INVALID_JSON',
    )

    const result = saveGame(storage, createInitialState())
    expect(result).toMatchObject({
      ok: false,
      error: { code: 'INVALID_JSON' },
    })
    expect(storage.raw()).toBe(raw)
  })

  it('still saves after recovering usable history from a valid v1 payload', () => {
    const goodHistory = closedMonth()
    const badCurrent = cloneState(calculated())
    badCurrent.cash = '650000' as unknown as number
    const originalRaw = payload(badCurrent, [goodHistory])

    const storage = createTestStorage(originalRaw)
    const loaded = expectLoaded(loadGame(storage))
    expect(loaded.recovered).toBe(true)
    expect(loaded.state).toEqual(goodHistory)

    const next = gameReducer(loaded.state, { type: 'NEXT_MONTH' })
    expect(saveGame(storage, next)).toMatchObject({ ok: true })
    expect(storage.raw()).not.toBe(originalRaw)

    const reloaded = expectLoaded(loadGame(storage))
    expect(reloaded.state).toEqual(next)
    expect(reloaded.restorePoints).toEqual([goodHistory])
  })
})
