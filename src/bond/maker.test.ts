import { describe, expect, it } from 'vitest'
import { PLAIN, priceOf, shifted, spreadOf, walk } from './maker.ts'

describe('bond maker', () => {
  it('prices the plain bond at $100', () => {
    expect(priceOf(PLAIN)).toBeCloseTo(100, 8)
  })

  it('walks from $100 to the designed price, one change at a time', () => {
    const design = { couponPct: 3, years: 20, safePct: 6, defaultPct: 2, recovery: 40 }
    const steps = walk(design)
    expect(steps[0].before).toBeCloseTo(100, 8)
    expect(steps.at(-1)!.after).toBeCloseTo(priceOf(design), 8)
    const total = steps.reduce((sum, step) => sum + step.change, 0)
    expect(100 + total).toBeCloseTo(priceOf(design), 8)
  })

  it('adds no spread without default risk, and more with more risk', () => {
    expect(spreadOf(PLAIN)).toBe(0)
    expect(spreadOf({ ...PLAIN, defaultPct: 4 })).toBeGreaterThan(spreadOf({ ...PLAIN, defaultPct: 1 }))
    expect(spreadOf({ ...PLAIN, defaultPct: 4, recovery: 80 })).toBeLessThan(spreadOf({ ...PLAIN, defaultPct: 4, recovery: 20 }))
  })

  it('splits the same total whatever the order, and between any two bonds', () => {
    const a = { couponPct: 8, years: 25, safePct: 4, defaultPct: 3, recovery: 30 }
    const b = { couponPct: 2, years: 5, safePct: 7, defaultPct: 0, recovery: 40 }
    const forward = walk(a, b)
    const reversed = walk(a, b, ['credit', 'market', 'maturity', 'coupon'])
    const sum = (steps: { change: number }[]) => steps.reduce((t, s) => t + s.change, 0)
    expect(sum(forward)).toBeCloseTo(priceOf(a) - priceOf(b), 8)
    expect(sum(reversed)).toBeCloseTo(priceOf(a) - priceOf(b), 8)
    expect(forward[0].change).not.toBeCloseTo(reversed[3].change, 2)
  })

  it('moves rates for the whole market', () => {
    expect(priceOf(shifted(PLAIN, 1))).toBeLessThan(100)
    expect(priceOf(shifted(PLAIN, -1))).toBeGreaterThan(100)
  })
})
