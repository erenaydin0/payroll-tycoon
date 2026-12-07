/**
 * The drawing helpers every part of the office scene shares: layer images, the two-frame sprites, the art file
 * names and the pixel arithmetic that keeps every position on the canvas pixel grid.
 */
import type { CSSProperties, ReactNode } from 'react'
import { SceneImg } from '../recolor'
import { pixelOffset, type Pos } from '../layout'
import type { ArtLevel } from '../sceneFit'

const assets = `${import.meta.env.BASE_URL}assets/`

export const layerSrc = (name: string) => `${assets}PT_PIX_${name}_v001.png`

/** A room, furniture or decor layer: recoloured by the palette theme. */
export const img = (name: string, className = '') => (
  <SceneImg className={`office-scene__layer ${className}`.trim()} src={layerSrc(name)} />
)

/** A person's frame: people keep their own colours in every theme. */
export const personImg = (name: string, className = '') => (
  <img className={`office-scene__layer ${className}`.trim()} src={layerSrc(name)} alt="" draggable={false} />
)

/**
 * The two frames (`_a`, `_b`) of a named character, shown one after the other: each frame is a full-canvas layer, and the
 * flip is one `steps()` jump per frame (no in-between), so the sprite never lands between canvas pixels.
 */
export const Frames = ({ name, period }: { name: string; period?: string }) => (
  <span className="office-scene__layer office-scene__frames" style={period ? { '--frame-period': period } as CSSProperties : undefined}>
    {personImg(`${name}_a`, 'office-scene__frame-a')}
    {personImg(`${name}_b`, 'office-scene__frame-b')}
  </span>
)

/** The art that draws each level's main office (the headquarters has its own set; the software and branch views are separate). */
export const FLOOR_PREFIX: Record<ArtLevel, string> = { 1: '', 2: 'S2_', 3: 'S3_', 4: 'S4_', 5: 'S7_' }

/**
 * Every in-scene position is a whole number of canvas pixels times `--s`. The art (`.office-scene__art`) is laid out in
 * DEVICE pixels: `--s` there is the whole device scale, so every length is an integer, and the wrapper is shrunk by
 * `scale(1 / dpr)` to fit the CSS layout. Fractional CSS lengths (1.333 px per art pixel) are truncated to 1/64 px by
 * the layout engine and make the raster sample one stored pixel column twice somewhere in the picture; integer device
 * lengths under a pure scale do not. Outside the art (week-result bubbles) `--s` is the CSS scale.
 */
export const px = (canvasPixels: number) => `calc(var(--s) * ${Math.round(canvasPixels)}px)`

/** Head sprite origin on each level's canvas (where the glasses are drawn). */
export const HEAD_ORIGIN: Record<ArtLevel, { x: number; y: number }> = { 1: { x: 117, y: 81 }, 2: { x: 119, y: 67 }, 3: { x: 159, y: 67 }, 4: { x: 163, y: 67 }, 5: { x: 163, y: 67 } }

/** A layer moved to a work position (tile offsets turned into whole canvas pixels). */
export function At({ pos, children }: { pos: Pos; children: ReactNode }) {
  const { x, y } = pixelOffset(pos)
  return <div className="office-scene__layer" style={{ transform: `translate(${px(x)}, ${px(y)})` }}>{children}</div>
}
