import { useSmooth } from '../anim.ts'
import { FACE, price } from '../bond/curve.ts'
import { usd } from '../format.ts'

const W = 760
const H = 340
const L = 76
const R = 40
const T = 30
const B = 52
const SAMPLES = 80

export type PullBond = { couponPct: number; yieldPct: number; label: string; tone: 'premium' | 'par' | 'discount' }

/**
 * Price against time, with the yield held still. Every path ends at $100
 * on the maturity date: pull to par. Up to three bonds, all with the same
 * maturity.
 */
export function PullChart({ years, bonds, passed }: { years: number; bonds: PullBond[]; passed: number }) {
  const slot = (i: number) => bonds[i] ?? bonds[0]
  const eased = useSmooth({
    years,
    passed: Math.min(passed, years),
    c0: slot(0).couponPct,
    y0: slot(0).yieldPct,
    c1: slot(1).couponPct,
    y1: slot(1).yieldPct,
    c2: slot(2).couponPct,
    y2: slot(2).yieldPct,
    on1: bonds.length > 1 ? 1 : 0,
    on2: bonds.length > 2 ? 1 : 0,
  })
  const shapes = [
    { couponPct: eased.c0, yieldPct: eased.y0, on: 1 },
    { couponPct: eased.c1, yieldPct: eased.y1, on: eased.on1 },
    { couponPct: eased.c2, yieldPct: eased.y2, on: eased.on2 },
  ]
  const at = (i: number, t: number) => price({ couponPct: shapes[i].couponPct, yieldPct: shapes[i].yieldPct, years: Math.max(0, eased.years - t) })

  const starts = shapes.flatMap((shape, i) => (shape.on > 0.01 ? [at(i, 0)] : []))
  const lo0 = Math.min(FACE, ...starts)
  const hi0 = Math.max(FACE, ...starts)
  const pad = Math.max((hi0 - lo0) * 0.12, 4)
  const lo = lo0 - pad
  const hi = hi0 + pad
  const plotW = W - L - R
  const plotH = H - T - B
  const xOf = (t: number) => L + (t / Math.max(1, eased.years)) * plotW
  const yOf = (p: number) => T + (1 - (p - lo) / (hi - lo)) * plotH
  const path = (i: number) => {
    const parts: string[] = []
    for (let k = 0; k <= SAMPLES; k += 1) {
      const t = (k / SAMPLES) * eased.years
      parts.push(`${k === 0 ? 'M' : 'L'} ${xOf(t).toFixed(2)} ${yOf(at(i, t)).toFixed(2)}`)
    }
    return parts.join(' ')
  }
  const step = years <= 12 ? 1 : 5
  const ticks = Array.from({ length: Math.floor(years / step) + 1 }, (_, k) => k * step)
  const span = hi - lo
  const yStep = span > 80 ? 20 : span > 35 ? 10 : 5
  const yTicks: number[] = []
  for (let tick = Math.ceil(lo / yStep) * yStep; tick <= hi; tick += yStep) yTicks.push(tick)

  // Labels: above a falling (premium) path, below a rising (discount) one, then nudged so none overlap.
  const GAP = 20
  const labels = bonds
    .map((bond, i) => ({ i, y: yOf(at(i, eased.passed)) + (bond.tone === 'discount' ? 24 : -14) }))
    .sort((a, b) => a.y - b.y)
  for (let k = 1; k < labels.length; k += 1) labels[k].y = Math.max(labels[k].y, labels[k - 1].y + GAP)
  const overflow = labels.length ? labels[labels.length - 1].y - (T + plotH - 6) : 0
  if (overflow > 0) labels.forEach((item) => (item.y -= overflow))
  // Slides with the dot, and stops short of the right edge rather than flipping sides.
  const labelX = Math.min(xOf(eased.passed) + 14, L + plotW - 190)

  return (
    <svg
      className="chart pull-chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Price as time passes with the yield held still. ${bonds
        .map((bond, i) => `${bond.label}: ${usd(at(i, 0), 2)} today, ${usd(at(i, eased.passed), 2)} after ${passed.toFixed(1)} years`)
        .join('. ')}. All end at $100.`}
    >
      {yTicks.map((tick) => (
        <g key={tick}>
          <line className="grid" x1={L} x2={L + plotW} y1={yOf(tick)} y2={yOf(tick)} />
          <text className="tick-label" x={L - 10} y={yOf(tick) + 4} textAnchor="end">
            {usd(tick, 0)}
          </text>
        </g>
      ))}
      {ticks.map((tick) => (
        <text key={tick} className="tick-label" x={xOf(tick)} y={T + plotH + 22} textAnchor="middle">
          {tick}
        </text>
      ))}
      <text className="axis-title" x={L + plotW / 2} y={H - 6} textAnchor="middle">
        Years passed
      </text>
      <line className="face-line" x1={L} x2={L + plotW} y1={yOf(FACE)} y2={yOf(FACE)} />
      <text className="maturity-tag" x={xOf(eased.years)} y={T - 10} textAnchor="middle">
        maturity
      </text>
      <line className="maturity-line" x1={xOf(eased.years)} x2={xOf(eased.years)} y1={T} y2={T + plotH} />
      <line className="now-line" x1={xOf(eased.passed)} x2={xOf(eased.passed)} y1={T} y2={T + plotH} />

      {bonds.map((bond, i) => (
        <g key={i} className={`pull ${bond.tone}`} opacity={shapes[i].on}>
          <path className="pull-path" d={path(i)} />
          <circle className="pull-dot" cx={xOf(eased.passed)} cy={yOf(at(i, eased.passed))} r={6.5} />
        </g>
      ))}
      {/* One label per bond rides with its dot: name and price together, kept apart from each other and inside the chart. */}
      {labels.map((item) => (
        <text key={item.i} className={`pull-label ${bonds[item.i].tone}`} x={labelX} y={item.y} opacity={shapes[item.i].on}>
          <tspan className="pull-tag">{bonds[item.i].label}</tspan>
          <tspan className="pull-value" dx={8}>
            {usd(at(item.i, eased.passed), 2)}
          </tspan>
        </text>
      ))}
    </svg>
  )
}
