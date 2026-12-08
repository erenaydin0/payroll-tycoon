/** The hand-drawn grids of the look parts: hair crowns and strands, beards, the headscarf, the headset and the pencil. */
import { spans } from './grid'

// Hair above the common face, by HAIRSTYLE_LABELS index. Each row is 16 pixels, anchored to the head sprite.
export const HAIR_CROWNS = [
  null,
  ['.....oooooooo...', '...oHHHHhhhho...', '..oHHHhhhhhhho..', '..ohhssssshhho..', '..ohssssssssho..'],
  ['....oo..oo......', '..oohhoohhoo....', '.ohHHhhHHhhho...', '.oohhhhhhhohoo..', '..ohhsssshhhho..'],
  ['.....oooo.......', '....ohhHho......', '.....ohho.......', '....oooooooo....', '...ohHHhhhhho...', '..ohhhhhhhhhho..', '..ohhsssssshho..', '..ohssssssssho..'],
  ['....oooooooo....', '...ohhhHHhhho...', '..ohhHHhhhhhho..', '.ohhhssssshhhho.', '.ohhsssssssshho.'],
  ['....oooooooo....', '...ohHhhHhhHo...', '..ohssssssssho..', '..osssssssssso..', '..osssssssssso..'],
  null, // shoulder length: the 'f' head has it drawn in
  ['....oooooooo....', '...osSSssssso...', '..osSsssssssso..', '..ohssssssssho..', '..ohssssssssho..'],
  ['....oooooooo....', '...ohHHhhhhho...', '..ohhHhhhhhhho..', '..ohhsssssshho..', '..ohssssssssho..'],
] as const

// Strands that hang below the crown: long hair down both sides, a ponytail on the right.
export const HAIR_EXTRAS: Record<number, { dy: number; rows: string[] }> = {
  4: { dy: 5, rows: spans(16, 12, [...Array.from({ length: 11 }, (_, y) => [y, 1, 1, 'o'] as const), ...Array.from({ length: 11 }, (_, y) => [y, 2, 2, 'h'] as const), ...Array.from({ length: 11 }, (_, y) => [y, 13, 13, 'h'] as const), ...Array.from({ length: 11 }, (_, y) => [y, 14, 14, 'o'] as const), [11, 1, 2, 'o'], [11, 13, 14, 'o']]) },
  8: { dy: 2, rows: spans(16, 9, [[0, 14, 14, 'o'], [1, 13, 13, 'r'], [1, 14, 15, 'o'], ...Array.from({ length: 6 }, (_, y) => [y + 2, 14, 14, 'h'] as const), ...Array.from({ length: 6 }, (_, y) => [y + 2, 15, 15, 'o'] as const), [2, 13, 13, 'h'], [8, 14, 15, 'o']]) },
}

// ---------------------------------------------------------------- face: brows, beard, headscarf, head accessories
export const BEARDS: Record<number, { lo: string[]; hi: string[] }> = {
  1: { // moustache
    lo: spans(16, 16, [[8, 6, 9, 'n']]),
    hi: spans(32, 32, [[16, 13, 14, 'n'], [16, 17, 18, 'n'], [17, 12, 19, 'n']]),
  },
  2: { // goatee: moustache joined round the mouth to a small chin beard
    lo: spans(16, 16, [[8, 6, 9, 'n'], [9, 6, 6, 'h'], [9, 9, 9, 'h'], [10, 6, 9, 'h'], [11, 7, 8, 'n']]),
    hi: spans(32, 32, [[17, 13, 18, 'n'], [18, 12, 13, 'n'], [18, 18, 19, 'n'], [19, 12, 14, 'h'], [19, 17, 19, 'h'], [20, 12, 19, 'h'], [21, 13, 18, 'h'], [22, 14, 17, 'n'], [23, 15, 16, 'n']]),
  },
  3: { // stubble, only over skin
    lo: spans(16, 16, [[8, 3, 3, 'x'], [8, 12, 12, 'x'], [8, 6, 9, 'x'], [9, 3, 5, 'x'], [9, 10, 12, 'x'], [10, 3, 12, 'x'], [11, 4, 11, 'x']]),
    hi: spans(32, 32, [[17, 13, 18, 'x'], ...Array.from({ length: 8 }, (_, i) => [16 + i, 6, 25, 'x'] as const)]).map((row, y) => [...row].map((c, x) => (c === 'x' && (x + y) % 2 === 0 && !(y >= 18 && y <= 19 && x >= 13 && x <= 18) && (y >= 18 || x <= 8 || x >= 23 || (y === 17 && x >= 13 && x <= 18)) ? 'x' : '.')).join('')),
  },
  4: { // full beard
    lo: spans(16, 16, [[5, 3, 3, 'h'], [5, 12, 12, 'h'], [6, 3, 3, 'h'], [6, 12, 12, 'h'], [7, 3, 3, 'h'], [7, 12, 12, 'h'], [8, 3, 3, 'h'], [8, 12, 12, 'h'], [8, 6, 9, 'n'], [9, 3, 6, 'h'], [9, 9, 12, 'h'], [10, 3, 12, 'h'], [10, 5, 5, 'H'], [11, 4, 11, 'h'], [12, 4, 4, 'o'], [12, 5, 10, 'n'], [12, 11, 11, 'o'], [13, 5, 10, 'o']]),
    hi: spans(32, 32, [
      ...Array.from({ length: 8 }, (_, i) => [10 + i, 6, 7, 'h'] as const), ...Array.from({ length: 8 }, (_, i) => [10 + i, 24, 25, 'h'] as const),
      [17, 13, 18, 'n'], [17, 6, 8, 'h'], [17, 23, 25, 'h'],
      [18, 6, 13, 'h'], [18, 18, 25, 'h'], [19, 6, 14, 'h'], [19, 17, 25, 'h'],
      [20, 6, 25, 'h'], [21, 6, 25, 'h'], [21, 9, 10, 'H'], [22, 7, 24, 'h'], [22, 20, 21, 'H'], [23, 7, 24, 'h'],
      [24, 8, 23, 'h'], [25, 9, 22, 'n'], [26, 9, 9, 'o'], [26, 10, 21, 'n'], [26, 22, 22, 'o'], [27, 10, 21, 'o'],
    ]),
  },
}

// A headscarf over the bare head: crown, both sides (ears hidden) and a drape under the chin over the shoulders.
export const SCARF = [
  '....oooooooo....',
  '..ooFFffffffoo..',
  '.oFFffffffffffgo',
  'oFfffffffffffffo',
  'oFff........ffgo',
  'oFg..........gfo',
  'oFg..........gfo',
  'oFg..........gfo',
  'oFg..........gfo',
  'oFg..........gfo',
  'oFg..........gfo',
  'oFfg........gffo',
  'oFffggggggggfffo',
  'oFFfffffffffffgo',
  '.oFfffffffffffo.',
  '..offffffffffo..',
  '...offffffffo...',
  '....oooooooo....',
]

export const HEADSET = [
  '...oooooooooo...',
  '..o..........o..',
  '.o............o.',
  '.o............o.',
  '.o............o.',
  'oKo..........oKo',
  'oKL..........LKo',
  'oKL..........LKo',
  'oKo..........oKo',
  '.oKKK...........',
  '....oL..........',
]
export const PENCIL = spans(16, 8, [[0, 14, 14, 'r'], [1, 14, 14, 'Y'], [2, 14, 14, 'Y'], [3, 14, 14, 'Y'], [4, 14, 14, 'y'], [5, 14, 14, 'o'], [1, 15, 15, 'o'], [2, 15, 15, 'o'], [3, 15, 15, 'o'], [4, 15, 15, 'o']])
