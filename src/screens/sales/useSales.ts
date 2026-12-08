import { buySales, type BuySalesAction, type SalesRequest } from '../../account/paidSales'
import type { Wallet } from '../../account/wallet'
import { gameReducer, type GameAction, type GameState } from '../../game'
import { useNote } from '../../app/SheetNote'

export type SalesDispatch = (action: GameAction | BuySalesAction) => void

/**
 * Sends the sales actions of a screen and tells the result in the place the player pressed (the app's toast sits behind
 * a sheet). The answer is read from the same pure steps the reducer runs (`buySales`, `gameReducer`), so the note and the
 * game agree. Every screen that uses this imports src/sales/view.ts, which installs the table half of the core first.
 */
export function useSales(state: GameState, wallet: Wallet, dispatch: SalesDispatch) {
  const [note, show] = useNote()
  /** A Kaşe-paid service; true when the game did it. */
  const buy = (request: SalesRequest): boolean => {
    const action: BuySalesAction = { type: 'BUY_SALES', request }
    const out = buySales(state, wallet, action)
    show(out.ok
      ? { kind: 'success', message: `${out.game.feedback?.message ?? 'Tamam.'} (−${out.price} Kaşe, kalan ${out.wallet.balance})` }
      : { kind: 'warning', message: out.message })
    dispatch(action)
    return out.ok
  }
  /**
   * A TL step action: true when the game did it (`done` lists the feedback codes that count, a lost tender is as done as
   * a won one). The note is the core's own line; `quiet` leaves a success to the app's toast (a page, not a sheet) and
   * tells only a refusal here.
   */
  const run = (action: GameAction, { quiet = false, done }: { quiet?: boolean; done?: readonly string[] } = {}): boolean => {
    const next = gameReducer(state, action)
    const feedback = next.feedback
    const ok = !!feedback && (done ? done.includes(feedback.code) : feedback.kind === 'success' || feedback.kind === 'info')
    if (feedback && !(quiet && ok)) show({ kind: ok && feedback.kind !== 'warning' ? 'success' : 'warning', message: feedback.message })
    dispatch(action)
    return ok
  }
  return { note, show, buy, run }
}
