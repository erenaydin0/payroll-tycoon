import { describe, expect, it } from 'vitest'
import { ART_STEMS, artOfUrl, artRect, artUrl } from './artFiles'
import { CANVAS, type ArtLevel } from '../sceneFit'
import { faceGeometry, upscaleGrid } from '../recolor/grid'

const LEVEL_OF: Record<string, ArtLevel> = { S2_: 2, S3_: 3, S4_: 4, S5_: 4, S6_: 4, S7_: 5 }

describe('art files', () => {
  it('keeps one name per file and a folder per resolution', () => {
    expect(artUrl('S4_Desk_Basic', 1)).toMatch(/\/assets\/PT_PIX_S4_Desk_Basic_v001\.png$/)
    expect(artUrl('S4_Desk_Basic', 2)).toMatch(/\/assets\/x2\/PT_PIX_S4_Desk_Basic_v001\.png$/)
    expect(artUrl('S4_Desk_Basic', 3)).toMatch(/\/assets\/x3\/PT_PIX_S4_Desk_Basic_v001\.png$/)
    expect(artUrl('Head_m1', 5)).toMatch(/\/assets\/x5\/PT_PIX_Head_m1_v001\.png$/)
    expect(artUrl('Head_m1', 7)).toMatch(/\/assets\/x7\/PT_PIX_Head_m1_v001\.png$/)
    for (const res of [1, 2, 3, 5, 7] as const) expect(artOfUrl(artUrl('Head_m1', res))).toEqual({ stem: 'Head_m1', res, rect: artRect('Head_m1') })
    expect(artOfUrl('data:image/png;base64,AAAA')).toBeNull()
    expect(artOfUrl(artUrl('No_Such_Layer', 3))).toBeNull()
  })

  it('places every floor layer inside its canvas and every sprite of its own at 0, 0', () => {
    expect(ART_STEMS.length).toBeGreaterThan(300)
    for (const stem of ART_STEMS) {
      const rect = artRect(stem)
      expect(rect.w * rect.h, stem).toBeGreaterThan(0)
      if (stem.startsWith('Bust_') || stem === 'OvertimeCup') {
        expect([rect.x, rect.y], stem).toEqual([0, 0])
        continue
      }
      const canvas = CANVAS[LEVEL_OF[stem.slice(0, 3)] ?? 1]
      expect(rect.x >= 0 && rect.y >= 0 && rect.x + rect.w <= canvas.w && rect.y + rect.h <= canvas.h, stem).toBe(true)
    }
  })
})

describe('upscaleGrid', () => {
  const grid = ['....', '.oo.', '.oxo', '..o.']
  it('rounds diagonals at 2x (EPX) and 3x (Scale3x) without new symbols', () => {
    for (const k of [2, 3]) {
      const out = upscaleGrid(grid, k)
      expect(out).toHaveLength(grid.length * k)
      expect(out.every((row) => row.length === 4 * k)).toBe(true)
      expect(new Set(out.join(''))).toEqual(new Set(grid.join('')))
    }
    // the same cells as tools/pixel/pixlib.py Canvas.upscale gives for these grids (the generator and the game agree)
    expect(upscaleGrid(['.o', 'o.'], 2)).toEqual(['..oo', '.o.o', 'o.o.', 'oo..'])
    expect(upscaleGrid(grid, 3)).toEqual(['............', '............', '............', '.....oo.....', '....ooooo...', '...ooooooo..',
      '...oooxxxooo', '....ooxxxooo', '....ooxxxooo', '.....ooooo..', '......ooo...', '......ooo...'])
    expect(upscaleGrid(['ab', 'cd'], 1)).toEqual(['ab', 'cd'])
  })

  it('fills a triangle of each EPX corner at 5x and 7x, cell for cell like pixlib.py', () => {
    // printed by tools/pixel/pixlib.py Canvas.upscale(k) for the same grids
    expect(upscaleGrid(['.o', 'o.'], 5)).toEqual([
      '.....ooooo', '.....ooooo', '.....ooooo', '....o.oooo', '...oo..ooo', 'ooo..oo...', 'oooo.o....', 'ooooo.....',
      'ooooo.....', 'ooooo.....',
    ])
    expect(upscaleGrid(grid, 5)).toEqual([
      '....................', '....................', '....................', '....................',
      '....................', '.......oooooo.......', '......oooooooo......', '.....oooooooooo.....',
      '.....ooooooooooo....', '.....oooooooooooo...', '.....oooooxxxxxooooo', '.....oooooxxxxxooooo',
      '.....oooooxxxxxooooo', '......ooooxxxxxooooo', '.......oooxxxxxooooo', '........ooooooooo...',
      '.........ooooooo....', '..........ooooo.....', '..........ooooo.....', '..........ooooo.....',
    ])
    expect(upscaleGrid(['.o', 'o.'], 7)).toEqual([
      '.......ooooooo', '.......ooooooo', '.......ooooooo', '.......ooooooo', '......o.oooooo', '.....oo..ooooo',
      '....ooo...oooo', 'oooo...ooo....', 'ooooo..oo.....', 'oooooo.o......', 'ooooooo.......', 'ooooooo.......',
      'ooooooo.......', 'ooooooo.......',
    ])
    expect(upscaleGrid(grid, 7)).toEqual([
      '............................', '............................', '............................',
      '............................', '............................', '............................',
      '............................', '..........oooooooo..........', '.........oooooooooo.........',
      '........oooooooooooo........', '.......oooooooooooooo.......', '.......ooooooooooooooo......',
      '.......oooooooooooooooo.....', '.......ooooooooooooooooo....', '.......oooooooxxxxxxxooooooo',
      '.......oooooooxxxxxxxooooooo', '.......oooooooxxxxxxxooooooo', '.......oooooooxxxxxxxooooooo',
      '........ooooooxxxxxxxooooooo', '.........oooooxxxxxxxooooooo', '..........ooooxxxxxxxooooooo',
      '...........ooooooooooooo....', '............ooooooooooo.....', '.............ooooooooo......',
      '..............ooooooo.......', '..............ooooooo.......', '..............ooooooo.......',
      '..............ooooooo.......',
    ])
    for (const k of [5, 7]) expect(new Set(upscaleGrid(grid, k).join(''))).toEqual(new Set(grid.join('')))
  })

  it('keeps a flat area flat', () => {
    expect(upscaleGrid(['ss', 'ss'], 3)).toEqual(Array(6).fill('ssssss'))
    expect(upscaleGrid(['ss', 'ss'], 7)).toEqual(Array(14).fill('s'.repeat(14)))
  })
})

describe('faceGeometry', () => {
  it('keeps the same brows and mirror at 5x and 7x', () => {
    for (const k of [5, 7]) {
      const g = faceGeometry(k)
      expect(g.left[1] - g.left[0]).toBe(k)
      expect(g.right[1] - g.right[0]).toBe(k)
      expect(g.left[0] + g.right[1]).toBe(16 * k - 1) // mirrored about the face centre
    }
  })

  it('is the original 2x face at 2x and scales the same rule to 3x', () => {
    expect(faceGeometry(2)).toEqual({ browY: 11, left: [10, 12], right: [19, 21] })
    const g = faceGeometry(3)
    expect(g.browY).toBe(15 + 4 - 2)
    expect(g.left[1] - g.left[0]).toBe(g.right[1] - g.right[0]) // symmetric brows
    expect(g.left[0] + g.right[1]).toBe(2 * (3 * 3) + 10 * 3 - 1) // mirrored about the face centre
  })
})
