import { useSmooth } from '../anim.ts'
import { outcome, shareOut } from '../bond/seniority.ts'
import type { Layer } from '../bond/seniority.ts'
import { usd } from '../format.ts'

const W = 760
const L = 170
const R = 150
const PLOT = W - L - R
const TONES = ['first', 'second', 'third']
const mil = (value: number) => `$${value.toFixed(0)}m`

/**
 * The queue after a failure. The top bar is the money left; it pours into the
 * lenders below in order. Each lender's outline is what it is owed.
 */
export function QueueChart({ left, layers, served, owners = false }: { left: number; layers: Layer[]; served: number; owners?: boolean }) {
  const target: Record<string, number> = { left, owners: owners ? 1 : 0 }
  layers.forEach((layer, i) => {
    target[`owed${i}`] = layer.owed
    target[`on${i}`] = served > i ? 1 : 0
  })
  const eased = useSmooth(target)
  const live = layers.map((layer, i) => ({ ...layer, owed: eased[`owed${i}`] }))
  const { paid, owners: rest } = shareOut(eased.left, live)
  const total = live.reduce((sum, layer) => sum + layer.owed, 0)
  const scale = PLOT / Math.max(120, total)
  let used = 0
  const row = 66
  const top = 104
  return (
    <svg
      className="chart queue-chart"
      viewBox={`0 0 ${W} 350`}
      role="img"
      aria-label={`${mil(left)} is left. ${layers.map((layer, i) => `${layer.name}: ${i < served ? mil(shareOut(left, layers).paid[i]) : 'waiting'} of ${mil(layer.owed)}`).join('. ')}.`}
    >
      <text className="queue-name" x={L - 16} y={45} textAnchor="end">
        Money left
      </text>
      <rect className="queue-left" x={L} y={24} width={eased.left * scale} height={34} rx={4} />
      {live.map((layer, i) => {
        const x = L + used * scale
        used += paid[i]
        return <rect key={layer.id} className={`queue-fill ${TONES[i]}`} x={x} y={24} width={paid[i] * scale} height={34} opacity={eased[`on${i}`]} />
      })}
      <text className="queue-value" x={L + eased.left * scale + 12} y={46}>
        {mil(eased.left)}
      </text>
      {live.map((layer, i) => {
        const y = top + i * row
        const on = eased[`on${i}`]
        const share = layer.owed > 0.01 ? (paid[i] / layer.owed) * 100 : 100
        return (
          <g key={layer.id}>
            <text className="queue-name" x={L - 16} y={y + 15} textAnchor="end">
              {i + 1}. {layer.name}
            </text>
            <text className="queue-sub" x={L - 16} y={y + 33} textAnchor="end">
              owed {mil(layer.owed)}
            </text>
            <rect className="queue-owed" x={L} y={y} width={layer.owed * scale} height={34} rx={4} />
            <rect className={`queue-fill ${TONES[i]}`} x={L} y={y} width={paid[i] * on * scale} height={34} rx={4} />
            <text className="queue-value" x={L + layer.owed * scale + 12} y={y + 22} opacity={on}>
              {usd(share, 0)} per $100
            </text>
          </g>
        )
      })}
      <g opacity={eased.owners}>
        <text className="queue-name" x={L - 16} y={top + 3 * row + 15} textAnchor="end">
          4. Owners
        </text>
        <rect className="queue-fill owners" x={L} y={top + 3 * row} width={rest * scale} height={24} rx={4} />
        <text className="queue-value" x={L + rest * scale + 12} y={top + 3 * row + 17}>
          {mil(rest)}
        </text>
      </g>
    </svg>
  )
}

const LOW = -100
const HIGH = 40

/** Both ways the year can end for each lender, as a return on what they paid, with the average marked. */
export function OutcomeRange({ rows, defaultPct, safePct }: { rows: { name: string; recovery: number }[]; defaultPct: number; safePct: number }) {
  const target: Record<string, number> = {}
  rows.forEach((row, i) => {
    const result = outcome(defaultPct, row.recovery, safePct)
    target[`good${i}`] = result.ifPaid
    target[`bad${i}`] = result.ifFails
  })
  const eased = useSmooth(target)
  const xOf = (value: number) => L + ((Math.max(LOW, Math.min(HIGH, value)) - LOW) / (HIGH - LOW)) * (W - L - 90)
  const signed = (value: number) => `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(0)}%`
  return (
    <svg
      className="chart range-chart"
      viewBox={`0 0 ${W} 300`}
      role="img"
      aria-label={rows
        .map((row) => {
          const result = outcome(defaultPct, row.recovery, safePct)
          return `${row.name}: ${signed(result.ifPaid)} if paid, ${signed(result.ifFails)} if the company fails`
        })
        .join('. ')}
    >
      <line className="range-average" x1={xOf(safePct)} x2={xOf(safePct)} y1={36} y2={250} />
      <text className="range-note" x={xOf(safePct)} y={24} textAnchor="middle">
        average +{safePct.toFixed(0)}%
      </text>
      {rows.map((row, i) => {
        const y = 70 + i * 72
        const good = xOf(eased[`good${i}`])
        const bad = xOf(eased[`bad${i}`])
        const wide = good - bad > 60
        return (
          <g key={row.name}>
            <text className="queue-name" x={L - 26} y={y + 5} textAnchor="end">
              {row.name}
            </text>
            <line className="range-line" x1={bad} x2={good} y1={y} y2={y} />
            <circle className="range-bad" cx={bad} cy={y} r={8} opacity={wide ? 1 : 0} />
            <circle className="range-good" cx={good} cy={y} r={8} />
            <text className="range-good" x={good + 16} y={y + 5}>
              {signed(eased[`good${i}`])}
            </text>
            <text className="range-bad" x={bad} y={y + 28} textAnchor="middle" opacity={wide ? 1 : 0}>
              {signed(eased[`bad${i}`])}
            </text>
          </g>
        )
      })}
      <text className="range-note" x={L} y={285}>
        <tspan className="range-bad">●</tspan> if the company fails
      </text>
      <text className="range-note" x={L + 220} y={285}>
        <tspan className="range-good">●</tspan> if it pays in full
      </text>
    </svg>
  )
}
