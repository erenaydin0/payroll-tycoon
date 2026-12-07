import { useEffect, useRef } from 'react'
import type { GameState } from '../game'
import { lifecycle } from '../platform'
import type { AppDispatch } from './boot'

/** The device's minutes east of UTC at `at`: the account layer counts ad days and ceremony weeks in local time. */
export const deviceUtcOffset = (at: number): number => -new Date(at).getTimezoneOffset()

const stamp = (at: number) => ({ now: at, utcOffset: deviceUtcOffset(at) })

/** How often the visible app looks at the clock. A TICK is sent only when a week boundary is due. */
const CHECK_MS = 1000

/**
 * The game's time source: the device clock, or a sped-up one for a debug session (`&speed=N`). Monotonic within the
 * session: the core ignores an earlier `now` anyway.
 */
export function clockSource(speed: number | null): () => number {
  if (!speed || speed === 1) return () => Date.now()
  const anchor = Date.now()
  return () => anchor + Math.round((Date.now() - anchor) * speed)
}

/**
 * Drives the real-time clock from the shell. While the app is visible it sends `TICK` when a week boundary is due
 * (checked once a second); it reports `APP_PAUSE` when the app goes to the background and `APP_RESUME` on start
 * and on return, which also starts the clock for a game that has none yet (a fresh contract or an older save).
 * Nothing runs in the background: the core catches up from the timestamps on return.
 * `enabled` is false for a debug scenario without `&speed`, which stays in step mode for stable screenshots.
 */
export function useClock(state: GameState, dispatch: AppDispatch, now: () => number, enabled: boolean) {
  const latest = useRef(state)
  latest.current = state
  const hasPortfolio = !!state.portfolio
  const hasClock = !!state.clock

  // Start (or resume) the clock as soon as there is a portfolio: on mount and right after the contract is signed.
  useEffect(() => {
    if (enabled && hasPortfolio && !hasClock) dispatch({ type: 'APP_RESUME', ...stamp(now()) })
  }, [enabled, hasPortfolio, hasClock, dispatch, now])

  useEffect(() => {
    if (!enabled) return
    let timer: number | undefined
    const check = () => {
      const clock = latest.current.clock
      if (!clock) return
      const at = now()
      // Past the closing time one TICK records it (the office shows as closed); after that nothing is due until a return.
      const boundary = clock.weekStartedAt + clock.weekMs
      if ((at >= boundary && boundary <= clock.closesAt) || (at > clock.closesAt && clock.lastTickAt <= clock.closesAt)) dispatch({ type: 'TICK', now: at, utcOffset: deviceUtcOffset(at) })
    }
    const start = () => {
      if (timer !== undefined) return
      check()
      timer = window.setInterval(check, CHECK_MS)
    }
    const stop = () => {
      if (timer !== undefined) window.clearInterval(timer)
      timer = undefined
    }
    if (latest.current.clock) dispatch({ type: 'APP_RESUME', ...stamp(now()) })
    if (typeof document === 'undefined' || !document.hidden) start()
    const offPause = lifecycle.onPause(() => {
      stop()
      if (latest.current.clock) dispatch({ type: 'APP_PAUSE', now: now() })
    })
    const offResume = lifecycle.onResume(() => {
      if (latest.current.clock) dispatch({ type: 'APP_RESUME', ...stamp(now()) })
      start()
    })
    return () => { stop(); offPause(); offResume() }
  }, [enabled, dispatch, now])
}
