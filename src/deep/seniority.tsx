import { useState } from 'react'
import { outcome, recoveries } from '../bond/seniority.ts'
import type { Layer } from '../bond/seniority.ts'
import { usd } from '../format.ts'
import { SpreadBar } from '../stage/Credit.tsx'
import { P, Y } from '../stage/Formula.tsx'
import { OutcomeRange, QueueChart } from '../stage/Seniority.tsx'
import { Slider } from '../stage/Slider.tsx'
import type { Ctx, Deck, Scene } from '../story.tsx'

/** One company, $100 million of debt, in the order it is repaid. */
const LAYERS: Layer[] = [
  { id: 'secured', name: 'Secured loan', owed: 30 },
  { id: 'senior', name: 'Senior bonds', owed: 40 },
  { id: 'junior', name: 'Junior bonds', owed: 30 },
]
const LEFT = 50
const RISK = 10
const SAFE = 4

const pct = (value: number, digits = 2) => `${value.toFixed(digits)}%`
const Risk = ({ children }: { children: string }) => <span className="tone-risk">{children}</span>
const AT_START = recoveries(LEFT, LAYERS)
const named = (left: number, layers = LAYERS) => recoveries(left, layers).map((recovery, i) => ({ name: layers[i].name, recovery }))
const OUTCOMES = AT_START.map((recovery) => outcome(RISK, recovery, SAFE))
const oneYear = () => ({ yieldPct: SAFE, years: 1, couponPct: 0 })

function LeftSlider({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <Slider label="Money left" min={0} max={120} step={1} value={value} digits={0} prefix="$" suffix="m" tone="price" onChange={onChange} />
}

function DefaultSlider({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <Slider label="Chance of default" min={0} max={30} step={0.5} value={value} digits={1} suffix="%" tone="risk" onChange={onChange} />
}

function Spreads({ left, defaultPct, layers = LAYERS }: { left: number; defaultPct: number; layers?: Layer[] }) {
  return (
    <div className="spread-stage">
      {named(left, layers).map((row) => (
        <SpreadBar key={row.name} name={row.name} credit={{ safePct: SAFE, defaultPct, recovery: row.recovery }} max={20} />
      ))}
      <div className="spread-key">
        <span className="safe">safe yield</span>
        <span className="extra">credit spread</span>
      </div>
    </div>
  )
}

/** Set what is left, how much secured debt stands in front, and the risk. */
function SeniorityLab({ openQuiz, openMaker }: Ctx) {
  const [left, setLeft] = useState(LEFT)
  const [secured, setSecured] = useState(30)
  const [defaultPct, setDefaultPct] = useState(RISK)
  const layers = LAYERS.map((layer, i) => (i === 0 ? { ...layer, owed: secured } : layer))
  const senior = recoveries(left, layers)[1]
  const result = outcome(defaultPct, senior, SAFE)
  return (
    <div className="playground">
      <div className="play-charts">
        <div className="play-cell">
          <span className="cell-title">Who gets what, if it fails</span>
          <QueueChart left={left} layers={layers} served={3} owners />
        </div>
        <div className="play-cell">
          <span className="cell-title">The yield each one asks for</span>
          <Spreads left={left} defaultPct={defaultPct} layers={layers} />
        </div>
      </div>
      <div className="play-side">
        <div className="readout">
          <span className="readout-name">Senior bond</span>
          <span className="readout-value tone-price">{usd(result.price, 2)}</span>
          <span className="readout-note">
            recovers {usd(senior, 0)} per $100 · spread {pct(result.spread)}
          </span>
        </div>
        <LeftSlider value={left} onChange={setLeft} />
        <Slider label="Secured debt ahead of you" min={0} max={60} step={1} value={secured} digits={0} prefix="$" suffix="m" tone="maturity" onChange={setSecured} />
        <DefaultSlider value={defaultPct} onChange={setDefaultPct} />
        <div className="play-actions">
          <button type="button" className="pill-fill" onClick={() => openQuiz('seniority')}>
            Test yourself on this
          </button>
          <button type="button" onClick={() => openMaker({ couponPct: 0, years: 1, safePct: SAFE, defaultPct, recovery: senior })}>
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
    chapter: 'bond',
    title: 'Who gets paid first?',
    enter: oneYear,
    beats: [
      () => <>A company owes $100 million to three groups of lenders. It fails, and selling everything it owns raises only $50 million.</>,
      () => <>Does everyone get half? No. They stand in a queue, and the queue was agreed before anyone lent a dollar.</>,
    ],
    visual: () => <QueueChart left={LEFT} layers={LAYERS} served={0} />,
  },
  {
    id: 'queue',
    chapter: 'bond',
    title: 'How does the queue work?',
    enter: oneYear,
    beats: [
      () => (
        <>
          First, the <strong>secured</strong> loan. It is backed by something specific, such as a building. It takes its full
          $30 million.
        </>
      ),
      () => (
        <>
          Next, the <strong>senior</strong> bonds. They are owed $40 million, but only $20 million is left. They get{' '}
          <P>$50</P> per $100.
        </>
      ),
      () => (
        <>
          Last, the <strong>junior</strong> bonds. Nothing is left, so they get nothing. Same company, same failure, three very
          different endings.
        </>
      ),
    ],
    visual: ({ beat }) => <QueueChart left={LEFT} layers={LAYERS} served={beat + 1} />,
  },
  {
    id: 'left',
    chapter: 'bond',
    title: 'What if more is left?',
    enter: oneYear,
    aux: LEFT,
    beats: [
      () => <>What each group gets back per $100 is its <strong>recovery</strong>. It depends on how much is left, and on who stands in front.</>,
      ({ aux }) => {
        const [, senior, junior] = recoveries(aux, LAYERS)
        return (
          <>
            Move the money left. At ${aux.toFixed(0)} million, senior bonds recover <P>{usd(senior, 0)}</P> and junior bonds{' '}
            <P>{usd(junior, 0)}</P>. The junior group only starts to be paid after $70 million.
          </>
        )
      },
      () => (
        <>
          The owners stand at the very back, behind every lender. In real life the groups often negotiate, so the queue can bend
          a little.
        </>
      ),
    ],
    visual: ({ aux, beat }) => <QueueChart left={aux} layers={LAYERS} served={3} owners={beat >= 2} />,
    controls: ({ beat, aux, setAux }) => (beat >= 1 ? <LeftSlider value={aux} onChange={setAux} /> : null),
  },
  {
    id: 'spread',
    chapter: 'bond',
    title: 'So why do junior bonds pay more?',
    enter: oneYear,
    aux: RISK,
    beats: [
      () => (
        <>
          All three share one chance of default, {pct(RISK, 0)}, because it is one company. Only the recovery differs: $100, $50
          and $0.
        </>
      ),
      () => (
        <>
          Less back after a failure means a wider <Risk>credit spread</Risk>: {pct(OUTCOMES[0].spread)}, {pct(OUTCOMES[1].spread)}{' '}
          and {pct(OUTCOMES[2].spread)}. The place in the queue sets the <Y />.
        </>
      ),
      ({ aux }) => (
        <>
          Move the chance of default. At {pct(aux, 1)}, the junior spread is{' '}
          <Risk>{pct(outcome(aux, AT_START[2], SAFE).spread)}</Risk>, about twice the senior one: it loses twice as much.
        </>
      ),
    ],
    visual: ({ beat, aux }) =>
      beat === 0 ? <QueueChart left={LEFT} layers={LAYERS} served={3} /> : <Spreads left={LEFT} defaultPct={aux} />,
    controls: ({ beat, aux, setAux }) => (beat >= 2 ? <DefaultSlider value={aux} onChange={setAux} /> : null),
  },
  {
    id: 'better',
    chapter: 'bond',
    title: 'Which one would you rather hold?',
    enter: oneYear,
    aux: RISK,
    beats: [
      () => (
        <>
          If the company pays, the junior bond wins: +{OUTCOMES[2].ifPaid.toFixed(0)}% against +{OUTCOMES[0].ifPaid.toFixed(0)}%
          for the secured loan. If it fails, the junior bond loses everything.
        </>
      ),
      () => (
        <>
          On average, all three earn the same {pct(SAFE, 0)}. The higher <Y /> is not free money. It is fair pay for a worse
          place in the queue.
        </>
      ),
      () => (
        <>
          Real junior bonds usually pay a bit more than that, because investors dislike such a wide range of endings. So check
          the queue, not just the <Y />.
        </>
      ),
    ],
    visual: () => <OutcomeRange rows={named(LEFT)} defaultPct={RISK} safePct={SAFE} />,
  },
  {
    id: 'lab',
    chapter: 'bond',
    title: 'The queue, in depth',
    ask: false,
    enter: oneYear,
    beats: [() => <>Put more secured debt in front of the senior bonds. Nothing about them changed, yet they recover less and cost less.</>],
    visual: (ctx) => <SeniorityLab {...ctx} />,
  },
]

export const SENIORITY_DECK: Deck = {
  id: 'seniority',
  chapter: 'bond',
  level: 3,
  title: 'Who gets paid first?',
  blurb: 'Seniority and recovery: what each lender gets back when a borrower fails, and why the back of the queue pays more.',
  scenes,
}
