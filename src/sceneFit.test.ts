import { describe, expect, it } from 'vitest'
import { ART_SETS, CANVAS, VIEW, pickResolution, sceneFit, spriteFit, withFineSet, type ArtLevel } from './sceneFit'

const LEVELS: ArtLevel[] = [1, 2, 3, 4, 5]

const DPRS = [1, 2, 2.625, 3, 3.5]
const near = (value: number, to: number) => Math.abs(value - to) < 1e-9

describe('sceneFit', () => {
  it('always uses a whole number of device pixels per art pixel, at least 1 CSS pixel', () => {
    for (const level of LEVELS) {
      for (const dpr of DPRS) {
        for (let width = 200; width <= 1400; width += 7) {
          const fit = sceneFit(level, width, 600, dpr)
          expect(Number.isInteger(fit.deviceScale)).toBe(true)
          expect(fit.deviceScale).toBeGreaterThanOrEqual(1)
          expect(fit.scale).toBeCloseTo(fit.deviceScale / dpr, 12)
          expect(fit.scale).toBeGreaterThanOrEqual(Math.min(1, 1 / dpr))
          // the stage and its offset are whole device pixels, and the stage fits the box
          expect(near(fit.w * fit.deviceScale, Math.round(fit.w * fit.deviceScale))).toBe(true)
          expect(near(fit.offset * dpr, Math.round(fit.offset * dpr))).toBe(true)
          expect(fit.offset + fit.w * fit.scale).toBeLessThanOrEqual(Math.max(width, fit.scale) + 1e-9)
        }
      }
    }
  })

  it('is the old CSS-pixel rule at DPR 1', () => {
    for (const level of [1, 3, 4, 5] as ArtLevel[]) {
      for (let width = 300; width <= 900; width += 11) {
        const old = Math.max(1, Math.min(Math.floor(width / VIEW[level].minW), Math.floor(600 / VIEW[level].h)))
        expect(sceneFit(level, width, 600, 1).scale).toBe(old)
      }
    }
  })

  it('draws a phone room at 4 device pixels per art pixel on a DPR 3 screen where 1 CSS pixel left it small', () => {
    const fit = sceneFit(2, 390, 700, 3)
    expect(fit.deviceScale).toBe(4)
    expect(fit.scale).toBeCloseTo(4 / 3, 12)
    expect(fit.w).toBe(VIEW[2].w) // nothing cropped
    expect(sceneFit(2, 412, 700, 2.625).deviceScale).toBe(4)
    for (const [width, dpr] of [[390, 3], [360, 3], [412, 2.625]]) {
      const phone = sceneFit(2, width, 700, dpr)
      expect((phone.w * phone.scale) / width).toBeGreaterThanOrEqual(0.9) // the real phones of floor 2
    }
  })

  it('shows every stored pixel on a whole number of device pixels, with the finest set that allows it', () => {
    for (const level of LEVELS) {
      for (const dpr of DPRS) {
        for (let width = 300; width <= 1400; width += 3) {
          const fit = sceneFit(level, width, 700, dpr)
          expect(fit.deviceScale % fit.res).toBe(0)
          expect(ART_SETS[level]).toContain(fit.res)
          for (const finer of ART_SETS[level].filter((r) => r > fit.res)) expect(fit.deviceScale % finer).not.toBe(0)
          if (fit.deviceScale > 1) expect(fit.res, `floor ${level} @${width}/${dpr}`).toBeGreaterThan(1)
        }
      }
    }
  })

  // The phones of docs/dev/MOBIL.md and a laptop, with the screen width as the box (the home screen is a little
  // narrower) and room for the scene above the fold. No floor is smaller than under the old even-scale rule for 2x art.
  it('picks the scale for size alone and the art set from it on the reference devices', () => {
    const table = [
      ['360x780@3', [[6, 3], [4, 2], [3, 3], [3, 3], [3, 3]]],
      ['375x812@3', [[6, 3], [4, 2], [3, 3], [3, 3], [3, 3]]],
      ['390x844@3', [[6, 3], [4, 2], [3, 3], [3, 3], [3, 3]]],
      ['393x852@2.75', [[6, 3], [4, 2], [3, 3], [3, 3], [3, 3]]],
      ['412x915@2.625', [[6, 3], [4, 2], [3, 3], [3, 3], [3, 3]]],
      ['412x915@3.5', [[8, 2], [5, 5], [4, 2], [4, 2], [4, 2]]],
      ['430x932@3', [[7, 7], [5, 5], [4, 2], [3, 3], [3, 3]]],
      ['360x800@4', [[8, 2], [5, 5], [4, 2], [4, 2], [4, 2]]],
      ['390x844@2', [[4, 2], [3, 3], [2, 2], [2, 2], [2, 2]]],
      ['1280x800@1', [[2, 2], [2, 2], [1, 1], [1, 1], [1, 1]]],
    ] as const
    for (const [device, perLevel] of table) {
      const [, width, height, dpr] = /^(\d+)x(\d+)@([\d.]+)$/.exec(device)!.map(Number)
      LEVELS.forEach((level, i) => {
        const fit = sceneFit(level, width, height * 0.55, dpr)
        expect([fit.deviceScale, fit.res], `${device} floor ${level}`).toEqual(perLevel[i])
      })
    }
    // floor 2 on a DPR 2 phone gets its full size back: 3 fits, and the 3x set makes it crisp
    expect(sceneFit(2, 390, 700, 2).deviceScale).toBe(3)
  })

  // Every box height a phone of the K14 table can give the stage (the stage box shrinks with the UI around it): no
  // cell gets the 1x set unless the scale itself is 1, and a step down costs at most one device px per art px.
  it('never shows the 1x set on the phone table, at any stage height', () => {
    const phones = ['360x780@3', '375x812@3', '390x844@3', '393x852@2.75', '412x915@2.625', '412x915@3.5', '430x932@3', '360x800@4']
    const steps: string[] = []
    for (const phone of phones) {
      const [, width, height, dpr] = /^(\d+)x(\d+)@([\d.]+)$/.exec(phone)!.map(Number)
      for (const level of LEVELS) {
        for (let box = 150; box <= height; box += 1) {
          const fit = sceneFit(level, width, box, dpr)
          if (fit.deviceScale > 1) expect(fit.res, `${phone} floor ${level} box ${box}`).toBeGreaterThan(1)
          const free = Math.max(Math.ceil(dpr - 1e-6), Math.min(Math.floor((width * dpr + 1e-6) / VIEW[level].minW), Math.floor((box * dpr + 1e-6) / VIEW[level].h)))
          expect(free - fit.deviceScale).toBeLessThanOrEqual(1)
          if (free !== fit.deviceScale) steps.push(`${level}:${free}`)
        }
      }
    }
    // none of these phones is wide enough for floor 2 at 7 or floors 3-5 at 5, the only scales under 8 that step down
    expect(steps).toEqual([])
  })

  it('fills the box on phones (320 to 430 px wide) whenever a larger device scale would need a crop below the essential slice', () => {
    const rows: string[] = []
    for (const level of LEVELS) {
      for (const dpr of DPRS) {
        for (let width = 320; width <= 430; width += 1) {
          const fit = sceneFit(level, width, 700, dpr)
          const share = (fit.w * fit.scale) / width
          const larger = fit.deviceScale + 1
          // a larger scale is only refused when it no longer shows the essential slice
          const largerFits = Math.floor(width * dpr + 1e-6) / larger >= VIEW[level].minW
          if (largerFits) rows.push(`floor ${level} @${width}/${dpr}: ${larger} fits but ${fit.deviceScale} chosen`)
          if (!largerFits && dpr >= 2 && width >= 360) expect(share, `floor ${level} @${width}/${dpr}`).toBeGreaterThanOrEqual(level === 2 ? 0.7 : 0.75) // floor 2's slice (252 of 272) is nearly all of it: DPR 2 under 378 px stays at 2
        }
      }
    }
    expect(rows).toEqual([])
  })

  it('never shows less than the essential slice unless the screen is narrower than it', () => {
    for (const level of LEVELS) {
      for (const dpr of DPRS) {
        for (let width = 320; width <= 430; width += 1) {
          const fit = sceneFit(level, width, 700, dpr)
          const slice = Math.min(VIEW[level].minW, Math.floor((width * dpr) / fit.deviceScale))
          expect(fit.w).toBeGreaterThanOrEqual(slice)
        }
      }
    }
  })

  it('keeps the view window inside the canvas', () => {
    for (const level of LEVELS) {
      for (const width of [320, 360, 390, 430, 800]) {
        const fit = sceneFit(level, width)
        expect(fit.x).toBeGreaterThanOrEqual(0)
        expect(fit.x + fit.w).toBeLessThanOrEqual(CANVAS[level].w)
        expect(fit.y + fit.h).toBeLessThanOrEqual(CANVAS[level].h)
      }
    }
  })

  it('crops the top floor symmetrically on a 360 px phone instead of shrinking it', () => {
    const fit = sceneFit(4, 360, 500)
    expect(fit.scale).toBe(1)
    expect(fit.w).toBe(360)
    expect(fit.x - VIEW[4].x).toBe(VIEW[4].x + VIEW[4].w - (fit.x + fit.w))
  })

  it('shows the garage at 2x on phones and 1x when the height is short', () => {
    expect(sceneFit(1, 360, 400).scale).toBe(2)
    expect(sceneFit(1, 390, 400).scale).toBe(2)
    expect(sceneFit(1, 390, 250).scale).toBe(1)
  })

  it('grows with the box on wide screens', () => {
    expect(sceneFit(4, 800, 600).scale).toBe(2)
    expect(sceneFit(4, 800, 600).w).toBe(VIEW[4].w)
  })

  it('snaps portrait sprites to whole device pixels and draws them with a set that divides them', () => {
    for (const dpr of DPRS) {
      for (const requested of [0.9, 1, 1.25, 2, 4]) {
        const { scale, res } = spriteFit(requested, dpr)
        const device = scale * dpr
        expect(near(device, Math.round(device))).toBe(true)
        expect(Math.round(device) % res).toBe(0)
        if (Math.round(device) > 1) expect(res).toBeGreaterThan(1)
        expect(Math.abs(device - requested * dpr)).toBeLessThanOrEqual(0.5) // floor 1 has every set up to 7: no step down
      }
    }
    expect(spriteFit(2, 3)).toEqual({ scale: 2, res: 3 })
    expect(spriteFit(2, 2.625).scale).toBeCloseTo(5 / 2.625, 12)
    expect(spriteFit(2, 2.625).res).toBe(5)
    expect(spriteFit(2, 3.5)).toEqual({ scale: 2, res: 7 })
    expect(spriteFit(2, 3.5, 2)).toEqual({ scale: 6 / 3.5, res: 3 }) // floor 2 has no 7x: one device px smaller
    expect(spriteFit(2.5, 2, 3).scale).toBe(2) // 5 on floor 3 steps down to 4
    expect(spriteFit(1.25, 3).scale).toBeCloseTo(4 / 3, 12)
    expect(spriteFit(4, 2)).toEqual({ scale: 4, res: 2 })
  })
})

describe('pickResolution', () => {
  it('takes the largest art set that divides the device scale', () => {
    const scales = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 15]
    expect(scales.map((d) => pickResolution(d, 1))).toEqual([1, 2, 3, 2, 5, 3, 7, 2, 3, 5, 3, 7, 5])
    expect(scales.map((d) => pickResolution(d, 2))).toEqual([1, 2, 3, 2, 5, 3, 1, 2, 3, 5, 3, 2, 5])
    expect(scales.map((d) => pickResolution(d, 3))).toEqual([1, 2, 3, 2, 1, 3, 1, 2, 3, 2, 3, 2, 3])
  })

  it('steps a scale with no set finer than 1x down to the nearest one that has a set', () => {
    expect([1, 2, 5, 7, 11, 13].map((d) => withFineSet(d, 1))).toEqual([1, 2, 5, 7, 10, 12])
    expect([1, 2, 5, 7, 11, 13].map((d) => withFineSet(d, 2))).toEqual([1, 2, 5, 6, 10, 12])
    expect([1, 2, 5, 7, 11, 13].map((d) => withFineSet(d, 4))).toEqual([1, 2, 4, 6, 10, 12])
  })
})
