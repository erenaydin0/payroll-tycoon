import { useCallback, useMemo, useRef, useState } from 'react'
import type { AccountDispatch } from '../account/accountReducer'
import type { AdPlacementId } from '../account/placements'
import type { Wallet } from '../account/wallet'
import type { GameState } from '../game'
import type { AdOutcome } from './adFlow'
import { adWatcher } from './storeApp'
import type { Note } from './SheetNote'

/**
 * `watch(placement)` for the screens that draw an ad button: the one entry point `watchAd` (adFlow.ts), kept for the
 * life of the screen so a second press while an ad plays is refused by the flow itself. `watching` disables the buttons.
 */
export function useAdWatcher(dispatch: AccountDispatch, game: GameState, wallet: Wallet, now: () => number) {
  const account = useRef({ game, wallet })
  account.current = { game, wallet }
  const watcher = useMemo(() => adWatcher(dispatch, () => account.current, now), [dispatch, now])
  const [watching, setWatching] = useState(false)
  const watch = useCallback(async (placement: AdPlacementId): Promise<AdOutcome> => {
    setWatching(true)
    try { return await watcher(placement) } finally { setWatching(false) }
  }, [watcher])
  return { watch, watching }
}

/** What to tell the player after an ad button: the failure's own message; a reward says `done`. */
export function adNote(outcome: AdOutcome, done: string): Note {
  if (outcome.status === 'rewarded') return { kind: 'success', message: done }
  return { kind: outcome.status === 'dismissed' || outcome.status === 'busy' ? 'info' : 'warning', message: outcome.message }
}
