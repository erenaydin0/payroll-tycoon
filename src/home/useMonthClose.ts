import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import type { GameState } from '../game'
import { sfx } from '../sound'
import type { HomeSheet } from './HomeSheets'

/** How long the month-close animation plays. */
const CLOSING_MS = 1800

/**
 * The month close on the office screen. With the clock a month closes and the next starts in one step: the weeks
 * fill up and coins rise for a moment, nothing blocks, and the report stays one tap away ("Son ay raporu").
 * In step mode (scenarios without the clock) the state waits in the month report, which opens by itself after the
 * same animation, or at once after a reload.
 */
export function useMonthClose(active: boolean, state: GameState, setSheet: Dispatch<SetStateAction<HomeSheet>>) {
  const [closing, setClosing] = useState(false)
  const [animateReport, setAnimateReport] = useState(false)
  const lastPhase = useRef(state.phase)
  const lastMonth = useRef(state.month)
  useEffect(() => {
    const from = lastPhase.current
    const fromMonth = lastMonth.current
    lastPhase.current = state.phase
    lastMonth.current = state.month
    if (!active) { setClosing(false); setSheet((current) => (current === 'report' ? null : current)); return }
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const coins = () => [0, 1, 2, 3].map((i) => window.setTimeout(() => sfx('coin'), 200 + i * 300))
    if (state.phase === 'week') {
      // The clock closed a month while the office was on screen: a short celebration, no sheet.
      if (state.month <= fromMonth || from !== 'week' || still || !state.portfolio?.history.length) return
      setAnimateReport(true)
      setClosing(true)
      const ticks = coins()
      const done = window.setTimeout(() => setClosing(false), CLOSING_MS)
      return () => { ticks.forEach((t) => window.clearTimeout(t)); window.clearTimeout(done) }
    }
    if (state.phase !== 'monthReport') { setClosing(false); return }
    if (from !== 'week' || still) { setAnimateReport(false); setSheet('report'); return }
    setAnimateReport(true)
    setClosing(true)
    const ticks = coins()
    const open = window.setTimeout(() => { setClosing(false); setSheet('report') }, CLOSING_MS)
    return () => { ticks.forEach((t) => window.clearTimeout(t)); window.clearTimeout(open) }
  }, [active, state.phase, state.month, state.portfolio?.history.length, setSheet])

  return { closing, animateReport }
}
