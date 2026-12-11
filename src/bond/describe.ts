import type { BondResult } from './math.ts'
import type { WorkshopState } from './model.ts'
import { basisPoints, money, percent, points, yearLabel } from '../format.ts'

export function describeInstrument(state: WorkshopState, result: BondResult): string[] {
  const price = money(result.price, 2)
  const face = money(state.face, 0)
  const lines: string[] = []

  if (result.relationship === 'par') {
    lines.push(`The coupon rate matches the yield, so the bond is worth its face value. You pay ${face}.`)
  } else if (result.relationship === 'premium') {
    lines.push(
      `The coupon is higher than the yield, so buyers pay more than face. The price is ${price}, above the face value of ${face}.`,
    )
  } else {
    lines.push(
      `The coupon is lower than the yield, so buyers pay less than face. The price is ${price}, below the face value of ${face}.`,
    )
  }

  if (state.couponPercent === 0) {
    lines.push(
      'This bond pays no coupon. You earn the yield by paying less than face today and receiving face at maturity.',
    )
  } else {
    lines.push(
      `Current yield is ${percent(result.currentYield)}. That is this year's coupon divided by today's price. Yield to maturity is ${points(state.yieldPercent)}. That rate prices every coupon and the repayment of face, so it is the yield on the curve below.`,
    )
  }

  return lines
}

export function describeCashflows(state: WorkshopState, result: BondResult): string {
  const face = money(state.face, 0)
  if (state.couponPercent === 0) {
    return `There are no coupons. The only payment is the face value of ${face}, due in ${yearLabel(state.years)}. Moving the yield does not change this payment. It changes what the payment is worth today.`
  }
  const cadence = state.frequency === 1 ? 'once a year' : 'twice a year'
  return `You receive ${money(result.couponPerPeriod, 2)} ${cadence}. Those coupons are fixed by the contract. On the last date you also receive the face value of ${face} back. Moving the yield does not change these bars. Yield changes what they are worth today, not what the issuer pays.`
}

export function describePrice(state: WorkshopState, result: BondResult): string {
  const first = result.cashflows[0]
  const last = result.cashflows[result.cashflows.length - 1]
  if (!first || !last) return ''
  if (state.couponPercent === 0) {
    return `The only payment is ${money(last.amount, 2)}, due in ${yearLabel(last.timeYears)}. Discounting it makes that payment worth ${money(last.presentValue, 2)} today, and that is the whole price.`
  }
  if (state.yieldPercent === 0) {
    return 'The yield is zero, so every discount factor is 1. The price is the sum of the cashflows, with nothing taken off for waiting.'
  }
  return `The first payment is ${money(first.amount, 2)}, due in ${yearLabel(first.timeYears)}. Discounting it by (1 + ${points(state.yieldPercent)} / ${state.frequency})^${first.period} makes it worth ${money(first.presentValue, 2)} today. The last payment is ${money(last.amount, 2)} and is mostly the face value. Waiting cuts it to ${money(last.presentValue, 2)}. The price, ${money(result.price, 2)}, is the sum of every discounted payment.`
}

export function describeCurve(state: WorkshopState, result: BondResult): string {
  const place =
    result.relationship === 'par'
      ? 'on the face-value line'
      : result.relationship === 'premium'
        ? 'above the face-value line'
        : 'below the face-value line'
  return `Each point on the curve is this same bond at a different yield. The dot is your bond: a yield of ${points(state.yieldPercent)} gives a price of ${money(result.price, 2)}, ${place}. Raising the yield lowers the price, because the same future payments are discounted more.`
}

export function describeMacaulay(state: WorkshopState, result: BondResult): string {
  const duration = result.macaulayDuration.toFixed(2)
  if (state.couponPercent === 0) {
    return `Macaulay duration is ${duration} years. Nothing arrives before maturity, so the balance point sits on the final payment, ${yearLabel(state.years)} from today.`
  }
  return `Macaulay duration is ${duration} years. It is the balance point of the bars. Each payment pulls that point toward the date the money arrives, in proportion to the payment's present value. Coupons arrive before maturity, so the balance point is earlier than ${yearLabel(state.years)}.`
}

export function describeModified(result: BondResult): string {
  const figure = result.modifiedDuration.toFixed(2)
  return `Modified duration is ${figure}. If the yield rises by one percentage point, the price falls by about ${figure}%. That is the slope of the tangent. The curve bends, so the real change is not exactly that.`
}

export function describeShock(fromPercent: number, toPercent: number, bps: number, gap: number): string {
  if (bps === 0) {
    return 'The shock is zero, so the estimate and the actual price are the same point. Move the shock to see the straight line leave the curve.'
  }
  const direction = bps > 0 ? 'rises' : 'falls'
  const gapSentence =
    Math.abs(gap) < 0.00005
      ? 'The straight-line estimate lands on the actual price.'
      : gap > 0
        ? `The actual price is ${money(gap, 2)} higher than the straight-line estimate. The curve bends away from the tangent, and that bend is convexity.`
        : `The actual price is ${money(Math.abs(gap), 2)} lower than the straight-line estimate.`
  return `If the yield ${direction} by ${basisPoints(bps)}, from ${points(fromPercent)} to ${points(toPercent)}, duration draws a straight estimate and a full repricing gives the point on the curve. ${gapSentence}`
}
