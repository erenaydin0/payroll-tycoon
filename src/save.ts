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

export const SAVE_VERSION = 1 as const
export const SAVE_STORAGE_KEY = 'payroll-tycoon.save'
export const MAX_RESTORE_POINTS = 3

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

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function loadFailure(code: SaveErrorCode, message: string): LoadResult {
  return { ok: false, error: { code, message }, restorePoints: [] }
}

function sortForStableJson(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortForStableJson)
  }
  if (isPlainObject(value)) {
    const sorted: Record<string, unknown> = {}
    for (const key of Object.keys(value).sort()) {
      sorted[key] = sortForStableJson(value[key])
    }
    return sorted
  }
  return value
}

function stateKey(state: GameState): string {
  return JSON.stringify(sortForStableJson(state))
}

function dedupeStates(
  states: readonly GameState[],
  exclude?: GameState,
): GameState[] {
  const seen = new Set<string>()
  if (exclude !== undefined) {
    seen.add(stateKey(exclude))
  }
  const result: GameState[] = []
  for (const state of states) {
    const key = stateKey(state)
    if (seen.has(key)) {
      continue
    }
    seen.add(key)
    result.push(state)
  }
  return result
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

  const uniquePoints = dedupeStates(points)
  if (uniquePoints.length > MAX_RESTORE_POINTS) {
    warnings.push({
      code: 'TRUNCATED_RESTORE_POINTS',
      message: `Yalnızca son ${MAX_RESTORE_POINTS} geçerli kurtarma noktası kullanılabilir.`,
    })
  }
  const cappedPoints = uniquePoints.slice(0, MAX_RESTORE_POINTS)

  const currentResult = validateGameState(parsed.current)
  if (currentResult.ok) {
    return {
      ok: true,
      state: currentResult.state,
      restorePoints: dedupeStates(
        cappedPoints,
        currentResult.state,
      ).slice(0, MAX_RESTORE_POINTS),
      warnings,
      recovered: false,
    }
  }

  if (cappedPoints.length > 0) {
    const recoveredState = cappedPoints[0]
    const remainingPoints = dedupeStates(
      cappedPoints.slice(1),
      recoveredState,
    ).slice(0, MAX_RESTORE_POINTS)
    warnings.unshift({
      code: 'RECOVERED_FROM_HISTORY',
      message: `Geçerli kayıt bozuktu (${currentResult.reason}). En yeni geçerli kurtarma noktası yüklendi.`,
    })
    return {
      ok: true,
      state: recoveredState,
      restorePoints: remainingPoints,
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
  if (raw === null) {
    return loadFailure(
      'NO_SAVE',
      'Bu cihazda kayıt bulunamadı.',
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
  if (raw === null) {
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
 * Atomically replaces one storage payload. The previous valid current state
 * becomes the newest restore point. A failed write leaves the previous value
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

  const candidates: GameState[] =
    existing.kind === 'usable'
      ? [
          ...(existing.current === null ? [] : [existing.current]),
          ...existing.restorePoints,
        ]
      : []
  const history = dedupeStates(candidates, checked.state).slice(
    0,
    MAX_RESTORE_POINTS,
  )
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
  const exported = exportGameJson(state)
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
  return { ok: true, restorePoints: [] }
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
    restorePoints: dedupeStates(validPoints, checked.state).slice(
      0,
      MAX_RESTORE_POINTS,
    ),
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
