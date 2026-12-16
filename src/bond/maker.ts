import { creditSpread } from './credit.ts'
import { duration, modifiedDuration, price } from './curve.ts'

/** A bond the reader designs: its terms, the safe market yield, and the borrower's risk. */
export type Design = {
  couponPct: number
  years: number
  /** The yield on a bond certain to pay, in percent. */
  safePct: number
  /** Chance per year the borrower defaults, in percent. */
  defaultPct: number
  /** What a lender gets back after a default, per $100. */
  recovery: number
}

/** The plain bond everything is compared with: 10 years, 5% coupon, 5% yield, no risk. It costs $100. */
export const PLAIN: Design = { couponPct: 5, years: 10, safePct: 5, defaultPct: 0, recovery: 40 }

/**
 * The extra yield investors want for the risk, in percent. Each year is
 * treated like the one-year bond in the credit deep dive, so the spread is
 * that bond's spread, applied to every year.
 */
export function spreadOf(design: Design): number {
  if (design.defaultPct <= 0) return 0
  return creditSpread({ safePct: design.safePct, defaultPct: design.defaultPct, recovery: design.recovery })
}

/** The yield the bond is priced at: safe yield plus spread. */
export const yieldOf = (design: Design) => design.safePct + spreadOf(design)

export const priceOf = (design: Design) => price({ yieldPct: yieldOf(design), years: design.years, couponPct: design.couponPct })

export const durationOf = (design: Design) => duration({ yieldPct: yieldOf(design), years: design.years, couponPct: design.couponPct })

export const modifiedOf = (design: Design) =>
  modifiedDuration({ yieldPct: yieldOf(design), years: design.years, couponPct: design.couponPct })

export type StepId = 'coupon' | 'maturity' | 'market' | 'credit'

export type Step = { id: StepId; before: number; after: number; change: number }

/**
 * How the price gets from the plain bond's $100 to the reader's bond, one
 * change at a time, always in the same order: coupon, maturity, market
 * yield, then credit risk. Each step's effect depends on the ones before it,
 * so the order is fixed and stated.
 */
export function walk(design: Design): Step[] {
  const order: { id: StepId; apply: (d: Design) => Design }[] = [
    { id: 'coupon', apply: (d) => ({ ...d, couponPct: design.couponPct }) },
    { id: 'maturity', apply: (d) => ({ ...d, years: design.years }) },
    { id: 'market', apply: (d) => ({ ...d, safePct: design.safePct }) },
    { id: 'credit', apply: (d) => ({ ...d, defaultPct: design.defaultPct, recovery: design.recovery }) },
  ]
  let current = PLAIN
  return order.map(({ id, apply }) => {
    const next = apply(current)
    const before = priceOf(current)
    const after = priceOf(next)
    current = next
    return { id, before, after, change: after - before }
  })
}
