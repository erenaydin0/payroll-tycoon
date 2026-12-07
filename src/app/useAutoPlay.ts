import { useEffect, useRef, useState } from 'react'
import type { TabId } from '../BottomNav'
import type { GameState } from '../game'
import { sfx } from '../sound'
import type { AppDispatch } from './boot'

/**
 * "Ayı çalış": plays the weeks of a month one after another and stops at an event card or when the month closes.
 * Kept apart from the rest of the shell so the real-time clock can replace it in one place.
 */
export function useAutoPlay(state: GameState, dispatch: AppDispatch, tab: TabId) {
  const [playing, setPlaying] = useState(false)
  const payrollNotice = state.payrollNotice

  useEffect(() => {
    if (!playing || payrollNotice) return
    const code = state.feedback?.code
    // OVERTIME_SET / NEXT_MONTH_STARTED cannot occur while playing (both only happen in week 1 before the first WORK_WEEK).
    // The loop also pauses when the player leaves the office tab; "Devam et" resumes it.
    if (tab !== 'office' || state.phase !== 'week' || !state.portfolio || state.portfolio.event || (code !== 'WEEK_DONE' && code !== 'EVENT_RESOLVED')) { setPlaying(false); return }
    const slow = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const keys = window.setTimeout(() => sfx('keys'), slow ? 380 : 60)
    const timer = window.setTimeout(() => dispatch({ type: 'WORK_WEEK' }), slow ? 1100 : 250)
    return () => { window.clearTimeout(keys); window.clearTimeout(timer) }
  }, [playing, state, tab, payrollNotice, dispatch])

  // After an event card is answered mid-month, the month plays on by itself.
  const hadEvent = useRef(false)
  useEffect(() => {
    const has = !!state.portfolio?.event
    if (hadEvent.current && !has && state.phase === 'week' && (state.portfolio?.week ?? 1) > 1) setPlaying(true)
    hadEvent.current = has
  }, [state.portfolio?.event, state.phase, state.portfolio?.week])

  /** Starts (or resumes) the month with the next week. */
  function playMonth() {
    sfx('keys')
    setPlaying(true)
    dispatch({ type: 'WORK_WEEK' })
  }

  return { playing, stop: () => setPlaying(false), playMonth }
}
