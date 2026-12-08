/**
 * The recolouring is pixel-exact: real art files are decoded here (8-bit RGBA PNGs from the generator), recoloured for a
 * range of looks and every palette theme, and the bytes hashed. The pinned hash was taken before recolor.tsx was split
 * (H3b); any change to the output, however small, changes it.
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { artRect } from './art/artFiles'
import { lookOf, type Look } from './look'
import { lookTints } from './lookTint'
import { remapPixels, tintPixels } from './recolor/paint'
import { HEAD_ORIGIN } from './scene/art'
import { sceneRemap } from './theme/sceneMap'
import { THEMES } from './theme/themes'

/** Decodes a non-interlaced 8-bit RGBA PNG (colour type 6), the only kind the generator writes. */
function decodePng(file: string): ImageData {
  const buf = readFileSync(file)
  let pos = 8
  let width = 0, height = 0
  const idat: Buffer[] = []
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos)
    const type = buf.toString('ascii', pos + 4, pos + 8)
    const body = buf.subarray(pos + 8, pos + 8 + len)
    if (type === 'IHDR') {
      width = body.readUInt32BE(0)
      height = body.readUInt32BE(4)
      if (body[8] !== 8 || body[9] !== 6 || body[12] !== 0) throw new Error(`${file}: not an 8-bit RGBA PNG`)
    }
    if (type === 'IDAT') idat.push(body)
    pos += 12 + len
  }
  const raw = inflateSync(Buffer.concat(idat))
  const stride = width * 4
  const out = new Uint8ClampedArray(stride * height)
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)]
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    for (let x = 0; x < stride; x += 1) {
      const a = x >= 4 ? out[y * stride + x - 4] : 0
      const b = y > 0 ? out[(y - 1) * stride + x] : 0
      const c = x >= 4 && y > 0 ? out[(y - 1) * stride + x - 4] : 0
      const p = a + b - c
      const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
      const predictor = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter]
      out[y * stride + x] = (line[x] + predictor) & 0xff
    }
  }
  return { data: out, width, height, colorSpace: 'srgb' } as ImageData
}

const FOLDER: Record<number, string> = { 1: '', 2: 'x2/', 3: 'x3/', 5: 'x5/', 7: 'x7/' }
const load = (stem: string, res: number) => decodePng(`public/assets/${FOLDER[res]}PT_PIX_${stem}_v001.png`)

const LOOKS: Look[] = [
  lookOf({ style: 'm', skin: 2, hair: 6, hairstyle: 1, outfit: 5, glasses: true, pattern: 6, top: 5, brows: 1, beard: 1, frame: 1 }),
  lookOf({ style: 'f', skin: 4, hair: 3, hairstyle: 8, outfit: 1, glasses: true, pattern: 3, top: 1, brows: 2, frame: 2, accessory: 4 }),
  lookOf({ style: 'f', skin: 6, hair: 0, hairstyle: 4, outfit: 7, pattern: 5, top: 3, scarf: 2, accessory: 1 }),
  lookOf({ style: 'm', skin: 1, hair: 7, hairstyle: 3, outfit: 2, glasses: true, pattern: 2, top: 0, beard: 4, frame: 3, accessory: 3 }),
  lookOf({ style: 'm', skin: 3, hair: 2, hairstyle: 7, outfit: 8, pattern: 4, top: 4, beard: 3, accessory: 5 }),
  lookOf({ style: 'f', skin: 5, hair: 4, hairstyle: 2, outfit: 0, pattern: 7, top: 2, beard: 2, accessory: 2 }),
]

/** [floor prefix, art level, resolutions] of the seated sprites checked. */
const FLOORS: [string, 1 | 2 | 3, number[]][] = [['', 1, [1, 2, 3, 5, 7]], ['S2_', 2, [1, 2, 3, 5]], ['S3_', 3, [2, 3]]]

function tintHash(): string {
  const hash = createHash('sha256')
  for (const [prefix, level, sets] of FLOORS) {
    for (const res of sets) {
      for (const look of LOOKS) {
        const tints = lookTints(look, HEAD_ORIGIN[level])
        const layers = [[`${prefix}Torso_${look.style}`, tints.torso], [`${prefix}Head_${tints.headStyle}1`, tints.head], [`${prefix}Hands_${look.style === 'f' ? 'f' : ''}1a`, tints.hands]] as const
        for (const [stem, tint] of layers) {
          const rect = artRect(stem)
          const image = load(stem, res)
          tintPixels(image, image.width, res, rect.x * res, rect.y * res, tint)
          hash.update(`${stem}@${res}:`).update(image.data)
        }
      }
    }
  }
  return hash.digest('hex')
}

function sceneHash(): string {
  const hash = createHash('sha256')
  for (const theme of THEMES) {
    if (!theme.scene) continue
    const map = sceneRemap(theme.scene)
    for (const [stem, res] of [['Desk_Basic', 2], ['Cabinet_Plant', 3], ['S2_Torso_m', 1]] as const) {
      const image = load(stem, res)
      remapPixels(image, map)
      hash.update(`${theme.id}:${stem}@${res}:`).update(image.data)
    }
  }
  return hash.digest('hex')
}

describe('recolouring output', () => {
  it('tints seated sprites pixel for pixel as before', () => {
    expect(tintHash()).toBe('2523c2896e9e90d7affcdcb728e6b6c066272aed44366fc4ec73afd1260acd4e')
  })

  it('maps scene layers through every palette theme pixel for pixel as before', () => {
    expect(sceneHash()).toBe('757607810107685bb2f83dd22473de45b2942926928156ef1ec87922a944c403')
  })
})
