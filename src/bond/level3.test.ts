import { describe, expect, it } from 'vitest'
import { duration, price } from './curve.ts'
import { couponsGrown, heldReturn, pieces } from './returns.ts'
import { outcome, recoveries, shareOut } from './seniority.ts'
import { averageYield, curvePayments, curvePrice, curveYtm, yieldFor } from './term.ts'

const LAYERS = [
  { id: 'a', name: 'Secured', owed: 30 },
  { id: 'b', name: 'Senior', owed: 40 },
  { id: 'c', name: 'Junior', owed: 30 },
]

describe('who gets paid first', () => {
  it('pays each layer in full before the next', () => {
    expect(shareOut(50, LAYERS)).toEqual({ paid: [30, 20, 0], owners: 0 })
    expect(shareOut(110, LAYERS)).toEqual({ paid: [30, 40, 30], owners: 10 })
    expect(recoveries(50, LAYERS)).toEqual([100, 50, 0])
  })
  it('gives later layers a wider spread and a wider range, but the same average', () => {
    const [first, second, third] = recoveries(50, LAYERS).map((r) => outcome(10, r, 4))
    expect(first.spread).toBeCloseTo(0, 9)
    expect(second.spread).toBeCloseTo(5.47, 2)
    expect(third.spread).toBeCloseTo(11.56, 2)
    for (const item of [first, second, third]) expect(0.9 * item.ifPaid + 0.1 * item.ifFails).toBeCloseTo(4, 9)
  })
})

describe('the yield curve', () => {
  it('averages the expected one-year yields', () => {
    expect(averageYield([3, 5])).toBeCloseTo(3.995, 3)
    expect(yieldFor({ now: 3, later: 3, premium: 0 }, 30)).toBeCloseTo(3, 9)
    expect(yieldFor({ now: 5, later: 2, premium: 0 }, 30)).toBeLessThan(yieldFor({ now: 5, later: 2, premium: 0 }, 2))
  })
  it('adds the whole premium at 30 years and none at 1', () => {
    const curve = { now: 3, later: 3, premium: 1.5 }
    expect(yieldFor(curve, 1)).toBeCloseTo(3, 9)
    expect(yieldFor(curve, 30)).toBeCloseTo(4.5, 9)
  })
  it('prices like a single yield when flat, and blends when it slopes', () => {
    const bond = { years: 5, couponPct: 5 }
    expect(curvePrice({ now: 4, later: 4, premium: 0 }, bond)).toBeCloseTo(price({ ...bond, yieldPct: 4 }), 9)
    const rising = { now: 2, later: 5, premium: 1 }
    const yields = curvePayments(rising, bond).map((item) => item.yieldPct)
    const blend = curveYtm(rising, bond)!
    expect(blend).toBeGreaterThan(yields[0])
    expect(blend).toBeLessThan(yields[4])
    // On a rising curve, a smaller coupon leans on the late, higher yields.
    expect(curveYtm(rising, { years: 10, couponPct: 2 })!).toBeGreaterThan(curveYtm(rising, { years: 10, couponPct: 10 })!)
  })
})

describe('where the return comes from', () => {
  const bond = { yieldPct: 6, years: 10, couponPct: 5 }
  it('adds up, and earns the yield when coupons are reinvested at it', () => {
    const all = pieces(bond, 6)
    expect(all.coupons + all.pull + all.interest).toBeCloseTo(all.gain, 9)
    expect(all.perYear).toBeCloseTo(6, 9)
    expect(pieces(bond, 2).perYear).toBeLessThan(6)
    expect(couponsGrown(bond, 0)).toBe(50)
  })
  it('locks in the yield without coupons, whatever the reinvestment rate', () => {
    expect(pieces({ ...bond, couponPct: 0 }, 0).perYear).toBeCloseTo(6, 9)
  })
  it('is safe from a yield move when held for the duration', () => {
    const par = { yieldPct: 5, years: 10, couponPct: 5 }
    for (const shift of [-1, 1]) expect(Math.abs(heldReturn(par, shift, duration(par)) - 5)).toBeLessThan(0.03)
    expect(heldReturn(par, 1, 2)).toBeLessThan(5)
    expect(heldReturn(par, 1, 10)).toBeGreaterThan(5)
    expect(heldReturn(par, 1, 10)).toBeCloseTo(pieces(par, 6).perYear, 9)
  })
})
