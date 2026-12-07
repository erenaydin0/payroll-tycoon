import { useEffect, useRef, useState } from 'react'
import type { GameState } from '../game'
import { sfx } from '../sound'
import type { FeedItem } from './feed'
import type { AccountNotice } from '../account/accountReducer'

export const FEED_TOAST_CODE = 'FEED'
export const FEEDBACK_VISIBLE_MS = 3800

type Toast = GameState['feedback']

/** Feedback that is not worth a toast: a week's result, and the standing orders' own echo (the switch shows it). */
const SILENT = new Set(['WEEK_DONE', 'ORDERS_SET'])

/**
 * Turns each new piece of reducer feedback, and each new feed item the clock produced, into a short toast (and its
 * sound). A month close the player watched has its own card (CloseBanner), so it is not toasted twice.
 */
export function useToast(state: GameState, announce: FeedItem | null, notice: AccountNotice | null = null) {
  const [toast, setToast] = useState<Toast>(null)
  const lastFeedback = useRef(state.feedback)
  const lastAnnounce = useRef(announce)

  useEffect(() => {
    if (state.feedback === lastFeedback.current) return
    lastFeedback.current = state.feedback
    // What the office decided while the player was away is told by the return summary, not by the last message of it.
    if (state.away) { setToast(null); return }
    if (!state.feedback || SILENT.has(state.feedback.code)) { if (state.feedback?.code === 'WEEK_DONE') sfx('stamp'); setToast(null); return }
    setToast(state.feedback)
    if (state.feedback.code !== 'MONTH_CLOSED') sfx(state.feedback.kind === 'error' ? 'bad' : state.feedback.kind === 'success' ? 'coin' : 'tap')
    const timer = window.setTimeout(() => setToast(null), FEEDBACK_VISIBLE_MS)
    return () => window.clearTimeout(timer)
  }, [state.feedback])

  // A feed item beats the plain feedback of the same step: it says what time did.
  useEffect(() => {
    if (announce === lastAnnounce.current) return
    lastAnnounce.current = announce
    if (!announce || announce.kind === 'close') return
    setToast({ kind: announce.tone === 'warning' ? 'warning' : announce.tone === 'success' ? 'success' : 'info', code: FEED_TOAST_CODE, message: announce.text })
    sfx(announce.tone === 'warning' ? 'bad' : 'tap')
    const timer = window.setTimeout(() => setToast(null), FEEDBACK_VISIBLE_MS)
    return () => window.clearTimeout(timer)
  }, [announce])

  // The account's own word (Kaşe paid or earned, a refusal) replaces the game's message of the same step.
  const lastNotice = useRef(notice)
  useEffect(() => {
    if (notice === lastNotice.current) return
    lastNotice.current = notice
    if (!notice) return
    setToast(notice)
    sfx(notice.kind === 'warning' ? 'bad' : notice.kind === 'success' ? 'coin' : 'tap')
    const timer = window.setTimeout(() => setToast(null), FEEDBACK_VISIBLE_MS)
    return () => window.clearTimeout(timer)
  }, [notice])

  return [toast, setToast] as const
}
