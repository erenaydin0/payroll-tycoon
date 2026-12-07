import { useState } from 'react'
import { createInitialState, type GameState } from '../game'
import { SAVE_STORAGE_KEY, exportGameJson, importGameJson, replaceWithFreshGame, saveGame, type SaveStorage } from '../save'
import { gameStorage } from '../storage'
import { BackupTooLargeError, files } from '../platform'
import type { AppDispatch } from './boot'
import type { SaveSync } from './useSaveSync'

export type PendingImport = { raw: string; state: GameState; restorePoints: GameState[]; warnings: string[] }
/** A full save with 12 restore points is about 300 KB; anything far larger is not a backup of this game. */
const MAX_BACKUP_BYTES = 5_000_000

type Options = {
  state: GameState
  dispatch: AppDispatch
  save: SaveSync
  /** Resets the screen around a state that replaced the game; `fresh` is a brand-new game. */
  onLoaded: (loaded: GameState, fresh: boolean) => void
}

/** Backup download and upload, month-start restore and starting over: every flow that replaces the whole game. */
export function useSaveFlows({ state, dispatch, save, onLoaded }: Options) {
  const [importMessage, setImportMessage] = useState('')
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null)
  const { restorePoints, setRestorePoints, setSaveMessage, setRecoveryRequired, markSaved } = save

  function startFreshGame() {
    try {
      const fresh = createInitialState()
      const saved = replaceWithFreshGame(gameStorage, fresh)
      if (!saved.ok) { setSaveMessage(saved.error.message); setImportMessage(saved.error.message); return }
      setRestorePoints(saved.restorePoints)
      setRecoveryRequired(false)
      setImportMessage('')
      setSaveMessage('Yeni oyun başlatıldı.')
      markSaved(fresh)
      onLoaded(fresh, true)
      dispatch({ type: 'LOAD_STATE', state: fresh })
    } catch {
      const message = 'Eski kayıt korunuyor. Yerel kayıt alanı değiştirilemedi.'
      setSaveMessage(message)
      setImportMessage(message)
    }
  }

  async function downloadBackup() {
    const result = exportGameJson(state, restorePoints)
    if (!result.ok) { setSaveMessage(result.error.message); return }
    try {
      const saved = await files.saveBackup(`payroll-tycoon-ay-${state.month}.json`, result.json)
      if (saved === 'cancelled') return
      setSaveMessage(saved === 'shared' ? 'Yedek paylaşıma hazırlandı.' : 'Yedek indirildi.')
    } catch {
      setSaveMessage('Yedek dosyası oluşturulamadı. İlerlemen bu oturumda devam ediyor.')
    }
  }

  /** Opens the file picker and loads the chosen backup; closing the picker changes nothing. */
  async function pickBackupFile() {
    let text: string | null
    try {
      text = await files.pickBackup(MAX_BACKUP_BYTES)
    } catch (error) {
      setImportMessage(error instanceof BackupTooLargeError
        ? 'Bu dosya bir oyun yedeği olamayacak kadar büyük; mevcut kayıt korundu.'
        : 'Yedek dosyası okunamadı. Mevcut kayıt korundu; dosyayı kontrol et.')
      return
    }
    if (text !== null) readBackup(text)
  }

  function readBackup(text: string) {
    try {
      const result = importGameJson(text)
      if (!result.ok) { setImportMessage(result.error.message); return }
      // Build the imported save entirely in memory. The existing bytes remain
      // untouched until all states validate and the final payload is ready.
      let stagedRaw: string | null = null
      const stagedStorage: SaveStorage = {
        getItem: () => stagedRaw,
        setItem: (_key, value) => { stagedRaw = value },
      }
      const statesToSave = [...result.restorePoints].reverse().concat(result.state)
      let savedRestorePoints: GameState[] = []
      for (const importedState of statesToSave) {
        const saved = saveGame(stagedStorage, importedState)
        if (!saved.ok) {
          setImportMessage(saved.error.message)
          return
        }
        savedRestorePoints = saved.restorePoints
      }
      if (stagedRaw === null) {
        setImportMessage('Yedek kaydı hazırlanamadı; mevcut kayıt korunuyor.')
        return
      }
      // Nothing is replaced until the player confirms (see applyImport).
      setPendingImport({ raw: stagedRaw, state: result.state, restorePoints: savedRestorePoints, warnings: result.warnings.map((warning) => warning.message) })
    } catch {
      setImportMessage('Yedek yüklenemedi. Mevcut kayıt korundu; dosyayı ve depolama alanını kontrol et.')
    }
  }

  function applyImport(pending: PendingImport) {
    setPendingImport(null)
    try {
      const { raw: stagedRaw, restorePoints: savedRestorePoints } = pending
      const result = { state: pending.state, warnings: pending.warnings.map((message) => ({ message })) }
      // Device storage replaces one key atomically; a failed set leaves the old
      // value in place.
      gameStorage.setItem(SAVE_STORAGE_KEY, stagedRaw)
      setRestorePoints(savedRestorePoints)
      setImportMessage(result.warnings.map((warning) => warning.message).join(' ') || 'Yedek doğrulandı ve yüklendi.')
      setSaveMessage('Yedek yüklendi ve kaydedildi.')
      setRecoveryRequired(false)
      markSaved(result.state)
      onLoaded(result.state, false)
      dispatch({ type: 'LOAD_STATE', state: result.state })
    } catch {
      setImportMessage('Yedek yüklenemedi. Mevcut kayıt korundu; dosyayı ve depolama alanını kontrol et.')
    }
  }

  function restore(stateToRestore: GameState) {
    const result = saveGame(gameStorage, stateToRestore)
    if (!result.ok) { setSaveMessage(result.error.message); return }
    setRestorePoints(result.restorePoints)
    setSaveMessage(`${stateToRestore.month}. ayın başına dönüldü.`)
    setRecoveryRequired(false)
    markSaved(stateToRestore)
    onLoaded(stateToRestore, false)
    dispatch({ type: 'LOAD_STATE', state: stateToRestore })
  }

  /** Restores the month start at `index` of the restore list. */
  const restoreAt = (index: number) => { const selected = restorePoints[index]; if (selected) restore(selected) }

  return { importMessage, pendingImport, setPendingImport, pickBackupFile, startFreshGame, downloadBackup, applyImport, restoreAt }
}

export type SaveFlows = ReturnType<typeof useSaveFlows>
