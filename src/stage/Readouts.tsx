import { price } from '../bond/curve.ts'
import type { Terms } from '../bond/curve.ts'
import { usd } from '../format.ts'

/** Always one decimal, so readouts keep their width. */
const short = (value: number) => value.toFixed(1)

export type ParKind = 'par' | 'premium' | 'discount'

/** Compares the coupon with the yield: the quick test for above or below 100. */
export function parStatus(terms: Terms): { kind: ParKind; text: string } {
  const c = short(terms.couponPct)
  const y = short(terms.yieldPct)
  if (Math.abs(terms.couponPct - terms.yieldPct) < 0.05) {
    return { kind: 'par', text: `Coupon ${c}% = yield ${y}%, so the price is $100. A par bond.` }
  }
  if (terms.couponPct > terms.yieldPct) {
    return { kind: 'premium', text: `Coupon ${c}% > yield ${y}%, so the price is above $100. A premium bond.` }
  }
  return { kind: 'discount', text: `Coupon ${c}% < yield ${y}%, so the price is below $100. A discount bond.` }
}

export function ParChip({ terms }: { terms: Terms }) {
  const status = parStatus(terms)
  return (
    <p className={`chip chip-${status.kind}`} aria-live="polite">
      {status.text}
    </p>
  )
}

/**
 * How far each bond's price has moved since the yield was `fromYield`. Two
 * rows, short bond and long bond, so the difference in sensitivity is a
 * number you can read rather than a slope you have to judge.
 */
export function MoveReadout({ terms, fromYield, shortYears = 1 }: { terms: Terms; fromYield: number; shortYears?: number }) {
  const rows = [
    { name: `${shortYears}-year`, years: shortYears },
    { name: `${Math.round(terms.years)}-year`, years: terms.years },
  ].map((row) => {
    const before = price({ ...terms, years: row.years, yieldPct: fromYield })
    const after = price({ ...terms, years: row.years })
    return { ...row, before, after, change: (after / before - 1) * 100 }
  })
  const moved = Math.abs(terms.yieldPct - fromYield) > 1e-9
  return (
    <div className="moves" aria-live="polite">
      <div className="moves-head">
        {moved ? (
          <>
            Yield {short(fromYield)}% → <span className="tone-yield">{short(terms.yieldPct)}%</span>
          </>
        ) : (
          <>Move the yield away from {short(fromYield)}%</>
        )}
      </div>
      {rows.map((row) => (
        <div key={row.name} className="moves-row">
          <span className="moves-name">{row.name}</span>
          <span className="moves-price">
            {usd(row.before, 2)} → <span className="tone-price">{usd(row.after, 2)}</span>
          </span>
          <span className={row.change < -0.005 ? 'moves-change down' : row.change > 0.005 ? 'moves-change up' : 'moves-change'}>
            {row.change > 0.005 ? '+' : ''}
            {row.change.toFixed(1)}%
          </span>
        </div>
      ))}
    </div>
  )
}
