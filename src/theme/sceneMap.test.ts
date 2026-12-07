import { describe, expect, it } from 'vitest'
import { sceneRemap } from './sceneMap'
import { THEMES } from './themes'
import { isThemeUnlocked, ownedThemeIds } from './ownership'

const INK: [number, number, number] = [26, 40, 56]
// Colours that really occur in the room, furniture and decor art (teal wall, wood, paper, coral, plant green, cream).
const ART: [number, number, number][] = [[94, 159, 168], [201, 149, 104], [243, 238, 229], [229, 155, 116], [127, 162, 74], [72, 106, 135], [217, 166, 113], [134, 189, 196]]

describe('scene palette mapping', () => {
  for (const theme of THEMES.filter((t) => t.scene)) {
    const remap = sceneRemap(theme.scene!)

    it(`${theme.name}: the same colour always gives the same colour, and ink is untouched`, () => {
      for (const colour of ART) expect(remap(...colour)).toEqual(remap(...colour))
      expect(remap(...INK)).toEqual(INK)
    })

    it(`${theme.name}: stays a pixel-art palette (no more colours out than in, valid bytes)`, () => {
      const out = ART.map((colour) => remap(...colour))
      expect(new Set(out.map((c) => c.join(','))).size).toBeLessThanOrEqual(ART.length)
      for (const colour of out) for (const channel of colour) expect(Number.isInteger(channel) && channel >= 0 && channel <= 255).toBe(true)
    })

    it(`${theme.name}: actually recolours the room`, () => {
      expect(remap(...ART[0])).not.toEqual(ART[0])
    })
  }

  it('explicit colours win over the tone', () => {
    const remap = sceneRemap({ tone: { to: 0, keep: 0, sat: 1 }, colours: { '#5e9fa8': '#010203' } })
    expect(remap(94, 159, 168)).toEqual([1, 2, 3])
  })
})

describe('theme ownership', () => {
  it('the default theme is always unlocked; others need to be owned', () => {
    expect(isThemeUnlocked('varsayilan', [])).toBe(true)
    expect(isThemeUnlocked('gece', [])).toBe(false)
    expect(isThemeUnlocked('gece', ['gece'])).toBe(true)
  })

  it('a fresh account owns only the default theme', () => {
    const owned = ownedThemeIds()
    for (const theme of THEMES) expect(isThemeUnlocked(theme.id, owned)).toBe(theme.id === 'varsayilan')
  })
})
