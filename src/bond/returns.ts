import { FACE, price } from './curve.ts'
import type { Terms } from './curve.ts'

/** What yearly coupons are worth at the end when each is reinvested at `ratePct`. */
export function couponsGrown({ couponPct, years }: Pick<Terms, 'couponPct' | 'years'>, ratePct: number): number {
  const r = ratePct / 100
  return couponPct * (Math.abs(r) < 1e-9 ? years : ((1 + r) ** years - 1) / r)
}

/**
 * Where the money comes from when a bond is held to maturity: the coupons,
 * the move from today's price to $100, and the interest earned on coupons.
 */
export function pieces(terms: Terms, reinvestPct: number) {
  const paid = price(terms)
  const coupons = terms.couponPct * terms.years
  const pull = FACE - paid
  const interest = couponsGrown(terms, reinvestPct) - coupons
  const end = FACE + coupons + interest
  return { paid, coupons, pull, interest, end, gain: end - paid, perYear: ((end / paid) ** (1 / terms.years) - 1) * 100 }
}

/**
 * Yearly return if yields move by `shift` right after you buy, stay there,
 * and you sell after `held` years. Coupons are reinvested at the new yield.
 */
export function heldReturn(terms: Terms, shift: number, held: number): number {
  const yieldPct = terms.yieldPct + shift
  const end = price({ ...terms, yieldPct }) * (1 + yieldPct / 100) ** held
  return ((end / price(terms)) ** (1 / held) - 1) * 100
}
