import { useState } from 'react'
import { fromTerms } from '../bond/maker.ts'
import { averageYield, curvePrice, curveYtm, yieldFor } from '../bond/term.ts'
import type { TermCurve } from '../bond/term.ts'
import { usd } from '../format.ts'
import { EqLine, M, P, Y } from '../stage/Formula.tsx'
import { CouponSlider, MaturitySlider, Slider } from '../stage/Slider.tsx'
import { PaymentTable, Routes, TermChart } from '../stage/TermChart.tsx'
import type { Ctx, Deck, Scene } from '../story.tsx'

const pct = (value: number, digits = 2) => `${value.toFixed(digits)}%`
const TITLE = <Y>Why do 2-year and 30-year yields differ?</Y>

/** Today's example curve: yields expected to rise a little, plus a premium for waiting. */
const CURVE: TermCurve = { now: 3, later: 4, premium: 1 }
const FIRST = 3
const SECOND = 5
const BOND = { years: 5, couponPct: 5 }
const YTM = curveYtm(CURVE, BOND) ?? 0

const yieldLike =
  (label: string, min: number, max: number) =>
  ({ value, onChange }: { value: number; onChange: (value: number) => void }) => (
    <Slider label={label} min={min} max={max} step={0.1} value={value} digits={1} suffix="%" tone="yield" onChange={onChange} />
  )
const NextYearSlider = yieldLike('Expected one-year yield, next year', 0, 8)
const NowSlider = yieldLike('One-year yield today', 0, 8)
const LaterSlider = yieldLike('Where one-year yields are headed', 0, 8)
const PremiumSlider = yieldLike('Extra for a 30-year wait', 0, 2)

const shapeOf = (curve: TermCurve) => {
  const slope = yieldFor(curve, 30) - yieldFor(curve, 2)
  return slope > 0.15 ? 'rising' : slope < -0.15 ? 'inverted' : 'flat'
}

/** Build a curve and price a bond on it. */
function TermLab({ openQuiz, openMaker }: Ctx) {
  const [curve, setCurve] = useState(CURVE)
  const [bond, setBond] = useState({ years: 10, couponPct: 5 })
  const patch = (change: Partial<TermCurve>) => setCurve((current) => ({ ...current, ...change }))
  const ytm = curveYtm(curve, bond) ?? 0
  return (
    <div className="playground">
      <div className="play-charts one-chart">
        <div className="play-cell">
          <span className="cell-title">Bars: expected one-year yields. Line: the yield curve</span>
          <TermChart curve={curve} show={{ line: true, bars: true, marks: [bond.years] }} />
        </div>
      </div>
      <div className="play-side">
        <div className="readout">
          <span className="readout-name">Bond price</span>
          <span className="readout-value tone-price">{usd(curvePrice(curve, bond), 2)}</span>
          <span className="readout-note">
            yield to maturity {pct(ytm)} · curve is {shapeOf(curve)}
          </span>
        </div>
        <NowSlider value={curve.now} onChange={(now) => patch({ now })} />
        <LaterSlider value={curve.later} onChange={(later) => patch({ later })} />
        <PremiumSlider value={curve.premium} onChange={(premium) => patch({ premium })} />
        <MaturitySlider value={bond.years} onChange={(years) => setBond((current) => ({ ...current, years: Math.round(years) }))} />
        <CouponSlider value={bond.couponPct} onChange={(couponPct) => setBond((current) => ({ ...current, couponPct }))} />
        <div className="play-actions">
          <button type="button" className="pill-fill" onClick={() => openQuiz('term')}>
            Test yourself on this
          </button>
          <button type="button" onClick={() => openMaker(fromTerms({ ...bond, yieldPct: Math.round(ytm * 100) / 100 }))}>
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
    title: TITLE,
    beats: [
      () => (
        <>
          One government, certain to pay. It borrows for 2 years at <Y>{pct(yieldFor(CURVE, 2))}</Y>, and for 30 years at{' '}
          <Y>{pct(yieldFor(CURVE, 30))}</Y>. Same borrower, so why two <Y>yields</Y>?
        </>
      ),
      () => (
        <>
          Every <M>maturity</M> has its own <Y />. Join them up and you get the <strong>yield curve</strong>.
        </>
      ),
    ],
    visual: ({ beat }) => <TermChart curve={CURVE} show={{ line: beat >= 1, marks: [2, 30] }} />,
  },
  {
    id: 'expect',
    chapter: 'yield',
    title: <Y>What if you lend for one year, twice?</Y>,
    aux: SECOND,
    beats: [
      () => (
        <>
          You have $100 for two years. One way: lend for a year at {pct(FIRST, 0)}, then lend again. Suppose everyone expects
          one-year <Y>yields</Y> to be {pct(SECOND, 0)} by then.
        </>
      ),
      () => (
        <>
          The other way: one two-year bond. If it paid less, nobody would buy it. If it paid more, everybody would. So it must
          end at the same place: about {pct(averageYield([FIRST, SECOND]))} a year.
        </>
      ),
      ({ aux }) => (
        <>
          So a long <Y /> is roughly the <strong>average</strong> of the short yields people expect. Expect {pct(aux, 1)} next
          year, and the two-year yield is {pct(averageYield([FIRST, aux]))}.
        </>
      ),
    ],
    formula: ({ beat, aux }) => (
      <EqLine on={beat >= 1}>
        <span className="num">
          1.030 × {(1 + aux / 100).toFixed(3)} = <Y>{`${(1 + averageYield([FIRST, aux]) / 100).toFixed(4)}²`}</Y>
        </span>
      </EqLine>
    ),
    visual: ({ beat, aux }) => <Routes first={FIRST} second={aux} both={beat >= 1} />,
    controls: ({ beat, aux, setAux }) => (beat >= 2 ? <NextYearSlider value={aux} onChange={setAux} /> : null),
  },
  {
    id: 'shape',
    chapter: 'yield',
    title: <Y>What does the shape tell you?</Y>,
    aux: 5,
    beats: [
      () => (
        <>
          Do the same for every year. The bars are the one-year <Y>yields</Y> people expect; the line is their average so far.
          Expect rises, and the curve slopes up.
        </>
      ),
      ({ aux }) => {
        const shape = shapeOf({ now: 3, later: aux, premium: 0 })
        return (
          <>
            Move where yields are headed. At {pct(aux, 1)}, the curve is <strong>{shape}</strong>
            {shape === 'inverted' ? ': short yields sit above long ones.' : shape === 'flat' ? ': no change expected.' : ': long yields sit above short ones.'}
          </>
        )
      },
      () => (
        <>
          An <strong>inverted</strong> curve means people expect yields to fall, which often happens when the economy weakens. That
          is why the news treats it as a warning. It is a forecast, not a promise.
        </>
      ),
    ],
    visual: ({ aux }) => <TermChart curve={{ now: 3, later: aux, premium: 0 }} show={{ line: true, bars: true }} />,
    controls: ({ beat, aux, setAux }) => (beat >= 1 ? <LaterSlider value={aux} onChange={setAux} /> : null),
  },
  {
    id: 'premium',
    chapter: 'yield',
    title: <Y>Then why does it usually slope up?</Y>,
    aux: 1,
    beats: [
      () => (
        <>
          Suppose nobody expects any change: 3% every year. By averages alone, the curve should be flat. Real curves usually
          still rise.
        </>
      ),
      () => (
        <>
          Long bonds have a long duration, so their <P>prices</P> swing more. Investors want extra for living with that: the{' '}
          <strong>term premium</strong>.
        </>
      ),
      ({ aux }) => (
        <>
          So each <Y /> = the average expected short yield + a premium. With {pct(aux, 1)} extra at 30 years, a 30-year bond
          yields {pct(3 + aux, 1)}.
        </>
      ),
    ],
    visual: ({ beat, aux }) => (
      <TermChart curve={{ now: 3, later: 3, premium: beat >= 1 ? aux : 0 }} show={{ line: true, bars: true, plain: beat >= 1, marks: beat >= 1 ? [30] : [] }} />
    ),
    controls: ({ beat, aux, setAux }) => (beat >= 2 ? <PremiumSlider value={aux} onChange={setAux} /> : null),
  },
  {
    id: 'price',
    chapter: 'yield',
    title: <Y>So which yield prices a bond?</Y>,
    beats: [
      () => (
        <>
          All of them. A 5-year, 5% bond pays in years 1 to 5. Each payment waits a different time, so each uses the{' '}
          <Y /> for its own year.
        </>
      ),
      () => (
        <>
          Add up what they are worth today: <P>{usd(curvePrice(CURVE, BOND), 2)}</P>.
        </>
      ),
      () => (
        <>
          Yield to maturity is the one <Y /> that gives that same <P>price</P>: {pct(YTM)}. It is a blend, and it sits close to
          the 5-year yield because the $100 arrives then.
        </>
      ),
    ],
    visual: ({ beat }) => <PaymentTable curve={CURVE} bond={BOND} priced={beat >= 1} />,
  },
  {
    id: 'lab',
    chapter: 'yield',
    title: 'The yield curve, in depth',
    ask: false,
    beats: [() => <>Shape the curve, then price a bond on it. Can you make the curve invert while the premium stays above zero?</>],
    visual: (ctx) => <TermLab {...ctx} />,
  },
]

export const TERM_DECK: Deck = {
  id: 'term',
  chapter: 'yield',
  level: 3,
  title: 'Why do 2-year and 30-year yields differ?',
  blurb: 'The yield curve: why every maturity has its own yield, what the shape says, and how the whole curve prices a bond.',
  scenes,
}
