import { creditPrice, creditSpread } from './credit.ts'

/** One group of lenders, in the order they are paid. Amounts are in $ millions. */
export type Layer = { id: string; name: string; owed: number }

/**
 * Shares out what is left after a failure: each layer is paid in full before
 * the next gets anything. Whatever remains after the last goes to the owners.
 */
export function shareOut(left: number, layers: Layer[]): { paid: number[]; owners: number } {
  let rest = Math.max(0, left)
  const paid = layers.map((layer) => {
    const amount = Math.min(rest, layer.owed)
    rest -= amount
    return amount
  })
  return { paid, owners: rest }
}

/** What each layer recovers per $100 it is owed. A layer owed nothing counts as fully paid. */
export function recoveries(left: number, layers: Layer[]): number[] {
  return shareOut(left, layers).paid.map((paid, i) => (layers[i].owed > 0 ? (paid / layers[i].owed) * 100 : 100))
}

/** A one-year bond's price, spread and return each way the year can end, given its recovery. */
export function outcome(defaultPct: number, recovery: number, safePct: number) {
  const credit = { safePct, defaultPct, recovery }
  const price = creditPrice(credit)
  return {
    price,
    spread: creditSpread(credit),
    ifPaid: (100 / price - 1) * 100,
    ifFails: (recovery / price - 1) * 100,
  }
}
