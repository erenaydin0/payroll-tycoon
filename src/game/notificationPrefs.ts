/**
 * What the player switched on for local notifications, and the state of the one question that asks for permission.
 * Pure data and rules; the storage and the system prompt live elsewhere (src/app/notificationStore.ts).
 */
import { hasExactKeys, isInt, isPlainObject } from '../guards'
import { DAY_MS, FIRST_MONTH, OPENING_MONTHS_MS } from './clock'

export const NOTIFICATION_KINDS = ['closing', 'summary', 'trouble', 'milestone'] as const
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number]

/** The master switch and one switch per kind. The master starts off: nothing is scheduled until the player says yes. */
export type NotificationPrefs = { master: boolean } & Record<NotificationKind, boolean>

export const DEFAULT_PREFS: NotificationPrefs = { master: false, closing: true, summary: true, trouble: true, milestone: true }

/** The permission question: how often the player said "not now" and when. */
export interface AskState {
  declines: number
  lastDeclinedAt: number | null
}

export const NO_ASK: AskState = { declines: 0, lastDeclinedAt: null }

/** "Şimdi değil" is final after the second time: the question comes back once, a week later. */
export const ASK_AGAIN_AFTER_MS = 7 * DAY_MS
export const MAX_DECLINES = 2

/** The question is first asked once the three short garage months are closed. */
export const ASK_AFTER_MONTH = FIRST_MONTH + OPENING_MONTHS_MS.length

export interface NotificationSettings {
  prefs: NotificationPrefs
  ask: AskState
}

export const DEFAULT_SETTINGS: NotificationSettings = { prefs: DEFAULT_PREFS, ask: NO_ASK }

export const anyKindOn = (prefs: NotificationPrefs): boolean => NOTIFICATION_KINDS.some((kind) => prefs[kind])

/** True when the permission question may be shown now (the system permission is checked by the caller). */
export function mayAsk(ask: AskState, now: number): boolean {
  if (ask.declines === 0) return true
  return ask.declines < MAX_DECLINES && ask.lastDeclinedAt !== null && now - ask.lastDeclinedAt >= ASK_AGAIN_AFTER_MS
}

export function declined(ask: AskState, now: number): AskState {
  return { declines: Math.min(MAX_DECLINES, ask.declines + 1), lastDeclinedAt: now }
}

export const STORAGE_VERSION = 1

export function serializeSettings(settings: NotificationSettings): string {
  return JSON.stringify({ v: STORAGE_VERSION, ...settings })
}

/** Reads what was stored; anything unreadable or foreign falls back to the defaults (never throws). */
export function parseSettings(raw: string | null): NotificationSettings {
  if (!raw) return DEFAULT_SETTINGS
  try {
    const value: unknown = JSON.parse(raw)
    if (!isPlainObject(value) || value.v !== STORAGE_VERSION) return DEFAULT_SETTINGS
    const { prefs, ask } = value
    if (!isPlainObject(prefs) || !hasExactKeys(prefs, ['master', ...NOTIFICATION_KINDS])) return DEFAULT_SETTINGS
    if (![prefs.master, ...NOTIFICATION_KINDS.map((kind) => prefs[kind])].every((flag) => typeof flag === 'boolean')) return DEFAULT_SETTINGS
    if (!isPlainObject(ask) || !hasExactKeys(ask, ['declines', 'lastDeclinedAt'])) return DEFAULT_SETTINGS
    if (!isInt(ask.declines) || ask.declines < 0 || ask.declines > MAX_DECLINES) return DEFAULT_SETTINGS
    if (ask.lastDeclinedAt !== null && !isInt(ask.lastDeclinedAt)) return DEFAULT_SETTINGS
    return { prefs: prefs as unknown as NotificationPrefs, ask: ask as unknown as AskState }
  } catch {
    return DEFAULT_SETTINGS
  }
}
