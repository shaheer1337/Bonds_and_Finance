import type { ReactNode } from 'react'
import { FACE, price } from './bond/curve.ts'
import { fromTerms } from './bond/maker.ts'
import type { Design } from './bond/maker.ts'
import type { Terms } from './bond/curve.ts'
import { factor, usd, usdShort } from './format.ts'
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
  /** False while the scene shows its question alone. */
  shown: boolean
  /** True once the scene's opening animation has finished on this visit. */
  done: boolean
  markDone: () => void
  /**
   * A second number some decks need besides the terms: the price you pay
   * (yield), the move in yield (duration), or the years passed (pull to par).
   */
  aux: number
  setAux: (value: number) => void
  /** Opens the quiz: every walkthrough question, or one deep dive's. */
  openQuiz: (deck?: string) => void
  /** Opens the bond maker with this bond loaded. */
  openMaker: (design: Design) => void
}

export const CHAPTERS = [
  { id: 'bond', label: 'Bond', blurb: 'What a bond is, and why it costs less than $100.' },
  { id: 'yield', label: 'Yield', blurb: 'How the yield sets the price, and the price–yield curve.' },
  { id: 'maturity', label: 'Maturity', blurb: 'Longer waits, lower prices, and why long bonds swing harder.' },
  { id: 'coupon', label: 'Coupon', blurb: 'Payments along the way, and when a bond costs exactly $100.' },
  { id: 'play', label: 'Play', blurb: 'Every factor at once.' },
] as const

export type ChapterId = (typeof CHAPTERS)[number]['id']

export type Scene = {
  id: string
  chapter: ChapterId
  /** The question the scene answers, shown alone first. */
  title: ReactNode
  /** False for a scene that should not open on its title alone. */
  ask?: false
  /** One short line per beat. Next reveals the next beat before moving on. */
  beats: ((ctx: Ctx) => ReactNode)[]
  /** Terms set when the scene opens. */
  enter?: (terms: Terms) => Partial<Terms>
  /** The value of `aux` when the scene opens. */
  aux?: number
  /** Terms set when a beat is reached. */
  onBeat?: Partial<Record<number, (terms: Terms) => Partial<Terms>>>
  /** Equations shown above the chart, built up beat by beat. */
  formula?: (ctx: Ctx) => ReactNode
  /** A small live calculation in the chart's top-right corner. Its numbers glide and settle. */
  corner?: (ctx: Ctx) => ReactNode
  visual: (ctx: Ctx) => ReactNode
  controls?: (ctx: Ctx) => ReactNode
}

/** A short extra deck that goes deeper into one chapter, opened after the walkthrough. */
export type Deck = {
  id: string
  chapter: ChapterId
  /** How deep it goes: the walkthrough is level 1, the first deep dives level 2 (the default), and so on. */
  level?: number
  /** The question the deck answers, shown on its chapter page. */
  title: string
  blurb: string
  scenes: Scene[]
}

export const START: Terms = { yieldPct: 5, years: 1, couponPct: 0 }
/** The yield the maturity comparison measures moves from. */
const FROM_YIELD = 5

const p = (terms: Terms) => usd(price(terms), 2)
const gap = (terms: Terms) => usd(FACE - price(terms), 2)
/** Always one decimal (5.0%, not 5%), so text does not change width as a slider passes a whole number. */
const pct = (value: number) => `${value.toFixed(1)}%`
/** The yield as a decimal, always three places (0.050, 0.110), so live formulas keep their width. */
const dec = (yieldPct: number) => (yieldPct / 100).toFixed(3)
const yearsText = (n: number) => `${n} ${n === 1 ? 'year' : 'years'}`

const oneYearZero = () => ({ years: 1, couponPct: 0 })

const yieldSlider = ({ terms, set }: Ctx) => <YieldSlider value={terms.yieldPct} onChange={(yieldPct) => set({ yieldPct })} />
const maturitySlider = ({ terms, set }: Ctx) => <MaturitySlider value={terms.years} onChange={(years) => set({ years })} />
const couponSlider = ({ terms, set }: Ctx) => <CouponSlider value={terms.couponPct} onChange={(couponPct) => set({ couponPct })} />

/** Price = $100 / (1 + yield)^years, with today's numbers filled in. */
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
          <P className="fixed-price">{p(terms)}</P>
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
          The borrower promises to pay you <F /> in one year. That <F /> is the bond's <strong>face value</strong>.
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
      () => 'Less than $100. Money later is worth less than money in your hand now.',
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
    title: 'So what do you earn?',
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
    title: <Y>How does the yield set the price?</Y>,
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
    title: <Y>Can we write that as a formula?</Y>,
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
      ({ terms }) => (
        <>
          With the numbers: <F /> ÷ <Y>{factor(terms.yieldPct)}</Y> = <P>{p(terms)}</P>. Move the <Y /> and watch it
          recalculate.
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
            <P className="fixed-price">{p(terms)}</P>
            <Op>×</Op>
            <span>
              (1 + <Y>{dec(terms.yieldPct)}</Y>)
            </span>
            <Op>=</Op>
            <P className="fixed-price">{p(terms)}</P>
            <Op>×</Op>
            <Y>{factor(terms.yieldPct)}</Y>
            <Op>=</Op>
            <F />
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
          {beat >= 3 ? (
            <span className="num reveal">
              <Op>=</Op>
              <Frac top={<F />} bottom={<Y>{factor(terms.yieldPct)}</Y>} />
              <Op>=</Op>
              <P className="fixed-price">{p(terms)}</P>
            </span>
          ) : null}
        </EqLine>
      </>
    ),
    visual: ({ terms }) => <TimeChart terms={terms} layers={{ face: true, price: 'value', growth: true, end: 'one-year' }} />,
    controls: yieldSlider,
  },
  {
    id: 'curve',
    chapter: 'yield',
    title: <Y>What if we try every yield?</Y>,
    enter: oneYearZero,
    beats: [
      () => (
        <>
          Sweep the <Y /> from 0% to 12% and plot each <P>price</P>.
        </>
      ),
      () => (
        <>
          That is the <strong>price–yield curve</strong>. Up in <Y />, down in <P>price</P>. Drag the <Y /> to move along
          it.
        </>
      ),
    ],
    // The calculation and slider arrive once the curve is drawn, starting where the dot stopped.
    corner: (ctx) => (ctx.done || ctx.beat >= 1 ? zeroPriceCorner(ctx) : null),
    visual: ({ beat, terms, set, visit, shown, markDone }) => (
      <CurveChart
        terms={terms}
        trace={beat === 0 ? `trace-${visit}` : null}
        tracePaused={!shown}
        onTraceEnd={() => {
          set({ yieldPct: 12 })
          markDone()
        }}
        onYield={(yieldPct) => set({ yieldPct })}
      />
    ),
    controls: (ctx) => (ctx.done || ctx.beat >= 1 ? yieldSlider(ctx) : null),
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
    title: <M>How does the formula handle many years?</M>,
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
              <P className="fixed-price">{p(terms)}</P>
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
    title: <M>Which bond's price moves more when yields change?</M>,
    enter: (terms) => ({ couponPct: 0, years: terms.years < 5 ? 10 : terms.years, yieldPct: FROM_YIELD }),
    beats: [
      ({ terms }) => (
        <>
          Two bonds, both at {pct(FROM_YIELD)}: a <span className="tone-purple">1-year</span> and a{' '}
          <M>{Math.round(terms.years)}-year</M>.
        </>
      ),
      ({ terms }) => (
        <>
          Move the <Y />. The <M>{Math.round(terms.years)}-year</M> <P>price</P> moves far more than the{' '}
          <span className="tone-purple">1-year</span>.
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
          In plain terms: a longer bond locks in its cash for longer. Its payments are discounted over more years, so
          its <P>price</P> is more sensitive to a change in <Y />.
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
        label={`${Math.round(terms.years)} years`}
        ghost={{ terms: { ...terms, years: 1 }, label: '1 year', dot: true }}
        onYield={(yieldPct) => set({ yieldPct })}
      />
    ),
    controls: (ctx) => (
      <>
        {yieldSlider(ctx)}
        {ctx.beat >= 4 ? maturitySlider(ctx) : null}
        {ctx.beat >= 1 ? <MoveReadout terms={ctx.terms} fromYield={FROM_YIELD} /> : null}
      </>
    ),
  },

  // ── Coupon ────────────────────────────────────────────────
  {
    id: 'coupons',
    chapter: 'coupon',
    title: <C>What if the bond paid you along the way?</C>,
    enter: (terms) => ({ couponPct: 0, years: Math.min(Math.max(terms.years, 4), 8) }),
    onBeat: { 1: () => ({ couponPct: 3 }) },
    beats: [
      () => (
        <>
          So far, every bond paid you once: <F /> at <M>maturity</M>. Bonds like that are called{' '}
          <strong>zero-coupon bonds</strong>.
        </>
      ),
      () => (
        <>
          Most bonds also pay you a fixed amount every year, called a <C>coupon</C>, then the <F /> at maturity.
        </>
      ),
      ({ terms }) => (
        <>
          The <C>coupon rate</C> is that yearly payment as a % of the face value: <C>{pct(terms.couponPct)}</C> of $100 ={' '}
          <C>{usdShort(terms.couponPct)}</C> every year.
        </>
      ),
      ({ terms }) => (
        <>
          In the final year you get both: the last <C>coupon</C> plus the <F />, so <C>{usdShort(terms.couponPct)}</C> +{' '}
          <F /> = {usdShort(terms.couponPct + FACE)}.
        </>
      ),
    ],
    visual: ({ terms }) => (
      <TimeChart terms={terms} layers={{ face: true, coupons: true, years: true, values: true, end: 'maturity' }} />
    ),
    controls: (ctx) => (ctx.beat >= 2 ? couponSlider(ctx) : null),
  },
  {
    id: 'each',
    chapter: 'coupon',
    title: <C>So what is a coupon bond worth today?</C>,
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
          <P className="fixed-price">{p(terms)}</P>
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
    title: <C>When does a bond cost exactly $100?</C>,
    enter: (terms) => ({ couponPct: terms.couponPct || 3 }),
    beats: [
      () => (
        <>
          First, the coupon lifts the curve. The <span className="tone-purple">purple curve</span> pays no coupon. More{' '}
          <C>coupon</C>, more cash, higher <P>price</P>.
        </>
      ),
      () => (
        <>
          Now set the <C>coupon</C> equal to the <Y />. Each year the coupon pays you exactly the return you want, then you
          get your <F /> back. Nothing to make up, so the <P>price</P> is exactly <F />.
        </>
      ),
      () => (
        <>
          <C>Coupon</C> above the <Y />: you get extra cash, so you pay more than $100. Below it: you pay less than $100,
          and that discount makes up the missing return.
        </>
      ),
      () => (
        <>
          So you can tell whether a bond costs more or less than $100 just by comparing its <C>coupon</C> with the{' '}
          <Y />.
        </>
      ),
    ],
    visual: ({ beat, terms, set }) => (
      <CurveChart
        terms={terms}
        label={`${pct(terms.couponPct)} coupon`}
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
    ask: false,
    beats: [
      () => (
        <>
          <Y>Yield</Y> moves the dot. <M>Maturity</M> bends the curve. <C>Coupon</C> lifts it.
        </>
      ),
    ],
    visual: ({ terms, set, openQuiz, openMaker }) => (
      <Playground terms={terms} set={set} openQuiz={() => openQuiz()} openMaker={() => openMaker(fromTerms(terms))} />
    ),
  },
]
