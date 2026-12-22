import { useSmooth } from '../anim.ts'
import { averageYield, curvePayments, curvePrice, LONGEST, shortYield, yieldFor } from '../bond/term.ts'
import type { TermCurve } from '../bond/term.ts'
import { usd } from '../format.ts'

const W = 760
const H = 340
const L = 64
const R = 30
const T = 24
const B = 50
const TOP = 10
const pct = (value: number, digits = 2) => `${value.toFixed(digits)}%`
const YEARS = Array.from({ length: LONGEST }, (_, i) => i + 1)
const xOf = (year: number) => L + ((year - 0.5) / LONGEST) * (W - L - R)
const yOf = (value: number) => T + (1 - value / TOP) * (H - T - B)

/**
 * The yield curve: a yield for every maturity. Can also show the one-year
 * yields investors expect (bars), whose running average is the curve, and
 * the curve without its premium (dashed).
 */
export function TermChart({
  curve,
  show,
}: {
  curve: TermCurve
  show: { line: boolean; bars?: boolean; plain?: boolean; marks?: number[] }
}) {
  const eased = useSmooth({
    now: curve.now,
    later: curve.later,
    premium: curve.premium,
    line: show.line ? 1 : 0,
    bars: show.bars ? 1 : 0,
    plain: show.plain ? 1 : 0,
    // Labels sit on the side the curve bends away from: under a rising curve, over a falling one.
    under: curve.later + curve.premium >= curve.now ? 1 : 0,
  })
  const live = { now: eased.now, later: eased.later, premium: eased.premium }
  const path = (of: TermCurve) => YEARS.map((year, i) => `${i === 0 ? 'M' : 'L'} ${xOf(year).toFixed(1)} ${yOf(yieldFor(of, year)).toFixed(1)}`).join(' ')
  const barW = (W - L - R) / LONGEST - 5
  return (
    <svg
      className="chart term-chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Yields by maturity: 1 year ${pct(yieldFor(curve, 1))}, 2 years ${pct(yieldFor(curve, 2))}, 10 years ${pct(yieldFor(curve, 10))}, 30 years ${pct(yieldFor(curve, 30))}.`}
    >
      {[0, 2, 4, 6, 8, 10].map((value) => (
        <g key={value}>
          <line className="grid" x1={L} x2={W - R} y1={yOf(value)} y2={yOf(value)} />
          <text className="tick-label" x={L - 10} y={yOf(value) + 4} textAnchor="end">
            {value}%
          </text>
        </g>
      ))}
      {[1, 5, 10, 15, 20, 25, 30].map((year) => (
        <text key={year} className="tick-label" x={xOf(year)} y={H - B + 20} textAnchor="middle">
          {year}
        </text>
      ))}
      <text className="axis-title" x={(L + W - R) / 2} y={H - 8} textAnchor="middle">
        Years until repaid
      </text>
      <g opacity={eased.bars}>
        {YEARS.map((year) => {
          const value = shortYield(live, year)
          return <rect key={year} className="term-short" x={xOf(year) - barW / 2} y={yOf(value)} width={barW} height={yOf(0) - yOf(value)} rx={2} />
        })}
      </g>
      <path className="term-plain" d={path({ ...live, premium: 0 })} opacity={eased.plain} />
      <path className="term-line" d={path(live)} opacity={eased.line} />
      {(show.marks ?? []).map((year) => {
        const value = yieldFor(live, year)
        const end = year > 25
        return (
          <g key={year} className="term-mark">
            <circle cx={xOf(year)} cy={yOf(value)} r={7} />
            <text x={xOf(year) + (end ? 8 : 0)} y={yOf(value) + (end ? -16 : -16 + 44 * eased.under)} textAnchor={end ? 'end' : 'start'}>
              {year}-year {pct(value)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/** Two ways to put $100 away for two years: one bond, or one year twice. */
export function Routes({ first, second, both }: { first: number; second: number; both: boolean }) {
  const eased = useSmooth({ first, second, both: both ? 1 : 0 })
  const fair = averageYield([eased.first, eased.second])
  const mid = 100 * (1 + eased.first / 100)
  const end = mid * (1 + eased.second / 100)
  const X = [150, 410, 670]
  return (
    <svg
      className="chart routes"
      viewBox={`0 0 ${W} 300`}
      role="img"
      aria-label={`One year at ${pct(first, 1)} then one at ${pct(second, 1)} turns $100 into ${usd(100 * (1 + first / 100) * (1 + second / 100), 2)}. A two-year bond matches it at ${pct(averageYield([first, second]))} a year.`}
    >
      {['Today', 'In 1 year', 'In 2 years'].map((label, i) => (
        <text key={label} className="end-label" x={X[i]} y={285} textAnchor="middle">
          {label}
        </text>
      ))}
      <text className="routes-name" x={X[0]} y={34}>
        One year, then one year again
      </text>
      <line className="routes-line" x1={X[0]} x2={X[2]} y1={84} y2={84} />
      {[100, mid, end].map((value, i) => (
        <g key={X[i]}>
          <circle className="routes-dot" cx={X[i]} cy={84} r={7} />
          <text className="routes-money" x={X[i]} y={112} textAnchor="middle">
            {usd(value, 2)}
          </text>
        </g>
      ))}
      <text className="routes-yield" x={(X[0] + X[1]) / 2} y={72} textAnchor="middle">
        {pct(eased.first)}
      </text>
      <text className="routes-yield" x={(X[1] + X[2]) / 2} y={72} textAnchor="middle">
        {pct(eased.second)} expected
      </text>
      <g opacity={eased.both}>
        <text className="routes-name" x={X[0]} y={168}>
          One two-year bond
        </text>
        <line className="routes-line" x1={X[0]} x2={X[2]} y1={218} y2={218} />
        <circle className="routes-dot" cx={X[0]} cy={218} r={7} />
        <circle className="routes-dot" cx={X[2]} cy={218} r={7} />
        <text className="routes-money" x={X[0]} y={246} textAnchor="middle">
          $100.00
        </text>
        <text className="routes-money" x={X[2]} y={246} textAnchor="middle">
          {usd(end, 2)}
        </text>
        <text className="routes-yield" x={X[1]} y={206} textAnchor="middle">
          {pct(fair)} a year
        </text>
      </g>
    </svg>
  )
}

/** Each payment of a short bond with the yield for its own year, and what it is worth today. */
export function PaymentTable({ curve, bond, priced }: { curve: TermCurve; bond: { years: number; couponPct: number }; priced: boolean }) {
  return (
    <div className="term-table-wrap">
      <table className={priced ? 'term-table priced' : 'term-table'}>
        <thead>
          <tr>
            <th scope="col">Year</th>
            <th scope="col">Payment</th>
            <th scope="col">Yield for that year</th>
            <th scope="col">Worth today</th>
          </tr>
        </thead>
        <tbody>
          {curvePayments(curve, bond).map((item) => (
            <tr key={item.year}>
              <td>{item.year}</td>
              <td className="tone-coupon">{usd(item.amount, 2)}</td>
              <td className="tone-yield">{pct(item.yieldPct)}</td>
              <td className="tone-price">{usd(item.worth, 2)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={3}>
              Price
            </th>
            <td className="tone-price">{usd(curvePrice(curve, bond), 2)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
