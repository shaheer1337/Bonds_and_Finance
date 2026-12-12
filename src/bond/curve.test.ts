import { describe, expect, it } from 'vitest'
import { convexity, couponForDuration, estimateWithBend, currentYield, duration, estimate, grown, modifiedDuration, payments, price, slope, solveYield } from './curve.ts'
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

describe('solveYield', () => {
  it('finds the yield that reproduces the price', () => {
    for (const shape of [
      { years: 5, couponPct: 6 },
      { years: 1, couponPct: 0 },
      { years: 30, couponPct: 3 },
    ]) {
      for (const yieldPct of [0.5, 4, 7.25, 11]) {
        const target = price({ ...shape, yieldPct })
        expect(solveYield(target, shape)).toBeCloseTo(yieldPct, 6)
      }
    }
  })

  it('gives the coupon rate for a bond priced at $100', () => {
    expect(solveYield(100, { years: 10, couponPct: 6 })).toBeCloseTo(6, 6)
  })

  it('returns null for a price no yield can produce', () => {
    expect(solveYield(200, { years: 5, couponPct: 6 })).toBeNull()
  })
})

describe('currentYield', () => {
  it('divides the coupon by the price', () => {
    expect(currentYield(6, 120)).toBeCloseTo(5, 9)
  })
})

describe('duration', () => {
  it('equals maturity for a zero-coupon bond', () => {
    expect(duration({ yieldPct: 5, years: 10, couponPct: 0 })).toBeCloseTo(10, 9)
  })

  it('matches the full model', () => {
    for (const terms of [
      { yieldPct: 5, years: 10, couponPct: 5 },
      { yieldPct: 3, years: 25, couponPct: 8 },
    ]) {
      const full = priceBond({ face: 100, couponRate: terms.couponPct / 100, yieldRate: terms.yieldPct / 100, years: terms.years, frequency: 1 })
      expect(duration(terms)).toBeCloseTo(full.macaulayDuration, 9)
      expect(modifiedDuration(terms)).toBeCloseTo(full.modifiedDuration, 9)
    }
  })

  it('gives the slope of the curve: price × modified duration per point', () => {
    const terms = { yieldPct: 5, years: 10, couponPct: 5 }
    expect(slope(terms)).toBeCloseTo((-price(terms) * modifiedDuration(terms)) / 100, 3)
  })

  it('underestimates the price both ways, because the curve bends', () => {
    const terms = { yieldPct: 5, years: 10, couponPct: 5 }
    expect(estimate(terms, 1)).toBeCloseTo(92.28, 2)
    for (const shift of [-3, -1, 1, 3]) expect(estimate(terms, shift)).toBeLessThan(price({ ...terms, yieldPct: 5 + shift }))
  })
})

describe('couponForDuration', () => {
  it('reverses duration', () => {
    for (const couponPct of [0.5, 3, 7.5]) {
      const terms = { yieldPct: 5, years: 10, couponPct }
      expect(couponForDuration(duration(terms), terms)).toBeCloseTo(couponPct, 6)
    }
  })

  it('stops at a zero coupon when asked for more than the maturity', () => {
    expect(couponForDuration(12, { years: 10, yieldPct: 5 })).toBe(0)
  })
})

describe('convexity', () => {
  it('matches the bend of the curve', () => {
    const terms = { yieldPct: 5, years: 10, couponPct: 5 }
    const h = 0.01
    const p = (y: number) => price({ ...terms, yieldPct: y })
    const numeric = (p(5 + h) - 2 * p(5) + p(5 - h)) / (h / 100) ** 2 / p(5)
    expect(convexity(terms)).toBeCloseTo(numeric, 2)
  })

  it('is bigger for longer bonds and smaller coupons', () => {
    const base = { yieldPct: 5, years: 10, couponPct: 5 }
    expect(convexity({ ...base, years: 30 })).toBeGreaterThan(convexity(base))
    expect(convexity({ ...base, couponPct: 0 })).toBeGreaterThan(convexity(base))
  })

  it('makes the rule land closer to the real price', () => {
    const terms = { yieldPct: 5, years: 30, couponPct: 5 }
    const real = price({ ...terms, yieldPct: 8 })
    expect(Math.abs(estimateWithBend(terms, 3) - real)).toBeLessThan(Math.abs(estimate(terms, 3) - real) / 3)
  })
})
