import { useSmooth } from '../anim.ts'
import { duration, payments } from '../bond/curve.ts'
import type { Terms } from '../bond/curve.ts'
import { usd } from '../format.ts'

const W = 760
const H = 320
const L = 56
const R = 44
const BEAM = 200
const TALL = 140

/**
 * The payments as weights on a beam, each as heavy as it is worth today.
 * The pivot that balances the beam sits at the bond's duration. With the
 * pivot in the middle, the beam tips toward the heavy end.
 */
export function Seesaw({ terms, pivot }: { terms: Terms; pivot: 'hidden' | 'middle' | 'balance' }) {
  const balance = duration(terms)
  const eased = useSmooth({
    yieldPct: terms.yieldPct,
    couponPct: terms.couponPct,
    years: terms.years,
    pivot: pivot === 'middle' ? terms.years / 2 : balance,
    pivotOn: pivot === 'hidden' ? 0 : 1,
    balance,
  })
  const plotW = W - L - R
  const xOf = (year: number) => L + (year / Math.max(1, eased.years)) * plotW
  const list = payments({ yieldPct: eased.yieldPct, years: terms.years, couponPct: eased.couponPct })
  const heaviest = Math.max(...list.map((item) => item.presentValue), 1)
  const width = Math.max(6, Math.min(34, (plotW / Math.max(1, terms.years)) * 0.55))
  const showValues = terms.years <= 12
  // Tip toward the heavy side while the pivot is off balance; level once it is under the balance point.
  const tilt = eased.pivotOn * Math.max(-9, Math.min(9, ((eased.balance - eased.pivot) / Math.max(1, eased.years)) * 40))
  const px = xOf(eased.pivot)

  return (
    <svg
      className="chart seesaw"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Each payment drawn as a weight, as heavy as it is worth today. They balance at ${balance.toFixed(2)} years, the bond's duration.`}
    >
      <g transform={`rotate(${tilt} ${px} ${BEAM})`}>
        <line className="beam" x1={xOf(0)} x2={xOf(eased.years)} y1={BEAM} y2={BEAM} />
        {list.map((item) => {
          const h = (item.presentValue / heaviest) * TALL
          const x = xOf(item.year)
          return (
            <g key={item.year}>
              <rect className={item.face > 0 ? 'weight last' : 'weight'} x={x - width / 2} y={BEAM - h} width={width} height={h} rx={3} />
              {showValues || item.face > 0 ? (
                <text className="weight-label" x={x} y={BEAM - h - 8} textAnchor="middle">
                  {usd(item.presentValue, 2)}
                </text>
              ) : null}
            </g>
          )
        })}
      </g>

      {eased.pivotOn > 0.01 ? (
        <g opacity={eased.pivotOn}>
          <path className="pivot" d={`M ${px} ${BEAM + 3} L ${px - 18} ${BEAM + 36} L ${px + 18} ${BEAM + 36} Z`} />
          <text className="pivot-label" x={px} y={BEAM + 56} textAnchor="middle">
            {pivot === 'balance' ? `duration ${eased.pivot.toFixed(2)} years` : 'middle'}
          </text>
        </g>
      ) : null}

      <line className="axis" x1={xOf(0)} x2={xOf(eased.years)} y1={H - 30} y2={H - 30} />
      {Array.from({ length: terms.years + 1 }, (_, year) => year)
        .filter((year) => terms.years <= 12 || year % 5 === 0 || year === terms.years)
        .map((year) => (
          <text key={year} className="tick-label" x={xOf(year)} y={H - 10} textAnchor="middle">
            {year === 0 ? 'Today' : year}
          </text>
        ))}
    </svg>
  )
}
