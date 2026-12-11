import { describe, expect, it } from 'vitest'
import { DEFAULT_STATE, normalize, readState, shockLimits, writeSearch } from './model.ts'

describe('workshop state', () => {
  it('round-trips the bond through the query string', () => {
    expect(readState(`?${writeSearch(DEFAULT_STATE)}`)).toEqual(normalize(DEFAULT_STATE))
  })

  it('drops a yield shock that would push the yield outside 0% to 12%', () => {
    const next = normalize({ ...DEFAULT_STATE, yieldPercent: 11.5, shockBps: 300 })
    expect(next.shockBps).toBe(shockLimits(11.5).max)
    expect(next.yieldPercent + next.shockBps / 100).toBeLessThanOrEqual(12)
  })

  it('reads a shared semiannual example', () => {
    expect(readState('?face=1000&coupon=4.5&yield=3&years=8&freq=2&shock=-50')).toEqual({
      face: 1000,
      couponPercent: 4.5,
      yieldPercent: 3,
      years: 8,
      frequency: 2,
      shockBps: -50,
    })
  })
})
