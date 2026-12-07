import { useEffect, useState } from 'react'
import { lifecycle } from '../platform'

/**
 * The device time, redrawn once a second while the app is visible and `enabled`. Nothing runs while the app is in the
 * background (page hidden or the native pause event): the timer stops and starts again on return.
 */
export function useNow(now: () => number, enabled = true): number {
  const [at, setAt] = useState(now)
  useEffect(() => {
    if (!enabled) return
    let timer: number | undefined
    const start = () => {
      if (timer !== undefined) return
      setAt(now())
      timer = window.setInterval(() => setAt(now()), 1000)
    }
    const stop = () => {
      if (timer !== undefined) window.clearInterval(timer)
      timer = undefined
    }
    const onVisibility = () => (document.hidden ? stop() : start())
    if (!document.hidden) start()
    document.addEventListener('visibilitychange', onVisibility)
    const offPause = lifecycle.onPause(stop)
    const offResume = lifecycle.onResume(start)
    return () => { stop(); document.removeEventListener('visibilitychange', onVisibility); offPause(); offResume() }
  }, [now, enabled])
  return at
}
