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
/** A plain-terms bond (no default risk) as a design, for opening a lab's bond in the bond maker. */
export const fromTerms = (terms: { couponPct: number; years: number; yieldPct: number }): Design => ({
  couponPct: terms.couponPct,
  years: terms.years,
  safePct: terms.yieldPct,
  defaultPct: 0,
  recovery: 40,
})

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

/** One change: its price before and after, and the bond as it stood before and after (for explaining why). */
export type Step = { id: StepId; before: number; after: number; change: number; start: Design; end: Design }

/** The order the explanation runs in, unless the reader picks another. */
export const DEFAULT_ORDER: StepId[] = ['coupon', 'maturity', 'market', 'credit']

/** Copies one aspect of `to` onto a bond. */
const APPLY: Record<StepId, (bond: Design, to: Design) => Design> = {
  coupon: (bond, to) => ({ ...bond, couponPct: to.couponPct }),
  maturity: (bond, to) => ({ ...bond, years: to.years }),
  market: (bond, to) => ({ ...bond, safePct: to.safePct }),
  credit: (bond, to) => ({ ...bond, defaultPct: to.defaultPct, recovery: to.recovery }),
}

/**
 * How the price gets from one bond (`from`, the plain bond unless another is
 * given) to another, one change at a time in the given order. Each step's
 * effect depends on the ones before it, so changing the order changes how
 * the total is split, never the total itself.
 */
export function walk(to: Design, from: Design = PLAIN, order: StepId[] = DEFAULT_ORDER): Step[] {
  let current = from
  return order.map((id) => {
    const next = APPLY[id](current, to)
    const before = priceOf(current)
    const after = priceOf(next)
    const start = current
    current = next
    return { id, before, after, change: after - before, start, end: next }
  })
}

/** The bond with every rate moved by `shift` percentage points, as when the market moves. */
export const shifted = (design: Design, shift: number): Design => ({ ...design, safePct: Math.max(0, design.safePct + shift) })
