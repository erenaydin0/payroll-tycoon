/**
 * Background music, synthesized like the sound effects (no audio files): a calm four-bar office loop.
 * The office grows the band: the garage has soft chords, then come bass, a melody and a light hi-hat.
 * Its own on/off switch in the profile, stored on this device. It waits for the first tap (iOS rule)
 * and pauses while the app is in the background.
 */
import { lifecycle, storage } from './platform'
import { audio, unlockAudioOnInteraction } from './sound'

const KEY = 'payroll-tycoon-music-v1'
export const MUSIC_VOLUME = 0.32
export const BPM = 84
export const STEPS_PER_BAR = 8 // eighth notes
const STEP = 60 / BPM / 2
const LOOKAHEAD = 0.35 // seconds scheduled ahead
const TIMER_MS = 120

/** Fmaj7 – Em7 – Dm7 – Cmaj7, one bar each (MIDI note numbers). */
export const CHORDS: readonly (readonly number[])[] = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]]
const BASS: readonly number[] = [41, 40, 38, 36]
/** One note (or rest) per eighth over the four bars. */
export const MELODY: readonly (number | null)[] = [
  72, null, 69, null, 67, null, 69, null,
  67, null, 64, null, null, null, 62, 64,
  65, null, 69, null, 72, null, 69, 67,
  64, null, null, null, 60, null, null, null,
]
export const LOOP_STEPS = CHORDS.length * STEPS_PER_BAR

export type Layer = 'pad' | 'bass' | 'melody' | 'hat'
/** Which instruments play in each office: a bigger office, a fuller band. */
export function layersFor(level: number): Layer[] {
  return (['pad', 'bass', 'melody', 'hat'] as const).slice(0, Math.max(1, Math.min(4, level)))
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

export function musicOn(): boolean {
  try { return storage.getItem(KEY) !== 'off' } catch { return true }
}

let master: GainNode | null = null
let noise: AudioBuffer | null = null
let timer: number | null = null
let step = 0
let nextAt = 0
let layers: Layer[] = layersFor(1)
let wanted = false // the game screen asked for music (set by startMusic)
let backgrounded = typeof document !== 'undefined' && document.hidden

function bus(c: AudioContext): GainNode {
  if (master) return master
  const filter = c.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 2400
  master = c.createGain()
  master.gain.value = 0
  master.connect(filter).connect(c.destination)
  return master
}

function tone(c: AudioContext, f: number, at: number, len: number, type: OscillatorType, vol: number, attack: number) {
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = type
  osc.frequency.value = f
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(vol, at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + len)
  osc.connect(gain).connect(bus(c))
  osc.start(at)
  osc.stop(at + len + 0.05)
}

function hat(c: AudioContext, at: number) {
  if (!noise) {
    noise = c.createBuffer(1, Math.floor(c.sampleRate * 0.05), c.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1
  }
  const src = c.createBufferSource()
  const filter = c.createBiquadFilter()
  const gain = c.createGain()
  src.buffer = noise
  filter.type = 'highpass'
  filter.frequency.value = 7000
  gain.gain.setValueAtTime(0.05, at)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.04)
  src.connect(filter).connect(gain).connect(bus(c))
  src.start(at)
}

function playStep(c: AudioContext, s: number, at: number) {
  const bar = Math.floor(s / STEPS_PER_BAR)
  const beat = s % STEPS_PER_BAR
  const barLen = STEP * STEPS_PER_BAR
  if (layers.includes('pad') && beat === 0) for (const n of CHORDS[bar]) tone(c, hz(n), at, barLen * 1.05, 'triangle', 0.035, 0.35)
  if (layers.includes('bass') && (beat === 0 || beat === 4 || beat === 7)) tone(c, hz(BASS[bar]), at, STEP * (beat === 7 ? 0.9 : 2.6), 'sine', beat === 7 ? 0.09 : 0.14, 0.02)
  const note = MELODY[s]
  if (layers.includes('melody') && note !== null) tone(c, hz(note), at, STEP * 1.8, 'triangle', 0.05, 0.015)
  if (layers.includes('hat') && beat % 2 === 1) hat(c, at)
}

function tick() {
  const c = audio()
  if (!c || c.state !== 'running') return
  if (nextAt < c.currentTime) nextAt = c.currentTime + 0.05
  while (nextAt < c.currentTime + LOOKAHEAD) {
    playStep(c, step, nextAt)
    step = (step + 1) % LOOP_STEPS
    nextAt += STEP
  }
}

function play() {
  if (timer !== null || !wanted || !musicOn() || backgrounded) return
  const c = audio()
  if (!c || c.state !== 'running') return
  const gain = bus(c).gain
  gain.cancelScheduledValues(c.currentTime)
  gain.setValueAtTime(gain.value, c.currentTime)
  gain.linearRampToValueAtTime(MUSIC_VOLUME, c.currentTime + 1.5)
  step = 0
  nextAt = c.currentTime + 0.1
  tick()
  timer = window.setInterval(tick, TIMER_MS)
}

function pause() {
  if (timer === null) return
  window.clearInterval(timer)
  timer = null
  const c = audio()
  if (c && master) {
    master.gain.cancelScheduledValues(c.currentTime)
    master.gain.setValueAtTime(master.gain.value, c.currentTime)
    master.gain.linearRampToValueAtTime(0, c.currentTime + 0.3)
  }
}

lifecycle.onPause(() => { backgrounded = true; pause() })
lifecycle.onResume(() => { backgrounded = false; play() })

let listening = false
/** Call from the game screen: music starts on the first tap (or now, if audio is already unlocked). */
export function startMusic() {
  wanted = true
  play()
  if (listening) return
  listening = true
  unlockAudioOnInteraction(play)
}

export function setMusicLevel(level: number) {
  layers = layersFor(level)
}

export function setMusicOn(on: boolean) {
  try { storage.setItem(KEY, on ? 'on' : 'off') } catch { /* storage unavailable: keep default */ }
  if (on) play()
  else pause()
}
