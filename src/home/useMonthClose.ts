import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import type { GameState } from '../game'
import { sfx } from '../sound'
import type { HomeSheet } from './HomeSheets'

/** How long the month-close animation plays before the report opens. */
const CLOSING_MS = 1800

/**
 * The month report opens by itself once, when a month closes. Right after the last week it first plays a short
 * close animation (weeks fill up, coins rise from the office); after a reload it opens at once.
 */
export function useMonthClose(active: boolean, state: GameState, setSheet: Dispatch<SetStateAction<HomeSheet>>) {
  const [closing, setClosing] = useState(false)
  const [animateReport, setAnimateReport] = useState(false)
  const lastPhase = useRef(state.phase)
  useEffect(() => {
    const from = lastPhase.current
    lastPhase.current = state.phase
    if (!active) { setClosing(false); setSheet(null); return }
    if (state.phase !== 'monthReport') { setClosing(false); setSheet((current) => (current === 'report' ? null : current)); return }
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (from !== 'week' || still) { setAnimateReport(false); setSheet('report'); return }
    setAnimateReport(true)
    setClosing(true)
    const ticks = [0, 1, 2, 3].map((i) => window.setTimeout(() => sfx('coin'), 200 + i * 300))
    const open = window.setTimeout(() => { setClosing(false); setSheet('report') }, CLOSING_MS)
    return () => { ticks.forEach((t) => window.clearTimeout(t)); window.clearTimeout(open) }
  }, [active, state.phase, state.month, setSheet])

  return { closing, animateReport }
}
