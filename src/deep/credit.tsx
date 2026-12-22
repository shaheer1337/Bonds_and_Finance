import { useState } from 'react'
import { creditPrice, creditSpread, expectedPayment, promisedYield } from '../bond/credit.ts'
import type { Credit } from '../bond/credit.ts'
import { usd } from '../format.ts'
import { OutcomeChart, RatingLadder, SpreadBar } from '../stage/Credit.tsx'
import { EqLine, F, Frac, Op, P, Y } from '../stage/Formula.tsx'
import { Slider } from '../stage/Slider.tsx'
import { TimeChart } from '../stage/TimeChart.tsx'
import type { Ctx, Deck, Scene } from '../story.tsx'

/** The safe yield, the shaky company's default chance, and what lenders recover. */
const SAFE = 4
const RISK = 10
const RECOVERY = 40
const SOLID = 1

const credit = (defaultPct: number, recovery = RECOVERY, safePct = SAFE): Credit => ({ safePct, defaultPct, recovery })
const SHAKY = credit(RISK)
const pct = (value: number, digits = 2) => `${value.toFixed(digits)}%`

const BORROWERS = [
  { name: 'Government', credit: credit(0) },
  { name: 'Solid company', credit: credit(SOLID) },
  { name: 'Shaky company', credit: SHAKY },
]

function DefaultSlider({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <Slider label="Chance of default" min={0} max={50} step={0.5} value={value} digits={1} suffix="%" tone="risk" onChange={onChange} />
}

function RecoverySlider({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <Slider label="Recovered after a default" min={0} max={100} step={1} value={value} digits={0} prefix="$" suffix="" tone="price" onChange={onChange} />
}

function SafeSlider({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <Slider label="Safe yield" min={0} max={12} step={0.1} value={value} digits={1} suffix="%" tone="yield" onChange={onChange} />
}

const defaultSlider = ({ aux, setAux }: Ctx) => <DefaultSlider value={aux} onChange={setAux} />

function Borrowers({ split }: { split: boolean }) {
  return (
    <div className="spread-stage">
      {BORROWERS.map((row) => (
        <SpreadBar key={row.name} name={row.name} credit={row.credit} split={split} />
      ))}
      {split ? (
        <div className="spread-key">
          <span className="safe">safe yield</span>
          <span className="extra">credit spread</span>
        </div>
      ) : null}
    </div>
  )
}

/** Set the risk and the recovery; see the price, the yield and the spread. */
function CreditLab({ terms, set, aux, setAux, openQuiz, openMaker }: Ctx) {
  const [recovery, setRecovery] = useState(RECOVERY)
  const now = credit(aux, recovery, terms.yieldPct)
  return (
    <div className="playground">
      <div className="play-charts">
        <div className="play-cell">
          <span className="cell-title">What you pay, and how the year can end</span>
          <OutcomeChart credit={now} show={{ risk: true, recovery: true, expected: true, price: true }} />
        </div>
        <div className="play-cell">
          <span className="cell-title">The yield, split into safe part and spread</span>
          <div className="spread-stage">
            <SpreadBar credit={now} />
            <div className="spread-key">
              <span className="safe">safe yield</span>
              <span className="extra">credit spread</span>
            </div>
          </div>
        </div>
      </div>
      <div className="play-side">
        <div className="readout">
          <span className="readout-name">Price</span>
          <span className="readout-value tone-price">{usd(creditPrice(now), 2)}</span>
          <span className="readout-note">
            yields {pct(promisedYield(now))} if paid in full
          </span>
        </div>
        <SafeSlider value={terms.yieldPct} onChange={(yieldPct) => set({ yieldPct })} />
        <DefaultSlider value={aux} onChange={setAux} />
        <RecoverySlider value={recovery} onChange={setRecovery} />
        <div className="moves estimate-table" role="status">
          <span>Average payment</span>
          <span className="num-cell">{usd(expectedPayment(now), 2)}</span>
          <span className="tone-yield">Safe yield</span>
          <span className="tone-yield num-cell">{pct(now.safePct)}</span>
          <span className="tone-risk">Credit spread</span>
          <span className="tone-risk num-cell">{pct(creditSpread(now))}</span>
        </div>
        <div className="play-actions">
          <button type="button" className="pill-fill" onClick={() => openQuiz('credit')}>
            Test yourself on this
          </button>
          <button type="button" onClick={() => openMaker({ couponPct: 0, years: 1, safePct: terms.yieldPct, defaultPct: aux, recovery })}>
            Open in the bond maker
          </button>
        </div>
      </div>
    </div>
  )
}

const oneYear = () => ({ yieldPct: SAFE, years: 1, couponPct: 0 })

const scenes: Scene[] = [
  {
    id: 'ask',
    chapter: 'bond',
    title: 'Why do some bonds pay more?',
    enter: oneYear,
    beats: [
      () => (
        <>
          Three borrowers each promise <F /> in one year: a government, a solid company, and a shaky company.
        </>
      ),
      () => (
        <>
          Their <Y>yields</Y>: {pct(promisedYield(credit(0)), 1)}, {pct(promisedYield(credit(SOLID)), 1)} and{' '}
          {pct(promisedYield(SHAKY), 1)}. Same promise, very different <Y>yields</Y>. Why?
        </>
      ),
    ],
    visual: ({ beat }) => (beat >= 1 ? <Borrowers split={false} /> : <TimeChart terms={oneYear()} layers={{ face: true, end: 'one-year' }} />),
  },
  {
    id: 'safe',
    chapter: 'bond',
    title: 'What has every bond so far assumed?',
    enter: oneYear,
    beats: [
      () => (
        <>
          That the <F /> always arrives. For a strong government's bond, that is close to true.
        </>
      ),
      () => (
        <>
          Its <Y /> is the <strong>safe yield</strong>, {pct(SAFE, 0)} here: the pure reward for waiting, with no risk of
          losing money.
        </>
      ),
    ],
    visual: ({ terms }) => <TimeChart terms={terms} layers={{ face: true, price: 'value', gap: true, end: 'one-year' }} />,
  },
  {
    id: 'risk',
    chapter: 'bond',
    title: 'What if the borrower might not pay?',
    enter: oneYear,
    aux: RISK,
    beats: [
      () => <>Say the shaky company has a {pct(RISK, 0)} chance of going bust within the year: a <strong>default</strong>.</>,
      () => (
        <>
          You rarely lose everything. After a default, lenders usually get some money back. Say {usd(RECOVERY, 0)} of every
          $100.
        </>
      ),
      () => (
        <>
          So {pct(100 - RISK, 0)} of the time you get <F />, and {pct(RISK, 0)} of the time {usd(RECOVERY, 0)}.
        </>
      ),
    ],
    visual: ({ beat }) => <OutcomeChart credit={SHAKY} show={{ risk: true, recovery: beat >= 1, expected: false, price: false }} />,
  },
  {
    id: 'average',
    chapter: 'bond',
    title: 'So what is it worth today?',
    enter: oneYear,
    beats: [
      () => (
        <>
          On average you get {pct(100 - RISK, 0)} × $100 + {pct(RISK, 0)} × {usd(RECOVERY, 0)} = {usd(expectedPayment(SHAKY), 0)}.
        </>
      ),
      () => (
        <>
          But that {usd(expectedPayment(SHAKY), 0)} is a year away. Money in a safe bond earns {pct(SAFE, 0)}, so each $1 today
          becomes <Y>$1.04</Y> by then: multiply by 1.04.
        </>
      ),
      () => (
        <>
          To come back from next year to today, undo it: divide by <Y>1.04</Y>. {usd(expectedPayment(SHAKY), 0)} ÷{' '}
          <Y>1.04</Y> = <P>{usd(creditPrice(SHAKY), 2)}</P>, the amount that would grow into {usd(expectedPayment(SHAKY), 0)}.
        </>
      ),
      () => (
        <>
          But the bond still promises <F />. Pay <P>{usd(creditPrice(SHAKY), 2)}</P>, get $100 if all goes well: a{' '}
          <Y /> of {pct(promisedYield(SHAKY))}.
        </>
      ),
    ],
    formula: ({ beat }) => (
      <>
        <EqLine>
          <span className="num">
            average = 0.9 × $100 + 0.1 × $40 = $94
          </span>
        </EqLine>
        <EqLine on={beat >= 1}>
          <span className="num">
            <P>today</P> × <Y>1.04</Y> = $94 next year
          </span>
        </EqLine>
        <EqLine on={beat >= 2}>
          <span className="num">
            <P />
            <Op>=</Op>
            <Frac top="$94" bottom={<Y>1.04</Y>} />
            <Op>=</Op>
            <P>{usd(creditPrice(SHAKY), 2)}</P>
          </span>
        </EqLine>
        <EqLine on={beat >= 3}>
          <span className="num">
            <Y />
            <Op>=</Op>
            <Frac top={<F />} bottom={<P>{usd(creditPrice(SHAKY), 2)}</P>} />
            <Op>−</Op>1<Op>=</Op>
            <Y>{pct(promisedYield(SHAKY))}</Y>
          </span>
        </EqLine>
      </>
    ),
    visual: ({ beat }) => <OutcomeChart credit={SHAKY} show={{ risk: true, recovery: true, expected: true, price: beat >= 2 }} />,
  },
  {
    id: 'spread',
    chapter: 'bond',
    title: 'So what is the extra yield for?',
    enter: oneYear,
    aux: RISK,
    beats: [
      () => (
        <>
          {pct(SAFE)} safe <Y /> + {pct(creditSpread(SHAKY))} extra = {pct(promisedYield(SHAKY))}. The extra is the{' '}
          <span className="tone-risk">credit spread</span>.
        </>
      ),
      () => <>It pays you for the chance of losing money. If the company does pay, you keep it as profit.</>,
      ({ aux }) => (
        <>
          Move the chance of default. At {pct(aux, 1)}, the spread is <span className="tone-risk">{pct(creditSpread(credit(aux)))}</span>
          : more risk, wider spread.
        </>
      ),
    ],
    visual: ({ beat, aux }) =>
      beat >= 2 ? (
        <div className="spread-stage">
          <SpreadBar name="This bond" credit={credit(aux)} max={20} />
          <div className="spread-key">
            <span className="safe">safe yield</span>
            <span className="extra">credit spread</span>
          </div>
        </div>
      ) : (
        <Borrowers split />
      ),
    controls: (ctx) => (ctx.beat >= 2 ? defaultSlider(ctx) : null),
  },
  {
    id: 'ratings',
    chapter: 'bond',
    title: 'How do you know how risky a borrower is?',
    enter: oneYear,
    beats: [
      () => (
        <>
          Rating agencies grade borrowers. <span className="tone-coupon">AAA</span> is the safest, then AA, A and BBB.
        </>
      ),
      () => (
        <>
          Below BBB is <span className="tone-risk">high-yield</span>, or junk: a real chance of default, and yields to match.
        </>
      ),
      () => (
        <>
          Ratings change. A downgrade means more risk and a wider spread, so the <P>price</P> falls even when the safe{' '}
          <Y /> stays put.
        </>
      ),
      () => (
        <>
          Real spreads run a little wider than this simple model, because investors also want paying for the uncertainty
          itself.
        </>
      ),
    ],
    visual: ({ beat }) => <RatingLadder junk={beat >= 1} />,
  },
  {
    id: 'lab',
    chapter: 'bond',
    title: 'Credit risk, in depth',
    ask: false,
    enter: oneYear,
    aux: RISK,
    beats: [
      () => (
        <>
          Set the risk and the recovery. The <P>price</P> follows the average payment; the spread is the price of the risk.
        </>
      ),
    ],
    visual: (ctx) => <CreditLab {...ctx} />,
  },
]

export const CREDIT_DECK: Deck = {
  id: 'credit',
  chapter: 'bond',
  title: 'Why do some bonds pay more?',
  blurb: 'Credit risk: the chance a borrower does not pay, what it does to the price, the credit spread, and ratings.',
  scenes,
}
