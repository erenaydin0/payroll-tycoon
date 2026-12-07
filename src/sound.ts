/**
 * Short synthesized sound effects (no audio files) and phone vibration (platform haptics).
 * One on/off switch in the profile, stored on this device. iOS only lets a page play sound after a tap,
 * so the audio context is created during a user interaction.
 */
import { haptics, lifecycle, storage, type HapticKind } from './platform'

export type Sfx = 'keys' | 'stamp' | 'tick' | 'cash' | 'goal' | 'bad' | 'event' | 'coin' | 'tap'

const KEY = 'payroll-tycoon-sound-v1'
let ctx: AudioContext | null = null

export function soundOn(): boolean {
  try { return storage.getItem(KEY) !== 'off' } catch { return true }
}

export function setSoundOn(on: boolean) {
  try { storage.setItem(KEY, on ? 'on' : 'off') } catch { /* storage unavailable: keep default */ }
  if (on) sfx('tap')
}

/** The shared audio context; music.ts plays through it too. */
export function audio(): AudioContext | null {
  return ctx
}

const readyCallbacks = new Set<() => void>()
let unlockListening = false

/** Start or resume shared audio during a trusted interaction, including after an interruption. Every caller's onReady runs when audio is ready. */
export function unlockAudioOnInteraction(onReady: () => void) {
  readyCallbacks.add(onReady)
  if (ctx?.state === 'running') onReady()
  if (unlockListening) return
  unlockListening = true
  const unlock = (event: Event) => {
    if (!event.isTrusted) return
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      try { ctx = new Ctor() } catch { return }
      const ready = () => { if (ctx?.state === 'running') for (const callback of readyCallbacks) callback() }
      ctx.addEventListener('statechange', ready)
      ready()
      // Back from the background (or a call): try to resume at once; a later tap still recovers it if iOS refuses.
      lifecycle.onResume(() => { if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => {}) })
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
  }
  // Touch gains user activation on release. Keep listening so a later tap can recover audio.
  for (const type of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(type, unlock, true)
}

type Note = { f: number; at: number; len: number; type?: OscillatorType; vol?: number }

const SOUNDS: Record<Sfx, { notes: Note[]; buzz?: HapticKind }> = {
  keys: { notes: [420, 560, 470, 610].map((f, index) => ({ f, at: index * 0.046, len: 0.025, type: 'triangle', vol: 0.03 })) },
  stamp: { notes: [{ f: 165, at: 0, len: 0.055, type: 'triangle', vol: 0.065 }, { f: 280, at: 0.012, len: 0.022, type: 'square', vol: 0.02 }] },
  tick: { notes: [{ f: 1568, at: 0, len: 0.04, type: 'square', vol: 0.05 }] },
  tap: { notes: [{ f: 880, at: 0, len: 0.05, type: 'triangle', vol: 0.1 }] },
  coin: { notes: [{ f: 988, at: 0, len: 0.06, type: 'square', vol: 0.07 }, { f: 1319, at: 0.06, len: 0.12, type: 'square', vol: 0.07 }], buzz: 'tap' },
  cash: {
    notes: [
      { f: 1319, at: 0, len: 0.07, type: 'square', vol: 0.07 },
      { f: 1760, at: 0.07, len: 0.07, type: 'square', vol: 0.07 },
      { f: 2093, at: 0.14, len: 0.25, type: 'triangle', vol: 0.1 },
    ],
    buzz: 'success',
  },
  goal: {
    notes: [
      { f: 523, at: 0, len: 0.1, type: 'triangle', vol: 0.12 },
      { f: 659, at: 0.1, len: 0.1, type: 'triangle', vol: 0.12 },
      { f: 784, at: 0.2, len: 0.1, type: 'triangle', vol: 0.12 },
      { f: 1047, at: 0.3, len: 0.3, type: 'triangle', vol: 0.12 },
    ],
    buzz: 'success',
  },
  bad: { notes: [{ f: 330, at: 0, len: 0.14, type: 'sawtooth', vol: 0.06 }, { f: 220, at: 0.14, len: 0.28, type: 'sawtooth', vol: 0.06 }], buzz: 'warning' },
  event: { notes: [{ f: 784, at: 0, len: 0.09, type: 'sine', vol: 0.14 }, { f: 1175, at: 0.1, len: 0.18, type: 'sine', vol: 0.14 }], buzz: 'tap' },
}

export function sfx(kind: Sfx) {
  if (!soundOn()) return
  const spec = SOUNDS[kind]
  if (spec.buzz) haptics[spec.buzz]()
  const c = audio()
  if (!c || c.state !== 'running') return
  const now = c.currentTime + 0.01
  for (const n of spec.notes) {
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.type = n.type ?? 'square'
    osc.frequency.value = n.f
    const vol = n.vol ?? 0.08
    gain.gain.setValueAtTime(0, now + n.at)
    gain.gain.linearRampToValueAtTime(vol, now + n.at + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + n.at + n.len)
    osc.connect(gain).connect(c.destination)
    osc.start(now + n.at)
    osc.stop(now + n.at + n.len + 0.02)
  }
}
