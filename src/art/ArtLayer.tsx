/**
 * The office scene's art layers: each is a cropped file of the art set the scene picked (`ArtResContext`, from
 * `sceneFit().res`), placed on the canvas by its rect in art pixels (`artRect`). Inside `.office-scene__canvas`, `--s`
 * is device pixels per art pixel, so every edge is a whole device pixel and every stored pixel is `--s / res` of them.
 */
import { createContext, useContext, type CSSProperties } from 'react'
import type { ArtRes } from '../sceneFit'
import { SceneImg, TintedLayer, type Tint } from '../recolor'
import { artRect, artUrl, rectStyle } from './artFiles'

export const ArtResContext = createContext<ArtRes>(1)

/** URL of an art file (`S4_Desk_Basic`) in the set the surrounding scene shows. */
export function useArtUrl(stem: string): string {
  return artUrl(stem, useContext(ArtResContext))
}

const layerClass = (className: string) => `office-scene__layer ${className}`.trim()
const placed = (stem: string, style?: CSSProperties): CSSProperties => ({ ...rectStyle(artRect(stem)), ...style })

/** A room, furniture or decor layer: recoloured by the palette theme. */
export function ThemedLayer({ stem, className = '' }: { stem: string; className?: string }) {
  return <SceneImg className={layerClass(className)} src={useArtUrl(stem)} style={placed(stem)} art={stem} />
}

/** A person's frame: people keep their own colours in every theme. */
export function PersonLayer({ stem, className = '' }: { stem: string; className?: string }) {
  return <img className={layerClass(className)} src={useArtUrl(stem)} alt="" draggable={false} style={placed(stem)} data-art={stem} />
}

/** A seated person's torso, head, blink or hands, painted in their look. */
export function LookLayer({ stem, tint, className = '' }: { stem: string; tint: Tint; className?: string }) {
  return <TintedLayer src={useArtUrl(stem)} tint={tint} className={className} style={placed(stem)} art={stem} />
}
