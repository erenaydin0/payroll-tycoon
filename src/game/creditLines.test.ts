import { describe, expect, it } from 'vitest'
import { creditExpenseRows, rentFree } from './creditLines'

describe('credit lines', () => {
  it('lists only the non-zero expenses as negative rows, upkeep first', () => {
    const rows = creditExpenseRows({ kmh: 0, late: 5, interest: 7, upkeep: 3 })
    expect(rows.map((r) => r.id)).toEqual(['upkeep', 'interest', 'late'])
    expect(rows.map((r) => r.value)).toEqual([-3, -7, -5])
    expect(creditExpenseRows({ kmh: 0, late: 0, interest: 0, upkeep: 0 })).toEqual([])
  })

  it('drops the rent line only when there is upkeep', () => {
    expect(rentFree(1)).toBe(true)
    expect(rentFree(0)).toBe(false)
  })
})
