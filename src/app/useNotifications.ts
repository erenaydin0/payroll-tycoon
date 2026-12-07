import { useCallback, useEffect, useRef, useState } from 'react'
import type { GameState } from '../game'
import { officeClosed } from '../game/clock'
import { ASK_AFTER_MONTH, mayAsk } from '../game/notificationPrefs'
import { lifecycle, notifications } from '../platform'
import { notificationStore, useNotificationSnapshot } from './notificationStore'
import { attachNotificationScheduler, deviceUtcOffset } from './notificationScheduler'

/**
 * Local notifications for the app: plans and schedules them when the app goes to the background, cancels them on return
 * (notificationScheduler.ts), and tells the office when the one quiet question may be shown ("Ofis kapanmadan haber
 * vereyim mi?", after the third month closed, only where the system can still be asked). Nothing opens by itself:
 * `ask` is a chip on the scene; `askOpen` is true only after the player tapped it.
 */
export function useNotifications(state: GameState, now: () => number): { ask: boolean; askOpen: boolean; openAsk: () => void; closeAsk: () => void } {
  const store = notificationStore()
  const { settings, permission } = useNotificationSnapshot()
  const latest = useRef(state)
  latest.current = state
  const prefs = useRef(settings.prefs)
  prefs.current = settings.prefs
  const [askOpen, setAskOpen] = useState(false)

  useEffect(() => {
    void store.refresh()
    const stop = attachNotificationScheduler({ lifecycle, notifications, getState: () => latest.current, getPrefs: () => prefs.current, now, utcOffset: deviceUtcOffset })
    // The permission can be changed in the phone's settings while the app is in the background.
    const offResume = lifecycle.onResume(() => { void store.refresh() })
    return () => { stop(); offResume() }
  }, [store, now])

  const clock = state.clock
  const ask = permission === 'prompt' && !settings.prefs.master && !!state.portfolio && state.month >= ASK_AFTER_MONTH &&
    !!clock && !officeClosed(clock) && mayAsk(settings.ask, now())
  const openAsk = useCallback(() => setAskOpen(true), [])
  const closeAsk = useCallback(() => setAskOpen(false), [])
  return { ask, askOpen, openAsk, closeAsk }
}
