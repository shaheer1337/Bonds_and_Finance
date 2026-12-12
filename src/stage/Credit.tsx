import { useSmooth } from '../anim.ts'
import { FACE } from '../bond/curve.ts'
import { creditPrice, expectedPayment, promisedYield } from '../bond/credit.ts'
import type { Credit } from '../bond/credit.ts'
import { usd } from '../format.ts'

const W = 760
const H = 330
const BASE = 270
const TOP = 46
const pct = (value: number, digits = 2) => `${value.toFixed(digits)}%`

/**
 * What you pay today, and the two ways the year can end: paid in full, or a
 * default and a partial recovery. Each outcome's bar is as wide as its chance.
 * The average payment can be drawn across them.
 */
export function OutcomeChart({
  credit,
  show,
}: {
  credit: Credit
  show: { risk: boolean; recovery: boolean; expected: boolean; price: boolean }
}) {
  const eased = useSmooth({
    safe: credit.safePct,
    p: show.risk ? credit.defaultPct : 0,
    r: credit.recovery,
    recoveryOn: show.recovery ? 1 : 0,
    expectedOn: show.expected ? 1 : 0,
    priceOn: show.price ? 1 : 0,
  })
  const live = { safePct: eased.safe, defaultPct: eased.p, recovery: eased.r }
  const yOf = (value: number) => BASE - (value / 110) * (BASE - TOP)
  const avg = expectedPayment(live)
  const today = creditPrice(live)
  const pairX = 470
  const pairW = 200
  const paidW = Math.max(8, pairW * (1 - eased.p / 100))
  const lostW = Math.max(0, pairW - paidW)
  const lostShown = eased.p > 0.05

  return (
    <svg
      className="chart outcome-chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Promised $100 in a year. ${pct(credit.defaultPct, 0)} chance of default, recovering ${usd(credit.recovery, 0)}. Average payment ${usd(
        expectedPayment(credit),
        2,
      )}, price today ${usd(creditPrice(credit), 2)}.`}
    >
      <line className="axis" x1={60} x2={W - 40} y1={BASE} y2={BASE} />
      <text className="end-label" x={130} y={BASE + 28} textAnchor="middle">
        Today
      </text>
      <text className="end-label" x={pairX + pairW / 2} y={BASE + 28} textAnchor="middle">
        In 1 year
      </text>

      <g opacity={eased.priceOn}>
        <rect className="today-bar" x={100} y={yOf(today)} width={60} height={BASE - yOf(today)} rx={3} />
        <text className="today-label" x={130} y={yOf(today) - 10} textAnchor="middle">
          pay {usd(today, 2)}
        </text>
      </g>

      <rect className="paid-bar" x={pairX} y={yOf(FACE)} width={paidW} height={BASE - yOf(FACE)} rx={3} />
      <text className="paid-label" x={pairX + paidW / 2} y={yOf(FACE) - 26} textAnchor="middle">
        $100
      </text>
      <text className="chance-label" x={pairX + paidW / 2} y={yOf(FACE) - 10} textAnchor="middle">
        {pct(100 - eased.p, 0)} chance
      </text>

      {lostShown ? (
        <g>
          <rect className="lost-outline" x={pairX + paidW + 4} y={yOf(FACE)} width={Math.max(0, lostW - 4)} height={BASE - yOf(FACE)} rx={3} />
          <rect
            className="lost-bar"
            opacity={eased.recoveryOn}
            x={pairX + paidW + 4}
            y={yOf(eased.r)}
            width={Math.max(0, lostW - 4)}
            height={BASE - yOf(eased.r)}
            rx={3}
          />
          <text className="lost-label" x={pairX + pairW + 12} y={yOf(eased.recoveryOn > 0.5 ? eased.r : FACE) + 4}>
            {eased.recoveryOn > 0.5 ? usd(eased.r, 0) : 'default'}
          </text>
          <text className="chance-label lost" x={pairX + pairW + 12} y={yOf(eased.recoveryOn > 0.5 ? eased.r : FACE) + 20}>
            {pct(eased.p, 0)} chance
          </text>
        </g>
      ) : null}

      <g opacity={eased.expectedOn}>
        <line className="avg-line" x1={pairX - 30} x2={pairX + pairW + 20} y1={yOf(avg)} y2={yOf(avg)} />
        <text className="avg-label" x={pairX - 38} y={yOf(avg) + 4} textAnchor="end">
          average {usd(avg, 2)}
        </text>
      </g>
    </svg>
  )
}

/** A yield split into the safe part and the credit spread on top. */
export function SpreadBar({ name, credit, split = true, max = 14 }: { name?: string; credit: Credit; split?: boolean; max?: number }) {
  const eased = useSmooth({ safe: credit.safePct, total: promisedYield(credit), split: split ? 1 : 0 })
  const top = Math.max(max, eased.total)
  const spread = Math.max(0, eased.total - eased.safe)
  return (
    <div className="spread-row">
      {name ? <span className="spread-name">{name}</span> : null}
      <span className="spread-track">
        <span className="spread-safe" style={{ width: `${(eased.safe / top) * 100}%` }} />
        <span className="spread-extra" style={{ width: `${(spread / top) * 100}%`, opacity: 0.35 + 0.65 * eased.split }} />
      </span>
      <span className="spread-value">
        {pct(eased.total)}
        {split ? <small> = {pct(eased.safe)} + {pct(spread)}</small> : null}
      </span>
    </div>
  )
}

/** Rating grades with rough yearly default odds, for illustration. */
const RATINGS = [
  { grade: 'AAA', odds: 10000 },
  { grade: 'AA', odds: 5000 },
  { grade: 'A', odds: 2000 },
  { grade: 'BBB', odds: 700 },
  { grade: 'BB', odds: 170 },
  { grade: 'B', odds: 33 },
  { grade: 'CCC', odds: 4 },
]

export function RatingLadder({ junk }: { junk: boolean }) {
  return (
    <div className="ratings">
      {RATINGS.map((row, i) => {
        const high = i >= 4
        return (
          <div key={row.grade} className={`rating-row${high ? ' junk' : ''}${high && junk ? ' lit' : ''}`}>
            <span className="rating-grade">{row.grade}</span>
            <span className="rating-meter">
              <span style={{ width: `${Math.max(3, (Math.log10(10000 / row.odds) / Math.log10(10000 / 4)) * 100)}%` }} />
            </span>
            <span className="rating-odds">about 1 in {row.odds.toLocaleString('en-US')} default in a year</span>
          </div>
        )
      })}
      <div className="rating-split">
        <span>Investment grade: AAA to BBB</span>
        <span className={junk ? 'lit' : ''}>High-yield, or junk: BB and below</span>
      </div>
    </div>
  )
}
