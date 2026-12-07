import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { artUrl } from './art/artFiles'
import { TintedImg, TintedLayer, prepareTinted, tintedSource, type Tint } from './recolor'

// A seated character once came out without a head: the tinted layer drew nothing until its canvas copy was painted,
// and nothing for good when the paint failed. Every tinted layer must have something to draw from the first frame.
describe('tinted layers', () => {
  const head = artUrl('Head_m1', 5)
  const tint: Tint = { outfit: 2 }

  it('draws the art file before the tinted copy is ready (no effects run here: the tint never resolves)', () => {
    const layer = renderToStaticMarkup(createElement(TintedLayer, { src: head, tint, art: 'Head_m1' }))
    expect(layer).toContain(`src="${head}"`)
    const avatar = renderToStaticMarkup(createElement(TintedImg, { src: head, tint, style: {} }))
    expect(avatar).toContain(`src="${head}"`)
  })

  it('keeps the art file when the tint render fails, and the previous copy while a new one renders', async () => {
    // no canvas here, so the render fails like an out-of-memory canvas would: it gives the file back instead of rejecting
    await expect(prepareTinted(head, tint)).resolves.toBe(head)
    expect(tintedSource(head, undefined, null)).toBe(head)
    expect(tintedSource(head, undefined, 'data:image/png;base64,old')).toBe('data:image/png;base64,old')
    expect(tintedSource(head, 'data:image/png;base64,new', 'data:image/png;base64,old')).toBe('data:image/png;base64,new')
    expect(tintedSource('', undefined, null)).toBeNull()
  })
})
