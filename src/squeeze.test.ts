import { describe, expect, it } from 'vitest'
import { CLIENT_CATALOG, catalogEntry, createPortfolio, newClient } from './portfolio'
import { squeezeText } from './squeeze'

describe('offer squeeze preview', () => {
  it('names the delivery that a new client pushes late', () => {
    const base = createPortfolio(7, 2, 500_000)
    const small = CLIENT_CATALOG.filter((e) => (e.minLevel ?? 1) === 1)
    const crowded = { ...base, clients: small.slice(0, 10).map((e) => newClient(e)) }
    const texts = small.slice(10).map((e) => squeezeText(crowded, e)).filter((t): t is string => t !== null)
    expect(texts.length).toBeGreaterThan(0)
    for (const t of texts) expect(t).toMatch(/^[1-4]\. hafta .+ gecikir$/)
    expect(catalogEntry(small[0].id)).toBeDefined()
  })
})
