import { useEffect, useRef, useState } from 'react'
import type { GameState } from '../game'
import { sfx } from '../sound'

export const FEEDBACK_VISIBLE_MS = 3800

/** Turns each new piece of reducer feedback into a short toast (and its sound). */
export function useToast(state: GameState) {
  const [toast, setToast] = useState<GameState['feedback']>(null)
  const lastFeedback = useRef(state.feedback)
  const payrollNotice = state.payrollNotice

  // Payroll changes own the screen until acknowledged. Their feedback stays out of the toast on acknowledgement, too.
  useEffect(() => {
    if (state.feedback === lastFeedback.current) { setToast(null); return }
    lastFeedback.current = state.feedback
    // The weeks of a month play out on the home screen; their short results are not toasts.
    if (state.feedback?.code === 'WEEK_DONE') { sfx('stamp'); setToast(null); return }
    if (!state.feedback) { setToast(null); return }
    setToast(payrollNotice ? null : state.feedback)
    if (state.feedback.code !== 'MONTH_CLOSED') sfx(state.feedback.kind === 'error' ? 'bad' : state.feedback.kind === 'success' ? 'coin' : 'tap')
    if (payrollNotice) return
    const timer = window.setTimeout(() => setToast(null), FEEDBACK_VISIBLE_MS)
    return () => window.clearTimeout(timer)
  }, [state.feedback, payrollNotice])

  return [toast, setToast] as const
}
