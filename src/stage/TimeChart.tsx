import type { ReactNode } from 'react'
import { useSmooth } from '../anim.ts'
import { FACE, grown, price } from '../bond/curve.ts'
import type { Terms } from '../bond/curve.ts'
import { factor, usd, usdShort } from '../format.ts'

/**
 * Money over time: what you pay today on the left, what you get back on the
 * right. The same chart stays on screen across scenes and turns layers on as
 * the story needs them, so each new idea is added to a picture you already
 * know.
 */
export type TimeLayers = {
  /** The 100 repaid at the end. */
  face?: boolean
  /** The price bar at Today. 'hidden' keeps the slot empty. */
  price?: 'hidden' | 'unknown' | 'value'
  /** Bracket between the price and the 100. */
  gap?: boolean
  /** The price growing at the yield until it reaches the end value. */
  growth?: boolean
  /** Year ticks along the axis. */
  years?: boolean
  /** Coupon bars at every year. */
  coupons?: boolean
  /** Shrink every payment to what it is worth today. */
  discount?: boolean
  /** Build the price bar out of the discounted payments. */
  stack?: boolean
  /** Write the amount over every payment. */
  values?: boolean
  /** How the right-hand end is named. */
  end?: 'later' | 'one-year' | 'maturity'
}

const W = 760
const H = 340
const L = 96
const R = 56
const T = 44
const B = 58
const TOP_VALUE = 118
const MAX_LABELLED = 12

const yOf = (value: number) => T + (1 - value / TOP_VALUE) * (H - T - B)
const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

function yearStep(years: number): number {
  if (years <= 10) return 1
  if (years <= 20) return 2
  return 5
}

export function TimeChart({ terms, layers }: { terms: Terms; layers: TimeLayers }) {
  const eased = useSmooth({
    ...terms,
    face: layers.face ? 1 : 0,
    price: layers.price && layers.price !== 'hidden' ? 1 : 0,
    gap: layers.gap ? 1 : 0,
    growth: layers.growth ? 1 : 0,
    coupons: layers.coupons ? 1 : 0,
    discount: layers.discount ? 1 : 0,
    stack: layers.stack ? 1 : 0,
  })
  // Everything below is drawn from eased values only, so the axis, the bars
  // and the labels always move together.
  const years = Math.max(1, eased.years)
  const whole = Math.max(1, Math.round(terms.years))
  const plotW = W - L - R
  const xOf = (year: number) => L + (year / years) * plotW
  const bar = Math.max(9, Math.min(34, (plotW / years) * 0.5))
  const base = yOf(0)
  const growth = 1 + eased.yieldPct / 100
  const coupon = eased.couponPct * eased.coupons
  const today = price({ yieldPct: eased.yieldPct, years, couponPct: coupon })
  const shrink = (year: number) => 1 - eased.discount * (1 - growth ** -year)
  const showValues = layers.values && whole <= MAX_LABELLED
  const worthToday = eased.discount > 0.5

  // Coupons before maturity. Each fades as the maturity date reaches it, so
  // changing maturity never makes a bar jump.
  const early: { year: number; fade: number }[] = []
  for (let year = 1; year < years - 0.02; year += 1) early.push({ year, fade: clamp01((years - year) / 0.6) })

  const bars: ReactNode[] = []
  const labels: ReactNode[] = []
  if (coupon > 0.01) {
    for (const { year, fade } of early) {
      const x = xOf(year) - bar / 2
      const top = yOf(coupon * shrink(year))
      bars.push(
        <g key={year} opacity={fade}>
          {eased.discount > 0.01 ? (
            <rect className="cash-ghost" opacity={eased.discount} x={x} y={yOf(coupon)} width={bar} height={base - yOf(coupon)} />
          ) : null}
          <rect className="coupon-bar" x={x} y={top} width={bar} height={base - top} />
        </g>,
      )
      if (showValues) {
        labels.push(
          <text key={year} className="pay-label" opacity={fade} x={xOf(year)} y={yOf(coupon) - 8} textAnchor="middle">
            {worthToday ? usd(coupon * growth ** -year, 2) : usdShort(coupon)}
          </text>,
        )
      }
    }
  }

  // The final payment rides on the end of the axis: the 100, plus the last
  // coupon on top of it.
  const endX = xOf(years)
  const endShrink = shrink(years)
  const faceTop = yOf(FACE * endShrink * eased.face)
  const finalTop = yOf((FACE * eased.face + coupon) * endShrink)
  const finalCash = FACE * eased.face + coupon
  const finalLabel = worthToday
    ? usd((FACE + coupon) * growth ** -years, 2)
    : coupon > 0.01
      ? `${usdShort(coupon)} + $100`
      : '$100'

  // Price bar at Today, either plain or built from the discounted payments.
  const priceHeight = (base - yOf(today)) * eased.price
  const pieces: ReactNode[] = []
  if (eased.stack > 0.01) {
    const rows = [{ key: 'end', value: (FACE + coupon) * growth ** -years, face: true }]
    for (const { year, fade } of [...early].reverse()) {
      rows.push({ key: String(year), value: coupon * growth ** -year * fade, face: false })
    }
    let floor = 0
    rows.forEach((row, i) => {
      const y0 = yOf(floor)
      const y1 = yOf(floor + row.value)
      pieces.push(
        <rect
          key={row.key}
          className={row.face ? 'stack-face' : i % 2 ? 'stack-coupon' : 'stack-coupon alt'}
          opacity={eased.stack}
          x={L - bar / 2}
          y={y1}
          width={bar}
          height={Math.max(0, y0 - y1)}
        />,
      )
      floor += row.value
    })
  }

  // Growth path: the price compounding once a year until the end.
  const path: string[] = []
  for (let i = 0; i <= 80; i += 1) {
    const t = (i / 80) * years
    path.push(`${i === 0 ? 'M' : 'L'} ${xOf(t).toFixed(2)} ${yOf(grown(today, eased.yieldPct, t)).toFixed(2)}`)
  }
  const hops: ReactNode[] = []
  if (eased.growth > 0.01) {
    const labelled = whole <= 6 ? whole : 2
    for (let year = 1; year <= years + 0.001; year += 1) {
      const labelX = xOf(year - 0.5)
      const clear = labelX - (L + bar / 2) > 34
      hops.push(
        <g key={year} opacity={eased.growth}>
          <circle className="hop-dot" cx={xOf(year)} cy={yOf(grown(today, eased.yieldPct, year))} r={3.5} />
          {year <= labelled && clear ? (
            <text className="hop-label" x={labelX} y={yOf(grown(today, eased.yieldPct, year - 0.5)) + 22} textAnchor="middle">
              ×{factor(Math.round(eased.yieldPct * 10) / 10)}
            </text>
          ) : null}
        </g>,
      )
    }
  }

  const ticks: ReactNode[] = []
  if (layers.years) {
    const step = yearStep(whole)
    for (let year = step; year < years - 0.4; year += step) {
      ticks.push(
        <g key={year} opacity={clamp01((years - 0.4 - year) / 0.5)}>
          <line className="tick" x1={xOf(year)} x2={xOf(year)} y1={base} y2={base + 6} />
          <text className="tick-label" x={xOf(year)} y={base + 22} textAnchor="middle">
            {year}
          </text>
        </g>,
      )
    }
  }

  const endLabel =
    layers.end === 'maturity'
      ? `Maturity · ${whole} ${whole === 1 ? 'year' : 'years'}`
      : layers.end === 'one-year'
        ? 'In 1 year'
        : 'Later'
  const priceTop = base - priceHeight
  const gapX = L + bar / 2 + 34
  const valueLabel = layers.price === 'unknown' ? '?' : usd(today, 2)

  return (
    <svg
      className="chart time-chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`You pay ${layers.price === 'value' ? usd(price(terms), 2) : 'a price'} today. ${
        terms.couponPct > 0 && layers.coupons ? `You receive ${usdShort(terms.couponPct)} every year and` : 'You receive'
      } $100 after ${whole} ${whole === 1 ? 'year' : 'years'}.`}
    >
      <line className="baseline draw" pathLength={1} x1={L - 40} x2={W - R + 30} y1={base} y2={base} />
      <circle className="today-dot" cx={L} cy={base} r={5} />
      <text className="end-label" x={L} y={base + 40} textAnchor="middle">
        Today
      </text>
      {eased.stack > 0.5 ? (
        <text className="stack-note" opacity={eased.stack} x={L} y={base + 56} textAnchor="middle">
          price = sum of solid bars
        </text>
      ) : null}
      <text className="end-label" x={endX + bar / 2 + 6} y={base + 40} textAnchor="end">
        {endLabel}
      </text>
      {ticks}

      {eased.gap > 0.01 || eased.growth > 0.01 ? (
        <line
          className="hundred-guide"
          opacity={Math.max(eased.gap, eased.growth * 0.6)}
          x1={L - bar / 2}
          x2={endX}
          y1={yOf(FACE)}
          y2={yOf(FACE)}
        />
      ) : null}

      {bars}
      {eased.discount > 0.01 && eased.face > 0.01 ? (
        <rect
          className="cash-ghost"
          opacity={eased.discount}
          x={endX - bar / 2}
          y={yOf(finalCash)}
          width={bar}
          height={base - yOf(finalCash)}
        />
      ) : null}
      {eased.face > 0.01 ? (
        <rect className="face-bar" opacity={eased.face} x={endX - bar / 2} y={faceTop} width={bar} height={base - faceTop} />
      ) : null}
      {coupon > 0.01 ? (
        <rect className="coupon-bar" x={endX - bar / 2} y={finalTop} width={bar} height={Math.max(0, faceTop - finalTop)} />
      ) : null}
      {labels}
      {eased.face > 0.02 ? (
        <text className="face-label" opacity={eased.face} x={endX} y={yOf(finalCash) - 10} textAnchor="middle">
          {finalLabel}
        </text>
      ) : null}

      {eased.growth > 0.01 ? (
        <path className="growth-path draw" pathLength={1} opacity={eased.growth} d={path.join(' ')} />
      ) : null}
      {hops}

      {pieces}
      {eased.price > 0.01 ? (
        <>
          <rect
            className={layers.price === 'unknown' ? 'price-bar unknown' : 'price-bar'}
            opacity={eased.price * (1 - eased.stack)}
            x={L - bar / 2}
            y={priceTop}
            width={bar}
            height={priceHeight}
          />
          <text className="price-label" opacity={eased.price} x={L} y={priceTop - 12} textAnchor="middle">
            {valueLabel}
          </text>
        </>
      ) : null}

      {eased.gap > 0.01 ? (
        <g opacity={eased.gap}>
          <line className="gap-line" x1={gapX} x2={gapX} y1={yOf(FACE)} y2={priceTop} />
          <line className="gap-line" x1={gapX - 5} x2={gapX + 5} y1={yOf(FACE)} y2={yOf(FACE)} />
          <line className="gap-line" x1={gapX - 5} x2={gapX + 5} y1={priceTop} y2={priceTop} />
          <text className="gap-label" x={gapX + 12} y={Math.max((yOf(FACE) + priceTop) / 2 + 5, yOf(FACE) + 18)}>
            +{usd(FACE - today, 2)}
          </text>
        </g>
      ) : null}
    </svg>
  )
}
