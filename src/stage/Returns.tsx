import { useId } from 'react'
import { useSmooth } from '../anim.ts'
import { duration } from '../bond/curve.ts'
import type { Terms } from '../bond/curve.ts'
import { heldReturn, pieces } from '../bond/returns.ts'
import { usd } from '../format.ts'

const W = 760
const H = 340
const pct = (value: number, digits = 2) => `${value.toFixed(digits)}%`
const signed = (value: number) => `${value >= 0 ? '+' : '−'}${usd(Math.abs(value), 2)}`

/**
 * What you pay beside what you end with, stacked by where it came from:
 * your money back, the pull to $100, the coupons, and interest on coupons.
 */
export function ReturnStack({ terms, reinvest, show }: { terms: Terms; reinvest: number; show: number }) {
  const eased = useSmooth({
    yieldPct: terms.yieldPct,
    years: terms.years,
    couponPct: terms.couponPct,
    reinvest,
    pull: show >= 1 ? 1 : 0,
    coupons: show >= 2 ? 1 : 0,
    interest: show >= 3 ? 1 : 0,
  })
  const now = pieces({ yieldPct: eased.yieldPct, years: eased.years, couponPct: eased.couponPct }, eased.reinvest)
  const real = pieces(terms, reinvest)
  // The scale leaves room for every piece from the start, so bars never shrink as pieces are added.
  const base = 290
  const scale = 240 / Math.max(now.paid, now.end)
  const lost = Math.max(0, -now.pull) * eased.pull
  const parts = [
    { id: 'back', label: 'your money back', value: Math.min(now.paid, now.paid - lost), text: usd(now.paid - lost, 2), on: 1 },
    { id: 'pull', label: now.pull >= 0 ? 'pull to par' : 'pull to par, a loss', value: Math.max(0, now.pull) * eased.pull, text: signed(now.pull), on: eased.pull },
    { id: 'coupons', label: 'coupons', value: now.coupons * eased.coupons, text: signed(now.coupons), on: eased.coupons },
    { id: 'interest', label: 'interest on coupons', value: now.interest * eased.interest, text: signed(now.interest), on: eased.interest },
  ]
  let y = base
  const placed = parts.map((part) => {
    const height = part.value * scale
    y -= height
    return { ...part, height, y, labelY: y + height / 2 + 5 }
  })
  // Keep labels at least a line apart, working upwards, when their pieces are thin.
  for (let i = 1; i < placed.length; i += 1) placed[i].labelY = Math.min(placed[i].labelY, placed[i - 1].labelY - 21)
  const total = placed.reduce((sum, part) => sum + part.value, 0)
  return (
    <svg
      className="chart return-stack"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`You pay ${usd(real.paid, 2)}. Coupons ${usd(real.coupons, 2)}, pull to par ${signed(real.pull)}, interest on coupons ${usd(real.interest, 2)}. You end with ${usd(real.end, 2)}.`}
    >
      <line className="axis" x1={90} x2={W - 90} y1={base} y2={base} />
      <rect className="today-bar" x={150} y={base - now.paid * scale} width={90} height={now.paid * scale} rx={3} />
      <text className="stack-total" x={195} y={base - now.paid * scale - 10} textAnchor="middle">
        {usd(now.paid, 2)}
      </text>
      <text className="end-label" x={195} y={base + 26} textAnchor="middle">
        You pay
      </text>
      {placed.map((part) => (
        <g key={part.id} opacity={part.on}>
          <rect className={`stack-${part.id}`} x={390} y={part.y} width={90} height={Math.max(0, part.height)} />
          <text className={`stack-label ${part.id}`} x={496} y={part.labelY}>
            {part.text} {part.label}
          </text>
        </g>
      ))}
      <text className="stack-total" x={435} y={y - 10} textAnchor="middle">
        {usd(total, 2)}
      </text>
      <text className="end-label" x={435} y={base + 26} textAnchor="middle">
        You end with
      </text>
    </svg>
  )
}

const L = 70
const R = 40
const T = 30
const B = 50

/**
 * Your yearly return for each holding time if yields move right after you
 * buy. It crosses the original yield at about the bond's duration.
 */
export function HorizonChart({ terms, shift, mark }: { terms: Terms; shift: number; mark: boolean }) {
  const clip = useId()
  const eased = useSmooth({ yieldPct: terms.yieldPct, years: terms.years, couponPct: terms.couponPct, shift, mark: mark ? 1 : 0 })
  const live = { yieldPct: eased.yieldPct, years: eased.years, couponPct: eased.couponPct }
  const lo = live.yieldPct - 8
  const hi = live.yieldPct + 8
  const last = Math.max(2, live.years)
  const xOf = (year: number) => L + (year / last) * (W - L - R)
  const yOf = (value: number) => T + (1 - (value - lo) / (hi - lo)) * (H - T - B)
  const points = Array.from({ length: 80 }, (_, i) => 0.5 + ((last - 0.5) * i) / 79)
  const path = points.map((year, i) => `${i === 0 ? 'M' : 'L'} ${xOf(year).toFixed(1)} ${yOf(heldReturn(live, eased.shift, year)).toFixed(1)}`).join(' ')
  const balance = duration({ ...live, years: Math.max(1, Math.round(live.years)) })
  const step = last > 15 ? 5 : last > 8 ? 2 : 1
  const years = Array.from({ length: Math.floor(last / step) + 1 }, (_, i) => i * step)
  return (
    <svg
      className="chart horizon-chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`If yields move ${shift.toFixed(1)}%, selling after 1 year earns ${pct(heldReturn(terms, shift, 1))} a year; holding ${terms.years} years earns ${pct(heldReturn(terms, shift, terms.years))}. At about ${duration(terms).toFixed(1)} years it is ${pct(terms.yieldPct)} either way.`}
    >
      <defs>
        <clipPath id={clip}>
          <rect x={L} y={T} width={W - L - R} height={H - T - B} />
        </clipPath>
      </defs>
      {[-6, -3, 3, 6].map((gap) => (
        <g key={gap}>
          <line className="grid" x1={L} x2={W - R} y1={yOf(live.yieldPct + gap)} y2={yOf(live.yieldPct + gap)} />
          <text className="tick-label" x={L - 10} y={yOf(live.yieldPct + gap) + 4} textAnchor="end">
            {pct(live.yieldPct + gap, 1)}
          </text>
        </g>
      ))}
      <line className="horizon-promise" x1={L} x2={W - R} y1={yOf(live.yieldPct)} y2={yOf(live.yieldPct)} />
      <text className="horizon-promise-label" x={L - 10} y={yOf(live.yieldPct) + 4} textAnchor="end">
        {pct(live.yieldPct, 1)}
      </text>
      {years.map((year) => (
        <text key={year} className="tick-label" x={xOf(year)} y={H - B + 20} textAnchor="middle">
          {year}
        </text>
      ))}
      <text className="axis-title" x={(L + W - R) / 2} y={H - 8} textAnchor="middle">
        Years you hold it
      </text>
      <text className="axis-title" x={L} y={18}>
        Your return per year
      </text>
      <path className="horizon-line" d={path} clipPath={`url(#${clip})`} />
      <g opacity={eased.mark}>
        <line className="horizon-balance" x1={xOf(balance)} x2={xOf(balance)} y1={T} y2={H - B} />
        <circle className="horizon-dot" cx={xOf(balance)} cy={yOf(heldReturn(live, eased.shift, balance))} r={7} />
        <text className="horizon-balance-label" x={xOf(balance) - 10} y={T + 14} textAnchor="end">
          duration {balance.toFixed(1)} years
        </text>
      </g>
    </svg>
  )
}
