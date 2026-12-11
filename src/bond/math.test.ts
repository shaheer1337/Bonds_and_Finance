import { describe, expect, it } from 'vitest'
import { priceAtYield, priceBond, projectPrice } from './math.ts'
import type { BondInput } from './math.ts'

function relativeGap(actual: number, expected: number) {
  return Math.abs(actual - expected) / Math.max(1, Math.abs(expected))
}

function numericalRisk(input: BondInput, epsilon = 1e-4) {
  const price = priceAtYield(input, input.yieldRate)
  const up = priceAtYield(input, input.yieldRate + epsilon)
  const down = priceAtYield(input, input.yieldRate - epsilon)
  const modifiedDuration = -((up - down) / (2 * epsilon)) / price
  const convexity = (up + down - 2 * price) / (epsilon * epsilon) / price
  return { price, modifiedDuration, convexity }
}

describe('priceBond', () => {
  it('prices a two-year annual coupon bond from the discounted cashflows', () => {
    const result = priceBond({
      face: 100,
      couponRate: 0.06,
      yieldRate: 0.1,
      years: 2,
      frequency: 1,
    })

    const first = 6 / 1.1
    const second = 106 / 1.21
    const price = first + second
    const macaulay = (1 * first + 2 * second) / price

    expect(result.price).toBeCloseTo(93.05785124, 6)
    expect(result.price).toBeCloseTo(price, 10)
    expect(result.macaulayDuration).toBeCloseTo(macaulay, 10)
    expect(result.macaulayDuration).toBeCloseTo(1.94138544, 6)
    expect(result.modifiedDuration).toBeCloseTo(macaulay / 1.1, 10)
    expect(result.cashflows).toHaveLength(2)
    expect(result.cashflows[1]?.principal).toBe(100)
    expect(result.relationship).toBe('discount')
  })

  it('prices a one-year semiannual bond with half-year discounting', () => {
    const result = priceBond({
      face: 100,
      couponRate: 0.08,
      yieldRate: 0.06,
      years: 1,
      frequency: 2,
    })

    const price = 4 / 1.03 + 104 / 1.03 ** 2
    expect(result.price).toBeCloseTo(price, 10)
    expect(result.periods).toBe(2)
    expect(result.couponPerPeriod).toBeCloseTo(4, 10)
    expect(result.relationship).toBe('premium')
    expect(result.pricePer100).toBeCloseTo(price, 10)
  })

  it('is worth face when the coupon rate equals the yield', () => {
    for (const frequency of [1, 2] as const) {
      const result = priceBond({
        face: 1000,
        couponRate: 0.05,
        yieldRate: 0.05,
        years: 12,
        frequency,
      })
      expect(result.price).toBeCloseTo(1000, 6)
      expect(result.pricePer100).toBeCloseTo(100, 6)
      expect(result.relationship).toBe('par')
      expect(result.currentYield).toBeCloseTo(0.05, 8)
    }
  })

  it('does not discount when the yield is zero', () => {
    const result = priceBond({
      face: 100,
      couponRate: 0.05,
      yieldRate: 0,
      years: 3,
      frequency: 1,
    })
    expect(result.price).toBeCloseTo(115, 10)
    expect(result.macaulayDuration).toBeCloseTo(330 / 115, 10)
    expect(result.modifiedDuration).toBeCloseTo(330 / 115, 10)
    expect(result.cashflows.reduce((sum, row) => sum + row.weight, 0)).toBeCloseTo(1, 10)
  })

  it('gives a zero-coupon bond a duration equal to its maturity', () => {
    const result = priceBond({
      face: 100,
      couponRate: 0,
      yieldRate: 0.08,
      years: 5,
      frequency: 1,
    })
    expect(result.price).toBeCloseTo(100 / 1.08 ** 5, 10)
    expect(result.macaulayDuration).toBeCloseTo(5, 10)
    expect(result.modifiedDuration).toBeCloseTo(5 / 1.08, 10)
    expect(result.currentYield).toBe(0)
    expect(result.relationship).toBe('discount')
  })

  it('keeps the promised cashflows fixed when yield changes', () => {
    const low = priceBond({ face: 100, couponRate: 0.05, yieldRate: 0.04, years: 8, frequency: 1 })
    const high = priceBond({ face: 100, couponRate: 0.05, yieldRate: 0.09, years: 8, frequency: 1 })
    expect(low.cashflows.map((row) => row.amount)).toEqual(high.cashflows.map((row) => row.amount))
    expect(high.price).toBeLessThan(low.price)
  })

  it('matches modified duration and convexity to numerical derivatives', () => {
    const samples: BondInput[] = [
      { face: 100, couponRate: 0.05, yieldRate: 0.06, years: 10, frequency: 1 },
      { face: 100, couponRate: 0.03, yieldRate: 0.07, years: 30, frequency: 1 },
      { face: 1000, couponRate: 0.08, yieldRate: 0.02, years: 7, frequency: 2 },
      { face: 100, couponRate: 0, yieldRate: 0.04, years: 5, frequency: 2 },
      { face: 100, couponRate: 0.05, yieldRate: 0, years: 4, frequency: 1 },
    ]

    for (const sample of samples) {
      const result = priceBond(sample)
      const numerical = numericalRisk(sample)
      expect(relativeGap(result.modifiedDuration, numerical.modifiedDuration)).toBeLessThan(1e-6)
      expect(relativeGap(result.convexity, numerical.convexity)).toBeLessThan(1e-4)
      expect(result.dv01).toBeCloseTo(result.modifiedDuration * result.price * 0.0001, 10)
      expect(result.cashflows.reduce((sum, row) => sum + row.weight, 0)).toBeCloseTo(1, 8)
    }
  })

  it('puts the true price above the duration tangent on both sides', () => {
    const input: BondInput = {
      face: 100,
      couponRate: 0.05,
      yieldRate: 0.06,
      years: 30,
      frequency: 1,
    }
    const result = priceBond(input)
    for (const yieldChange of [0.01, -0.01]) {
      const actual = priceAtYield(input, input.yieldRate + yieldChange)
      const projected = projectPrice(
        result.price,
        result.modifiedDuration,
        result.convexity,
        yieldChange,
      )
      expect(actual).toBeGreaterThan(projected.linear)
      expect(Math.abs(projected.quadratic - actual)).toBeLessThan(Math.abs(projected.linear - actual))
    }
  })

  it('moves about one DV01 for a one basis point yield rise', () => {
    const input: BondInput = {
      face: 100,
      couponRate: 0.05,
      yieldRate: 0.06,
      years: 10,
      frequency: 1,
    }
    const result = priceBond(input)
    const bumped = priceAtYield(input, input.yieldRate + 0.0001)
    expect(Math.abs(bumped - (result.price - result.dv01))).toBeLessThan(0.005)
  })
})

describe('projectPrice', () => {
  it('applies the first- and second-order yield terms', () => {
    const projected = projectPrice(100, 5, 30, 0.01)
    expect(projected.linear).toBeCloseTo(95, 10)
    expect(projected.quadratic).toBeCloseTo(95.15, 10)
  })
})