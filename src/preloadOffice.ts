import { useEffect } from 'react'

const assets = `${import.meta.env.BASE_URL}assets/`
const warmed = new Set<string>()
let manifest: Promise<string[]> | null = null

function files(): Promise<string[]> {
  manifest ??= fetch(`${assets}manifest.json`)
    .then((r) => r.json() as Promise<{ assets?: { filename?: string }[] }>)
    .then((m) => (m.assets ?? []).map((a) => a.filename ?? '').filter(Boolean))
    .catch(() => [])
  return manifest
}

/** Art prefixes an office level draws (level 5 adds the software floor and the branch). */
function prefixes(level: number): string[] {
  return level >= 5 ? ['PT_PIX_S4_', 'PT_PIX_S5_', 'PT_PIX_S6_'] : level === 4 ? ['PT_PIX_S4_'] : level === 3 ? ['PT_PIX_S3_'] : level === 2 ? ['PT_PIX_S2_'] : []
}

/**
 * Loads the next office's sprites in the background, so the scene is drawn the moment the player moves in
 * (otherwise only the name tags showed for a second while the images arrived).
 */
export function usePreloadNextOffice(level: number | undefined): void {
  useEffect(() => {
    if (!level || level >= 5) return
    const wanted = [...prefixes(level), ...prefixes(level + 1)]
    let alive = true
    void files().then((list) => {
      if (!alive) return
      for (const name of list) {
        if (warmed.has(name) || !wanted.some((p) => name.startsWith(p))) continue
        warmed.add(name)
        const img = new Image()
        img.decoding = 'async'
        img.src = `${assets}${name}`
      }
    })
    return () => { alive = false }
  }, [level])
}
