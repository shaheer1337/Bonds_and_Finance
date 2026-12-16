import { fromTerms } from '../bond/maker.ts'
import { price } from '../bond/curve.ts'
import type { Terms } from '../bond/curve.ts'
import { usd, usdShort } from '../format.ts'
import { C, F, M, P, Y } from '../stage/Formula.tsx'
import { PullChart } from '../stage/PullChart.tsx'
import type { PullBond } from '../stage/PullChart.tsx'
import { CouponSlider, MaturitySlider, PassedSlider, YieldSlider } from '../stage/Slider.tsx'
import { TimeChart } from '../stage/TimeChart.tsx'
import type { Ctx, Deck, Scene } from '../story.tsx'

/** A premium bond: 10 years, 8% coupon, 5% yield. */
const PREMIUM: Terms = { yieldPct: 5, years: 10, couponPct: 8 }
const START_PRICE = price(PREMIUM)
const YEAR_ON = price({ ...PREMIUM, years: 9 })
const DROP = START_PRICE - YEAR_ON

const premiumBond: PullBond = { couponPct: 8, yieldPct: 5, label: '8% coupon', tone: 'premium' }
const discountBond: PullBond = { couponPct: 2, yieldPct: 5, label: '2% coupon', tone: 'discount' }
const parBond: PullBond = { couponPct: 5, yieldPct: 5, label: '5% coupon', tone: 'par' }

const pct = (value: number, digits = 2) => `${value.toFixed(digits)}%`
const priceAfter = (terms: Terms, passed: number) => price({ ...terms, years: Math.max(0, terms.years - passed) })

const passedSlider = ({ terms, aux, setAux }: Ctx) => <PassedSlider value={Math.min(aux, terms.years)} max={terms.years} onChange={setAux} />

/** Price now and a year on, and what a year of holding earns. */
function YearReadout({ terms, passed }: { terms: Terms; passed: number }) {
  const now = priceAfter(terms, passed)
  const left = terms.years - passed
  const later = priceAfter(terms, Math.min(terms.years, passed + 1))
  const change = later - now
  const full = left >= 1
  return (
    <div className="moves estimate-table" role="status">
      <span className="estimate-head">Yield held at {pct(terms.yieldPct, 1)}</span>
      <span className="tone-price">Price now</span>
      <span className="tone-price num-cell">{usd(now, 2)}</span>
      {full ? (
        <>
          <span>Price a year later</span>
          <span className="num-cell">
            {usd(later, 2)} ({change >= 0 ? '+' : '−'}
            {usd(Math.abs(change), 2)})
          </span>
          <span className="tone-coupon">Coupon that year</span>
          <span className="tone-coupon num-cell">{usdShort(terms.couponPct)}</span>
          <span className="tone-yield">Year's return</span>
          <span className="tone-yield num-cell">{pct(((change + terms.couponPct) / now) * 100)}</span>
        </>
      ) : (
        <span className="muted" style={{ gridColumn: '1 / -1' }}>
          Under a year left: the price is closing in on $100.
        </span>
      )}
    </div>
  )
}

/** Pick a bond and run the clock. */
function PullLab({ terms, set, aux, setAux, openQuiz, openMaker }: Ctx) {
  const passed = Math.min(aux, terms.years)
  const now = priceAfter(terms, passed)
  const bonds: PullBond[] = [
    {
      couponPct: terms.couponPct,
      yieldPct: terms.yieldPct,
      label: 'Your bond',
      tone: Math.abs(terms.couponPct - terms.yieldPct) < 0.05 ? 'par' : terms.couponPct > terms.yieldPct ? 'premium' : 'discount',
    },
  ]
  return (
    <div className="playground">
      <div className="play-charts">
        <div className="play-cell">
          <span className="cell-title">Price as time passes, yield held still</span>
          <PullChart years={terms.years} bonds={bonds} passed={passed} />
        </div>
        <div className="play-cell">
          <span className="cell-title">Payments still ahead</span>
          <TimeChart
            terms={{ ...terms, years: Math.max(1, Math.ceil(terms.years - passed - 1e-9)) }}
            layers={{ face: true, coupons: true, years: true, values: true, price: 'value', end: 'maturity' }}
          />
        </div>
      </div>
      <div className="play-side">
        <div className="readout">
          <span className="readout-name">Price now</span>
          <span className="readout-value tone-price">{usd(now, 2)}</span>
          <span className="readout-note">{(terms.years - passed).toFixed(1)} years left</span>
        </div>
        <PassedSlider value={passed} max={terms.years} onChange={setAux} />
        <YieldSlider value={terms.yieldPct} onChange={(yieldPct) => set({ yieldPct })} />
        <CouponSlider value={terms.couponPct} onChange={(couponPct) => set({ couponPct })} />
        <MaturitySlider value={terms.years} onChange={(years) => set({ years })} />
        <YearReadout terms={terms} passed={passed} />
        <div className="play-actions">
          <button type="button" className="pill-fill" onClick={() => openQuiz('pull')}>
            Test yourself on this
          </button>
          <button type="button" onClick={() => openMaker(fromTerms({ ...terms, years: Math.max(1, Math.round(terms.years - passed)) }))}>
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
    chapter: 'coupon',
    title: <C>What happens to the price as time passes?</C>,
    enter: () => PREMIUM,
    beats: [
      () => (
        <>
          A <M>10-year</M> bond with an <C>8%</C> coupon. Yields are <Y>5%</Y>, so it costs <P>{usd(START_PRICE, 2)}</P>, above{' '}
          <F />.
        </>
      ),
      () => (
        <>
          Now let a year pass. The <Y /> does not move. What happens to the <P>price</P>?
        </>
      ),
    ],
    visual: ({ terms }) => (
      <TimeChart terms={terms} layers={{ face: true, coupons: true, years: true, values: true, price: 'value', end: 'maturity' }} />
    ),
  },
  {
    id: 'year',
    chapter: 'coupon',
    title: <C>What changes after a year?</C>,
    enter: () => ({ ...PREMIUM, years: 9 }),
    beats: [
      () => (
        <>
          A year on, it is a <M>9-year</M> bond: same <Y />, one payment fewer ahead.
        </>
      ),
      () => (
        <>
          Price it again: <P>{usd(YEAR_ON, 2)}</P>. It fell {usd(DROP, 2)}, and nothing went wrong.
        </>
      ),
      () => (
        <>
          You also got the <C>$8</C> coupon. <C>$8</C> − {usd(DROP, 2)} = {usd(8 - DROP, 2)}, which is exactly{' '}
          <Y>5%</Y> of {usd(START_PRICE, 2)}: the <Y />.
        </>
      ),
    ],
    visual: ({ terms }) => (
      <TimeChart terms={terms} layers={{ face: true, coupons: true, years: true, values: true, price: 'value', end: 'maturity' }} />
    ),
  },
  {
    id: 'path',
    chapter: 'coupon',
    title: <C>Where does it end up?</C>,
    enter: () => PREMIUM,
    aux: 0,
    beats: [
      () => <>Run the clock forward with the slider, holding the yield still.</>,
      () => (
        <>
          The <P>price</P> slides down, faster near the end, and lands on exactly <F />.
        </>
      ),
      () => (
        <>
          It has to: at <M>maturity</M>, all that is left is the <F /> repayment.
        </>
      ),
    ],
    visual: ({ terms, aux }) => <PullChart years={terms.years} bonds={[premiumBond]} passed={aux} />,
    controls: passedSlider,
  },
  {
    id: 'below',
    chapter: 'coupon',
    title: <C>And a bond that costs less than $100?</C>,
    enter: () => PREMIUM,
    aux: 0,
    beats: [
      () => (
        <>
          A <span className="tone-purple">2% coupon</span> at the same <Y>5%</Y> yield costs{' '}
          {usd(price({ ...PREMIUM, couponPct: 2 }), 2)}. Over time, it climbs to <F />.
        </>
      ),
      () => (
        <>
          A <span className="tone-face">5% coupon</span>, equal to the <Y />, stays at <F /> the whole way.
        </>
      ),
      () => (
        <>
          Every bond is pulled to its <F /> at maturity. That is called <strong>pull to par</strong>.
        </>
      ),
      () => (
        <>
          So the premium bond's slide is no surprise: its big <C>coupons</C> pay for it. The discount bond's climb makes up
          for its small ones. Either way, you earn the <Y />.
        </>
      ),
    ],
    visual: ({ beat, terms, aux }) => (
      <PullChart years={terms.years} bonds={beat >= 1 ? [premiumBond, discountBond, parBond] : [premiumBond, discountBond]} passed={aux} />
    ),
    controls: passedSlider,
  },
  {
    id: 'lab',
    chapter: 'coupon',
    title: 'Pull to par, in depth',
    ask: false,
    enter: () => PREMIUM,
    aux: 0,
    beats: [
      () => (
        <>
          Pick a bond and run the clock. Whatever it costs today, it ends at <F />.
        </>
      ),
    ],
    visual: (ctx) => <PullLab {...ctx} />,
  },
]

export const PULL_DECK: Deck = {
  id: 'pull',
  chapter: 'coupon',
  title: 'What happens to the price as time passes?',
  blurb: 'Pull to par: why bonds above and below $100 drift to $100 by maturity, and why that is no loss.',
  scenes,
}

