/**
 * Schedules the planned notifications when the app goes to the background and cancels them all when it comes back.
 * Plans once per pause, never per tick; needs the system permission, the master switch and one kind; a failure of the
 * planner or of the plugin is logged and never reaches the game.
 */
import type { GameState } from '../game'
import { anyKindOn, type NotificationPrefs } from '../game/notificationPrefs'
import { planNotifications, type UtcOffset } from '../game/notificationPlan'
import type { Lifecycle, Notifications } from '../platform'

export interface SchedulerDeps {
  lifecycle: Lifecycle
  notifications: Notifications
  getState: () => GameState
  getPrefs: () => NotificationPrefs
  now: () => number
  utcOffset: UtcOffset
}

/** Minutes east of UTC of the device at `at` (daylight saving included). */
export const deviceUtcOffset: UtcOffset = (at) => -new Date(at).getTimezoneOffset()

/** Starts listening; returns the function that stops. Anything still scheduled from a previous run is cancelled now. */
export function attachNotificationScheduler({ lifecycle, notifications, getState, getPrefs, now, utcOffset }: SchedulerDeps): () => void {
  // Each pause or resume starts a new round; an answer that arrives after a later round began is dropped.
  let round = 0
  const cancelAll = () => { notifications.cancelAll().catch((error) => console.warn('Notifications: cancel failed', error)) }
  const onPause = async () => {
    const mine = ++round
    try {
      const prefs = getPrefs()
      if (!prefs.master || !anyKindOn(prefs)) return
      if (await notifications.permission() !== 'granted' || mine !== round) return
      const plan = planNotifications(getState(), now(), prefs, utcOffset)
      if (mine !== round) return
      await notifications.cancelAll()
      if (mine === round && plan.length > 0) await notifications.schedule(plan)
    } catch (error) {
      console.warn('Notifications: planning failed', error)
    }
  }
  const onResume = () => { round += 1; cancelAll() }
  cancelAll()
  const offPause = lifecycle.onPause(() => { void onPause() })
  const offResume = lifecycle.onResume(onResume)
  return () => { round += 1; offPause(); offResume() }
}
