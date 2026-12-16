import { useState } from 'react'
import type { ReactNode } from 'react'
import { useSmooth } from './anim.ts'
import { durationOf, modifiedOf, PLAIN, priceOf, spreadOf, walk, yieldOf } from './bond/maker.ts'
import type { Design, Step, StepId } from './bond/maker.ts'
import { usd } from './format.ts'
import { C, M, P, Y } from './stage/Formula.tsx'
import { CouponSlider, MaturitySlider, Slider } from './stage/Slider.tsx'

const pct = (value: number, digits = 2) => `${value.toFixed(digits)}%`
const NAMES: Record<StepId, string> = { coupon: 'Coupon', maturity: 'Maturity', market: 'Market yield', credit: 'Credit risk' }
const TONES: Record<StepId, string> = { coupon: 'coupon', maturity: 'maturity', market: 'yield', credit: 'risk' }

/** One sentence per step: what changed from the plain bond, and why it moved the price. */
function reason(step: Step, design: Design): ReactNode {
  const up = step.change > 0.005
  const down = step.change < -0.005
  const amount = <strong>{usd(Math.abs(step.change), 2)}</strong>
  switch (step.id) {
    case 'coupon':
      if (!up && !down) return <>Same <C>$5</C> coupon as the plain bond, so no change.</>
      return (
        <>
          It pays <C>${design.couponPct.toFixed(1)}</C> a year instead of <C>$5</C>. {up ? 'More' : 'Less'} cash every year,
          against the same 5% yield, so it is worth {amount} {up ? 'more' : 'less'}.
        </>
      )
    case 'maturity': {
      if (!up && !down) {
        return design.years === PLAIN.years ? (
          <>Same 10 years as the plain bond, so no change.</>
        ) : (
          <>
            {design.years} years instead of 10, but the coupon equals the yield, so the bond is worth <P>$100</P> at any{' '}
            <M>maturity</M>.
          </>
        )
      }
      const longer = design.years > PLAIN.years
      const rich = design.couponPct > PLAIN.safePct
      return (
        <>
          {design.years} years instead of 10: {longer ? 'more' : 'fewer'} years of a coupon that is{' '}
          {rich ? 'above' : 'below'} the 5% yield. {rich ? 'A good deal' : 'A poor deal'} that lasts{' '}
          {longer ? 'longer' : 'less long'} is worth {amount} {up ? 'more' : 'less'}.
        </>
      )
    }
    case 'market':
      if (!up && !down) return <>The market <Y /> is the same 5%, so no change.</>
      return (
        <>
          Safe bonds now yield <Y>{pct(design.safePct, 1)}</Y> instead of 5%. Every payment is discounted {down ? 'harder' : 'more gently'}
          , so the price {down ? 'falls' : 'rises'} {amount}. Its duration of {durationOf({ ...design, defaultPct: 0 }).toFixed(1)}{' '}
          years sets how hard that hits.
        </>
      )
    case 'credit':
      if (design.defaultPct <= 0) return <>No chance of default, like the plain bond, so no change.</>
      return (
        <>
          A {pct(design.defaultPct, 1)} chance a year of default, getting back ${design.recovery.toFixed(0)} per $100. Investors want{' '}
          <strong className="tone-risk">{pct(spreadOf(design))}</strong> extra a year for that risk, the spread, so the price
          drops {amount}.
        </>
      )
  }
}

const W = 760
const H = 300
const L = 70
const R = 30
const T = 30
const B = 50

/** A waterfall: the plain bond's $100, each change in turn, then the designed bond's price. */
function Waterfall({ design }: { design: Design }) {
  const steps = walk(design)
  const final = priceOf(design)
  const eased = useSmooth({
    s0: steps[0].after,
    s1: steps[1].after,
    s2: steps[2].after,
    s3: steps[3].after,
  })
  const levels = [100, eased.s0, eased.s1, eased.s2, eased.s3]
  const lo0 = Math.min(...levels, 100)
  const hi0 = Math.max(...levels, 100)
  const span = Math.max(10, hi0 - lo0)
  const lo = Math.max(0, lo0 - span * 0.25)
  const hi = hi0 + span * 0.25
  const plotW = W - L - R
  const plotH = H - T - B
  const slot = plotW / 6
  const yOf = (value: number) => T + (1 - (value - lo) / (hi - lo)) * plotH
  const barW = slot * 0.62
  const x = (i: number) => L + slot * (i + 0.5) - barW / 2
  const columns = [
    { name: 'Plain bond', from: lo, to: 100, kind: 'total' },
    ...steps.map((step, i) => ({ name: NAMES[step.id], from: levels[i], to: levels[i + 1], kind: TONES[step.id] })),
    { name: 'Your bond', from: lo, to: eased.s3, kind: 'total' },
  ]
  return (
    <svg
      className="chart waterfall"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`From the plain bond's $100 to your bond's ${usd(final, 2)}: ${steps
        .map((step) => `${NAMES[step.id]} ${step.change >= 0 ? '+' : '−'}${usd(Math.abs(step.change), 2)}`)
        .join(', ')}.`}
    >
      <line className="grid" x1={L} x2={L + plotW} y1={yOf(100)} y2={yOf(100)} />
      <text className="tick-label" x={L - 10} y={yOf(100) + 4} textAnchor="end">
        $100
      </text>
      {columns.map((col, i) => {
        const top = yOf(Math.max(col.from, col.to))
        const height = Math.max(2, Math.abs(yOf(col.from) - yOf(col.to)))
        const change = col.to - col.from
        const label = col.kind === 'total' ? usd(col.to, 2) : `${change >= 0 ? '+' : '−'}${usd(Math.abs(change), 2)}`
        return (
          <g key={col.name} className={`fall-col ${col.kind}${col.kind !== 'total' && change < 0 ? ' down' : ''}`}>
            <rect x={x(i)} y={top} width={barW} height={height} rx={4} />
            {i < columns.length - 1 ? (
              <line className="fall-link" x1={x(i) + barW} x2={x(i + 1)} y1={yOf(col.to)} y2={yOf(col.to)} />
            ) : null}
            <text className="fall-value" x={x(i) + barW / 2} y={top - 8} textAnchor="middle">
              {label}
            </text>
            <text className="fall-name" x={x(i) + barW / 2} y={H - 18} textAnchor="middle">
              {col.name}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/** Plain bond and yours, side by side. */
function Compare({ design }: { design: Design }) {
  const rows: [string, string, string][] = [
    ['Coupon', pct(PLAIN.couponPct, 1), pct(design.couponPct, 1)],
    ['Maturity', `${PLAIN.years} years`, `${design.years} years`],
    ['Safe yield', pct(PLAIN.safePct, 1), pct(design.safePct, 1)],
    ['Spread for risk', '—', design.defaultPct > 0 ? pct(spreadOf(design)) : '—'],
    ['Yield it is priced at', pct(yieldOf(PLAIN)), pct(yieldOf(design))],
    ['Duration', `${durationOf(PLAIN).toFixed(2)} years`, `${durationOf(design).toFixed(2)} years`],
    ['Price if rates rise 1%', `about −${modifiedOf(PLAIN).toFixed(1)}%`, `about −${modifiedOf(design).toFixed(1)}%`],
    ['Price', usd(priceOf(PLAIN), 2), usd(priceOf(design), 2)],
  ]
  return (
    <div className="compare-table" role="table" aria-label="The plain bond and your bond">
      <span className="compare-head" role="columnheader" />
      <span className="compare-head" role="columnheader">
        Plain bond
      </span>
      <span className="compare-head" role="columnheader">
        Your bond
      </span>
      {rows.map(([name, plain, yours]) => (
        <span key={name} className="compare-line" role="row">
          <span className="muted">{name}</span>
          <span className="num-cell">{plain}</span>
          <span className={`num-cell${plain !== yours ? ' changed' : ''}`}>{yours}</span>
        </span>
      ))}
    </div>
  )
}

/**
 * The bond maker: a sandbox. Start from the plain bond (10 years, 5% coupon,
 * 5% yield, no risk, $100), change anything, and see the price walk from
 * $100 to yours, each step with the reason it moved.
 */
export function Maker() {
  const [design, setDesign] = useState<Design>(PLAIN)
  const set = (patch: Partial<Design>) => setDesign((current) => ({ ...current, ...patch }))
  const steps = walk(design)
  return (
    <div className="maker">
      <p className="kicker">Prototype</p>
      <h1>Bond maker</h1>
      <p className="hub-blurb">
        Start from the plain bond: 10 years, a <C>5%</C> coupon, a <Y>5%</Y> yield and no risk, so it costs <P>$100</P>. Change
        anything, and see why your bond costs what it does.
      </p>
      <div className="maker-grid">
        <div className="maker-controls">
          <CouponSlider value={design.couponPct} onChange={(couponPct) => set({ couponPct })} />
          <MaturitySlider value={design.years} onChange={(years) => set({ years: Math.round(years) })} />
          <Slider label="Safe market yield" min={0} max={12} step={0.1} value={design.safePct} digits={1} suffix="%" tone="yield" onChange={(safePct) => set({ safePct })} />
          <Slider label="Default chance a year" min={0} max={20} step={0.5} value={design.defaultPct} digits={1} suffix="%" tone="risk" onChange={(defaultPct) => set({ defaultPct })} />
          <Slider label="Recovery if it defaults" min={0} max={100} step={5} value={design.recovery} digits={0} prefix="$" suffix="" tone="risk" onChange={(recovery) => set({ recovery })} />
          <button type="button" className="maker-reset" onClick={() => setDesign(PLAIN)} disabled={design === PLAIN}>
            Back to the plain bond
          </button>
        </div>
        <div className="maker-main">
          <Waterfall design={design} />
          <ol className="maker-reasons">
            {steps.map((step) => (
              <li key={step.id} className={Math.abs(step.change) > 0.005 ? 'active' : 'idle'}>
                <span className={`maker-step tone-${TONES[step.id]}`}>{NAMES[step.id]}</span>
                <span>{reason(step, design)}</span>
              </li>
            ))}
          </ol>
          <p className="maker-note">
            The steps always run in this order: coupon, maturity, market yield, credit risk. Each one is measured from where
            the step before left the price.
          </p>
          <Compare design={design} />
        </div>
      </div>
    </div>
  )
}
