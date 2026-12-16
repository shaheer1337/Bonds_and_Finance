import { describe, expect, it } from 'vitest'
import { PLAIN, priceOf, spreadOf, walk } from './maker.ts'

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
})
