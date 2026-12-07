/**
 * One step of keeping the stored Kaşe wallet in line with the app's (useSaveSync runs it on every wallet change).
 * Pure apart from the storage it is given, so the rules are tested without React:
 * - the live wallet (theme ownership) always follows the app, even when nothing can be written;
 * - a stale tab (another tab or the home-screen app wrote the save or the wallet) never writes;
 * - an unchanged wallet is not written again;
 * - a refused write keeps the last good copy and returns the message to show (nothing is silently reset).
 */
import type { SaveStorage } from '../save'
import type { Wallet } from '../account/wallet'
import { saveWallet, setLiveWallet } from '../account/walletStore'

export interface WalletSyncResult {
  saved: Wallet | null // the wallet now in storage, as far as this tab knows
  message: string | null // a problem to show, or null
}

export function syncWallet(storage: SaveStorage, saved: Wallet | null, wallet: Wallet, stale: boolean): WalletSyncResult {
  setLiveWallet(wallet)
  if (stale || wallet === saved) return { saved, message: null }
  const result = saveWallet(storage, wallet)
  return result.ok ? { saved: wallet, message: null } : { saved, message: result.message }
}
