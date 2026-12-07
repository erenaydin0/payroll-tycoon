import { useEffect } from 'react'
import { ART_STEMS, artUrl } from './art/artFiles'
import { sceneFit, type ArtLevel } from './sceneFit'

const warmed = new Set<string>()
const OTHER_SKINS = /_(?:Head_[mf][23]|Blink_[23]|Hands_f?[23][ab])$/

// The box the home scene was last measured in (OfficeScene reports it): the next floor is fitted into the same box,
// so only the art set it will really show is fetched. Before the first measure the window width stands in.
let box: { width?: number; maxHeight?: number; dpr?: number } = {}
export function noteSceneBox(width: number | undefined, maxHeight: number | undefined, dpr: number) {
  box = { width, maxHeight, dpr }
}

/** Art prefixes an office level draws (level 5 adds the software floor and the branch). */
function prefixes(level: number): string[] {
  return level >= 5 ? ['S7_', 'S5_', 'S6_'] : level === 4 ? ['S4_'] : level === 3 ? ['S3_'] : level === 2 ? ['S2_'] : []
}

/**
 * Loads the next office's sprites in the background, so the scene is drawn the moment the player moves in
 * (otherwise only the name tags showed for a second while the images arrived). Only the art set that floor will be
 * drawn with on this screen is fetched.
 */
export function usePreloadNextOffice(level: number | undefined): void {
  useEffect(() => {
    if (!level || level >= 5) return
    const next = (level + 1) as ArtLevel
    const dpr = box.dpr ?? (typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1)
    const width = box.width ?? (typeof window === 'undefined' ? 390 : window.innerWidth)
    const { res } = sceneFit(next, width, box.maxHeight, dpr)
    for (const stem of ART_STEMS) {
      // the scene paints every look from the skin-1 sprites; the files of the other skins are never shown
      if (!prefixes(next).some((p) => stem.startsWith(p)) || OTHER_SKINS.test(stem)) continue
      const url = artUrl(stem, res)
      if (warmed.has(url)) continue
      warmed.add(url)
      const img = new Image()
      img.decoding = 'async'
      img.src = url
    }
  }, [level])
}
