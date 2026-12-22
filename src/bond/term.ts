import { FACE, solveYield } from './curve.ts'

/**
 * A simple yield curve. Investors expect one-year yields to drift from `now`
 * towards `later`, and want `premium` extra for a 30-year bond (less for
 * shorter ones, none for one year). All in percent.
 */
export type TermCurve = { now: number; later: number; premium: number }

export const LONGEST = 30
/** How much of the distance to `later` is still left after each year. */
const LEFT_PER_YEAR = 0.7

/** The one-year yield expected for a given year, the first year being today's. */
export const shortYield = ({ now, later }: TermCurve, year: number) => later + (now - later) * LEFT_PER_YEAR ** (year - 1)

/** Extra yield for tying money up: rises quickly at first, then levels off. */
export const premiumAt = ({ premium }: TermCurve, years: number) =>
  (premium * (1 - Math.exp(-(years - 1) / 8))) / (1 - Math.exp(-(LONGEST - 1) / 8))

/** The yearly yield that matches earning each of these one-year yields in turn. */
export function averageYield(yields: number[]): number {
  const growth = yields.reduce((total, y) => total * (1 + y / 100), 1)
  return (growth ** (1 / yields.length) - 1) * 100
}

/** The yield for one payment a whole number of years away. */
export function yieldFor(curve: TermCurve, years: number): number {
  const path = Array.from({ length: years }, (_, i) => shortYield(curve, i + 1))
  return averageYield(path) + premiumAt(curve, years)
}

/** Each payment of a bond, discounted at the yield for its own year. */
export function curvePayments(curve: TermCurve, bond: { years: number; couponPct: number }) {
  return Array.from({ length: bond.years }, (_, i) => {
    const year = i + 1
    const amount = bond.couponPct + (year === bond.years ? FACE : 0)
    const yieldPct = yieldFor(curve, year)
    return { year, amount, yieldPct, worth: amount / (1 + yieldPct / 100) ** year }
  })
}

export const curvePrice = (curve: TermCurve, bond: { years: number; couponPct: number }) =>
  curvePayments(curve, bond).reduce((sum, item) => sum + item.worth, 0)

/** The single yield that gives the same price: the bond's yield to maturity. */
export const curveYtm = (curve: TermCurve, bond: { years: number; couponPct: number }) =>
  solveYield(curvePrice(curve, bond), bond)
