/**
 * The notification settings the screens share: the player's switches and the permission question, kept under their own
 * storage key (not in the game save, so a new game keeps them), plus the last known system permission. A tiny store
 * with subscribe/snapshot so the hook, the settings sheet and the question sheet read one truth.
 *
 * The platform storage throws before boot, so nothing is read until the first use. The system prompt is shown only by
 * `enable()`, which only the player's own tap calls.
 */
import { useSyncExternalStore } from 'react'
import { declined, DEFAULT_SETTINGS, NOTIFICATION_KINDS, parseSettings, serializeSettings, type NotificationKind, type NotificationSettings } from '../game/notificationPrefs'
import { notifications as platformNotifications, storage as platformStorage, type NotificationPermission, type Notifications } from '../platform'

export const NOTIFICATION_STORAGE_KEY = 'payroll-tycoon.notifications'

export interface NotificationSnapshot {
  settings: NotificationSettings
  /** The last answer of the system; 'denied' until the first check (and always on the web). */
  permission: NotificationPermission
}

export interface NotificationStore {
  snapshot(): NotificationSnapshot
  subscribe(listener: () => void): () => void
  /** Asks the system for the current permission (it can change in the phone's settings). */
  refresh(): Promise<void>
  setKind(kind: NotificationKind, on: boolean): void
  /** Master on: shows the system prompt if the answer is still open. Resolves true when notifications are on. */
  enable(): Promise<boolean>
  disable(): void
  /** "Şimdi değil": remembered, asked again at most once, a week later. */
  decline(): void
}

interface Deps {
  storage: { getItem(key: string): string | null; setItem(key: string, value: string): void }
  notifications: Notifications
  now: () => number
}

export function createNotificationStore({ storage, notifications, now }: Deps): NotificationStore {
  let current: NotificationSnapshot | null = null
  const listeners = new Set<() => void>()
  const read = (): NotificationSnapshot => {
    if (current) return current
    let raw: string | null = null
    try { raw = storage.getItem(NOTIFICATION_STORAGE_KEY) } catch { /* storage not ready: defaults */ }
    current = { settings: parseSettings(raw), permission: 'denied' }
    return current
  }
  const update = (change: Partial<NotificationSnapshot>) => {
    current = { ...read(), ...change }
    if (change.settings) {
      try { storage.setItem(NOTIFICATION_STORAGE_KEY, serializeSettings(change.settings)) } catch (error) { console.warn('Notifications: settings not saved', error) }
    }
    for (const listener of [...listeners]) listener()
  }
  const setSettings = (change: Partial<NotificationSettings>) => update({ settings: { ...read().settings, ...change } })
  const checked = async (): Promise<NotificationPermission> => {
    try { return await notifications.permission() } catch { return 'denied' }
  }
  return {
    snapshot: read,
    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    async refresh() {
      const permission = await checked()
      if (permission !== read().permission) update({ permission })
    },
    setKind(kind, on) {
      if (!NOTIFICATION_KINDS.includes(kind)) return
      setSettings({ prefs: { ...read().settings.prefs, [kind]: on } })
    },
    async enable() {
      let permission = await checked()
      if (permission === 'prompt') {
        try { permission = await notifications.request() } catch { permission = 'denied' }
      }
      if (permission !== read().permission) update({ permission })
      if (permission !== 'granted') return false
      setSettings({ prefs: { ...read().settings.prefs, master: true } })
      return true
    },
    disable() {
      setSettings({ prefs: { ...read().settings.prefs, master: false } })
    },
    decline() {
      setSettings({ ask: declined(read().settings.ask, now()) })
    },
  }
}

let shared: NotificationStore | null = null
/** The app's store, bound to the platform facades (created on first use, after boot). */
export function notificationStore(): NotificationStore {
  shared ??= createNotificationStore({ storage: platformStorage, notifications: platformNotifications, now: () => Date.now() })
  return shared
}

export { DEFAULT_SETTINGS }

/** The current settings and permission, re-rendering the caller when either changes. */
export function useNotificationSnapshot(): NotificationSnapshot {
  const store = notificationStore()
  return useSyncExternalStore(store.subscribe, store.snapshot)
}
