import { useEffect } from 'react'
import type { GameState } from '../game'
import type { AppDispatch } from './boot'

/** Dev server only: GAME in the console and a one-line state summary in #debuglog (see devtools/debug.ts). */
export function useDevHooks(state: GameState, dispatch: AppDispatch) {
  useEffect(() => {
    if (!import.meta.env.DEV) return
    let cancelled = false
    void import('../devtools/debug').then(({ debugLine, loadScenario }) => {
      if (cancelled) return
      ;(window as unknown as { GAME: unknown }).GAME = {
        state,
        dispatch,
        scenario: (months: number, stop?: Parameters<typeof loadScenario>[1], seed?: number) => dispatch({ type: 'LOAD_STATE', state: loadScenario(months, stop, seed) }),
      }
      const log = document.getElementById('debuglog')
      if (log) log.textContent = debugLine(state)
    })
    return () => { cancelled = true }
  }, [state, dispatch])
}
