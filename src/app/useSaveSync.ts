import { useEffect, useRef, useState } from 'react'
import type { GameState } from '../game'
import { SAVE_STORAGE_KEY, saveGame } from '../save'
import { gameStorage, inMemory } from '../storage'
import { isNative, storage } from '../platform'
import { meaningfulKey, type BootState } from './boot'
import type { Wallet } from '../account/wallet'
import { WALLET_STORAGE_KEY, type WalletLoad } from '../account/walletStore'
import { syncWallet } from './walletSync'

/**
 * Writes the save whenever a meaningful part of the state changes, and the Kaşe wallet whenever it changes (its own
 * key, walletSync.ts). Both stop once another tab or the home-screen app has written the save or the wallet (this
 * copy is then out of date). A wallet load or write problem shows in the same message as a save problem.
 */
export function useSaveSync(boot: BootState, state: GameState, walletBoot: WalletLoad, wallet: Wallet) {
  const [restorePoints, setRestorePoints] = useState(boot.restorePoints)
  const [saveMessage, setSaveMessage] = useState([boot.issue, walletBoot.issue].filter(Boolean).join(' ') || 'Oyun hazır.')
  const [recoveryRequired, setRecoveryRequired] = useState(boot.recoveryRequired)
  const [otherTab, setOtherTab] = useState(false)
  const lastSavedKey = useRef<string | null>(null)
  const staleTab = useRef(false) // another tab or window wrote the save: stop writing over it
  // A wallet that failed to load and could not be kept aside counts as already stored: never written over.
  const savedWallet = useRef<Wallet | null>(walletBoot.wallet)

  // The home-screen app and a browser tab share one save. When another one writes it, this copy is out of date:
  // stop saving (that would wipe the newer months) and offer to reload.
  useEffect(() => {
    if (isNative()) return // the native app has one web view: no other tab can write the save
    const onStorage = (event: StorageEvent) => {
      if ((event.key !== SAVE_STORAGE_KEY && event.key !== WALLET_STORAGE_KEY) || inMemory()) return
      staleTab.current = true
      setOtherTab(true)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // A background write (for example the flush when the app goes to the background) can fail after the save call returned.
  useEffect(() => storage.onWriteError(() => {
    setSaveMessage('Kayıt yapılamadı. İlerlemen bu oturumda devam ediyor.')
  }), [])

  useEffect(() => {
    // A save that failed to load stays untouched until the player loads a backup or explicitly starts over.
    if (staleTab.current || recoveryRequired) return
    const key = meaningfulKey(state)
    if (lastSavedKey.current === null) {
      lastSavedKey.current = key
      if (boot.fresh) {
        const result = saveGame(gameStorage, state)
        if (result.ok) setRestorePoints(result.restorePoints)
        else setSaveMessage(result.error.message)
      }
      return
    }
    if (lastSavedKey.current === key) return
    lastSavedKey.current = key
    try {
      const result = saveGame(gameStorage, state)
      if (result.ok) {
        setRestorePoints(result.restorePoints)
        setSaveMessage('Kaydedildi')
      } else setSaveMessage(result.error.message)
    } catch {
      setSaveMessage('Kayıt yapılamadı. İlerlemen bu oturumda devam ediyor.')
    }
  }, [state, boot.fresh])

  useEffect(() => {
    const result = syncWallet(gameStorage, savedWallet.current, wallet, staleTab.current)
    savedWallet.current = result.saved
    if (result.message) setSaveMessage(result.message)
  }, [wallet])

  /** A load flow has just written this state itself: the save effect must not write it again. */
  const markSaved = (saved: GameState) => { lastSavedKey.current = meaningfulKey(saved) }

  return { restorePoints, setRestorePoints, saveMessage, setSaveMessage, recoveryRequired, setRecoveryRequired, otherTab, markSaved }
}

export type SaveSync = ReturnType<typeof useSaveSync>
