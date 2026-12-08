import { describe, expect, it, vi } from 'vitest'
import { capacitorNotificationPort } from './native'
import { deniedNotifications, type NotificationPermission } from './notifications'
import { createLocalNotifications, type NotificationPort } from './localNotifications'

const NOW = 1_000_000

function fakePort(permission: NotificationPermission = 'granted') {
  const pending = new Map<number, { id: number; title: string; body: string; at: number }>()
  const calls: string[] = []
  let state = permission
  const port: NotificationPort = {
    checkPermission: async () => state,
    requestPermission: async () => { calls.push('request'); state = state === 'prompt' ? 'granted' : state; return state },
    schedule: async (items) => { calls.push('schedule'); for (const item of items) pending.set(item.id, item) },
    cancel: async (ids) => { calls.push('cancel'); for (const id of ids) pending.delete(id) },
    pendingIds: async () => [...pending.keys()],
  }
  return { port, pending, calls }
}

const item = (id: number, at: number, title = `t${id}`) => ({ id, title, body: `b${id}`, at })

describe('local notification rules', () => {
  it('schedules future items', async () => {
    const { port, pending } = fakePort()
    await createLocalNotifications(port, () => NOW).schedule([item(1, NOW + 1000), item(2, NOW + 2000)])
    expect([...pending.keys()]).toEqual([1, 2])
  })

  it('replaces an earlier notification with the same id', async () => {
    const { port, pending } = fakePort()
    const notifications = createLocalNotifications(port, () => NOW)
    await notifications.schedule([item(1, NOW + 1000, 'old')])
    await notifications.schedule([item(1, NOW + 5000, 'new')])
    expect(pending.size).toBe(1)
    expect(pending.get(1)).toMatchObject({ title: 'new', at: NOW + 5000 })
  })

  it('keeps the last of two items with the same id in one call', async () => {
    const { port, pending } = fakePort()
    await createLocalNotifications(port, () => NOW).schedule([item(1, NOW + 1000, 'first'), item(1, NOW + 2000, 'second')])
    expect(pending.get(1)?.title).toBe('second')
  })

  it('drops times that have passed, including exactly now', async () => {
    const { port, pending, calls } = fakePort()
    await createLocalNotifications(port, () => NOW).schedule([item(1, NOW - 1), item(2, NOW), item(3, NOW + 1)])
    expect([...pending.keys()]).toEqual([3])
    const none = fakePort()
    await createLocalNotifications(none.port, () => NOW).schedule([item(1, NOW - 5)])
    expect(none.calls).toEqual([])
    expect(calls).toContain('schedule')
  })

  it.each(['denied', 'prompt'] as const)('schedules nothing and does not prompt when permission is %s', async (permission) => {
    const { port, pending, calls } = fakePort(permission)
    await expect(createLocalNotifications(port, () => NOW).schedule([item(1, NOW + 1000)])).resolves.toBeUndefined()
    expect(pending.size).toBe(0)
    expect(calls).toEqual([])
  })

  it('cancels by id and cancels everything pending', async () => {
    const { port, pending } = fakePort()
    const notifications = createLocalNotifications(port, () => NOW)
    await notifications.schedule([item(1, NOW + 1), item(2, NOW + 2), item(3, NOW + 3)])
    await notifications.cancel([2])
    expect([...pending.keys()]).toEqual([1, 3])
    await notifications.cancelAll()
    expect(pending.size).toBe(0)
  })

  it('reports permission and requests only when asked', async () => {
    const { port, calls } = fakePort('prompt')
    const notifications = createLocalNotifications(port, () => NOW)
    await expect(notifications.permission()).resolves.toBe('prompt')
    expect(calls).toEqual([])
    await expect(notifications.request()).resolves.toBe('granted')
    await expect(fakePort('denied').port.requestPermission()).resolves.toBe('denied')
  })

  it('never lets a plugin failure reach the game', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const port: NotificationPort = {
      checkPermission: async () => 'granted',
      requestPermission: async () => { throw new Error('boom') },
      schedule: async () => { throw new Error('boom') },
      cancel: async () => { throw new Error('boom') },
      pendingIds: async () => { throw new Error('boom') },
    }
    const notifications = createLocalNotifications(port, () => NOW)
    await expect(notifications.schedule([item(1, NOW + 1)])).resolves.toBeUndefined()
    await expect(notifications.cancel([1])).resolves.toBeUndefined()
    await expect(notifications.cancelAll()).resolves.toBeUndefined()
    await expect(notifications.request()).resolves.toBe('denied')
    warn.mockRestore()
  })

  it('web provider reports denied and does nothing', async () => {
    await expect(deniedNotifications.permission()).resolves.toBe('denied')
    await expect(deniedNotifications.request()).resolves.toBe('denied')
    await expect(deniedNotifications.schedule([item(1, NOW + 1)])).resolves.toBeUndefined()
  })
})

describe('Capacitor notification port', () => {
  it('maps the plugin calls and permission names', async () => {
    const plugin = {
      checkPermissions: vi.fn(async () => ({ display: 'prompt-with-rationale' as const })),
      requestPermissions: vi.fn(async () => ({ display: 'granted' as const })),
      schedule: vi.fn(async () => ({ notifications: [] })),
      cancel: vi.fn(async () => {}),
      getPending: vi.fn(async () => ({ notifications: [{ id: 4, title: '', body: '' }, { id: 9, title: '', body: '' }] })),
    }
    const port = capacitorNotificationPort(plugin)
    await expect(port.checkPermission()).resolves.toBe('prompt')
    await expect(port.requestPermission()).resolves.toBe('granted')
    await port.schedule([item(7, NOW + 5)])
    expect(plugin.schedule).toHaveBeenCalledWith({
      notifications: [{ id: 7, title: 't7', body: 'b7', schedule: { at: new Date(NOW + 5) }, isExactNotification: false }],
    })
    await port.cancel([4, 9])
    expect(plugin.cancel).toHaveBeenCalledWith({ notifications: [{ id: 4 }, { id: 9 }] })
    await expect(port.pendingIds()).resolves.toEqual([4, 9])
  })
})
