/**
 * Persistence probe for the native app, built only with VITE_NATIVE_PROBE=1 (see docs/dev/MOBIL.md, "Paketleme").
 * Simulator tools cannot tap, so this stands in for "play a little": on a device with no save it stores a game the
 * screenshot bot played for a few months, through the real storage path (gameStorage -> platform storage ->
 * Capacitor Preferences). Every boot counts itself and logs one line, so a relaunch shows whether the save came
 * back from the device instead of being seeded again.
 */
import { scenario } from '../tools/screens/scenario'
import { storage } from './platform'
import { loadGame, saveGame, SAVE_STORAGE_KEY } from './save'
import { gameStorage } from './storage'

const BOOTS_KEY = 'payroll-tycoon.probe-boots'
const PROBE_MONTHS = 3

export async function runNativeProbe(): Promise<void> {
  const boots = Number(storage.getItem(BOOTS_KEY) ?? '0') + 1
  storage.setItem(BOOTS_KEY, String(boots))
  const seeded = gameStorage.getItem(SAVE_STORAGE_KEY) === null
  if (seeded) {
    const result = saveGame(gameStorage, scenario(PROBE_MONTHS))
    if (!result.ok) console.error('[probe] seeding failed', result.error.message)
  }
  await storage.flush()
  const loaded = loadGame(gameStorage)
  const month = loaded.ok ? loaded.state.month : `error ${loaded.error.code}`
  console.log(`[probe] boot=${boots} seeded=${seeded} month=${month}`)
}
