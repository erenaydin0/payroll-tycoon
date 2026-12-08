import { describe, expect, it } from 'vitest'
import {
  createInitialState,
  gameReducer,
  validateGameState,
  type GameState,
} from './game'
import {
  MAX_RESTORE_POINTS,
  SAVE_STORAGE_KEY,
  SAVE_VERSION,
  exportGameJson,
  importGameJson,
  loadGame,
  replaceWithFreshGame,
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

/** One week into the first month: some money has been collected. */
function collected(): GameState {
  return gameReducer(accepted(), { type: 'WORK_WEEK' })
}

/** A finished month: four weeks worked, report on screen. */
function closedMonth(): GameState {
  let state = accepted()
  for (let week = 0; week < 4; week += 1) {
    state = gameReducer(state, { type: 'WORK_WEEK' })
  }
  return state
}

/** A finished month that ended with negative cash (every amount shifted by the same offset, so the books still balance). */
function lossMonth(): GameState {
  const closed = closedMonth()
  const report = closed.portfolio!.history[closed.portfolio!.history.length - 1]
  const shift = -(report.startingCash + 100_000)
  // A negative opening balance earns no deposit interest (the garage pays no tax, so net only loses the interest).
  const loss = { ...report, startingCash: report.startingCash + shift, interest: 0, net: report.net - report.interest, endingCash: report.endingCash + shift - report.interest }
  const history = closed.portfolio!.history.map((r) => (r === report ? loss : r))
  return {
    ...closed,
    monthStartingCash: loss.startingCash,
    cash: loss.endingCash,
    portfolio: { ...closed.portfolio!, history },
  }
}

/** Real month-start states for months 1..count (month 1 is the offer screen; accepting moves to month 2). */
function monthStarts(count: number): GameState[] {
  const states: GameState[] = [createInitialState()]
  let state = gameReducer(states[0], { type: 'ACCEPT_CLIENT' })
  state = { ...state, cash: 150_000_000, monthStartingCash: 150_000_000 }
  states.push(state)
  while (states.length < count) {
    for (let guard = 0; state.phase !== 'monthReport' && guard < 20; guard += 1) {
      state = state.portfolio!.event
        ? gameReducer(state, { type: 'RESOLVE_EVENT', choice: 'a' })
        : gameReducer(state, { type: 'WORK_WEEK' })
    }
    state = gameReducer(state, { type: 'NEXT_MONTH' })
    states.push(state)
  }
  expect(states.map((state) => state.month)).toEqual(
    Array.from({ length: count }, (_, i) => i + 1),
  )
  return states
}

function cloneState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState
}

function payload(
  current: unknown,
  restorePoints: unknown[] = [],
  version: unknown = SAVE_VERSION,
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
  it('round-trips a mid-period state without replaying the week', () => {
    const state = collected()
    expect(state.portfolio!.week).toBe(2)

    const storage = createTestStorage()
    expect(saveGame(storage, state)).toMatchObject({ ok: true })

    const loaded = expectLoaded(loadGame(storage))
    expect(loaded.recovered).toBe(false)
    expect(loaded.state).toEqual(state)

    // Loading and continuing is the same as continuing without a save.
    const direct = gameReducer(gameReducer(gameReducer(state, { type: 'WORK_WEEK' }), { type: 'WORK_WEEK' }), { type: 'WORK_WEEK' })
    const viaSave = gameReducer(gameReducer(gameReducer(loaded.state, { type: 'WORK_WEEK' }), { type: 'WORK_WEEK' }), { type: 'WORK_WEEK' })
    expect(viaSave).toEqual(direct)
    expect(direct.phase).toBe('monthReport')

    expect(saveGame(storage, direct)).toMatchObject({ ok: true })
    const reloaded = expectLoaded(loadGame(storage))
    expect(reloaded.state).toEqual(direct)

    const staleWeek = gameReducer(reloaded.state, { type: 'WORK_WEEK' })
    expect(staleWeek.cash).toBe(direct.cash)
    expect(staleWeek.feedback).toMatchObject({ code: 'INVALID_PHASE' })
  })

  it('keeps one restore point per month: the first save of that month', () => {
    const storage = createTestStorage()
    const start = accepted()
    expect(start.month).toBe(2)
    saveGame(storage, start)
    saveGame(storage, collected())
    saveGame(storage, collected())

    const loaded = expectLoaded(loadGame(storage))
    expect(loaded.restorePoints).toEqual([start])
  })

  it('adds a point when a new month starts and never replaces an existing one', () => {
    const storage = createTestStorage()
    const [m1, m2, m3] = monthStarts(3)
    saveGame(storage, m1)
    saveGame(storage, m2)
    saveGame(storage, gameReducer(m2, { type: 'WORK_WEEK' }))
    saveGame(storage, m3)
    saveGame(storage, gameReducer(m3, { type: 'WORK_WEEK' }))

    const loaded = expectLoaded(loadGame(storage))
    expect(loaded.restorePoints).toEqual([m3, m2, m1])
  })

  it('drops later months when a state with a lower month is saved', () => {
    const storage = createTestStorage()
    const [m1, m2, m3] = monthStarts(3)
    saveGame(storage, m1)
    saveGame(storage, m2)
    saveGame(storage, m3)

    saveGame(storage, m2)
    const loaded = expectLoaded(loadGame(storage))
    expect(loaded.state.month).toBe(2)
    expect(loaded.restorePoints).toEqual([m2, m1])
  })

  it('caps restore points at 12 months, dropping the oldest', () => {
    const storage = createTestStorage()
    const states = monthStarts(MAX_RESTORE_POINTS + 3)
    for (const state of states) saveGame(storage, state)
    const loaded = expectLoaded(loadGame(storage))
    expect(loaded.restorePoints).toHaveLength(MAX_RESTORE_POINTS)
    expect(loaded.restorePoints[0]).toEqual(states[states.length - 1])
    expect(loaded.restorePoints[MAX_RESTORE_POINTS - 1]).toEqual(states[3])
  })

  it('normalises an old multi-point payload on load', () => {
    const [m1, m2, m3, m4] = monthStarts(4)
    const m2later = gameReducer(m2, { type: 'WORK_WEEK' })
    const m2latest = gameReducer(m2later, { type: 'WORK_WEEK' })
    // Stored newest first; m4 is in the future of the current state (m3),
    // and month 2 has three entries (the last one listed wins).
    const loaded = expectLoaded(
      loadGame(createTestStorage(payload(m3, [m4, m2latest, m2later, m2, m1]))),
    )
    expect(loaded.restorePoints).toEqual([m2, m1])
    expect(loaded.state).toEqual(m3)
  })

  it('warns when more than 12 months of restore points are stored', () => {
    const states = monthStarts(MAX_RESTORE_POINTS + 2)
    const newestFirst = [...states].reverse()
    const loaded = expectLoaded(
      loadGame(createTestStorage(payload(newestFirst[0], newestFirst))),
    )
    expect(loaded.restorePoints).toHaveLength(MAX_RESTORE_POINTS)
    expect(loaded.warnings).toContainEqual({
      code: 'TRUNCATED_RESTORE_POINTS',
      message: 'Yalnızca son 12 ayın kurtarma noktası tutulur.',
    })
  })

  it('exports and imports a round-trip backup with restore points', () => {
    const state = collected()
    const restorePoints = [accepted(), createInitialState()]

    const exported = exportGameJson(state, restorePoints)
    expect(exported.ok).toBe(true)
    if (!exported.ok) {
      throw new Error(exported.error.message)
    }

    const imported = expectLoaded(importGameJson(exported.json))
    expect(imported.state).toEqual(state)
    expect(imported.warnings).toEqual([])
    // Points are months 2 and 1; `state` is month 2 so both stay, newest first.
    expect(imported.restorePoints.map((p) => p.month)).toEqual([2, 1])
  })
})

describe('closed-month regression', () => {
  it('validates, exports/imports and saves/loads a clean closed month', () => {
    const closed = closedMonth()
    const report = closed.portfolio!.history[0]
    expect(closed.cash).toBe(report.endingCash)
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

    const next = gameReducer(loaded.state, { type: 'NEXT_MONTH' })
    expect(next.month).toBe(closed.month + 1)
    expect(next.phase).toBe('week')
    expect(next.cash).toBe(report.endingCash)
    expect(next.monthStartingCash).toBe(report.endingCash)
    expect(validateGameState(next)).toEqual({ ok: true, state: next })
  })

  it('validates and round-trips a domain-valid loss month', () => {
    const loss = lossMonth()
    expect(loss.cash).toBeLessThan(0)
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

    const next = gameReducer(loaded.state, { type: 'NEXT_MONTH' })
    expect(next.cash).toBe(loss.cash)
    expect(next.monthStartingCash).toBe(loss.cash)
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
          JSON.stringify({ version: SAVE_VERSION, current: state }),
        ),
      ),
    )
    expect(missingHistory.error.code).toBe('INVALID_SAVE')

    const unsupported = expectLoadFailure(
      loadGame(createTestStorage(payload(state, [], SAVE_VERSION + 1))),
    )
    expect(unsupported.error.code).toBe('UNSUPPORTED_VERSION')
    expect(unsupported.error.message).toContain(String(SAVE_VERSION + 1))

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

  it('rejects tampered nested report data', () => {
    const tamperedReport = cloneState(closedMonth())
    tamperedReport.portfolio!.history[0].endingCash = 999_999
    expect(validateGameState(tamperedReport).ok).toBe(false)

    const tamperedExpense = cloneState(closedMonth())
    tamperedExpense.portfolio!.history[0].expenses = 1
    expect(validateGameState(tamperedExpense).ok).toBe(false)

    const tamperedCash = cloneState(collected())
    tamperedCash.cash += 1
    expect(validateGameState(tamperedCash).ok).toBe(false)
  })

  it('recovers the newest valid restore point from a corrupt current state', () => {
    const goodOlder = closedMonth()
    const goodNewest = collected()
    const badNewest = cloneState(goodNewest)
    badNewest.cash += 1
    const badCurrent = cloneState(goodNewest)
    badCurrent.cash = '650000' as unknown as number

    const storage = createTestStorage(
      payload(badCurrent, [badNewest, goodNewest]),
    )
    const loaded = expectLoaded(loadGame(storage))
    expect(loaded.recovered).toBe(true)
    expect(loaded.state).toEqual(goodNewest)
    expect(loaded.restorePoints).toEqual([goodNewest])
    expect(loaded.warnings[0]).toMatchObject({
      code: 'RECOVERED_FROM_HISTORY',
    })
    expect(loaded.warnings[0].message).toContain('kurtarma noktası')
    expect(loaded.warnings.some((warning) => {
      return warning.code === 'SKIPPED_INVALID_RESTORE_POINT'
    })).toBe(true)

    const cleanPayload = expectLoaded(
      loadGame(createTestStorage(payload(goodOlder, [badNewest]))),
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
  it('replaces a save for a fresh game with one write and preserves it if that write fails', () => {
    const previous = closedMonth()
    const fresh = createInitialState()
    const storage = createTestStorage()
    saveGame(storage, previous)
    const rawBefore = storage.raw()

    storage.failWrite()
    expect(replaceWithFreshGame(storage, fresh)).toMatchObject({
      ok: false,
      error: { code: 'STORAGE_WRITE_FAILED' },
    })
    expect(storage.raw()).toBe(rawBefore)

    const workingStorage = createTestStorage()
    saveGame(workingStorage, previous)
    expect(replaceWithFreshGame(workingStorage, fresh)).toEqual({
      ok: true,
      restorePoints: [fresh],
    })
    const reloaded = expectLoaded(loadGame(workingStorage))
    expect(reloaded.state).toEqual(fresh)
    expect(reloaded.restorePoints).toEqual([fresh])
  })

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

  it('treats a save from before the new-scale economy (version 1) as no save and replaces it', () => {
    const old = createTestStorage(payload(createInitialState(), [], 1))
    const loaded = expectLoadFailure(loadGame(old))
    expect(loaded.error.code).toBe('NO_SAVE')
    expect(loaded.error.message).toContain('Eski sürüm')

    const result = saveGame(old, createInitialState())
    expect(result.ok).toBe(true)
    expect(JSON.parse(old.raw() ?? '{}').version).toBe(SAVE_VERSION)
  })

  it('treats a save from before the calendar and taxes (version 2) as no save', () => {
    const loaded = expectLoadFailure(loadGame(createTestStorage(payload(createInitialState(), [], 2))))
    expect(loaded.error.code).toBe('NO_SAVE')
  })

  it('treats a save from before the real-time clock (version 3) as no save', () => {
    const loaded = expectLoadFailure(loadGame(createTestStorage(payload(createInitialState(), [], 3))))
    expect(loaded.error.code).toBe('NO_SAVE')
  })

  it('does not overwrite an unsupported save version', () => {
    const storage = createTestStorage(
      payload(createInitialState(), [], SAVE_VERSION + 1),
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
      { label: 'string version', raw: payload(state, [], '3') },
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
    const badCurrent = cloneState(collected())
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
    expect(reloaded.restorePoints.map((p) => p.month)).toEqual([next.month, goodHistory.month])
  })
})

describe('a founded company that has not picked its first client', () => {
  it('reloads with its profile, so the setup wizard is not shown again', () => {
    const founded = gameReducer(createInitialState(), { type: 'SET_PROFILE', companyName: 'Dataoffice', founderName: 'Eren', style: 'm', skin: 2 })
    const storage = createTestStorage()
    expect(saveGame(storage, createInitialState())).toMatchObject({ ok: true })
    expect(saveGame(storage, founded)).toMatchObject({ ok: true })
    const loaded = expectLoaded(loadGame(storage))
    expect(loaded.state.profile).toBeDefined()
    expect(loaded.state.portfolio).toBeUndefined()
    expect(loaded.state.month).toBe(1)
  })
})
