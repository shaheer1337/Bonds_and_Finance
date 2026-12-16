import { useState } from 'react'
import type { ReactNode } from 'react'
import { useSmooth } from './anim.ts'
import { DEFAULT_ORDER, durationOf, modifiedOf, PLAIN, priceOf, shifted, spreadOf, walk, yieldOf } from './bond/maker.ts'
import type { Design, Step, StepId } from './bond/maker.ts'
import { usd } from './format.ts'
import { C, M, P, Y } from './stage/Formula.tsx'
import { CouponSlider, MaturitySlider, Slider } from './stage/Slider.tsx'

/** "1 year", "20 years". */
const yrs = (count: number) => `${count} year${count === 1 ? '' : 's'}`
const pct = (value: number, digits = 2) => `${value.toFixed(digits)}%`
const signedPct = (value: number) => `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(2)}%`
const NAMES: Record<StepId, string> = { coupon: 'Coupon', maturity: 'Maturity', market: 'Market yield', credit: 'Credit risk' }
const TONES: Record<StepId, string> = { coupon: 'coupon', maturity: 'maturity', market: 'yield', credit: 'risk' }

/** A second bond to try: a riskier, longer, low-coupon bond, so a comparison shows something straight away. */
const SECOND: Design = { couponPct: 3, years: 20, safePct: 5, defaultPct: 2, recovery: 40 }

/**
 * One sentence per step: what changed, from what to what, and why that moved
 * the price. It reads the bond as it stood just before the step, since that
 * is what the change acted on.
 */
function reason(step: Step, baseName: string): ReactNode {
  const { start, end } = step
  const up = step.change > 0.005
  const down = step.change < -0.005
  const amount = <strong>{usd(Math.abs(step.change), 2)}</strong>
  const same = !up && !down
  switch (step.id) {
    case 'coupon':
      if (start.couponPct === end.couponPct) return <>Same coupon as {baseName}, so no change.</>
      return (
        <>
          It pays <C>${end.couponPct.toFixed(2)}</C> a year instead of <C>${start.couponPct.toFixed(2)}</C>.{' '}
          {up ? 'More' : 'Less'} cash every year, discounted the same way, so it is worth {amount} {up ? 'more' : 'less'}.
        </>
      )
    case 'maturity': {
      if (start.years === end.years) return <>Same {yrs(end.years)} as {baseName}, so no change.</>
      const longer = end.years > start.years
      if (same) {
        return (
          <>
            {yrs(end.years)} instead of {start.years}, but at this point the coupon matches the yield, so the bond is worth{' '}
            <P>$100</P> at any <M>maturity</M>.
          </>
        )
      }
      const rich = start.couponPct > yieldOf(start)
      return (
        <>
          {yrs(end.years)} instead of {start.years}: {longer ? 'more' : 'fewer'} years of a coupon that is{' '}
          {rich ? 'above' : 'below'} the {pct(yieldOf(start), 2)} yield. {rich ? 'A good deal' : 'A poor deal'} that lasts{' '}
          {longer ? 'longer' : 'less long'} is worth {amount} {up ? 'more' : 'less'}.
        </>
      )
    }
    case 'market':
      if (start.safePct === end.safePct) return <>The safe market <Y /> is the same, so no change.</>
      return (
        <>
          Safe bonds yield <Y>{pct(end.safePct, 1)}</Y> instead of <Y>{pct(start.safePct, 1)}</Y>. Every payment is discounted{' '}
          {down ? 'harder' : 'more gently'}, so the price {down ? 'falls' : 'rises'} {amount}. With a duration of{' '}
          {durationOf(start).toFixed(1)} years at this point, that is how hard it hits.
        </>
      )
    case 'credit': {
      if (start.defaultPct === end.defaultPct && start.recovery === end.recovery) return <>Same credit risk as {baseName}, so no change.</>
      if (end.defaultPct <= 0) {
        return <>No chance of default, so no spread is needed: the price {up ? 'rises' : 'changes'} {amount}.</>
      }
      return (
        <>
          A {pct(end.defaultPct, 1)} chance a year of default, getting back ${end.recovery.toFixed(0)} per $100. Investors want{' '}
          <strong className="tone-risk">{pct(spreadOf(end))}</strong> extra a year for that, the spread
          {start.defaultPct > 0 ? <> (it was {pct(spreadOf(start))})</> : null}, so the price {down ? 'drops' : 'rises'} {amount}.
        </>
      )
    }
  }
}

const W = 760
const H = 300
const L = 70
const R = 30
const T = 30
const B = 50

/** A waterfall: the starting bond's price, each change in the chosen order, then the designed bond's price. */
function Waterfall({ steps, baseName, name }: { steps: Step[]; baseName: string; name: string }) {
  const start = steps[0].before
  const eased = useSmooth({ start, s0: steps[0].after, s1: steps[1].after, s2: steps[2].after, s3: steps[3].after })
  const levels = [eased.start, eased.s0, eased.s1, eased.s2, eased.s3]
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
    { key: 'base', name: baseName, from: lo, to: eased.start, kind: 'total' },
    ...steps.map((step, i) => ({ key: step.id, name: NAMES[step.id], from: levels[i], to: levels[i + 1], kind: TONES[step.id] })),
    { key: 'yours', name, from: lo, to: eased.s3, kind: 'total' },
  ]
  return (
    <svg
      className="chart waterfall"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`From the ${baseName}'s ${usd(start, 2)} to ${name}'s ${usd(steps[3].after, 2)}: ${steps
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
        const label =
          col.kind === 'total' ? usd(col.to, 2) : Math.abs(change) < 0.005 ? '—' : `${change >= 0 ? '+' : '−'}${usd(Math.abs(change), 2)}`
        return (
          <g key={col.key} className={`fall-col ${col.kind}${col.kind !== 'total' && change < 0 ? ' down' : ''}`}>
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

/** A bond's name at the start of a sentence: "Bond A" stays as it is, "Plain bond" becomes "The plain bond". */
const called = (name: string) => (name.startsWith('Bond ') ? name : `The ${name.toLowerCase()}`)

/** What a market-wide rate move does to both bonds, and why one moves more. */
function RateMove({ a, b, nameA, nameB, shift }: { a: Design; b: Design; nameA: string; nameB: string; shift: number }) {
  const rows = [
    { name: nameA, bond: a },
    { name: nameB, bond: b },
  ].map((row) => {
    const now = priceOf(row.bond)
    const after = priceOf(shifted(row.bond, shift))
    return { ...row, now, after, change: ((after - now) / now) * 100 }
  })
  const [first, second] = rows
  const more = Math.abs(first.change) >= Math.abs(second.change) ? first : second
  const less = more === first ? second : first
  const biggest = Math.max(...rows.map((row) => Math.abs(row.change)), 0.01)
  return (
    <div className="rate-move" role="status">
      <div className="rate-rows">
        {rows.map((row) => (
          <div key={row.name} className="rate-row">
            <span className="rate-name">{row.name}</span>
            <span className="num-cell">
              {usd(row.now, 2)} → {usd(row.after, 2)}
            </span>
            <span className="rate-bar">
              <span
                className={row.change < 0 ? 'down' : 'up'}
                style={{ width: `${(Math.abs(row.change) / biggest) * 100}%` }}
              />
            </span>
            <span className={`num-cell ${row.change < 0 ? 'tone-risk' : 'tone-coupon'}`}>{signedPct(row.change)}</span>
          </div>
        ))}
      </div>
      {Math.abs(durationOf(more.bond) - durationOf(less.bond)) < 0.3 ? (
        <p className="rate-why">
          Rates {shift > 0 ? 'rise' : 'fall'} {Math.abs(shift)}% everywhere. Both durations are about{' '}
          {durationOf(more.bond).toFixed(1)} years, so both prices move by almost the same share: {signedPct(more.change)}{' '}
          and {signedPct(less.change)}.
        </p>
      ) : (
        <p className="rate-why">
          Rates {shift > 0 ? 'rise' : 'fall'} {Math.abs(shift)}% everywhere. {called(more.name)} moves more:{' '}
          {signedPct(more.change)} against {signedPct(less.change)}, because its duration is{' '}
          {durationOf(more.bond).toFixed(1)} years against {durationOf(less.bond).toFixed(1)}. Its money arrives later on
          average, so each extra 1% of discounting hits it more times.
        </p>
      )}
    </div>
  )
}

/** The two bonds side by side. */
function Compare({ a, b, nameA, nameB }: { a: Design; b: Design; nameA: string; nameB: string }) {
  const rows: [string, (d: Design) => string][] = [
    ['Coupon', (d) => pct(d.couponPct, 1)],
    ['Maturity', (d) => yrs(d.years)],
    ['Safe yield', (d) => pct(d.safePct, 1)],
    ['Spread for risk', (d) => (d.defaultPct > 0 ? pct(spreadOf(d)) : '—')],
    ['Yield it is priced at', (d) => pct(yieldOf(d))],
    ['Duration', (d) => `${durationOf(d).toFixed(2)} years`],
    ['Price if rates rise 1%', (d) => `about −${modifiedOf(d).toFixed(1)}%`],
    ['Price', (d) => usd(priceOf(d), 2)],
  ]
  return (
    <div className="compare-table" role="table" aria-label={`The ${nameB} and ${nameA}`}>
      <span className="compare-head" role="columnheader" />
      <span className="compare-head" role="columnheader">
        {nameB}
      </span>
      <span className="compare-head" role="columnheader">
        {nameA}
      </span>
      {rows.map(([label, show]) => (
        <span key={label} className="compare-line" role="row">
          <span className="muted">{label}</span>
          <span className="num-cell">{show(b)}</span>
          <span className={`num-cell${show(a) !== show(b) ? ' changed' : ''}`}>{show(a)}</span>
        </span>
      ))}
    </div>
  )
}

/** The five dials of a bond. */
function Dials({ design, set }: { design: Design; set: (patch: Partial<Design>) => void }) {
  return (
    <>
      <CouponSlider value={design.couponPct} onChange={(couponPct) => set({ couponPct })} />
      <MaturitySlider value={design.years} onChange={(years) => set({ years: Math.round(years) })} />
      <Slider label="Safe market yield" min={0} max={12} step={0.1} value={design.safePct} digits={1} suffix="%" tone="yield" onChange={(safePct) => set({ safePct })} />
      <Slider label="Default chance a year" min={0} max={20} step={0.5} value={design.defaultPct} digits={1} suffix="%" tone="risk" onChange={(defaultPct) => set({ defaultPct })} />
      <Slider label="Recovery if it defaults" min={0} max={100} step={5} value={design.recovery} digits={0} prefix="$" suffix="" tone="risk" onChange={(recovery) => set({ recovery })} />
    </>
  )
}

/** A row of rounded toggle buttons; the chosen one is filled. */
function Choice<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (value: T) => void }) {
  return (
    <div className="choice" role="radiogroup" aria-label={label}>
      <span className="choice-label">{label}</span>
      {options.map(([key, text]) => (
        <button key={String(key)} type="button" role="radio" aria-checked={value === key} className={value === key ? 'on' : ''} onClick={() => onChange(key)}>
          {text}
        </button>
      ))}
    </div>
  )
}

/**
 * The bond maker: a sandbox. Design a bond and compare it with the plain
 * bond (10 years, 5% coupon, 5% yield, no risk, $100), or with a second bond
 * you design. The price walks from one to the other in an order you choose,
 * each step with its reason, and a market-wide rate move shows which bond is
 * more sensitive and why. A dive's lab can open here with its bond loaded.
 */
export function Maker({ seed }: { seed?: Design | null }) {
  const [mine, setMine] = useState<Design>(seed ?? PLAIN)
  const [other, setOther] = useState<Design>(SECOND)
  const [against, setAgainst] = useState<'plain' | 'other'>('plain')
  const [editing, setEditing] = useState<'mine' | 'other'>('mine')
  const [order, setOrder] = useState<StepId[]>(DEFAULT_ORDER)
  const [shift, setShift] = useState(1)
  /** Which extra detail is open under the chart; none at first, so the page starts simple. */
  const [panel, setPanel] = useState<'none' | 'why' | 'rates' | 'table'>('none')

  const base = against === 'plain' ? PLAIN : other
  const baseName = against === 'plain' ? 'Plain bond' : 'Bond B'
  const name = against === 'plain' ? 'Your bond' : 'Bond A'
  const steps = walk(mine, base, order)
  const editingOther = against === 'other' && editing === 'other'
  const design = editingOther ? other : mine
  const set = (patch: Partial<Design>) => (editingOther ? setOther : setMine)((current) => ({ ...current, ...patch }))
  const move = (index: number, by: number) =>
    setOrder((current) => {
      const next = [...current]
      const [item] = next.splice(index, 1)
      next.splice(index + by, 0, item)
      return next
    })

  const gap = steps[3].after - steps[0].before
  const biggest = [...steps].sort((x, y) => Math.abs(y.change) - Math.abs(x.change))[0]

  return (
    <div className="maker">
      <p className="kicker">Prototype</p>
      <h1>Bond maker</h1>
      <p className="maker-lead">
        Move a slider. See what your bond costs, and why.
      </p>
      <div className="maker-grid">
        <div className="maker-controls">
          <Choice
            label="Compare with"
            value={against}
            options={[
              ['plain', 'Plain $100 bond'],
              ['other', 'Bond B'],
            ]}
            onChange={(value) => {
              setAgainst(value)
              setEditing('mine')
            }}
          />
          {against === 'other' ? (
            <Choice
              label="Sliders change"
              value={editing}
              options={[
                ['mine', 'Bond A'],
                ['other', 'Bond B'],
              ]}
              onChange={setEditing}
            />
          ) : null}
          <Dials design={design} set={set} />
          <div className="maker-buttons">
            <button type="button" onClick={() => (editingOther ? setOther(SECOND) : setMine(PLAIN))}>
              {editingOther ? 'Reset B' : 'Reset'}
            </button>
            {against === 'other' ? (
              <button
                type="button"
                onClick={() => {
                  setMine(other)
                  setOther(mine)
                }}
              >
                Swap A and B
              </button>
            ) : null}
          </div>
        </div>

        <div className="maker-main">
          {/* The answer first, in one line; everything else is a tap away. */}
          <div className="maker-answer" role="status">
            <span className="maker-price tone-price">{usd(priceOf(mine), 2)}</span>
            <span className="maker-says">
              {Math.abs(gap) < 0.005 ? (
                <>The same as {against === 'plain' ? 'the plain bond' : 'Bond B'}. Move a slider to change it.</>
              ) : (
                <>
                  {usd(Math.abs(gap), 2)} {gap > 0 ? 'more' : 'less'} than {against === 'plain' ? 'the plain bond' : 'Bond B'},
                  mostly because of its <span className={`tone-${TONES[biggest.id]}`}>{NAMES[biggest.id].toLowerCase()}</span>.
                </>
              )}
            </span>
          </div>
          <Waterfall steps={steps} baseName={baseName} name={name} />

          <Choice
            label="Want more?"
            value={panel}
            options={[
              ['why', 'Why, step by step'],
              ['rates', 'If rates move'],
              ['table', 'Side by side'],
            ]}
            onChange={(value) => setPanel(value === panel ? 'none' : value)}
          />
          {panel === 'why' ? (
            <div className="maker-panel">
              <ol className="maker-reasons">
                {steps.map((step, i) => (
                  <li key={step.id} className={Math.abs(step.change) > 0.005 ? 'active' : 'idle'}>
                    <span className="maker-order">
                      <button type="button" aria-label={`Explain ${NAMES[step.id]} earlier`} disabled={i === 0} onClick={() => move(i, -1)}>
                        ↑
                      </button>
                      <button
                        type="button"
                        aria-label={`Explain ${NAMES[step.id]} later`}
                        disabled={i === steps.length - 1}
                        onClick={() => move(i, 1)}
                      >
                        ↓
                      </button>
                    </span>
                    <span className={`maker-step tone-${TONES[step.id]}`}>{NAMES[step.id]}</span>
                    <span>{reason(step, against === 'plain' ? 'the plain bond' : 'Bond B')}</span>
                  </li>
                ))}
              </ol>
              <p className="maker-note">The arrows change the order. That changes how the gap is split, never the total.</p>
            </div>
          ) : panel === 'rates' ? (
            <div className="maker-panel">
              <Choice
                label="Rates everywhere"
                value={shift}
                options={[
                  [-1, '−1%'],
                  [1, '+1%'],
                  [2, '+2%'],
                ]}
                onChange={setShift}
              />
              <RateMove a={mine} b={base} nameA={name} nameB={baseName} shift={shift} />
            </div>
          ) : panel === 'table' ? (
            <div className="maker-panel">
              <Compare a={mine} b={base} nameA={name} nameB={baseName} />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
