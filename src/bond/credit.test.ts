import { describe, expect, it } from 'vitest'
import { creditPrice, creditSpread, expectedPayment, promisedYield } from './credit.ts'

const shaky = { safePct: 4, defaultPct: 10, recovery: 40 }

describe('credit', () => {
  it('averages the two outcomes', () => {
    expect(expectedPayment(shaky)).toBeCloseTo(94, 9)
  })

  it('prices the average payment like a safe one', () => {
    expect(creditPrice(shaky)).toBeCloseTo(90.38, 2)
    expect(promisedYield(shaky)).toBeCloseTo(10.64, 2)
    expect(creditSpread(shaky)).toBeCloseTo(6.64, 2)
  })

  it('has no spread when the bond is certain to pay', () => {
    expect(creditSpread({ safePct: 4, defaultPct: 0, recovery: 40 })).toBeCloseTo(0, 9)
    expect(creditSpread({ safePct: 4, defaultPct: 20, recovery: 100 })).toBeCloseTo(0, 9)
  })

  it('widens with more risk and less recovery', () => {
    expect(creditSpread({ ...shaky, defaultPct: 20 })).toBeGreaterThan(creditSpread(shaky))
    expect(creditSpread({ ...shaky, recovery: 10 })).toBeGreaterThan(creditSpread(shaky))
  })
})
