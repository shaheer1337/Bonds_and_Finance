import { couponForDuration, duration, estimate, modifiedDuration, payments, price } from '../bond/curve.ts'
import type { Terms } from '../bond/curve.ts'
import { factor, usd } from '../format.ts'
import { CurveChart } from '../stage/CurveChart.tsx'
import { C, F, M, P, Y } from '../stage/Formula.tsx'
import { Seesaw } from '../stage/Seesaw.tsx'
import { CouponSlider, MaturitySlider, ShiftSlider, YieldSlider } from '../stage/Slider.tsx'
import type { Ctx, Deck, Scene } from '../story.tsx'

/** The example: 10 years, 5% coupon, 5% yield, so it costs exactly $100. */
const BOND: Terms = { yieldPct: 5, years: 10, couponPct: 5 }

const yrs = (value: number) => `${value.toFixed(2)} years`
const pct = (value: number, digits = 2) => `${value.toFixed(digits)}%`
const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}%`
const moved = (terms: Terms, shift: number) => price({ ...terms, yieldPct: terms.yieldPct + shift })

/** The rule-of-thumb price against the real one, after the yield moves. */
export function MoveReadout({ terms, shift }: { terms: Terms; shift: number }) {
  const guess = estimate(terms, shift)
  const real = moved(terms, shift)
  return (
    <div className="moves estimate-table" role="status">
      <span className="estimate-head">
        Yield {pct(terms.yieldPct, 1)} → {pct(terms.yieldPct + shift, 1)}
      </span>
      <span className="tone-purple">Straight-line rule</span>
      <span className="tone-purple num-cell">{usd(guess, 2)}</span>
      <span className="tone-price">Actual price</span>
      <span className="tone-price num-cell">{usd(real, 2)}</span>
      <span className="muted">Actual minus rule</span>
      <span className="num-cell">{real - guess >= 0 ? '+' : '−'}{usd(Math.abs(real - guess), 2)}</span>
    </div>
  )
}

const shiftSlider = ({ aux, setAux }: Ctx) => <ShiftSlider value={aux} onChange={setAux} />

/** Dragging the pivot asks for a duration; the coupon that gives it, keeping the maturity, follows. */
export const toDuration =
  ({ terms, set }: Pick<Ctx, 'terms' | 'set'>) =>
  (years: number) =>
    set({ couponPct: couponForDuration(years, terms) })

/** Pick a bond, move the yield, compare the rule with the real price. */
function DurationLab({ terms, set, aux, setAux, openQuiz }: Ctx) {
  const shift = Math.max(-terms.yieldPct, Math.min(12 - terms.yieldPct, aux))
  return (
    <div className="playground">
      <div className="play-charts">
        <div className="play-cell">
          <span className="cell-title">The curve, and the straight-line rule touching it</span>
          <CurveChart terms={terms} tangent={{ shift }} onYield={(yieldPct) => set({ yieldPct })} />
        </div>
        <div className="play-cell">
          <span className="cell-title">Payments weighted by what they are worth today</span>
          <Seesaw terms={terms} pivot="balance" onDuration={toDuration({ terms, set })} />
        </div>
      </div>
      <div className="play-side">
        <div className="readout">
          <span className="readout-name">Duration</span>
          <span className="readout-value tone-maturity">{yrs(duration(terms))}</span>
          <span className="readout-note">modified: {modifiedDuration(terms).toFixed(2)}</span>
        </div>
        <YieldSlider value={terms.yieldPct} onChange={(yieldPct) => set({ yieldPct })} />
        <MaturitySlider value={terms.years} onChange={(years) => set({ years })} />
        <CouponSlider value={terms.couponPct} onChange={(couponPct) => set({ couponPct })} />
        <ShiftSlider value={aux} onChange={setAux} />
        <MoveReadout terms={terms} shift={shift} />
        <div className="play-actions">
          <button type="button" className="pill-fill" onClick={() => openQuiz('duration')}>
            Test yourself on this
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
    title: <M>How much will my price move?</M>,
    enter: () => BOND,
    beats: [
      () => (
        <>
          A <M>10-year</M> bond with a <C>5%</C> coupon costs <P>$100</P> at a <Y>5%</Y> yield. Yields rise to 6%. How far does
          the <P>price</P> fall?
        </>
      ),
      () => (
        <>
          We know longer bonds move more. One number says how much: the bond's <M>duration</M>.
        </>
      ),
    ],
    visual: ({ terms }) => <CurveChart terms={terms} />,
  },
  {
    id: 'weights',
    chapter: 'maturity',
    title: <M>Which payments matter most?</M>,
    enter: () => BOND,
    beats: [
      ({ terms }) => (
        <>
          Value each payment today. The early <C>$5</C> coupons are worth a little less than $5 each:{' '}
          {usd(payments(terms)[0].presentValue, 2)} for the first.
        </>
      ),
      ({ terms }) => {
        const last = payments(terms).at(-1)!
        return (
          <>
            The final payment, <C>$5</C> + <F />, is worth {usd(last.presentValue, 2)} today:{' '}
            {pct((last.presentValue / price(terms)) * 100, 0)} of the <P>{usd(price(terms), 2)}</P> price. All the weights
            together make up the price.
          </>
        )
      },
    ],
    visual: ({ terms }) => <Seesaw terms={terms} pivot="hidden" />,
  },
  {
    id: 'balance',
    chapter: 'maturity',
    title: <M>Where would it balance?</M>,
    enter: () => BOND,
    beats: [
      () => <>Treat each payment as a weight on a beam. Rest the beam on its middle, and it tips toward the heavy end.</>,
      ({ terms }) => (
        <>
          Slide the pivot until the beam balances: {yrs(duration(terms))}. That balance point is the bond's <M>duration</M>.
        </>
      ),
      () => <>It is the average time you wait for your money, each payment weighted by what it is worth today.</>,
      () => (
        <>
          A zero-coupon bond has all its weight at <M>maturity</M>, so its duration is its maturity. Bigger <C>coupons</C>{' '}
          pull the balance point earlier. Drag the pivot, and the <C>coupon</C> follows; or move the sliders.
        </>
      ),
    ],
    visual: ({ beat, terms, set }) => (
      <Seesaw terms={terms} pivot={beat === 0 ? 'middle' : 'balance'} onDuration={beat >= 3 ? toDuration({ terms, set }) : undefined} />
    ),
    controls: ({ beat, terms, set }) =>
      beat >= 3 ? (
        <>
          <CouponSlider value={terms.couponPct} onChange={(couponPct) => set({ couponPct })} />
          <MaturitySlider value={terms.years} onChange={(years) => set({ years })} />
        </>
      ) : null,
  },
  {
    id: 'rule',
    chapter: 'maturity',
    title: <M>So how much does the price move?</M>,
    enter: () => BOND,
    aux: 1,
    beats: [
      ({ terms }) => (
        <>
          Rule of thumb: for each 1% move in <Y />, the <P>price</P> moves about <M>duration</M> % the other way. Here
          that is about {duration(terms).toFixed(2)}% for a 1% rise.
        </>
      ),
      ({ terms }) => (
        <>
          To be exact, divide by 1 + <Y />: {duration(terms).toFixed(2)} ÷ {factor(terms.yieldPct)} ={' '}
          {modifiedDuration(terms).toFixed(2)}. That is the <strong>modified duration</strong>. A 1% rise costs about{' '}
          {modifiedDuration(terms).toFixed(2)}%.
        </>
      ),
      ({ terms }) => (
        <>
          Now draw the rule on the price–yield chart. It is a <span className="tone-purple">straight line</span> through
          today's <P>price</P>, falling {modifiedDuration(terms).toFixed(2)}% of the price for each 1% of <Y />.
        </>
      ),
      ({ terms, aux }) => (
        <>
          Move the <Y />. The <span className="tone-purple">line</span> gives the rule's price,{' '}
          <span className="tone-purple">{usd(estimate(terms, aux), 2)}</span> for a {signed(aux)} move; the curve gives the
          real one, <P>{usd(moved(terms, aux), 2)}</P>.
        </>
      ),
    ],
    // One piece at a time: the curve alone, then the line fades in, then the move and its readout.
    visual: ({ beat, terms, aux }) => <CurveChart terms={terms} tangent={beat >= 2 ? { shift: beat >= 3 ? aux : 0 } : null} />,
    corner: (ctx) => (ctx.beat >= 3 ? <MoveReadout terms={ctx.terms} shift={ctx.aux} /> : null),
    controls: (ctx) => (ctx.beat >= 3 ? shiftSlider(ctx) : null),
  },
  {
    id: 'bend',
    chapter: 'maturity',
    title: <M>Why isn't the rule exact?</M>,
    enter: () => BOND,
    aux: 3,
    beats: [
      () => <>The curve is not straight. It bends upward, away from the line.</>,
      ({ terms, aux }) => (
        <>
          The bigger the move, the bigger the gap. At {signed(aux)}, the line says{' '}
          <span className="tone-purple">{usd(estimate(terms, aux), 2)}</span> but the real price is{' '}
          <P>{usd(moved(terms, aux), 2)}</P>.
        </>
      ),
      () => (
        <>
          Try a fall in yields too. The real <P>price</P> always sits above the line: you lose less than the rule says, and
          gain more.
        </>
      ),
      () => (
        <>
          That bend is called <strong>convexity</strong>. Some bonds bend more than others; the next level's dive,{' '}
          <em>Why do some bonds bend more?</em>, shows why.
        </>
      ),
    ],
    visual: ({ beat, terms, aux }) => <CurveChart terms={terms} tangent={{ shift: beat >= 1 ? aux : 0 }} />,
    corner: (ctx) => (ctx.beat >= 1 ? <MoveReadout terms={ctx.terms} shift={ctx.aux} /> : null),
    controls: (ctx) => (ctx.beat >= 1 ? shiftSlider(ctx) : null),
  },
  {
    id: 'lab',
    chapter: 'maturity',
    title: 'Duration, in depth',
    ask: false,
    enter: () => BOND,
    aux: 1,
    beats: [
      () => (
        <>
          Pick a bond and move the <Y />. The balance point is the <M>duration</M>; the straight line is its price estimate.
        </>
      ),
    ],
    visual: (ctx) => <DurationLab {...ctx} />,
  },
]

export const DURATION_DECK: Deck = {
  id: 'duration',
  chapter: 'maturity',
  title: 'How much will my price move?',
  blurb: 'Duration as the balance point of the cash flows, a rule of thumb for price moves, and why the curve bends.',
  scenes,
}
