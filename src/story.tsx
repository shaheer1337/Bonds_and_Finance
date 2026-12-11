import type { ReactNode } from 'react'
import { FACE, price } from './bond/curve.ts'
import type { Terms } from './bond/curve.ts'
import { factor, money } from './format.ts'
import { CurveChart } from './stage/CurveChart.tsx'
import { C, EqLine, F, Frac, M, Op, P, Pow, Y } from './stage/Formula.tsx'
import { Playground } from './stage/Playground.tsx'
import { MoveReadout, ParChip } from './stage/Readouts.tsx'
import { CouponSlider, MaturitySlider, YieldSlider } from './stage/Slider.tsx'
import { TimeChart } from './stage/TimeChart.tsx'

export type Ctx = {
  beat: number
  terms: Terms
  set: (patch: Partial<Terms>) => void
  /** Changes each time a scene is entered, to replay one-shot animations. */
  visit: number
  openQuiz: () => void
}

export const CHAPTERS = [
  { id: 'bond', label: 'Bond' },
  { id: 'yield', label: 'Yield' },
  { id: 'maturity', label: 'Maturity' },
  { id: 'coupon', label: 'Coupon' },
  { id: 'play', label: 'Play' },
] as const

export type ChapterId = (typeof CHAPTERS)[number]['id']

export type Scene = {
  id: string
  chapter: ChapterId
  title: ReactNode
  /** One short line per beat. Next reveals the next beat before moving on. */
  beats: ((ctx: Ctx) => ReactNode)[]
  /** Terms set when the scene opens. */
  enter?: (terms: Terms) => Partial<Terms>
  /** Terms set when a beat is reached. */
  onBeat?: Partial<Record<number, (terms: Terms) => Partial<Terms>>>
  /** Equations shown above the chart, built up beat by beat. */
  formula?: (ctx: Ctx) => ReactNode
  /** A small live calculation in the chart's top-right corner. */
  corner?: (ctx: Ctx) => ReactNode
  visual: (ctx: Ctx) => ReactNode
  controls?: (ctx: Ctx) => ReactNode
}

export const START: Terms = { yieldPct: 5, years: 1, couponPct: 0 }
/** The yield the maturity comparison measures moves from. */
const FROM_YIELD = 5

const p = (terms: Terms) => money(price(terms), 2)
const gap = (terms: Terms) => money(FACE - price(terms), 2)
const pct = (value: number) => `${Number(value.toFixed(1))}%`
const dec = (yieldPct: number) => String(Number((yieldPct / 100).toFixed(3)))
const short = (value: number) => String(Number(value.toFixed(2)))
const yearsText = (n: number) => `${n} ${n === 1 ? 'year' : 'years'}`

const oneYearZero = () => ({ years: 1, couponPct: 0 })

const yieldSlider = ({ terms, set }: Ctx) => <YieldSlider value={terms.yieldPct} onChange={(yieldPct) => set({ yieldPct })} />
const maturitySlider = ({ terms, set }: Ctx) => <MaturitySlider value={terms.years} onChange={(years) => set({ years })} />
const couponSlider = ({ terms, set }: Ctx) => <CouponSlider value={terms.couponPct} onChange={(couponPct) => set({ couponPct })} />

/** Price = 100 / (1 + yield)^years, with today's numbers filled in. */
function zeroPriceCorner({ terms }: Ctx) {
  const n = Math.round(terms.years)
  const growth = <span>(1 + <Y />)</span>
  return (
    <>
      <EqLine>
        <P />
        <Op>=</Op>
        <Frac top={<F />} bottom={n === 1 ? growth : <Pow base={growth} exp={<M />} />} />
      </EqLine>
      <EqLine>
        <span className="num">
          <Op>=</Op>
          <Frac top={<F />} bottom={n === 1 ? <Y>{factor(terms.yieldPct)}</Y> : <Pow base={<Y>{factor(terms.yieldPct)}</Y>} exp={<M>{n}</M>} />} />
          <Op>=</Op>
          <P>{p(terms)}</P>
        </span>
      </EqLine>
    </>
  )
}

export const SCENES: Scene[] = [
  // ── The bond ──────────────────────────────────────────────
  {
    id: 'what',
    chapter: 'bond',
    title: 'What is a bond?',
    enter: () => ({ ...oneYearZero(), yieldPct: START.yieldPct }),
    beats: [
      () => 'A bond is a loan you can buy.',
      () => (
        <>
          The borrower promises to pay you <F /> in one year.
        </>
      ),
    ],
    visual: ({ beat, terms }) => (
      <TimeChart terms={terms} layers={{ face: beat >= 1, end: beat >= 1 ? 'one-year' : 'later' }} />
    ),
  },
  {
    id: 'pay',
    chapter: 'bond',
    title: 'What would you pay for it today?',
    enter: oneYearZero,
    beats: [
      () => 'Less than 100. Money later is worth less than money in your hand now.',
      () => (
        <>
          What you pay today is the <P>price</P>.
        </>
      ),
    ],
    visual: ({ beat, terms }) => (
      <TimeChart terms={terms} layers={{ face: true, price: beat >= 1 ? 'value' : 'unknown', end: 'one-year' }} />
    ),
  },
  {
    id: 'gap',
    chapter: 'bond',
    title: 'The gap is your reward',
    enter: oneYearZero,
    beats: [
      ({ terms }) => (
        <>
          Pay <P>{p(terms)}</P>, get <F /> back. You earn <F>{gap(terms)}</F> for waiting.
        </>
      ),
      ({ terms }) => (
        <>
          As a yearly rate, {gap(terms)} ÷ {p(terms)} = {pct(terms.yieldPct)}. That rate is the <Y />.
        </>
      ),
    ],
    visual: ({ terms }) => <TimeChart terms={terms} layers={{ face: true, price: 'value', gap: true, end: 'one-year' }} />,
  },

  // ── Yield ─────────────────────────────────────────────────
  {
    id: 'sets',
    chapter: 'yield',
    title: <Y>The yield sets the price</Y>,
    enter: oneYearZero,
    beats: [
      () => (
        <>
          The <F /> is fixed. Pick a <Y />, and the <P>price</P> has to fit.
        </>
      ),
      () => (
        <>
          Higher <Y />, bigger reward, lower <P>price</P>.
        </>
      ),
    ],
    visual: ({ terms }) => <TimeChart terms={terms} layers={{ face: true, price: 'value', gap: true, end: 'one-year' }} />,
    controls: yieldSlider,
  },
  {
    id: 'write',
    chapter: 'yield',
    title: <Y>Write it down</Y>,
    enter: oneYearZero,
    beats: [
      () => (
        <>
          Grow the <P>price</P> by one year of <Y />. It has to land on <F />.
        </>
      ),
      ({ terms }) => (
        <>
          At a {pct(terms.yieldPct)} <Y />, growing for a year means multiplying by 1 + {dec(terms.yieldPct)} ={' '}
          <Y>{factor(terms.yieldPct)}</Y>.
        </>
      ),
      () => (
        <>
          Turn it around, and you get the <P>price</P> from the <Y />.
        </>
      ),
    ],
    formula: ({ beat, terms }) => (
      <>
        <EqLine dim={beat >= 2}>
          <P />
          <Op>×</Op>
          <span>
            (1 + <Y />)
          </span>
          <Op>=</Op>
          <F />
        </EqLine>
        <EqLine on={beat >= 1} dim={beat >= 2}>
          <span className="num">
            <P>{p(terms)}</P>
            <Op>×</Op>
            <span>
              (1 + <Y>{dec(terms.yieldPct)}</Y>)
            </span>
            <Op>=</Op>
            <P>{p(terms)}</P>
            <Op>×</Op>
            <Y>{factor(terms.yieldPct)}</Y>
            <Op>=</Op>
            <F>100</F>
          </span>
        </EqLine>
        <EqLine on={beat >= 2}>
          <P />
          <Op>=</Op>
          <Frac
            top={<F />}
            bottom={
              <>
                1 + <Y />
              </>
            }
          />
        </EqLine>
      </>
    ),
    visual: ({ terms }) => <TimeChart terms={terms} layers={{ face: true, price: 'value', growth: true, end: 'one-year' }} />,
    controls: yieldSlider,
  },
  {
    id: 'curve',
    chapter: 'yield',
    title: <Y>Every yield has one price</Y>,
    enter: oneYearZero,
    beats: [
      () => (
        <>
          Sweep the <Y /> from 0% to 12% and plot each <P>price</P>.
        </>
      ),
      () => (
        <>
          That is the <strong>price–yield curve</strong>. Up in <Y />, down in <P>price</P>.
        </>
      ),
    ],
    corner: zeroPriceCorner,
    visual: ({ beat, terms, set, visit }) => (
      <CurveChart terms={terms} trace={beat === 0 ? `trace-${visit}` : null} onYield={(yieldPct) => set({ yieldPct })} />
    ),
    controls: yieldSlider,
  },

  // ── Maturity ──────────────────────────────────────────────
  {
    id: 'longer',
    chapter: 'maturity',
    title: <M>What if you wait longer?</M>,
    enter: oneYearZero,
    onBeat: { 1: (terms) => ({ years: terms.years === 1 ? 5 : terms.years }) },
    beats: [
      () => (
        <>
          The date the <F /> arrives is the bond's <M>maturity</M>. So far it was 1 year.
        </>
      ),
      () => (
        <>
          Stretch it. Every extra year, the <P>price</P> grows by the <Y /> again.
        </>
      ),
      () => (
        <>
          To reach the same <F />, a longer wait has to start from a lower <P>price</P>.
        </>
      ),
    ],
    visual: ({ terms }) => (
      <TimeChart terms={terms} layers={{ face: true, price: 'value', growth: true, years: true, end: 'maturity' }} />
    ),
    controls: maturitySlider,
  },
  {
    id: 'power',
    chapter: 'maturity',
    title: <M>Growing year after year</M>,
    enter: (terms) => ({ couponPct: 0, years: terms.years === 1 ? 5 : terms.years }),
    beats: [
      () => (
        <>
          One multiply by (1 + <Y />) for every year you wait.
        </>
      ),
      () => (
        <>
          Repeated multiplying is a power: the <M>years</M> go up top.
        </>
      ),
      () => (
        <>
          Turn it around for the <P>price</P>. The longer the wait, the bigger the divisor.
        </>
      ),
    ],
    formula: ({ beat, terms }) => {
      const n = Math.round(terms.years)
      const one = (
        <span>
          (1 + <Y />)
        </span>
      )
      const factors: ReactNode[] = []
      if (n <= 4) {
        for (let i = 0; i < n; i += 1) {
          if (i > 0) factors.push(<Op key={`x${i}`}>×</Op>)
          factors.push(<span key={i}>{one}</span>)
        }
      } else {
        factors.push(<span key="a">{one}</span>, <Op key="x1">×</Op>, <span key="b">{one}</span>, <Op key="x2">× … ×</Op>, <span key="c">{one}</span>)
      }
      return (
        <>
          <EqLine dim={beat >= 1}>
            <P />
            <Op>×</Op>
            <span className="brace">
              <span className="brace-body">{factors}</span>
              <span className="brace-label tone-maturity">{yearsText(n)}</span>
            </span>
            <Op>=</Op>
            <F />
          </EqLine>
          <EqLine on={beat >= 1} dim={beat >= 2}>
            <P />
            <Op>×</Op>
            <Pow base={one} exp={<M />} />
            <Op>=</Op>
            <F />
          </EqLine>
          <EqLine on={beat >= 2}>
            <P />
            <Op>=</Op>
            <Frac top={<F />} bottom={<Pow base={one} exp={<M />} />} />
            <Op>=</Op>
            <span className="num">
              <Frac top={<F />} bottom={<Pow base={<Y>{factor(terms.yieldPct)}</Y>} exp={<M>{n}</M>} />} />
            </span>
            <Op>=</Op>
            <span className="num">
              <P>{p(terms)}</P>
            </span>
          </EqLine>
        </>
      )
    },
    visual: ({ terms }) => (
      <TimeChart terms={terms} layers={{ face: true, price: 'value', growth: true, years: true, end: 'maturity' }} />
    ),
    controls: (ctx) => (
      <>
        {maturitySlider(ctx)}
        {yieldSlider(ctx)}
      </>
    ),
  },
  {
    id: 'react',
    chapter: 'maturity',
    title: <M>Longer bonds react more</M>,
    enter: (terms) => ({ couponPct: 0, years: terms.years < 5 ? 10 : terms.years, yieldPct: FROM_YIELD }),
    beats: [
      ({ terms }) => (
        <>
          Two bonds, both at {pct(FROM_YIELD)}: a 1-year (the faint curve) and a {Math.round(terms.years)}-year.
        </>
      ),
      ({ terms }) => (
        <>
          Move the <Y />. The {Math.round(terms.years)}-year <P>price</P> moves far more than the 1-year.
        </>
      ),
      ({ terms }) => (
        <>
          Why? The 1-year's <F /> is divided by (1 + <Y />) once. The {Math.round(terms.years)}-year's is divided{' '}
          {Math.round(terms.years)} times, so a change in <Y /> hits it {Math.round(terms.years)} times over.
        </>
      ),
      () => (
        <>
          On the chart, that shows as a steeper curve. Steeper means riskier: a long bond's <P>price</P> swings harder
          when yields move.
        </>
      ),
    ],
    corner: zeroPriceCorner,
    visual: ({ terms, set }) => (
      <CurveChart
        terms={terms}
        ghost={{ terms: { ...terms, years: 1 }, label: '1 year', dot: true }}
        onYield={(yieldPct) => set({ yieldPct })}
      />
    ),
    controls: (ctx) => (
      <>
        {yieldSlider(ctx)}
        {ctx.beat >= 3 ? maturitySlider(ctx) : null}
        {ctx.beat >= 1 ? <MoveReadout terms={ctx.terms} fromYield={FROM_YIELD} /> : null}
      </>
    ),
  },

  // ── Coupon ────────────────────────────────────────────────
  {
    id: 'coupons',
    chapter: 'coupon',
    title: <C>Some bonds pay along the way</C>,
    enter: (terms) => ({ couponPct: 3, years: Math.min(Math.max(terms.years, 4), 8) }),
    beats: [
      () => (
        <>
          A coupon bond pays you every year, then <F /> at <M>maturity</M>.
        </>
      ),
      ({ terms }) => (
        <>
          The <C>coupon rate</C> is the yearly payment as a % of the 100: <C>{pct(terms.couponPct)}</C> of 100 ={' '}
          <C>{short(terms.couponPct)}</C> a year.
        </>
      ),
      ({ terms }) => (
        <>
          In the final year you get both: the last <C>coupon</C> plus the <F />, so{' '}
          <C>{short(terms.couponPct)}</C> + <F /> = {short(terms.couponPct + FACE)}.
        </>
      ),
    ],
    visual: ({ terms }) => (
      <TimeChart terms={terms} layers={{ face: true, coupons: true, years: true, values: true, end: 'maturity' }} />
    ),
    controls: (ctx) => (ctx.beat >= 1 ? couponSlider(ctx) : null),
  },
  {
    id: 'each',
    chapter: 'coupon',
    title: <C>Price every payment</C>,
    enter: (terms) => ({ couponPct: terms.couponPct || 3 }),
    beats: [
      () => (
        <>
          Each payment is worth less today. Divide it by (1 + <Y />) once for every year you wait. Dashed outlines are
          the cash; solid bars are what it is worth today.
        </>
      ),
      () => (
        <>
          Add up what every payment is worth today. That sum is the <P>price</P>.
        </>
      ),
    ],
    formula: ({ beat, terms }) => (
      <EqLine on={beat >= 1}>
        <P />
        <Op>=</Op>
        <Frac top={<C>C</C>} bottom={<span>1 + <Y>y</Y></span>} />
        <Op>+</Op>
        <Frac top={<C>C</C>} bottom={<Pow base={<span>(1 + <Y>y</Y>)</span>} exp="2" />} />
        <Op>+ … +</Op>
        <Frac
          top={
            <>
              <C>C</C> + <F />
            </>
          }
          bottom={<Pow base={<span>(1 + <Y>y</Y>)</span>} exp={<M>n</M>} />}
        />
        <Op>=</Op>
        <span className="num">
          <P>{p(terms)}</P>
        </span>
      </EqLine>
    ),
    visual: ({ beat, terms }) => (
      <TimeChart
        terms={terms}
        layers={{
          face: true,
          coupons: true,
          discount: true,
          values: true,
          price: beat >= 1 ? 'value' : 'hidden',
          stack: beat >= 1,
          years: true,
          end: 'maturity',
        }}
      />
    ),
    controls: (ctx) => (
      <>
        {yieldSlider(ctx)}
        {ctx.beat >= 1 ? couponSlider(ctx) : null}
      </>
    ),
  },
  {
    id: 'lift',
    chapter: 'coupon',
    title: <C>Coupon versus yield</C>,
    enter: (terms) => ({ couponPct: terms.couponPct || 3 }),
    beats: [
      () => (
        <>
          The faint curve pays no coupon. More <C>coupon</C>, more cash, higher <P>price</P>.
        </>
      ),
      () => (
        <>
          Set the <C>coupon</C> equal to the <Y />. Each year the coupon pays you exactly the return you want, then you
          get your 100 back. Nothing to make up, so the <P>price</P> is exactly <F />.
        </>
      ),
      () => (
        <>
          <C>Coupon</C> above the <Y />: you get extra cash, so you pay more than 100. Below it: you pay less than 100,
          and that discount makes up the missing return.
        </>
      ),
      () => (
        <>
          So you can tell whether a bond costs more or less than 100 just by comparing its <C>coupon</C> with the{' '}
          <Y />.
        </>
      ),
    ],
    visual: ({ beat, terms, set }) => (
      <CurveChart
        terms={terms}
        ghost={{ terms: { ...terms, couponPct: 0 }, label: 'No coupon' }}
        showFace={beat >= 1}
        showParPoint={beat >= 1}
        onYield={(yieldPct) => set({ yieldPct })}
      />
    ),
    controls: (ctx) => (
      <>
        {couponSlider(ctx)}
        {ctx.beat >= 1 ? yieldSlider(ctx) : null}
        {ctx.beat >= 2 ? <ParChip terms={ctx.terms} /> : null}
      </>
    ),
  },

  // ── Play ──────────────────────────────────────────────────
  {
    id: 'play',
    chapter: 'play',
    title: "That's a bond.",
    beats: [
      () => (
        <>
          <Y>Yield</Y> moves the dot. <M>Maturity</M> bends the curve. <C>Coupon</C> lifts it.
        </>
      ),
    ],
    visual: ({ terms, set, openQuiz }) => <Playground terms={terms} set={set} openQuiz={openQuiz} />,
  },
]
