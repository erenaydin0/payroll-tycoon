import { createInitialState, gameReducer, type GameAction, type GameState } from '../game'
import { loadGame } from '../save'
import { gameStorage } from '../storage'
import type { DebugBoot } from '../devtools/debug'
import { loadWallet, setLiveWallet, type WalletLoad } from '../account/walletStore'
import { walletReducer, withEveryTheme, type Wallet } from '../account/wallet'
import { themeItemId } from '../account/prices'

export type BootState = { state: GameState; restorePoints: GameState[]; issue: string | null; fresh: boolean; recoveryRequired: boolean }

/** Reads the save once at start-up; a broken or unreadable save leaves recovery to the player. */
export function bootGame(debug: DebugBoot | null): BootState {
  // Debug session (dev server only): the scenario plays in memory, see devtools/debug.ts.
  if (debug) return { state: debug.state, restorePoints: [], issue: debug.label, fresh: true, recoveryRequired: false }
  try {
    const loaded = loadGame(gameStorage)
    if (loaded.ok) {
      const notice = loaded.warnings.map((warning) => warning.message).join(' ')
      return { state: loaded.state, restorePoints: loaded.restorePoints, issue: notice || null, fresh: false, recoveryRequired: false }
    }
    if (loaded.error.code === 'NO_SAVE') {
      return { state: createInitialState(), restorePoints: [], issue: null, fresh: true, recoveryRequired: false }
    }
    return { state: createInitialState(), restorePoints: loaded.restorePoints, issue: loaded.error.message, fresh: false, recoveryRequired: true }
  } catch {
    return { state: createInitialState(), restorePoints: [], issue: 'Yerel kayıt alanına erişilemedi. Bu oturumdaki ilerleme kaydedilemeyebilir.', fresh: false, recoveryRequired: true }
  }
}

/**
 * Reads the Kaşe wallet (its own key, outside the save) and makes it the live wallet theme ownership reads. Called
 * before the saved theme is applied. A debug session reads its in-memory store (devtools/debug.ts swaps it in first), so the
 * real wallet is never touched, and starts with every theme granted so screenshot runs can pick any theme.
 */
export function bootWallet(debug: DebugBoot | null): WalletLoad {
  const loaded = loadWallet(gameStorage)
  if (!debug) return loaded
  const wallet = debugWallet(loaded.wallet, debug)
  setLiveWallet(wallet)
  return { wallet, issue: loaded.issue }
}

/** Tooling only (`&kase=` and `&own=` of a debug session): a chosen balance and a chosen set of owned themes. */
function debugWallet(base: Wallet, debug: Pick<DebugBoot, 'kase' | 'own'>): Wallet {
  let wallet = debug.own === null ? withEveryTheme(base) : base
  for (const id of debug.own ?? []) {
    const granted = walletReducer(wallet, { type: 'GRANT_UNLOCK', itemId: themeItemId(id) })
    if (granted.ok) wallet = granted.wallet
  }
  // Tooling only: a balance without a store purchase (the real path is GRANT_PURCHASE); balance = earned - spent still holds.
  if (debug.kase > 0) wallet = { ...wallet, balance: wallet.balance + debug.kase, earned: wallet.earned + debug.kase }
  return wallet
}

/** What screens may send: the game actions without the Kaşe-paid ones (those go through src/account/accountReducer.ts). */
export type AppAction = GameAction | { type: 'LOAD_STATE'; state: GameState }
export type AppDispatch = (action: AppAction) => void

// Loading a saved/imported state replaces the whole game state in place, so no page reload is needed.
export function appReducer(state: GameState, action: AppAction): GameState {
  return action.type === 'LOAD_STATE' ? action.state : gameReducer(state, action)
}

/** The part of the state worth a save write; feedback, the last tick time and other passing fields do not trigger one. */
export function meaningfulKey(state: GameState): string {
  return JSON.stringify({
    month: state.month,
    phase: state.phase,
    cash: state.cash,
    monthStartingCash: state.monthStartingCash,
    paid: state.invoice.paid,
    documentIssue: state.payroll.documentIssue,
    calculatedNet: state.payroll.calculatedNet,
    approved: state.payroll.approved,
    reports: state.reports,
    profile: state.profile,
    portfolio: state.portfolio,
    payrollNotice: state.payrollNotice,
    restructureNotice: state.restructureNotice,
    orders: state.orders,
    away: state.away,
    vip: state.vip,
    // A tick inside a week only moves `lastTickAt`: no write. A week boundary, a pause or a purchase changes the rest.
    clock: state.clock && { ...state.clock, lastTickAt: 0 },
  })
}

/** How far the office scene's paper stacks have grown. */
export function progressFor(state: GameState): number {
  if (state.portfolio) return state.phase === 'monthReport' ? 1 : 0.1 + ((state.portfolio.week - 1) / 4) * 0.8
  return 0.05
}
