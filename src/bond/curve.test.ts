import { describe, expect, it } from 'vitest'
import { grown, payments, price } from './curve.ts'
import { priceBond } from './math.ts'

describe('price', () => {
  it('matches the full bond model at whole years', () => {
    for (const [yieldPct, years, couponPct] of [
      [5, 1, 0],
      [5, 10, 0],
      [3, 7, 5],
      [8, 30, 2],
      [0, 5, 4],
    ]) {
      const full = priceBond({ face: 100, couponRate: couponPct / 100, yieldRate: yieldPct / 100, years, frequency: 1 })
      expect(price({ yieldPct, years, couponPct })).toBeCloseTo(full.price, 9)
    }
  })

  it('is 100 when the coupon equals the yield', () => {
    expect(price({ yieldPct: 6, years: 12, couponPct: 6 })).toBeCloseTo(100, 9)
  })

  it('grows back into 100 for a zero coupon bond', () => {
    const today = price({ yieldPct: 5, years: 10, couponPct: 0 })
    expect(grown(today, 5, 10)).toBeCloseTo(100, 9)
  })

  it('moves smoothly between whole years', () => {
    const a = price({ yieldPct: 5, years: 4, couponPct: 0 })
    const mid = price({ yieldPct: 5, years: 4.5, couponPct: 0 })
    const b = price({ yieldPct: 5, years: 5, couponPct: 0 })
    expect(mid).toBeLessThan(a)
    expect(mid).toBeGreaterThan(b)
  })
})

describe('payments', () => {
  it('sum to the price', () => {
    const terms = { yieldPct: 4, years: 6, couponPct: 5 }
    const total = payments(terms).reduce((sum, row) => sum + row.presentValue, 0)
    expect(total).toBeCloseTo(price(terms), 9)
  })

  it('repay the face only at maturity', () => {
    const rows = payments({ yieldPct: 4, years: 3, couponPct: 5 })
    expect(rows.map((row) => row.amount)).toEqual([5, 5, 105])
  })
})
