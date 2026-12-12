import { FACE } from './curve.ts'

/**
 * A one-year bond that promises $100 but might not pay in full. If the
 * borrower defaults, lenders recover part of the money. Investors here price
 * the average payment like a safe one, which leaves out the extra some
 * demand for the uncertainty itself, so real spreads run a little wider.
 */
export type Credit = {
  /** The yield on a bond that is certain to pay, in percent. */
  safePct: number
  /** Chance the borrower defaults within the year, in percent. */
  defaultPct: number
  /** What a lender gets back after a default, per $100 promised. */
  recovery: number
}

/** The average payment: $100 if all goes well, the recovery if not. */
export function expectedPayment({ defaultPct, recovery }: Credit): number {
  const p = defaultPct / 100
  return (1 - p) * FACE + p * recovery
}

/** Today's price: the average payment, valued like a safe one. */
export function creditPrice(credit: Credit): number {
  return expectedPayment(credit) / (1 + credit.safePct / 100)
}

/** The yield you earn if the borrower does pay the full $100, in percent. */
export function promisedYield(credit: Credit): number {
  return (FACE / creditPrice(credit) - 1) * 100
}

/** The extra yield over a safe bond, in percent: the price of the risk. */
export function creditSpread(credit: Credit): number {
  return promisedYield(credit) - credit.safePct
}
