import { useSmooth } from '../anim.ts'
import { estimate, price } from '../bond/curve.ts'
import type { Terms } from '../bond/curve.ts'
import { usd } from '../format.ts'

const W = 760
const ROW = 64
const L = 210
const R = 110

export type MissBond = { name: string; terms: Terms }

/** How far the straight-line rule misses the real price, for each bond, after the same yield move. */
export const miss = (terms: Terms, shift: number) => price({ ...terms, yieldPct: terms.yieldPct + shift }) - estimate(terms, shift)

/**
 * One bar per bond: the gap between the real price and the straight-line
 * rule after a yield move. A longer bar means a curve that bends more.
 */
export function MissBars({ bonds, shift, max }: { bonds: MissBond[]; shift: number; max: number }) {
  const target: Record<string, number> = {}
  bonds.forEach((bond, i) => {
    target[`m${i}`] = miss(bond.terms, shift)
  })
  const eased = useSmooth(target)
  const H = bonds.length * ROW + 40
  const plotW = W - L - R

  return (
    <svg
      className="chart miss-bars"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`How far the straight-line rule misses the real price after a ${shift}% yield move: ${bonds
        .map((bond) => `${bond.name} ${usd(miss(bond.terms, shift), 2)}`)
        .join(', ')}.`}
    >
      <text className="miss-head" x={L} y={22}>
        Real price minus the straight-line rule
      </text>
      {bonds.map((bond, i) => {
        const value = eased[`m${i}`] ?? 0
        const y = 40 + i * ROW
        const w = Math.max(2, (Math.max(0, value) / max) * plotW)
        return (
          <g key={bond.name}>
            <text className="miss-name" x={L - 16} y={y + ROW / 2 - 2} textAnchor="end">
              {bond.name}
            </text>
            <text className="miss-sub" x={L - 16} y={y + ROW / 2 + 16} textAnchor="end">
              {usd(price(bond.terms), 2)} today
            </text>
            <rect className="miss-bar" x={L} y={y + 14} width={w} height={ROW - 28} rx={6} />
            <text className="miss-value" x={L + w + 10} y={y + ROW / 2 + 5}>
              +{usd(Math.max(0, value), 2)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
