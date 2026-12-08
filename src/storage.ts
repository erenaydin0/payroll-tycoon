/**
 * Where the game keeps its save, seen tips and sound switches: the platform storage (localStorage on the web,
 * Capacitor Preferences in the app; see platform/storage.ts). A debug session (see devtools/debug.ts, dev server only)
 * swaps in a memory store so a test scenario never overwrites the real save.
 */
import { storage } from './platform'
import type { SaveStorage } from './save'

// Kept on the window so a hot update of this module (dev server) cannot forget the memory store
// and let a debug game save over the real one.
const kept = globalThis as { __payrollTycoonMemory?: { memory: Map<string, string> | null; tipsOff: boolean } }
const store = (kept.__payrollTycoonMemory ??= { memory: null, tipsOff: false })

export const gameStorage: SaveStorage = {
  getItem: (key) => (store.memory ? store.memory.get(key) ?? null : storage.getItem(key)),
  setItem: (key, value) => { if (store.memory) store.memory.set(key, value); else storage.setItem(key, value) },
}

/** Debug only: keep this session's saves in memory and, if asked, hide the first-run tips. */
export function useMemoryStorage(options: { tips: boolean }): void {
  store.memory = new Map()
  store.tipsOff = !options.tips
}

export const tipsMuted = (): boolean => store.tipsOff
/** True in a debug session: saves stay in memory, so other tabs' changes to the real save do not matter here. */
export const inMemory = (): boolean => store.memory !== null

