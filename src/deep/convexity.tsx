import { fromTerms } from '../bond/maker.ts'
import { useEffect, useRef } from 'react'
import { usePlayback } from '../anim.ts'
import { convexity, duration, estimate, estimateWithBend, modifiedDuration, price } from '../bond/curve.ts'
import type { Terms } from '../bond/curve.ts'
import { usd } from '../format.ts'
import { CurveChart } from '../stage/CurveChart.tsx'
import { C, M, P, Y } from '../stage/Formula.tsx'
import { MissBars, miss } from '../stage/MissBars.tsx'
import type { MissBond } from '../stage/MissBars.tsx'
import { Seesaw } from '../stage/Seesaw.tsx'
import { CouponSlider, MaturitySlider, ShiftSlider, YieldSlider } from '../stage/Slider.tsx'
import type { Ctx, Deck, Scene } from '../story.tsx'
import { toDuration } from './duration.tsx'

/** All the examples price at $100: the coupon equals the 5% yield. */
const AT_PAR = (years: number): Terms => ({ yieldPct: 5, years, couponPct: 5 })
const TEN = AT_PAR(10)
const THIRTY = AT_PAR(30)
const ONE_PAYMENT: Terms = { yieldPct: 5, years: 1, couponPct: 0 }
const MOVE = 3

const BY_MATURITY: MissBond[] = [
  { name: '2-year', terms: AT_PAR(2) },
  { name: '10-year', terms: TEN },
  { name: '30-year', terms: THIRTY },
]
const BY_COUPON: MissBond[] = [
  { name: '10-year, 0% coupon', terms: { ...TEN, couponPct: 0 } },
  { name: '10-year, 5% coupon', terms: TEN },
  { name: '10-year, 10% coupon', terms: { ...TEN, couponPct: 10 } },
]
/** Bar scale: the biggest miss any slider position can give, so bars never overflow. */
const scaleFor = (bonds: MissBond[]) => Math.max(...bonds.map((bond) => Math.max(miss(bond.terms, MOVE), miss(bond.terms, -MOVE))))

const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}%`
const moved = (terms: Terms, shift: number) => price({ ...terms, yieldPct: terms.yieldPct + shift })

/** The straight line, the line with the bend added, and the real price. */
function BendReadout({ terms, shift }: { terms: Terms; shift: number }) {
  const real = moved(terms, shift)
  const line = estimate(terms, shift)
  const bent = estimateWithBend(terms, shift)
  const off = (value: number) => `${real - value >= 0 ? '+' : '−'}${usd(Math.abs(real - value), 2)}`
  return (
    <div className="moves estimate-table bend-table" role="status">
      <span className="estimate-head">
        Yield {terms.yieldPct.toFixed(1)}% → {(terms.yieldPct + shift).toFixed(1)}%
      </span>
      <span className="tone-purple">Straight-line rule</span>
      <span className="tone-purple num-cell">
        {usd(line, 2)} <span className="muted">({off(line)})</span>
      </span>
      <span className="tone-maturity">Rule + bend</span>
      <span className="tone-maturity num-cell">
        {usd(bent, 2)} <span className="muted">({off(bent)})</span>
      </span>
      <span className="tone-price">Actual price</span>
      <span className="tone-price num-cell">{usd(real, 2)}</span>
    </div>
  )
}

/** The first three 1% rises from today's yield: the price after each, the dollars lost, and the share lost. */
function steps(terms: Terms) {
  return [0, 1, 2].map((k) => {
    const before = price({ ...terms, yieldPct: terms.yieldPct + k })
    const after = price({ ...terms, yieldPct: terms.yieldPct + k + 1 })
    return { from: terms.yieldPct + k, before, after, fall: before - after, share: (before - after) / before }
  })
}
const pctOf = (share: number) => `${Math.round(share * 100)}%`

/** Each 1% rise in a row: the dollars it costs shrink, while the share stays about the same. */
function StepTable({ terms }: { terms: Terms }) {
  return (
    <div className="moves estimate-table step-table" role="status">
      <span className="estimate-head">Each 1% rise, {terms.years} years out</span>
      {steps(terms).map((step) => (
        <span key={step.from} className="step-row">
          <span className="tone-yield">
            {step.from.toFixed(0)}→{(step.from + 1).toFixed(0)}%
          </span>
          <span className="tone-price num-cell">−{usd(step.fall, 2)}</span>
          <span className="muted num-cell">{pctOf(step.share)}</span>
        </span>
      ))}
    </div>
  )
}

/**
 * The single payment's curve. On the second beat the payment slides slowly
 * from 1 year out to 30, so the curve visibly sags as it goes.
 */
function PushOut({ beat, terms, aux, visit, done, markDone }: Ctx) {
  const run = beat === 1 && !done ? `push-${visit}` : null
  const [progress] = usePlayback(run, 3.6, 0.3)
  // Only count it finished after it has really run: on its first frame the playback still reports 1 from before.
  const started = useRef(false)
  useEffect(() => {
    if (run == null) return
    if (progress < 1) started.current = true
    else if (started.current) {
      started.current = false
      markDone()
    }
  }, [run, progress, markDone])
  const shown = started.current || progress < 1 ? progress : 0
  const years = beat === 0 ? 1 : run != null ? 1 + 29 * shown : terms.years
  return <CurveChart terms={{ ...terms, years }} tangent={{ shift: beat >= 1 ? aux : 0 }} />
}

const shiftSlider = ({ aux, setAux }: Ctx) => <ShiftSlider value={aux} onChange={setAux} />

function ConvexityLab({ terms, set, aux, setAux, openQuiz, openMaker }: Ctx) {
  const shift = Math.max(-terms.yieldPct, Math.min(12 - terms.yieldPct, aux))
  return (
    <div className="playground">
      <div className="play-charts">
        <div className="play-cell">
          <span className="cell-title">The curve, and the straight-line rule touching it</span>
          <CurveChart terms={terms} tangent={{ shift }} onYield={(yieldPct) => set({ yieldPct })} />
        </div>
        <div className="play-cell">
          <span className="cell-title">Where the weight sits</span>
          <Seesaw terms={terms} pivot="balance" onDuration={toDuration({ terms, set })} />
        </div>
      </div>
      <div className="play-side">
        <div className="readout">
          <span className="readout-name">Convexity</span>
          <span className="readout-value tone-maturity">{convexity(terms).toFixed(1)}</span>
          <span className="readout-note">duration: {duration(terms).toFixed(2)} years</span>
        </div>
        <YieldSlider value={terms.yieldPct} onChange={(yieldPct) => set({ yieldPct })} />
        <MaturitySlider value={terms.years} onChange={(years) => set({ years })} />
        <CouponSlider value={terms.couponPct} onChange={(couponPct) => set({ couponPct })} />
        <ShiftSlider value={aux} onChange={setAux} />
        <BendReadout terms={terms} shift={shift} />
        <div className="play-actions">
          <button type="button" className="pill-fill" onClick={() => openQuiz('convexity')}>
            Test yourself on this
          </button>
          <button type="button" onClick={() => openMaker(fromTerms(terms))}>
            Open in the bond maker
          </button>
        </div>
      </div>
    </div>
  )
}

const scenes: Scene[] = [
  {
    id: 'ask',
    chapter: 'maturity',
    title: <M>Why do some bonds bend more?</M>,
    enter: () => TEN,
    aux: MOVE,
    beats: [
      () => (
        <>
          Three bonds, all <P>$100</P> today at a <Y>5%</Y> yield, maturing in 2, 10 and 30 years. Yields move 3%. How far does
          the straight-line rule miss each one?
        </>
      ),
      ({ aux }) => (
        <>
          The 30-year misses by {usd(miss(THIRTY, aux), 2)}: its curve bends the most. Try a fall in yields too: the miss is
          always in your favour.
        </>
      ),
    ],
    visual: ({ aux }) => <MissBars bonds={BY_MATURITY} shift={aux} max={scaleFor(BY_MATURITY)} />,
    controls: (ctx) => (ctx.beat >= 1 ? shiftSlider(ctx) : null),
  },
  {
    id: 'one',
    chapter: 'maturity',
    title: <M>Why does time make it bend?</M>,
    enter: () => ONE_PAYMENT,
    aux: MOVE,
    onBeat: { 1: () => ({ years: 30 }) },
    beats: [
      () => (
        <>
          Start with one payment: $100 in 1 year. Its <P>price</P> is $100 ÷ (1 + <Y />). Next to the straight-line rule, the
          curve is nearly straight.
        </>
      ),
      () => (
        <>
          Now slide that payment out to 30 years: $100 ÷ (1 + <Y />)<sup>30</sup>. Watch the curve sag away from the line.
        </>
      ),
      ({ terms }) => {
        const [a, b, c] = steps(terms)
        return (
          <>
            Read the falls for each 1% rise: {usd(a.fall, 2)}, then {usd(b.fall, 2)}, then {usd(c.fall, 2)}. They keep
            shrinking. A straight line falls by the same amount every step, so the curve pulls away above it. That is the bend.
          </>
        )
      },
      ({ terms }) => (
        <>
          Why do they shrink? Each 1% rise cuts the price by about the same <em>share</em>, {pctOf(steps(terms)[0].share)} here.
          The same share of a smaller price is fewer dollars. With only 1 year to wait, the share is about 1%, so the falls
          hardly shrink and the curve stays nearly straight. Try other <M>maturities</M>.
        </>
      ),
    ],
    visual: (ctx) => <PushOut {...ctx} />,
    corner: (ctx) => (ctx.beat >= 2 ? <StepTable terms={ctx.terms} /> : null),
    controls: (ctx) =>
      ctx.beat >= 3 ? (
        <>
          <MaturitySlider value={ctx.terms.years} onChange={(years) => ctx.set({ years })} />
          {shiftSlider(ctx)}
        </>
      ) : null,
  },
  {
    id: 'coupons',
    chapter: 'maturity',
    title: <M>Why do small coupons bend more?</M>,
    enter: () => TEN,
    aux: MOVE,
    beats: [
      () => (
        <>
          A coupon bond is a bundle of single payments, and each has its own curve. Three 10-year bonds with different{' '}
          <C>coupons</C>: the zero-coupon bond misses most.
        </>
      ),
      () => (
        <>
          A payment's bend grows with roughly years², so the far end counts most. A zero-coupon bond keeps all its weight
          there. Bigger <C>coupons</C> move weight to the early years, where curves are nearly straight.
        </>
      ),
      ({ terms }) => (
        <>
          Drag the <C>coupon</C>, or the pivot, and watch the weight move. Convexity here: {convexity(terms).toFixed(1)}.
        </>
      ),
    ],
    visual: ({ beat, terms, set, aux }) =>
      beat < 2 ? (
        <MissBars bonds={BY_COUPON} shift={aux} max={scaleFor(BY_COUPON)} />
      ) : (
        <Seesaw terms={terms} pivot="balance" onDuration={toDuration({ terms, set })} />
      ),
    controls: ({ beat, terms, set }) =>
      beat >= 2 ? <CouponSlider value={terms.couponPct} onChange={(couponPct) => set({ couponPct })} /> : null,
  },
  {
    id: 'measure',
    chapter: 'maturity',
    title: <M>Can the rule bend too?</M>,
    enter: () => THIRTY,
    aux: MOVE,
    beats: [
      ({ terms }) => (
        <>
          One number measures the bend: <strong>convexity</strong>. Weight each payment by its share of the <P>price</P> and by
          t × (t + 1), add them up, divide by (1 + <Y />)². For this 30-year bond it is {convexity(terms).toFixed(1)}.
        </>
      ),
      ({ terms }) => (
        <>
          Add a bend to the rule: change ≈ −{modifiedDuration(terms).toFixed(2)} × move + ½ × {convexity(terms).toFixed(1)}{' '}
          × move². The first part is the <span className="tone-purple">straight line</span>; the second curves it up into the{' '}
          <span className="tone-maturity">dashed curve</span>, which hugs the real one.
        </>
      ),
      ({ terms, aux }) => (
        <>
          For a {signed(aux)} move, the line misses by {usd(Math.abs(moved(terms, aux) - estimate(terms, aux)), 2)}; with the bend,
          only {usd(Math.abs(moved(terms, aux) - estimateWithBend(terms, aux)), 2)}. Try bigger moves.
        </>
      ),
    ],
    // The bent rule is drawn as a dashed curve once it is introduced, next to the real curve and the straight line.
    visual: ({ beat, terms, aux }) => <CurveChart terms={terms} tangent={{ shift: beat >= 2 ? aux : 0, bend: beat >= 1 }} />,
    corner: (ctx) => (ctx.beat >= 2 ? <BendReadout terms={ctx.terms} shift={ctx.aux} /> : null),
    controls: (ctx) => (ctx.beat >= 2 ? shiftSlider(ctx) : null),
  },
  {
    id: 'lab',
    chapter: 'maturity',
    title: 'Convexity, in depth',
    ask: false,
    enter: () => THIRTY,
    aux: MOVE,
    beats: [
      () => (
        <>
          Pick a bond and move the <Y />. The more weight sits far away, the more it bends, and the more the rule needs its
          bend.
        </>
      ),
    ],
    visual: (ctx) => <ConvexityLab {...ctx} />,
  },
]

export const CONVEXITY_DECK: Deck = {
  id: 'convexity',
  chapter: 'maturity',
  level: 3,
  title: 'Why do some bonds bend more?',
  blurb: 'Where the bend in the price–yield curve comes from, why time and small coupons add to it, and how to measure it.',
  scenes,
}
