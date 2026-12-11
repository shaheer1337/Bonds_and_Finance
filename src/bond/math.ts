/**
 * Fixed-coupon bond valued on a coupon date.
 *
 * The yield is a nominal annual yield to maturity, compounded once per coupon
 * period. Price is the present value of the coupons and the face value.
 * Macaulay duration is in years. Modified duration and convexity are defined
 * against that same annual yield, so a yield change of 0.01 is one percentage
 * point.
 *
 * On a coupon date there is no accrued interest, which is the case this model
 * prices. Clean price and invoice price are the same number.
 */

export type Frequency = 1 | 2

export type BondInput = {
  face: number
  /** Annual coupon rate, as a decimal. 0.05 is 5%. */
  couponRate: number
  /** Annual yield to maturity, as a decimal, compounded `frequency` times. */
  yieldRate: number
  years: number
  frequency: Frequency
}

export type Cashflow = {
  period: number
  timeYears: number
  coupon: number
  principal: number
  amount: number
  discountFactor: number
  presentValue: number
  weight: number
}

export type QuoteKind = 'par' | 'premium' | 'discount'

export type BondResult = {
  periods: number
  couponPerPeriod: number
  annualCoupon: number
  price: number
  pricePer100: number
  currentYield: number
  macaulayDuration: number
  modifiedDuration: number
  /** Annual convexity, in years squared. */
  convexity: number
  /** Absolute price change for a one basis point rise in yield. */
  dv01: number
  cashflows: Cashflow[]
  relationship: QuoteKind
}

export type PriceProjection = {
  linear: number
  quadratic: number
}

export function priceBond(input: BondInput): BondResult {
  const frequency = input.frequency
  const periods = Math.round(input.years * frequency)
  if (periods < 1 || !Number.isFinite(input.face) || input.face <= 0) {
    throw new Error('Bond inputs are out of range')
  }

  const periodicYield = input.yieldRate / frequency
  if (!(periodicYield > -1)) {
    throw new Error('Yield is too low to discount')
  }

  const couponPerPeriod = (input.couponRate * input.face) / frequency
  const growth = 1 + periodicYield
  const cashflows: Cashflow[] = []
  let price = 0
  let weightedTime = 0
  let convexitySum = 0

  for (let period = 1; period <= periods; period += 1) {
    const principal = period === periods ? input.face : 0
    const amount = couponPerPeriod + principal
    const discountFactor = growth ** -period
    const presentValue = amount * discountFactor
    price += presentValue
    weightedTime += (period / frequency) * presentValue
    convexitySum += period * (period + 1) * presentValue
    cashflows.push({
      period,
      timeYears: period / frequency,
      coupon: couponPerPeriod,
      principal,
      amount,
      discountFactor,
      presentValue,
      weight: 0,
    })
  }

  const macaulayDuration = weightedTime / price
  const modifiedDuration = macaulayDuration / growth
  const convexity = convexitySum / (price * frequency * frequency * growth * growth)
  const dv01 = modifiedDuration * price * 0.0001
  const annualCoupon = input.couponRate * input.face
  const currentYield = annualCoupon / price

  let relationship: QuoteKind
  if (Math.abs(input.couponRate - input.yieldRate) <= 1e-10) relationship = 'par'
  else if (input.couponRate > input.yieldRate) relationship = 'premium'
  else relationship = 'discount'

  for (const cashflow of cashflows) {
    cashflow.weight = cashflow.presentValue / price
  }

  return {
    periods,
    couponPerPeriod,
    annualCoupon,
    price,
    pricePer100: (price / input.face) * 100,
    currentYield,
    macaulayDuration,
    modifiedDuration,
    convexity,
    dv01,
    cashflows,
    relationship,
  }
}

export function priceAtYield(input: BondInput, yieldRate: number): number {
  return priceBond({ ...input, yieldRate }).price
}

/** Taylor estimate of price after an annual-yield change, in decimal. */
export function projectPrice(
  price: number,
  modifiedDuration: number,
  convexity: number,
  yieldChange: number,
): PriceProjection {
  const linear = price * (1 - modifiedDuration * yieldChange)
  const quadratic =
    price * (1 - modifiedDuration * yieldChange + 0.5 * convexity * yieldChange * yieldChange)
  return { linear, quadratic }
}
