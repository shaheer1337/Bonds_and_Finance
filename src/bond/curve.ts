/**
 * Price per 100 of face for a bond with yearly coupons, valued on a coupon
 * date. Years may be fractional, which lets the charts animate smoothly
 * between whole-year maturities; at whole years this matches priceBond.
 */
export type Terms = {
  /** Yield to maturity in percent, such as 5 for 5%. */
  yieldPct: number
  /** Years until the 100 is repaid. */
  years: number
  /** Yearly coupon in percent of the 100 face. */
  couponPct: number
}

export const FACE = 100
export const YIELD_MAX = 12

export function price({ yieldPct, years, couponPct }: Terms): number {
  const y = yieldPct / 100
  const discount = (1 + y) ** -years
  const annuity = Math.abs(y) < 1e-9 ? years : (1 - discount) / y
  return couponPct * annuity + FACE * discount
}

export type Payment = {
  year: number
  coupon: number
  face: number
  amount: number
  /** What the payment is worth today. */
  presentValue: number
}

/** One payment per whole year, ending at maturity. */
export function payments({ yieldPct, years, couponPct }: Terms): Payment[] {
  const count = Math.max(1, Math.round(years))
  const growth = 1 + yieldPct / 100
  const list: Payment[] = []
  for (let year = 1; year <= count; year += 1) {
    const face = year === count ? FACE : 0
    const amount = couponPct + face
    list.push({ year, coupon: couponPct, face, amount, presentValue: amount * growth ** -year })
  }
  return list
}

/** Price after growing for `years` at the yield: what the price turns into. */
export function grown(start: number, yieldPct: number, years: number): number {
  return start * (1 + yieldPct / 100) ** years
}
