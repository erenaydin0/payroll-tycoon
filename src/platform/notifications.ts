/**
 * Local notifications (reminders the player opted into). Native: @capacitor/local-notifications. Web: nothing; the
 * game must not depend on web notifications, so the web provider reports 'denied' and ignores every call.
 *
 * The rules live in localNotifications.ts, not in the plugin adapter: scheduling replaces by id, times that already passed are dropped,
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
