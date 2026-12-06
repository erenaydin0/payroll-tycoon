/**
 * Where the game keeps its save and seen tips. Normally the browser's localStorage; a debug session
 * (see debug.ts, dev server only) swaps in a memory store so a test scenario never overwrites the real save.
 */
import type { SaveStorage } from './save'

let memory: Map<string, string> | null = null
let tipsOff = false

export const gameStorage: SaveStorage = {
  getItem: (key) => (memory ? memory.get(key) ?? null : window.localStorage.getItem(key)),
  setItem: (key, value) => { if (memory) memory.set(key, value); else window.localStorage.setItem(key, value) },
}

/** Debug only: keep this session's saves in memory and, if asked, hide the first-run tips. */
export function useMemoryStorage(options: { tips: boolean }): void {
  memory = new Map()
  tipsOff = !options.tips
}

export const tipsMuted = (): boolean => tipsOff
