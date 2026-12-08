/**
 * Test notifications for the dev server and VITE_STORE_MODE=test builds, switched on with `?notifications=test` in the
 * address (index.ts; production never loads this). The permission starts as 'prompt', asking grants it, and what is
 * scheduled is kept in memory where a browser script can read it (`window.__platformTest.pendingNotifications()`).
 * The real rules (replace by id, past times dropped, nothing without permission) still come from notifications.ts.
 */
import type { NotificationPermission, Notifications, ScheduledNotification } from './notifications'
import { createLocalNotifications } from './localNotifications'

export interface TestNotifications {
  notifications: Notifications
  pending(): ScheduledNotification[]
}

export function createTestNotifications(now: () => number = Date.now): TestNotifications {
  let permission: NotificationPermission = 'prompt'
  const pending = new Map<number, ScheduledNotification>()
  const notifications = createLocalNotifications({
    checkPermission: async () => permission,
    requestPermission: async () => { permission = 'granted'; return permission },
    schedule: async (items) => { for (const item of items) pending.set(item.id, item) },
    cancel: async (ids) => { for (const id of ids) pending.delete(id) },
    pendingIds: async () => [...pending.keys()],
  }, now)
  return { notifications, pending: () => [...pending.values()].sort((a, b) => a.at - b.at) }
}
