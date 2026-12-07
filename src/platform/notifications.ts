/**
 * Local notifications (reminders the player opted into). Native: @capacitor/local-notifications. Web: nothing; the
 * game must not depend on web notifications, so the web provider reports 'denied' and ignores every call.
 *
 * The rules live here, not in the plugin adapter: scheduling replaces by id, times that already passed are dropped,
 * and nothing is scheduled (or even prompted for) without permission. Nothing here shows the system prompt by
 * itself; only request() does, so the game decides when to ask.
 */
export type NotificationPermission = 'granted' | 'denied' | 'prompt'

export interface ScheduledNotification {
  /** Stable id chosen by the game; scheduling the same id again replaces the earlier notification. */
  id: number
  title: string
  body: string
  /** When to show it, epoch milliseconds. */
  at: number
}

export interface Notifications {
  permission(): Promise<NotificationPermission>
  /** Shows the system prompt if the answer is still open. Never resolves with 'prompt'. */
  request(): Promise<'granted' | 'denied'>
  schedule(items: ScheduledNotification[]): Promise<void>
  cancel(ids: number[]): Promise<void>
  cancelAll(): Promise<void>
}

/** The web provider and the fallback before boot: reports 'denied' and does nothing. */
export const deniedNotifications: Notifications = {
  permission: () => Promise.resolve('denied'),
  request: () => Promise.resolve('denied'),
  schedule: () => Promise.resolve(),
  cancel: () => Promise.resolve(),
  cancelAll: () => Promise.resolve(),
}

/** The few calls the rules need from a notification plugin; native.ts maps the Capacitor plugin onto it. */
export interface NotificationPort {
  checkPermission(): Promise<NotificationPermission>
  requestPermission(): Promise<NotificationPermission>
  schedule(items: ScheduledNotification[]): Promise<void>
  cancel(ids: number[]): Promise<void>
  pendingIds(): Promise<number[]>
}

export function createLocalNotifications(port: NotificationPort, now: () => number = Date.now): Notifications {
  // A reminder is a nicety: a plugin failure is logged and never reaches the game.
  const quietly = async (what: string, run: () => Promise<void>): Promise<void> => {
    try { await run() } catch (error) { console.warn(`Notifications: ${what} failed`, error) }
  }
  const permission = async (): Promise<NotificationPermission> => {
    try { return await port.checkPermission() } catch { return 'denied' }
  }
  return {
    permission,
    async request() {
      try { return (await port.requestPermission()) === 'granted' ? 'granted' : 'denied' } catch { return 'denied' }
    },
    async schedule(items) {
      if (await permission() !== 'granted') return
      const current = now()
      // The same id twice in one call: the last one wins, like a second call would.
      const byId = new Map<number, ScheduledNotification>()
      for (const item of items) if (item.at > current) byId.set(item.id, item)
      if (byId.size === 0) return
      await quietly('schedule', async () => {
        const due = [...byId.values()]
        // Cancelling first makes "replace by id" hold on every platform, not only where the OS does it.
        await port.cancel(due.map((item) => item.id))
        await port.schedule(due)
      })
    },
    cancel: (ids) => (ids.length === 0 ? Promise.resolve() : quietly('cancel', () => port.cancel(ids))),
    cancelAll: () => quietly('cancelAll', async () => {
      const ids = await port.pendingIds()
      if (ids.length > 0) await port.cancel(ids)
    }),
  }
}
