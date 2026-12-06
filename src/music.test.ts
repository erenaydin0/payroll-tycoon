import { describe, expect, it } from 'vitest'
import { CHORDS, LOOP_STEPS, MELODY, STEPS_PER_BAR, layersFor } from './music'

describe('music', () => {
  it('the melody fills the whole loop, one entry per eighth', () => {
    expect(MELODY).toHaveLength(LOOP_STEPS)
    expect(LOOP_STEPS).toBe(CHORDS.length * STEPS_PER_BAR)
  })

  it('melody notes stay in C major, so they never clash with the chords', () => {
    const scale = new Set([0, 2, 4, 5, 7, 9, 11])
    for (const n of [...MELODY, ...CHORDS.flat()]) if (n !== null) expect(scale.has(n % 12)).toBe(true)
  })

  it('a bigger office brings a fuller band, the garage keeps just the chords', () => {
    expect(layersFor(1)).toEqual(['pad'])
    expect(layersFor(2)).toEqual(['pad', 'bass'])
    expect(layersFor(3)).toEqual(['pad', 'bass', 'melody'])
    expect(layersFor(4)).toEqual(['pad', 'bass', 'melody', 'hat'])
    expect(layersFor(5)).toEqual(layersFor(4))
  })
})
