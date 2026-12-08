/**
 * Payroll Tycoon - versioned local save, restore points and JSON backup.
 *
 * The module is storage-agnostic: tests and the UI provide an object with
 * getItem/setItem (for example window.localStorage). No browser is required.
 */

import {
  validateGameState,
  type GameState,
} from './game'
import { isPlainObject } from './guards'

export const SAVE_VERSION = 10 as const

/**
 * Saves written before the current economy (version 1: before the new scale, version 2: before the calendar and taxes,
 * version 3: before the real-time clock, 4: before the incentives, 5: before the career records and the account
 * achievements, 6: before the spending places, 7: before credit, the credit score and buildings, 8: before the people stage:
 * retirement, employee cards, recruiting, rival offers and the named cast) are not converted: nobody plays yet, so an older save counts
 * as no save and the next save replaces it with a fresh game. Newer, unknown versions stay protected.
 */
export function isOutdatedSave(raw: string | null): boolean {
  if (raw === null) return false
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isPlainObject(parsed)) return false
    const version = parsed.version
    return typeof version === 'number' && Number.isSafeInteger(version) && version >= 1 && version < SAVE_VERSION
  } catch {
    return false
  }
}
export const SAVE_STORAGE_KEY = 'payroll-tycoon.save'
export const MAX_RESTORE_POINTS = 12

export interface SaveStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export interface SavePayload {
  version: typeof SAVE_VERSION
  current: GameState
  restorePoints: GameState[]
}

export type SaveErrorCode =
  | 'NO_SAVE'
  | 'STORAGE_READ_FAILED'
  | 'STORAGE_WRITE_FAILED'
  | 'INVALID_STATE'
  | 'INVALID_SAVE'
  | 'INVALID_JSON'
  | 'UNSUPPORTED_VERSION'
  | 'NOT_RECOVERABLE'

export interface SaveError {
  code: SaveErrorCode
  message: string
}

export type SaveWarningCode =
  | 'RECOVERED_FROM_HISTORY'
  | 'SKIPPED_INVALID_RESTORE_POINT'
  | 'TRUNCATED_RESTORE_POINTS'

export interface SaveWarning {
  code: SaveWarningCode
  message: string
}

export type SaveResult =
  | { ok: true; restorePoints: GameState[] }
  | { ok: false; error: SaveError }

export type LoadResult =
  | {
      ok: true
      state: GameState
      restorePoints: GameState[]
      warnings: SaveWarning[]
      recovered: boolean
    }
  | { ok: false; error: SaveError; restorePoints: GameState[] }

export type ExportResult =
  | { ok: true; json: string }
  | { ok: false; error: SaveError }

function loadFailure(code: SaveErrorCode, message: string): LoadResult {
  return { ok: false, error: { code, message }, restorePoints: [] }
}

/**
 * Restore-point rule: exactly one point per game month (that month's start),
 * newest month first, at most MAX_RESTORE_POINTS months.
 *
 * Normalisation of a stored newest-first list:
 *  - points with month > currentMonth are dropped (that future was discarded);
 *  - if a month appears more than once, the LAST one in the list (the oldest
 *    stored) is kept;
 *  - `ensure`, when given, is added as the point for its month only if that
 *    month has no point yet (it never replaces an existing one).
 * Returns the uncapped list so callers can detect truncation.
 */
function normalizeRestorePoints(
  points: readonly GameState[],
  currentMonth: number,
  ensure?: GameState,
): GameState[] {
  const byMonth = new Map<number, GameState>()
  for (const point of points) {
    if (point.month > currentMonth) continue
    byMonth.set(point.month, point)
  }
  if (ensure !== undefined && !byMonth.has(ensure.month)) {
    byMonth.set(ensure.month, ensure)
  }
  return [...byMonth.values()].sort((a, b) => b.month - a.month)
}

function validRestorePoints(values: readonly unknown[]): GameState[] {
  const points: GameState[] = []
  for (const value of values) {
    const result = validateGameState(value)
    if (result.ok) {
      points.push(result.state)
    }
  }
  return points
}

function parseSavePayload(raw: string): LoadResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return loadFailure(
      'INVALID_JSON',
      'Kayıt geçersiz JSON içeriyor. Veriler silinmedi.',
    )
  }

  if (!isPlainObject(parsed)) {
    return loadFailure(
      'INVALID_SAVE',
      'Kayıt yapısı geçersiz. Veriler silinmedi.',
    )
  }
  if (!Object.prototype.hasOwnProperty.call(parsed, 'version')) {
    return loadFailure(
      'INVALID_SAVE',
      'Kayıt sürümü eksik. Kayıt yüklenmedi.',
    )
  }
  if (
    typeof parsed.version !== 'number' ||
    !Number.isSafeInteger(parsed.version)
  ) {
    return loadFailure(
      'INVALID_SAVE',
      'Kayıt sürümü geçersiz. Kayıt yüklenmedi.',
    )
  }
  if (parsed.version !== SAVE_VERSION) {
    return loadFailure(
      'UNSUPPORTED_VERSION',
      `Desteklenmeyen kayıt sürümü (${parsed.version}). Kayıt yüklenmedi; veriler silinmedi.`,
    )
  }
  if (!Array.isArray(parsed.restorePoints)) {
    return loadFailure(
      'INVALID_SAVE',
      'Kurtarma noktaları eksik veya geçersiz. Kayıt yüklenmedi.',
    )
  }

  const warnings: SaveWarning[] = []
  let skippedCount = 0
  const points: GameState[] = []
  for (const candidate of parsed.restorePoints) {
    const result = validateGameState(candidate)
    if (result.ok) {
      points.push(result.state)
    } else {
      skippedCount += 1
    }
  }
  if (skippedCount > 0) {
    warnings.push({
      code: 'SKIPPED_INVALID_RESTORE_POINT',
      message: `${skippedCount} geçersiz kurtarma noktası atlandı.`,
    })
  }

  const currentResult = validateGameState(parsed.current)
  // When the current state is corrupt, the newest valid point becomes current.
  const anchorMonth = currentResult.ok
    ? currentResult.state.month
    : Number.POSITIVE_INFINITY
  const normalized = normalizeRestorePoints(points, anchorMonth)
  if (normalized.length > MAX_RESTORE_POINTS) {
    warnings.push({
      code: 'TRUNCATED_RESTORE_POINTS',
      message: `Yalnızca son ${MAX_RESTORE_POINTS} ayın kurtarma noktası tutulur.`,
    })
  }
  const cappedPoints = normalized.slice(0, MAX_RESTORE_POINTS)

  if (currentResult.ok) {
    return {
      ok: true,
      state: currentResult.state,
      restorePoints: cappedPoints,
      warnings,
      recovered: false,
    }
  }

  if (cappedPoints.length > 0) {
    const recoveredState = cappedPoints[0]
    warnings.unshift({
      code: 'RECOVERED_FROM_HISTORY',
      message: `Geçerli kayıt bozuktu (${currentResult.reason}). En yeni geçerli kurtarma noktası yüklendi.`,
    })
    return {
      ok: true,
      state: recoveredState,
      restorePoints: cappedPoints,
      warnings,
      recovered: true,
    }
  }

  return loadFailure(
    'NOT_RECOVERABLE',
    `Kayıt geçersiz (${currentResult.reason}) ve kullanılabilir kurtarma noktası yok. Veriler silinmedi.`,
  )
}

/**
 * Load the current state and the available restore points. A corrupt current
 * state is recovered from the newest valid history point with a Turkish
 * warning. Nothing is ever written or silently reset by this function.
 */
export function loadGame(storage: SaveStorage): LoadResult {
  let raw: string | null
  try {
    raw = storage.getItem(SAVE_STORAGE_KEY)
  } catch {
    return loadFailure(
      'STORAGE_READ_FAILED',
      'Yerel kayıt okunamadı. Oyun verisi değiştirilmedi.',
    )
  }
  if (raw === null || isOutdatedSave(raw)) {
    return loadFailure(
      'NO_SAVE',
      raw === null ? 'Bu cihazda kayıt bulunamadı.' : 'Eski sürüm kayıt yeni ekonomiyle açılmaz; yeni bir oyun başlıyor.',
    )
  }
  return parseSavePayload(raw)
}

type ExistingSave =
  | { kind: 'none' }
  | { kind: 'blocked'; error: SaveError }
  | {
      kind: 'usable'
      current: GameState | null
      restorePoints: GameState[]
    }

function blockedSave(code: SaveErrorCode, message: string): ExistingSave {
  return { kind: 'blocked', error: { code, message } }
}

function inspectExistingSave(raw: string | null): ExistingSave {
  if (raw === null || isOutdatedSave(raw)) {
    return { kind: 'none' }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return blockedSave(
      'INVALID_JSON',
      'Mevcut kayıt geçersiz JSON içeriyor; üzerine yazılmadı.',
    )
  }
  if (!isPlainObject(parsed)) {
    return blockedSave(
      'INVALID_SAVE',
      'Mevcut kayıt yapısı geçersiz; üzerine yazılmadı.',
    )
  }
  if (!Object.prototype.hasOwnProperty.call(parsed, 'version')) {
    return blockedSave(
      'INVALID_SAVE',
      'Mevcut kaydın sürümü eksik; üzerine yazılmadı.',
    )
  }
  if (
    typeof parsed.version !== 'number' ||
    !Number.isSafeInteger(parsed.version)
  ) {
    return blockedSave(
      'INVALID_SAVE',
      'Mevcut kaydın sürümü geçersiz; üzerine yazılmadı.',
    )
  }
  if (parsed.version !== SAVE_VERSION) {
    return blockedSave(
      'UNSUPPORTED_VERSION',
      `Mevcut kayıt desteklenmeyen bir sürümde (${parsed.version}); üzerine yazılmadı.`,
    )
  }

  const currentResult = validateGameState(parsed.current)
  const restorePoints = Array.isArray(parsed.restorePoints)
    ? validRestorePoints(parsed.restorePoints)
    : []
  return {
    kind: 'usable',
    current: currentResult.ok ? currentResult.state : null,
    restorePoints,
  }
}

/**
 * Atomically replaces one storage payload. Restore points keep one state per
 * game month (the month start: the first save seen for that month). A failed write leaves the previous value
 * untouched (the storage implementation must reject the write).
 */
export function saveGame(
  storage: SaveStorage,
  state: GameState,
): SaveResult {
  const checked = validateGameState(state)
  if (!checked.ok) {
    return {
      ok: false,
      error: {
        code: 'INVALID_STATE',
        message: `Geçersiz oyun durumu: ${checked.reason}`,
      },
    }
  }

  let raw: string | null
  try {
    raw = storage.getItem(SAVE_STORAGE_KEY)
  } catch {
    return {
      ok: false,
      error: {
        code: 'STORAGE_READ_FAILED',
        message: 'Mevcut kayıt okunamadı; yeni kayıt yazılmadı.',
      },
    }
  }

  const existing = inspectExistingSave(raw)
  if (existing.kind === 'blocked') {
    return { ok: false, error: existing.error }
  }

  // The setup screen (no profile yet) is not a month start worth returning to: once the company
  // exists, its first state replaces a setup-screen point of the same month.
  const founded = checked.state.profile !== undefined
  const history = normalizeRestorePoints(
    (existing.kind === 'usable' ? existing.restorePoints : []).filter((point) => !(founded && point.profile === undefined && point.month === checked.state.month)),
    checked.state.month,
    checked.state,
  ).slice(0, MAX_RESTORE_POINTS)
  const payload: SavePayload = {
    version: SAVE_VERSION,
    current: checked.state,
    restorePoints: history,
  }

  let json: string
  try {
    json = JSON.stringify(payload)
  } catch {
    return {
      ok: false,
      error: {
        code: 'INVALID_STATE',
        message: 'Oyun durumu JSON olarak yazılamadı.',
      },
    }
  }

  try {
    storage.setItem(SAVE_STORAGE_KEY, json)
  } catch {
    return {
      ok: false,
      error: {
        code: 'STORAGE_WRITE_FAILED',
        message: 'Kayıt yazılamadı; önceki kayıt korunuyor.',
      },
    }
  }

  return { ok: true, restorePoints: history }
}

/** Replace the current save with a validated new game in one storage write. */
export function replaceWithFreshGame(
  storage: SaveStorage,
  state: GameState,
): SaveResult {
  // A fresh game's restore points are just its own month point, the same as
  // what saveGame would produce for the first save of a month.
  const exported = exportGameJson(state, [state])
  if (!exported.ok) return { ok: false, error: exported.error }
  try {
    storage.setItem(SAVE_STORAGE_KEY, exported.json)
  } catch {
    return {
      ok: false,
      error: {
        code: 'STORAGE_WRITE_FAILED',
        message: 'Yeni oyun kaydedilemedi; önceki kayıt korunuyor.',
      },
    }
  }
  return { ok: true, restorePoints: [state] }
}

/**
 * Create a player-downloadable JSON backup. Invalid restore points are
 * rejected instead of being silently written into the backup.
 */
export function exportGameJson(
  state: GameState,
  restorePoints: readonly GameState[] = [],
): ExportResult {
  const checked = validateGameState(state)
  if (!checked.ok) {
    return {
      ok: false,
      error: {
        code: 'INVALID_STATE',
        message: `Geçersiz oyun durumu: ${checked.reason}`,
      },
    }
  }

  const validPoints: GameState[] = []
  for (const point of restorePoints) {
    const result = validateGameState(point)
    if (!result.ok) {
      return {
        ok: false,
        error: {
          code: 'INVALID_STATE',
          message: `Geçersiz kurtarma noktası: ${result.reason}`,
        },
      }
    }
    validPoints.push(result.state)
  }

  const payload: SavePayload = {
    version: SAVE_VERSION,
    current: checked.state,
    restorePoints: normalizeRestorePoints(
      validPoints,
      checked.state.month,
    ).slice(0, MAX_RESTORE_POINTS),
  }
  return { ok: true, json: JSON.stringify(payload) }
}

/**
 * Import a player-selected JSON backup. Treated as untrusted input and
 * parsed with the same validation/recovery rules as local storage.
 */
export function importGameJson(json: string): LoadResult {
  if (typeof json !== 'string' || json.length === 0) {
    return loadFailure(
      'INVALID_JSON',
      'İçe aktarılacak JSON boş veya geçersiz.',
    )
  }
  return parseSavePayload(json)
}
