import type { BuyPeopleAction } from '../../account/paidPeople'
import { buyPeople } from '../../account/paidPeople'
import type { Wallet } from '../../account/wallet'
import { gameReducer, type GameAction, type GameState } from '../../game'
import type { PeopleRequest } from '../../game/peopleActions'
import { useNote } from '../../app/SheetNote'

export type PeopleDispatch = (action: GameAction | BuyPeopleAction) => void

/**
 * Sends people actions from a sheet and tells the result inside the sheet (the app's toast sits behind a sheet). The
 * answer is read from the same pure steps the reducer runs (`buyPeople`, `gameReducer`), so the note and the game agree.
 */
export function usePeopleBuy(state: GameState, wallet: Wallet, dispatch: PeopleDispatch) {
  const [note, show] = useNote()
  /** A Kaşe-paid action; true when the game did it. */
  const buy = (request: PeopleRequest): boolean => {
    const action: BuyPeopleAction = { type: 'BUY_PEOPLE', request }
    const out = buyPeople(state, wallet, action)
    show(out.ok
      ? { kind: 'success', message: `${out.game.feedback?.message ?? 'Tamam.'}${out.price > 0 ? ` (−${out.price} Kaşe, kalan ${out.wallet.balance})` : ''}` }
      : { kind: 'warning', message: out.message })
    dispatch(action)
    return out.ok
  }
  /** A step action (TL ilan, işe alım): the note is the core's own feedback line. */
  const run = (action: GameAction): boolean => {
    const next = gameReducer(state, action)
    const ok = next.feedback?.kind === 'success' || next.feedback?.kind === 'info'
    if (next.feedback) show({ kind: ok ? 'success' : 'warning', message: next.feedback.message })
    dispatch(action)
    return ok
  }
  return { note, show, buy, run }
}
