// In-page WCAG contrast scan used by capture.mjs (CONTRAST=1): `page.evaluate(scanContrast)` returns one line per
// visible text element or icon whose colour on its effective background is under 4.5:1 (3:1 for large text and icons).
// The background is the stack of translucent layers behind the element, composited from the nearest opaque one. Elements
// over a gradient or an image cannot be resolved this way and are skipped (the scene art has its own name-tag chips).
// Disabled controls and elements faded below 80% opacity (locked items) are exempt (WCAG 1.4.3 leaves inactive components out).
// The function must stay self-contained: Playwright serialises it into the page.
export function scanContrast() {
  // Computed colours are rgb()/rgba() or color(srgb ...).
  const parse = (text) => {
    const value = text.trim()
    const rgb = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/.exec(value)
    if (rgb) return { r: +rgb[1], g: +rgb[2], b: +rgb[3], a: rgb[4] === undefined ? 1 : +rgb[4] / (rgb[5] ? 100 : 1) }
    const srgb = /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\s*\)$/.exec(value)
    if (srgb) return { r: +srgb[1] * 255, g: +srgb[2] * 255, b: +srgb[3] * 255, a: srgb[4] === undefined ? 1 : +srgb[4] }
    return { r: 0, g: 0, b: 0, a: 0 }
  }
  const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 })
  const lum = ({ r, g, b }) => {
    const f = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }
  const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05) }
  const label = (el) => `${el.tagName.toLowerCase()}${[...el.classList].slice(0, 3).map((c) => `.${c}`).join('')}`
  const hex = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')

  /** The opaque colour behind `el`, or null when a gradient/image sits in the way. */
  const backdrop = (el) => {
    const layers = []
    for (let node = el; node; node = node.parentElement) {
      const style = getComputedStyle(node)
      if (style.backgroundImage !== 'none') return null
      const bg = parse(style.backgroundColor)
      if (bg.a > 0) layers.push(bg)
      if (bg.a >= 1) break
    }
    let base = { r: 255, g: 255, b: 255, a: 1 }
    for (const layer of layers.reverse()) base = over(layer, base)
    return base
  }
  const opacityOf = (el) => { let o = 1; for (let n = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o }
  const out = []
  const seen = new Set()
  const check = (el, fgText, size, bold, what, shown) => {
    if (el.closest(':disabled, [disabled], [aria-disabled="true"], [hidden], .visually-hidden')) return
    const rect = el.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    const style = getComputedStyle(el)
    if (style.visibility === 'hidden' || style.display === 'none') return
    const under = backdrop(el)
    if (!under) return
    let fg = parse(fgText)
    if (fg.a === 0) return
    const dimmed = opacityOf(el)
    if (dimmed < 0.8) return // a deliberately faded element (a locked achievement, a disabled row) is an inactive component
    fg = { ...fg, a: fg.a * dimmed }
    const solid = over(fg, under)
    const large = size >= 24 || (bold && size >= 18.66)
    const min = what === 'icon' || large ? 3 : 4.5
    const got = ratio(solid, under)
    if (got + 0.005 >= min) return
    const line = `${what} ${label(el)} "${shown}" ${hex(solid)} on ${hex(under)} = ${got.toFixed(2)} (< ${min}; ${Math.round(size)}px)`
    if (!seen.has(line)) { seen.add(line); out.push(line) }
  }
  const PAINTED = 'path, circle, rect, line, polyline, polygon, ellipse, text'
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue
    if (el.tagName.toLowerCase() === 'svg') {
      // A monochrome icon is as visible as its paint; fill and stroke are read from the shapes, not the root. Drawings in
      // several colours (sector pictograms, the coin) are artwork, not glyphs, and are left out.
      const paints = new Set()
      for (const part of el.querySelectorAll(PAINTED)) {
        const style = getComputedStyle(part)
        if (style.fill !== 'none' && !style.fill.startsWith('url(') && Number(style.fillOpacity) > 0) paints.add(style.fill)
        if (style.stroke !== 'none' && !style.stroke.startsWith('url(') && Number(style.strokeOpacity) > 0) paints.add(style.stroke)
      }
      if (paints.size === 1) check(el, [...paints][0], 24, false, 'icon', el.getAttribute('aria-label') ?? '')
      continue
    }
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim()
    if (!own || /\p{Emoji_Presentation}|\uFE0F/u.test(own)) continue // emoji are colour bitmaps: the text colour does not reach them
    const style = getComputedStyle(el)
    // Symbols without letters or digits (stars, hearts) carry meaning as graphics: the 3:1 rule for icons applies.
    const glyph = !/[\p{L}\p{N}]/u.test(own)
    check(el, style.color, parseFloat(style.fontSize), glyph || Number(style.fontWeight) >= 700, glyph ? 'icon' : 'text', own.slice(0, 40))
  }
  return out
}
