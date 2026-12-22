import { duration, price } from '../bond/curve.ts'
import type { Terms } from '../bond/curve.ts'
import { fromTerms } from '../bond/maker.ts'
import { heldReturn, pieces } from '../bond/returns.ts'
import { usd } from '../format.ts'
import { C, F, M, P, Y } from '../stage/Formula.tsx'
import { HorizonChart, ReturnStack } from '../stage/Returns.tsx'
import { CouponSlider, MaturitySlider, Slider, YieldSlider } from '../stage/Slider.tsx'
import type { Ctx, Deck, Scene } from '../story.tsx'

/** Bought below $100, so all three pieces are there. */
const BOND: Terms = { yieldPct: 6, years: 10, couponPct: 5 }
/** At $100, for looking at time alone. */
const AT_PAR: Terms = { yieldPct: 5, years: 10, couponPct: 5 }
const LONG: Terms = { yieldPct: 6, years: 30, couponPct: 6 }

const pct = (value: number, digits = 2) => `${value.toFixed(digits)}%`
const Extra = ({ children }: { children: string }) => <span className="tone-maturity">{children}</span>
const share = (terms: Terms, reinvest: number) => {
  const all = pieces(terms, reinvest)
  return (all.interest / all.gain) * 100
}

function ReinvestSlider({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <Slider label="Yield on reinvested coupons" min={0} max={12} step={0.1} value={value} digits={1} suffix="%" tone="yield" onChange={onChange} />
}

function MoveSlider({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <Slider label="Yields move, right after you buy" min={-2} max={2} step={0.1} value={value} digits={1} suffix="%" tone="yield" onChange={onChange} />
}

/** Pick a bond and a move in yields; see where the return comes from and how long you must hold. */
function ReturnsLab({ terms, set, aux, setAux, openQuiz, openMaker }: Ctx) {
  const shift = Math.max(-terms.yieldPct, aux)
  const all = pieces(terms, terms.yieldPct + shift)
  return (
    <div className="playground">
      <div className="play-charts even-charts">
        <div className="play-cell">
          <span className="cell-title">Held to the end: where the money comes from</span>
          <ReturnStack terms={terms} reinvest={terms.yieldPct + shift} show={3} />
        </div>
        <div className="play-cell">
          <span className="cell-title">Sold earlier: your return per year</span>
          <HorizonChart terms={terms} shift={shift} mark />
        </div>
      </div>
      <div className="play-side">
        <div className="readout">
          <span className="readout-name">Return per year</span>
          <span className="readout-value tone-yield">{pct(all.perYear)}</span>
          <span className="readout-note">held to the end · duration {duration(terms).toFixed(2)} years</span>
        </div>
        <MoveSlider value={aux} onChange={setAux} />
        <YieldSlider value={terms.yieldPct} onChange={(yieldPct) => set({ yieldPct })} />
        <MaturitySlider value={terms.years} onChange={(years) => set({ years })} />
        <CouponSlider value={terms.couponPct} onChange={(couponPct) => set({ couponPct })} />
        <div className="play-actions">
          <button type="button" className="pill-fill" onClick={() => openQuiz('returns')}>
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

const ALL = pieces(BOND, BOND.yieldPct)

const scenes: Scene[] = [
  {
    id: 'ask',
    chapter: 'coupon',
    title: <C>Where does my return come from?</C>,
    enter: () => BOND,
    beats: [
      () => (
        <>
          You pay <P>{usd(ALL.paid, 2)}</P> for a 10-year bond with a <C>5% coupon</C>, a <Y /> of 6%. You keep it to the end.
        </>
      ),
      () => (
        <>
          At 6% a year, {usd(ALL.paid, 2)} should grow to {usd(ALL.end, 2)}. The <C>coupons</C> alone add up to only{' '}
          {usd(ALL.coupons, 0)}. Where is the rest?
        </>
      ),
    ],
    visual: () => <ReturnStack terms={BOND} reinvest={6} show={0} />,
  },
  {
    id: 'pieces',
    chapter: 'coupon',
    title: <C>What are the three pieces?</C>,
    enter: () => BOND,
    beats: [
      () => (
        <>
          <strong>Pull to par.</strong> You paid {usd(ALL.paid, 2)} and get <F /> back: {usd(ALL.pull, 2)} more.
        </>
      ),
      () => (
        <>
          <strong>
            <C>Coupons</C>.
          </strong>{' '}
          Ten payments of $5: {usd(ALL.coupons, 2)}.
        </>
      ),
      () => (
        <>
          <strong>
            <Extra>Interest on coupons</Extra>.
          </strong>{' '}
          The first $5 arrives nine years early. Put each one to work at 6% and they earn another {usd(ALL.interest, 2)}. Now it
          adds up to {usd(ALL.end, 2)}.
        </>
      ),
    ],
    visual: ({ beat }) => <ReturnStack terms={BOND} reinvest={6} show={beat + 1} />,
  },
  {
    id: 'promise',
    chapter: 'coupon',
    title: <C>Do you really earn the 6%?</C>,
    enter: () => BOND,
    aux: 6,
    beats: [
      () => (
        <>
          Only if every <C>coupon</C> is reinvested at 6%. The first two pieces are fixed on the day you buy. The third depends on
          future <Y>yields</Y>.
        </>
      ),
      ({ aux, terms }) => (
        <>
          Move the reinvestment <Y />. At {pct(aux, 1)}, you end up earning <strong>{pct(pieces(terms, aux).perYear)}</strong> a
          year instead of 6%.
        </>
      ),
      () => (
        <>
          This is <strong>reinvestment risk</strong>. A <Y /> to maturity is what you earn if <Y>yields</Y> stay where they are.
        </>
      ),
    ],
    visual: ({ terms, aux }) => <ReturnStack terms={terms} reinvest={aux} show={3} />,
    controls: ({ beat, aux, setAux }) => (beat >= 1 ? <ReinvestSlider value={aux} onChange={setAux} /> : null),
  },
  {
    id: 'matters',
    chapter: 'coupon',
    title: <C>When does reinvesting matter most?</C>,
    enter: () => LONG,
    onBeat: { 1: () => ({ couponPct: 0 }), 2: () => ({ couponPct: 6 }) },
    beats: [
      () => (
        <>
          Over a long time. For this 30-year, 6% bond, interest on <C>coupons</C> is {share(LONG, 6).toFixed(0)}% of everything
          you gain: more than the coupons themselves.
        </>
      ),
      () => (
        <>
          Take the <C>coupons</C> away and there is nothing to reinvest. A zero-coupon bond held to the end earns exactly its{' '}
          <Y />, whatever happens to yields.
        </>
      ),
      ({ terms }) => (
        <>
          Try others. Bigger <C>coupons</C> and more <M /> both lean harder on reinvesting: here it is{' '}
          {share(terms, 6).toFixed(0)}% of the gain.
        </>
      ),
    ],
    visual: ({ terms }) => <ReturnStack terms={terms} reinvest={6} show={3} />,
    controls: ({ beat, terms, set }) =>
      beat >= 2 ? (
        <>
          <CouponSlider value={terms.couponPct} onChange={(couponPct) => set({ couponPct })} />
          <MaturitySlider value={terms.years} onChange={(years) => set({ years })} />
        </>
      ) : null,
  },
  {
    id: 'horizon',
    chapter: 'coupon',
    title: <C>Are higher yields good or bad for you?</C>,
    enter: () => AT_PAR,
    aux: 1,
    beats: [
      () => (
        <>
          You buy at <P>$100</P> and a 5% <Y />. Right away, yields rise 1%. The <P>price</P> drops to{' '}
          {usd(price({ ...AT_PAR, yieldPct: 6 }), 2)}, but every <C>coupon</C> now earns 6%.
        </>
      ),
      () => (
        <>
          Sell after 2 years and the drop wins: {pct(heldReturn(AT_PAR, 1, 2))} a year. Hold all 10 and reinvesting wins:{' '}
          {pct(heldReturn(AT_PAR, 1, 10))}.
        </>
      ),
      () => (
        <>
          In between, the two cancel, and you earn your 5% after all. That happens at {duration(AT_PAR).toFixed(1)} years: the
          bond's <M>duration</M>.
        </>
      ),
      () => (
        <>
          Move the <Y /> either way. The line tilts around that same point. So to be safe from <Y /> moves, pick a bond whose{' '}
          <M>duration</M> matches when you need the money.
        </>
      ),
    ],
    visual: ({ beat, terms, aux }) => <HorizonChart terms={terms} shift={aux} mark={beat >= 2} />,
    controls: ({ beat, aux, setAux }) => (beat >= 3 ? <MoveSlider value={aux} onChange={setAux} /> : null),
  },
  {
    id: 'lab',
    chapter: 'coupon',
    title: 'Your return, in depth',
    ask: false,
    enter: () => BOND,
    aux: 1,
    beats: [
      () => (
        <>
          Move <Y>yields</Y> after you buy. See what it does if you hold to the end, and if you sell sooner.
        </>
      ),
    ],
    visual: (ctx) => <ReturnsLab {...ctx} />,
  },
]

export const RETURNS_DECK: Deck = {
  id: 'returns',
  chapter: 'coupon',
  level: 3,
  title: 'Where does my return come from?',
  blurb: 'Coupons, pull to par and reinvesting: the three pieces of a return, and how long to hold a bond to be safe from yield moves.',
  scenes,
}
