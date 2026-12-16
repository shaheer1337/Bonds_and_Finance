import { fromTerms } from '../bond/maker.ts'
import { useEffect } from 'react'
import { useSmooth } from '../anim.ts'
import { FACE, YIELD_MAX, currentYield, price, solveYield } from '../bond/curve.ts'
import type { Terms } from '../bond/curve.ts'
import { usd } from '../format.ts'
import { CurveChart } from '../stage/CurveChart.tsx'
import { C, EqLine, F, Frac, M, P, Pow, Y } from '../stage/Formula.tsx'
import { CouponSlider, MaturitySlider, PriceSlider, YieldSlider } from '../stage/Slider.tsx'
import { TimeChart } from '../stage/TimeChart.tsx'
import type { Ctx, Deck, Scene } from '../story.tsx'

/** The example bond: $6 a year for 5 years, then $100, for $95. */
const BOND = { years: 5, couponPct: 6 }
const COST = 95
const YTM = solveYield(COST, BOND) ?? 7.23

/** The bond the reader searches for themselves. Its yield is exactly 6%. */
const HUNT = { years: 8, couponPct: 4 }
const HUNT_YIELD = 6
const HUNT_COST = Math.round(price({ ...HUNT, yieldPct: HUNT_YIELD }) * 100) / 100

/** The halving search, one guess per beat. */
const GUESSES = [5, 10, 7.5, 6.25, YTM]
/** What is left of the search range after each guess. */
const RANGES: [number, number][] = [
  [5, YIELD_MAX],
  [5, 10],
  [5, 7.5],
  [6.25, 7.5],
  [YTM, YTM],
]

const pct = (value: number, digits = 2) => `${value.toFixed(digits)}%`
const priceAt = (yieldPct: number, shape = BOND) => price({ ...shape, yieldPct })
const verdictOf = (yieldPct: number, cost = COST, shape = BOND) => {
  const value = priceAt(yieldPct, shape)
  return Math.abs(value - cost) < 0.05 ? 'match' : value > cost ? 'high' : 'low'
}

const bondCash = (terms: Terms, extra: Partial<Parameters<typeof TimeChart>[0]['layers']> = {}) => (
  <TimeChart terms={terms} layers={{ face: true, coupons: true, years: true, values: true, price: 'value', end: 'maturity', ...extra }} />
)

/** A bar from 0% to 12% with the part of the range still in play shaded. */
function SearchRange({ lo, hi, guess }: { lo: number; hi: number; guess: number }) {
  const at = (value: number) => `${(Math.min(YIELD_MAX, Math.max(0, value)) / YIELD_MAX) * 100}%`
  const found = hi - lo < 0.01
  return (
    <div className="search" aria-label={found ? `Found: ${pct(guess)}` : `The yield is between ${pct(lo)} and ${pct(hi)}`}>
      <span className="search-name">{found ? 'Found it' : 'The yield is somewhere in here'}</span>
      <div className="search-track">
        <span className="search-left" style={{ left: at(lo), width: `calc(${at(hi)} - ${at(lo)})` }} />
        <span className="search-guess" style={{ left: at(guess) }} />
      </div>
      <div className="search-ticks">
        {[0, 3, 6, 9, 12].map((tick) => (
          <span key={tick} style={{ left: at(tick) }}>
            {tick}%
          </span>
        ))}
      </div>
      <span className="search-text">{found ? pct(guess) : `${pct(lo)} to ${pct(hi)}`}</span>
    </div>
  )
}

/** Coupon rate, current yield and yield to maturity, side by side. */
export function YieldCompare({ couponPct, cost, ytm }: { couponPct: number; cost: number; ytm: number | null }) {
  const values = { coupon: couponPct, current: currentYield(couponPct, cost), ytm: ytm ?? 0 }
  const eased = useSmooth(values)
  const top = Math.max(YIELD_MAX, values.coupon, values.current, values.ytm)
  const rows = [
    { key: 'coupon', name: 'Coupon rate', note: `${usd(couponPct, 2)} ÷ $100`, value: eased.coupon, tone: 'coupon' },
    { key: 'current', name: 'Current yield', note: `${usd(couponPct, 2)} ÷ ${usd(cost, 2)}`, value: eased.current, tone: 'price' },
    { key: 'ytm', name: 'Yield to maturity', note: '+ the move to $100', value: eased.ytm, tone: 'yield' },
  ] as const
  return (
    <div className="compare">
      {rows.map((row) => (
        <div key={row.key} className={`compare-row tone-${row.tone}`}>
          <span className="compare-name">
            {row.name}
            <small>{row.note}</small>
          </span>
          <span className="compare-track">
            <span className="compare-bar" style={{ width: `${(Math.max(0, row.value) / top) * 100}%` }} />
          </span>
          <span className="compare-value">{pct(row.value)}</span>
        </div>
      ))}
      <p className="compare-rule">
        {Math.abs(cost - FACE) < 0.01
          ? 'Priced at $100: all three are the same.'
          : cost < FACE
            ? `Below $100: you also gain ${usd(FACE - cost, 2)} by maturity, so YTM > current yield > coupon rate.`
            : `Above $100: you lose ${usd(cost - FACE, 2)} by maturity, so YTM < current yield < coupon rate.`}
      </p>
    </div>
  )
}

/** Live feedback while the reader hunts for a yield. */
function HuntReadout({ yieldPct }: { yieldPct: number }) {
  const value = priceAt(yieldPct, HUNT)
  const found = Math.abs(yieldPct - HUNT_YIELD) < 0.051
  return (
    <div className={found ? 'hunt found' : 'hunt'} role="status">
      <span>
        At <Y>{pct(yieldPct, 1)}</Y>, the price is <P>{usd(value, 2)}</P>.
      </span>
      <strong>
        {found
          ? `Found it: the yield is ${pct(HUNT_YIELD, 1)}.`
          : value > HUNT_COST
            ? `Above ${usd(HUNT_COST, 2)}: raise the yield.`
            : `Below ${usd(HUNT_COST, 2)}: lower the yield.`}
      </strong>
    </div>
  )
}

/** Pick a bond and a price; see where they meet. */
function YieldLab({ terms, set, aux: target, setAux: setTarget, openQuiz, openMaker }: Ctx) {
  const shape = { years: terms.years, couponPct: terms.couponPct }
  const min = Math.ceil(priceAt(YIELD_MAX, shape) + 0.5)
  const max = Math.floor(Math.min(150, priceAt(0, shape)) - 0.5)
  const cost = Math.min(max, Math.max(min, target))
  useEffect(() => {
    if (cost !== target) setTarget(cost)
  }, [cost, target, setTarget])
  const ytm = solveYield(cost, shape)

  return (
    <div className="playground">
      <div className="play-charts">
        <div className="play-cell">
          <span className="cell-title">Where the price you pay meets the curve</span>
          <CurveChart terms={{ ...shape, yieldPct: ytm ?? 0 }} hideDot target={{ price: cost, cross: true }} />
        </div>
        <div className="play-cell">
          <span className="cell-title">Three ways to quote a yield</span>
          <YieldCompare couponPct={shape.couponPct} cost={cost} ytm={ytm} />
        </div>
      </div>
      <div className="play-side">
        <div className="readout">
          <span className="readout-name">Yield to maturity</span>
          <span className="readout-value tone-yield">{ytm == null ? '–' : pct(ytm)}</span>
          <span className="readout-note">for {usd(cost, 2)}</span>
        </div>
        <PriceSlider value={cost} min={min} max={max} onChange={setTarget} />
        <MaturitySlider value={terms.years} onChange={(years) => set({ years })} />
        <CouponSlider value={terms.couponPct} onChange={(couponPct) => set({ couponPct })} />
        <div className="play-actions">
          <button type="button" className="pill-fill" onClick={() => openQuiz('yield')}>
            Test yourself on this
          </button>
          <button type="button" onClick={() => openMaker(fromTerms({ ...terms, yieldPct: ytm ?? terms.yieldPct }))}>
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
    chapter: 'yield',
    title: <Y>What yield does this bond give me?</Y>,
    aux: COST,
    enter: () => ({ ...BOND, yieldPct: YTM }),
    beats: [
      () => (
        <>
          Here is a bond: <C>$6</C> a year for <M>5 years</M>, then the <F /> back. It costs <P>$95</P>.
        </>
      ),
      () => (
        <>
          You know the <P>price</P> and every payment. This time, the unknown is the <Y />.
        </>
      ),
    ],
    visual: ({ terms }) => bondCash(terms),
  },
  {
    id: 'stuck',
    chapter: 'yield',
    title: <Y>Why not just rearrange the formula?</Y>,
    enter: () => ({ ...BOND, yieldPct: YTM }),
    beats: [
      () => (
        <>
          For a 1-year bond you can: the <Y /> is just what you gain divided by the <P>price</P>.
        </>
      ),
      () => (
        <>
          Here, the <Y /> appears in every term, raised to a different power. There is no way to get it on its own.
        </>
      ),
      () => <>So instead of solving for it, we search for it.</>,
    ],
    formula: ({ beat }) => {
      const base = (
        <span>
          (1 + <Y>y</Y>)
        </span>
      )
      return (
        <>
          <EqLine dim={beat >= 1}>
            <span className="num">
              1 year: <P>P</P> = <Frac top={<F />} bottom={base} /> → <Y>y</Y> = <Frac top={<F />} bottom={<P>P</P>} /> − 1
            </span>
          </EqLine>
          <EqLine on={beat >= 1}>
            <span className="num">
              <P>$95</P> =
              <Frac top={<C>6</C>} bottom={base} />+
              <Frac top={<C>6</C>} bottom={<Pow base={base} exp="2" />} />+
              <Frac top={<C>6</C>} bottom={<Pow base={base} exp="3" />} />+
              <Frac top={<C>6</C>} bottom={<Pow base={base} exp="4" />} />+
              <Frac top={<>106</>} bottom={<Pow base={base} exp="5" />} />
            </span>
          </EqLine>
        </>
      )
    },
    visual: ({ terms }) => bondCash(terms, { discount: true, stack: true }),
  },
  {
    id: 'picture',
    chapter: 'yield',
    title: <Y>Can a picture find it?</Y>,
    aux: COST,
    enter: () => ({ ...BOND, yieldPct: YTM }),
    beats: [
      () => (
        <>
          Draw this bond's <strong>price–yield curve</strong>.
        </>
      ),
      () => (
        <>
          Now draw the <P>price</P> you pay, <P>$95</P>, as a flat line.
        </>
      ),
      () => (
        <>
          The <Y /> we want is where the curve crosses the line. But we cannot read it off exactly.
        </>
      ),
    ],
    visual: ({ beat, terms }) => (
      <CurveChart terms={terms} hideDot target={{ price: COST, cross: beat >= 2, hideValue: true, hidden: beat < 1 }} />
    ),
  },
  {
    id: 'guess',
    chapter: 'yield',
    title: <Y>So can we just guess?</Y>,
    aux: COST,
    enter: () => ({ ...BOND, yieldPct: GUESSES[0] }),
    onBeat: { 1: () => ({ yieldPct: GUESSES[1] }), 2: () => ({ yieldPct: GUESSES[2] }), 3: () => ({ yieldPct: GUESSES[3] }), 4: () => ({ yieldPct: GUESSES[4] }) },
    beats: [
      () => (
        <>
          Guess <Y>5%</Y>. The <P>price</P> comes out at <P>{usd(priceAt(5), 2)}</P>: too high. A lower price needs a higher{' '}
          <Y />.
        </>
      ),
      () => (
        <>
          Try <Y>10%</Y>: <P>{usd(priceAt(10), 2)}</P>. Too low. So the <Y /> is between 5% and 10%.
        </>
      ),
      () => (
        <>
          Split the difference. <Y>7.5%</Y> gives <P>{usd(priceAt(7.5), 2)}</P>: still too low. Now it is between 5% and 7.5%.
        </>
      ),
      () => (
        <>
          <Y>6.25%</Y> gives <P>{usd(priceAt(6.25), 2)}</P>: too high. Between 6.25% and 7.5%.
        </>
      ),
      () => (
        <>
          Keep halving the gap. A few rounds later, <Y>{pct(YTM)}</Y> gives <P>$95.00</P>. Found it.
        </>
      ),
    ],
    visual: ({ beat, terms }) => (
      <CurveChart
        terms={terms}
        target={{ price: COST, cross: beat >= 4 }}
        marks={GUESSES.slice(0, Math.min(beat, 4)).map((yieldPct) => ({ yieldPct, verdict: verdictOf(yieldPct) }))}
      />
    ),
    controls: ({ beat }) => {
      const [lo, hi] = RANGES[Math.min(beat, RANGES.length - 1)]
      return <SearchRange lo={lo} hi={hi} guess={GUESSES[Math.min(beat, GUESSES.length - 1)]} />
    },
  },
  {
    id: 'hunt',
    chapter: 'yield',
    title: <Y>Can you find one yourself?</Y>,
    enter: () => ({ ...HUNT, yieldPct: 3 }),
    beats: [
      () => (
        <>
          A new bond: <M>8 years</M>, a <C>4%</C> coupon, and it costs <P>{usd(HUNT_COST, 2)}</P>. Move the <Y /> until
          the <P>price</P> matches.
        </>
      ),
      () => (
        <>
          Calculators and spreadsheets run this same search for you, with smarter guesses, in a split second.
        </>
      ),
    ],
    visual: ({ terms, set }) => (
      <CurveChart
        terms={terms}
        target={{ price: HUNT_COST, cross: Math.abs(terms.yieldPct - HUNT_YIELD) < 0.051 }}
        onYield={(yieldPct) => set({ yieldPct })}
      />
    ),
    controls: ({ terms, set }) => (
      <>
        <YieldSlider value={terms.yieldPct} onChange={(yieldPct) => set({ yieldPct })} />
        <HuntReadout yieldPct={terms.yieldPct} />
      </>
    ),
  },
  {
    id: 'name',
    chapter: 'yield',
    title: <Y>What is that yield called?</Y>,
    aux: COST,
    enter: () => ({ ...BOND, yieldPct: YTM }),
    beats: [
      () => (
        <>
          It is the <Y>yield to maturity</Y>, or <Y>YTM</Y>: the one rate at which every payment, valued today, adds up to
          the <P>price</P>.
        </>
      ),
      () => (
        <>
          It is your yearly return if you hold the bond to <M>maturity</M>, every payment arrives, and you reinvest each{' '}
          <C>coupon</C> at that same rate.
        </>
      ),
      () => (
        <>
          When people say a bond yields <Y>{pct(YTM)}</Y>, they usually mean its YTM.
        </>
      ),
    ],
    visual: ({ terms }) => bondCash(terms, { discount: true, stack: true }),
  },
  {
    id: 'current',
    chapter: 'yield',
    title: <Y>Isn't the yield just coupon ÷ price?</Y>,
    aux: COST,
    enter: () => ({ ...BOND, yieldPct: YTM }),
    beats: [
      () => (
        <>
          That is the <span className="tone-price">current yield</span>: <C>$6</C> ÷ <P>$95</P> ={' '}
          {pct(currentYield(6, COST))}. Quick, but it only counts the <C>coupons</C>.
        </>
      ),
      () => (
        <>
          It misses the $5 you gain as the price climbs from <P>$95</P> back to <F /> at maturity. YTM counts that too, so
          it is higher: <Y>{pct(YTM)}</Y>.
        </>
      ),
      () => (
        <>
          Now move the <P>price</P>. Above $100 it flips: you lose part of what you paid by maturity, so YTM comes out
          lowest.
        </>
      ),
    ],
    visual: ({ aux: target }) => (
      <div className="compare-stage">
        <YieldCompare couponPct={BOND.couponPct} cost={target} ytm={solveYield(target, BOND)} />
      </div>
    ),
    controls: ({ beat, aux: target, setAux: setTarget }) =>
      beat >= 2 ? <PriceSlider value={target} min={80} max={125} onChange={setTarget} /> : null,
  },
  {
    id: 'lab',
    chapter: 'yield',
    title: 'Yield, in depth',
    ask: false,
    aux: COST,
    enter: () => ({ ...BOND, yieldPct: YTM }),
    beats: [
      () => (
        <>
          Pick any bond and any <P>price</P>. Where the flat line crosses the curve is the <Y>YTM</Y>.
        </>
      ),
    ],
    visual: (ctx) => <YieldLab {...ctx} />,
  },
]

export const YIELD_DECK: Deck = {
  id: 'yield',
  chapter: 'yield',
  title: 'What yield does this bond give me?',
  blurb: 'Start from a price and work back to the yield: guess and check, yield to maturity, and current yield.',
  scenes,
}

export { HUNT_COST, YTM }
