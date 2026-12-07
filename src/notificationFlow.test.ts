/**
 * The wiring around the planner: the scheduler (pause schedules, resume cancels), the stored switches and the one
 * permission question, all against a fake Notifications provider and the lifecycle hub.
 */
import { describe, expect, it } from 'vitest'
import { createInitialState, gameReducer, type GameState } from './game'
import { startClock } from './game/clockActions'
import { DAY_MS, MINUTE_MS, OPENING_MONTHS_MS } from './game/clock'
import { ASK_AGAIN_AFTER_MS, DEFAULT_PREFS, DEFAULT_SETTINGS, mayAsk, NO_ASK, declined, parseSettings, serializeSettings, type NotificationPrefs } from './game/notificationPrefs'
import { createPortfolio } from './portfolio'
import { attachNotificationScheduler } from './app/notificationScheduler'
import { createNotificationStore, NOTIFICATION_STORAGE_KEY } from './app/notificationStore'
import { createLifecycle } from './platform/lifecycle'
import type { NotificationPermission, Notifications, ScheduledNotification } from './platform/notifications'

const T0 = Date.UTC(2026, 0, 5, 9, 0, 0)
const NOW = T0 + OPENING_MONTHS_MS.reduce((a, b) => a + b, 0)

function player(): GameState {
  const signed = gameReducer(createInitialState(), { type: 'ACCEPT_CLIENT' })
  return gameReducer(startClock({ ...signed, portfolio: createPortfolio(7, signed.month, signed.cash) }, T0), { type: 'TICK', now: NOW })
}

function fakeNotifications(initial: NotificationPermission) {
  let permission = initial
  const pending = new Map<number, ScheduledNotification>()
  const calls: string[] = []
  const provider: Notifications = {
    permission: async () => permission,
    request: async () => { calls.push('request'); permission = permission === 'prompt' ? 'granted' : permission; return permission === 'granted' ? 'granted' : 'denied' },
    schedule: async (items) => { calls.push('schedule'); for (const item of items) pending.set(item.id, item) },
    cancel: async (ids) => { for (const id of ids) pending.delete(id) },
    cancelAll: async () => { calls.push('cancelAll'); pending.clear() },
  }
  return { provider, pending, calls }
}

const flush = () => new Promise<void>((done) => setTimeout(done, 0))

function setup(permission: NotificationPermission, prefs: NotificationPrefs, state = player()) {
  const hub = createLifecycle()
  const fake = fakeNotifications(permission)
  const stop = attachNotificationScheduler({ lifecycle: hub, notifications: fake.provider, getState: () => state, getPrefs: () => prefs, now: () => NOW, utcOffset: () => 0 })
  return { hub, ...fake, stop }
}

describe('notification scheduler', () => {
  it('schedules on pause with permission and the master switch on, and cancels everything on return', async () => {
    const { hub, pending } = setup('granted', { ...DEFAULT_PREFS, master: true })
    hub.pause()
    await flush()
    expect(pending.size).toBeGreaterThan(0)
    expect(pending.size).toBeLessThanOrEqual(3)
    hub.resume()
    await flush()
    expect(pending.size).toBe(0)
  })

  it('a second pause replaces instead of stacking', async () => {
    const { hub, pending } = setup('granted', { ...DEFAULT_PREFS, master: true })
    hub.pause(); await flush()
    const first = [...pending.keys()].sort()
    hub.resume(); hub.pause(); await flush()
    expect([...pending.keys()].sort()).toEqual(first)
  })

  it('schedules nothing without the system permission', async () => {
    for (const permission of ['denied', 'prompt'] as const) {
      const { hub, pending, calls } = setup(permission, { ...DEFAULT_PREFS, master: true })
      hub.pause()
      await flush()
      expect(pending.size).toBe(0)
      expect(calls).not.toContain('schedule')
      expect(calls).not.toContain('request')
    }
  })

  it('schedules nothing with the master switch off or every kind off', async () => {
    for (const prefs of [DEFAULT_PREFS, { master: true, closing: false, summary: false, trouble: false, milestone: false }]) {
      const { hub, calls } = setup('granted', prefs)
      hub.pause()
      await flush()
      expect(calls).not.toContain('schedule')
    }
  })

  it('a quick return before the permission answer arrives cancels instead of scheduling late', async () => {
    const { hub, pending } = setup('granted', { ...DEFAULT_PREFS, master: true })
    hub.pause()
    hub.resume()
    await flush()
    expect(pending.size).toBe(0)
  })

  it('a failing plugin never throws into the game', async () => {
    const hub = createLifecycle()
    const boom: Notifications = {
      permission: async () => 'granted', request: async () => 'granted',
      schedule: async () => { throw new Error('plugin') }, cancel: async () => { throw new Error('plugin') }, cancelAll: async () => { throw new Error('plugin') },
    }
    attachNotificationScheduler({ lifecycle: hub, notifications: boom, getState: () => player(), getPrefs: () => ({ ...DEFAULT_PREFS, master: true }), now: () => NOW, utcOffset: () => 0 })
    hub.pause(); hub.resume()
    await flush()
  })

  it('cancels what an earlier run left behind at start, and stops listening when detached', async () => {
    const { hub, pending, calls, stop } = setup('granted', { ...DEFAULT_PREFS, master: true })
    expect(calls).toContain('cancelAll')
    stop()
    hub.pause()
    await flush()
    expect(pending.size).toBe(0)
  })
})

describe('stored switches and the permission question', () => {
  const memory = () => {
    const data = new Map<string, string>()
    return { data, storage: { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value) } } }
  }

  it('defaults: master off, all four kinds on; a damaged value falls back to the defaults', () => {
    expect(DEFAULT_SETTINGS.prefs).toEqual({ master: false, closing: true, summary: true, trouble: true, milestone: true })
    for (const raw of [null, '', 'nope', '{}', '{"v":2}', serializeSettings(DEFAULT_SETTINGS).replace('true', '1')]) expect(parseSettings(raw)).toEqual(DEFAULT_SETTINGS)
    const custom = { prefs: { ...DEFAULT_PREFS, master: true, trouble: false }, ask: declined(NO_ASK, 5) }
    expect(parseSettings(serializeSettings(custom))).toEqual(custom)
  })

  it('"Şimdi değil" is asked again once, 7 real days later, then never', () => {
    expect(mayAsk(NO_ASK, NOW)).toBe(true)
    const first = declined(NO_ASK, NOW)
    expect(mayAsk(first, NOW + ASK_AGAIN_AFTER_MS - 1)).toBe(false)
    expect(mayAsk(first, NOW + ASK_AGAIN_AFTER_MS)).toBe(true)
    const second = declined(first, NOW + 8 * DAY_MS)
    expect(mayAsk(second, NOW + 365 * DAY_MS)).toBe(false)
    expect(declined(second, NOW + 400 * DAY_MS).declines).toBe(2)
  })

  it('enable() shows the system prompt only on the player’s call and turns the master on when granted', async () => {
    const { storage, data } = memory()
    const fake = fakeNotifications('prompt')
    const store = createNotificationStore({ storage, notifications: fake.provider, now: () => NOW })
    await store.refresh()
    expect(store.snapshot().permission).toBe('prompt')
    expect(fake.calls).not.toContain('request')
    expect(await store.enable()).toBe(true)
    expect(store.snapshot().settings.prefs.master).toBe(true)
    expect(store.snapshot().permission).toBe('granted')
    expect(JSON.parse(data.get(NOTIFICATION_STORAGE_KEY)!).prefs.master).toBe(true)
    store.setKind('milestone', false)
    expect(parseSettings(data.get(NOTIFICATION_STORAGE_KEY)!).prefs).toMatchObject({ master: true, milestone: false, closing: true })
    store.disable()
    expect(store.snapshot().settings.prefs.master).toBe(false)
  })

  it('a denied permission keeps the master off and does not prompt again', async () => {
    const fake = fakeNotifications('denied')
    const store = createNotificationStore({ storage: memory().storage, notifications: fake.provider, now: () => NOW })
    expect(await store.enable()).toBe(false)
    expect(store.snapshot().settings.prefs.master).toBe(false)
    expect(store.snapshot().permission).toBe('denied')
    expect(fake.calls).not.toContain('request')
  })

  it('decline() is remembered across a restart, and the settings outlive a new game (own key)', async () => {
    const { storage } = memory()
    const fake = fakeNotifications('prompt')
    createNotificationStore({ storage, notifications: fake.provider, now: () => NOW }).decline()
    const again = createNotificationStore({ storage, notifications: fake.provider, now: () => NOW + MINUTE_MS })
    expect(again.snapshot().settings.ask).toEqual({ declines: 1, lastDeclinedAt: NOW })
    expect(NOTIFICATION_STORAGE_KEY).toBe('payroll-tycoon.notifications')
  })

  it('subscribers hear every change', async () => {
    const store = createNotificationStore({ storage: memory().storage, notifications: fakeNotifications('granted').provider, now: () => NOW })
    let heard = 0
    const off = store.subscribe(() => { heard += 1 })
    store.setKind('closing', false)
    await store.refresh()
    off()
    store.setKind('closing', true)
    expect(heard).toBe(2)
  })
})
