import { fromTerms } from '../bond/maker.ts'
import { couponForDuration, duration, estimate, modifiedDuration, payments, price } from '../bond/curve.ts'
import type { Terms } from '../bond/curve.ts'
import { usd } from '../format.ts'
import { useSmooth } from '../anim.ts'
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

/** First guess for a 1% rise: the price falls by the duration, in %. */
const durationGuess = (terms: Terms) => price(terms) * (1 - duration(terms) / 100)
/** How much one more year of discounting costs when the yield rises 1%: about 1% ÷ (1 + yield). */
const perYear = (terms: Terms) => 1 / (1 + terms.yieldPct / 100)

const GW = 760
const GROW = 62
/**
 * The price after a 1% rise, three ways: the duration guess, the modified
 * duration guess, and the real price. Bars start at $90 so the gaps show.
 */
function GuessBars({ terms, show }: { terms: Terms; show: number }) {
  const rows = [
    { name: 'Guess 1: duration', value: durationGuess(terms), tone: 'maturity' },
    { name: 'Actual price', value: moved(terms, 1), tone: 'price' },
    { name: 'Guess 2: modified', value: estimate(terms, 1), tone: 'purple' },
  ]
  const eased = useSmooth({ a: rows[0].value, b: rows[1].value, c: rows[2].value, third: show >= 3 ? 1 : 0 })
  const values = [eased.a, eased.b, eased.c]
  // Start the bars just below the lowest price, so the small gaps between them are easy to see.
  const floor = Math.floor(Math.min(...rows.map((row) => row.value))) - 2
  const top = price(terms)
  const L = 270
  const plotW = GW - L - 120
  const xOf = (value: number) => L + ((value - floor) / (top - floor)) * plotW
  const H = 3 * GROW + 70
  return (
    <svg className="chart guess-bars" viewBox={`0 0 ${GW} ${H}`} role="img" aria-label="The price after a 1% rise in yield: the duration guess, the actual price and the modified duration guess.">
      <line className="guess-start" x1={xOf(top)} x2={xOf(top)} y1={20} y2={H - 30} />
      <text className="guess-axis" x={xOf(top)} y={H - 10} textAnchor="middle">
        {usd(top, 0)} today
      </text>
      <text className="guess-axis" x={L} y={H - 10} textAnchor="middle">
        {usd(floor, 0)}
      </text>
      {rows.map((row, i) => {
        const y = 24 + i * GROW
        const on = i < 2 ? 1 : eased.third
        return (
          <g key={row.name} opacity={on} className={`guess-row tone-${row.tone}`}>
            <text className="guess-name" x={L - 14} y={y + GROW / 2 - 2} textAnchor="end">
              {row.name}
            </text>
            <rect x={L} y={y + 12} width={Math.max(2, xOf(values[i]) - L)} height={GROW - 28} rx={6} />
            <text className="guess-value" x={xOf(values[i]) + 10} y={y + GROW / 2 + 4}>
              {usd(values[i], 2)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/**
 * Where 1% ÷ 1.05 comes from: what one year of waiting divides by, before and
 * after the rise, drawn to true scale. The extra 0.01 is a slice of 1.05, not of 1.
 */
function DivisorBars({ terms, share }: { terms: Terms; share: boolean }) {
  const eased = useSmooth({ share: share ? 1 : 0 })
  const before = 1 + terms.yieldPct / 100
  const L = 150
  const scale = (GW - L - 110) / (before + 0.01)
  const rows = [
    { name: `at ${pct(terms.yieldPct, 0)}`, value: before },
    { name: `at ${pct(terms.yieldPct + 1, 0)}`, value: before + 0.01 },
  ]
  return (
    <svg className="chart guess-bars" viewBox={`0 0 ${GW} 230`} role="img" aria-label={`One year of waiting divides by ${before.toFixed(2)} before the rise and ${(before + 0.01).toFixed(2)} after it, which is ${perYear(terms).toFixed(2)}% more.`}>
      <text className="guess-axis" x={L} y={18}>
        One year of waiting divides by
      </text>
      {rows.map((row, i) => {
        const y = 34 + i * GROW
        return (
          <g key={row.name} className="guess-row tone-yield">
            <text className="guess-name" x={L - 14} y={y + GROW / 2 - 2} textAnchor="end">
              {row.name}
            </text>
            <rect x={L} y={y + 12} width={before * scale} height={GROW - 28} />
            {i === 1 ? <rect className="divisor-extra" x={L + before * scale} y={y + 12} width={0.01 * scale} height={GROW - 28} /> : null}
            <text className="guess-value" x={L + row.value * scale + 10} y={y + GROW / 2 + 4}>
              {row.value.toFixed(2)}
            </text>
          </g>
        )
      })}
      <text className="divisor-note" x={L + (before + 0.01) * scale} y={196} textAnchor="end" opacity={eased.share}>
        the extra 0.01 ÷ {before.toFixed(2)} = {perYear(terms).toFixed(2)}% more
      </text>
    </svg>
  )
}

const shiftSlider = ({ aux, setAux }: Ctx) => <ShiftSlider value={aux} onChange={setAux} />

/** Dragging the pivot asks for a duration; the coupon that gives it, keeping the maturity, follows. */
export const toDuration =
  ({ terms, set }: Pick<Ctx, 'terms' | 'set'>) =>
  (years: number) =>
    set({ couponPct: couponForDuration(years, terms) })

/** Pick a bond, move the yield, compare the rule with the real price. */
function DurationLab({ terms, set, aux, setAux, openQuiz, openMaker }: Ctx) {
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
      () => <>Your turn: drag the pivot until the beam sits level.</>,
      ({ terms }) => (
        <>
          It balances at {yrs(duration(terms))}, and that point is now locked in. It is the bond's <M>duration</M>: the
          average time you wait for your money, each payment weighted by what it is worth today.
        </>
      ),
      () => (
        <>
          A zero-coupon bond has all its weight at <M>maturity</M>, so its duration is its maturity. Bigger <C>coupons</C>{' '}
          pull the balance point earlier. Drag the pivot, and the <C>coupon</C> follows; or move the sliders.
        </>
      ),
    ],
    visual: ({ beat, terms, set }) => (
      <Seesaw
        terms={terms}
        pivot={beat === 0 ? 'middle' : beat === 1 ? 'free' : beat === 2 ? 'locked' : 'balance'}
        onDuration={beat >= 3 ? toDuration({ terms, set }) : undefined}
      />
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
          Yields rise 1%, from 5% to 6%. First guess: the <P>price</P> falls by the <M>duration</M>, {duration(terms).toFixed(2)}%.
          That gives <span className="tone-maturity">{usd(durationGuess(terms), 2)}</span>, but the real price is{' '}
          <P>{usd(moved(terms, 1), 2)}</P>. Too big a fall. Why?
        </>
      ),
      ({ terms }) => (
        <>
          Look at one year of waiting. At {pct(terms.yieldPct, 0)}, it divides a payment by <Y>1.05</Y>. At{' '}
          {pct(terms.yieldPct + 1, 0)}, it divides by <Y>1.06</Y>. The divider grew by 0.01, and 0.01 is the 1% rise.
        </>
      ),
      ({ terms }) => (
        <>
          But it grew from 1.05, not from 1. As a share, that is 0.01 ÷ <Y>1.05</Y> = {perYear(terms).toFixed(2)}%. So each
          year of waiting takes off about {perYear(terms).toFixed(2)}%, not a full 1%.
        </>
      ),
      ({ terms }) => (
        <>
          Your money waits {duration(terms).toFixed(2)} years on average, so the fall is about {duration(terms).toFixed(2)} ×{' '}
          {perYear(terms).toFixed(2)}% = {modifiedDuration(terms).toFixed(2)}%. That number, <M>duration</M> ÷ (1 + <Y />), is
          the <strong>modified duration</strong>. Second guess: <span className="tone-purple">{usd(estimate(terms, 1), 2)}</span>.
        </>
      ),
      ({ terms }) => (
        <>
          That second guess is <strong>the rule</strong>: every 1% of <Y /> moves the <P>price</P> {modifiedDuration(terms).toFixed(2)}%
          the other way. On the price–yield chart, it is a <span className="tone-purple">straight line</span> through today's
          price.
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
    // The guesses first, as bars; then the rule moves onto the chart as a line, then the move and its readout.
    visual: ({ beat, terms, aux }) =>
      beat === 1 || beat === 2 ? (
        <DivisorBars terms={terms} share={beat === 2} />
      ) : beat < 4 ? (
        <GuessBars terms={terms} show={beat >= 3 ? 3 : 2} />
      ) : (
        <CurveChart terms={terms} tangent={{ shift: beat >= 5 ? aux : 0 }} />
      ),
    corner: (ctx) => (ctx.beat >= 5 ? <MoveReadout terms={ctx.terms} shift={ctx.aux} /> : null),
    controls: (ctx) => (ctx.beat >= 5 ? shiftSlider(ctx) : null),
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
