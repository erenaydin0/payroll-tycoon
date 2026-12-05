import { describe, expect, it } from 'vitest'
import { DEPARTED_COOLDOWN, coolingOff, offersFor } from './portfolio'

describe('departed clients cool off', () => {
  const history = [{ month: 5, departed: ['simit-sarnici'] }]

  it('keeps a client who walked away off the list for the cooldown, then lets them back', () => {
    expect(coolingOff(history, 6)).toContain('simit-sarnici')
    expect(coolingOff(history, 5 + DEPARTED_COOLDOWN)).toContain('simit-sarnici')
    expect(coolingOff(history, 6 + DEPARTED_COOLDOWN)).not.toContain('simit-sarnici')
  })

  it('offers skip cooling-off clients', () => {
    for (let month = 6; month < 6 + DEPARTED_COOLDOWN; month += 1) {
      expect(offersFor(1, month, coolingOff(history, month), 100, [], 5)).not.toContain('simit-sarnici')
    }
  })
})
