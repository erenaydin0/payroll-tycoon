import { useEffect, useRef, useState } from 'react'
import type { GameState } from '../game'
import { SAVE_STORAGE_KEY, saveGame } from '../save'
import { gameStorage, inMemory } from '../storage'
import { isNative, storage } from '../platform'
import { meaningfulKey, type BootState } from './boot'

/**
 * Writes the save whenever a meaningful part of the state changes, and stops writing once another tab or the
 * home-screen app has written the same save (this copy is then out of date).
 */
export function useSaveSync(boot: BootState, state: GameState) {
  const [restorePoints, setRestorePoints] = useState(boot.restorePoints)
  const [saveMessage, setSaveMessage] = useState(boot.issue ?? 'Oyun hazır.')
  const [recoveryRequired, setRecoveryRequired] = useState(boot.recoveryRequired)
  const [otherTab, setOtherTab] = useState(false)
  const lastSavedKey = useRef<string | null>(null)
  const staleTab = useRef(false) // another tab or window wrote the save: stop writing over it

  // The home-screen app and a browser tab share one save. When another one writes it, this copy is out of date:
  // stop saving (that would wipe the newer months) and offer to reload.
  useEffect(() => {
    if (isNative()) return // the native app has one web view: no other tab can write the save
    const onStorage = (event: StorageEvent) => {
      if (event.key !== SAVE_STORAGE_KEY || inMemory()) return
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

  /** A load flow has just written this state itself: the save effect must not write it again. */
  const markSaved = (saved: GameState) => { lastSavedKey.current = meaningfulKey(saved) }

  return { restorePoints, setRestorePoints, saveMessage, setSaveMessage, recoveryRequired, setRecoveryRequired, otherTab, markSaved }
}

export type SaveSync = ReturnType<typeof useSaveSync>
