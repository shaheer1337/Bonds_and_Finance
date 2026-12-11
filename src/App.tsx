import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { priceBond } from './bond/math.ts'
import type { BondInput } from './bond/math.ts'
import { DEFAULT_STATE, normalize, readState, toBond, writeSearch } from './bond/model.ts'
import type { WorkshopState } from './bond/model.ts'
import { money, points } from './format.ts'
import { FlowChart, PriceYieldChart, PromiseChart, WorthChart } from './components/Charts.tsx'
import { SceneSlider } from './components/Controls.tsx'

const STEPS = [
  { id: 'promise', label: 'Promise' },
  { id: 'repay', label: 'Repay' },
  { id: 'gap', label: 'Gap' },
  { id: 'yield', label: 'Yield' },
  { id: 'grow', label: 'Growth' },
  { id: 'formula', label: 'Formula' },
  { id: 'curve', label: 'Curve' },
  { id: 'price', label: 'Price' },
  { id: 'maturity', label: 'Maturity' },
  { id: 'wait', label: 'Wait' },
  { id: 'end', label: 'Wrap-up' },
] as const

const CONCEPTS = [
  { id: 'yield', label: 'Yield' },
  { id: 'maturity', label: 'Maturity' },
  { id: 'price', label: 'Price' },
  { id: 'coupon', label: 'Coupon' },
] as const

type ConceptId = (typeof CONCEPTS)[number]['id']

const CHECKPOINT = STEPS.findIndex((item) => item.id === 'end')
const COMPARE_YEARS = 2

const STARTING_BOND: BondInput = {
  face: 100,
  couponRate: 0,
  yieldRate: 0.05,
  years: 10,
  frequency: 1,
}

function MaturityPair({
  bond,
  result,
  years,
  yieldPercent,
  onYieldPercent,
}: {
  bond: BondInput
  result: ReturnType<typeof priceBond>
  years: number
  yieldPercent: number
  onYieldPercent: (yieldPercent: number) => void
}) {
  return (
    <div className="pair">
      <div>
        <h2 className="play-title">The curve</h2>
        <PriceYieldChart
          bond={bond}
          result={result}
          yieldPercent={yieldPercent}
          shockBps={0}
          mode="curve"
          quiet
          showFaceLine={false}
          xLabel="Yield"
          compareYears={COMPARE_YEARS}
          onYieldPercent={onYieldPercent}
        />
      </div>
      <div>
        <h2 className="play-title">Cash flows</h2>
        <FlowChart result={result} years={years} mode="nominal" story />
      </div>
    </div>
  )
}

function growthFactor(yieldPercent: number): string {
  const text = (1 + yieldPercent / 100).toFixed(4)
  return text.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}

function grownAmount(price: number, yieldPercent: number, years: number): number {
  return price * (1 + yieldPercent / 100) ** years
}

function GrowLine({
  price,
  factor,
  years,
  result,
  numeric,
}: {
  price: ReactNode
  factor: ReactNode
  years: ReactNode
  result: ReactNode
  numeric?: boolean
}) {
  return (
    <span className={numeric ? 'eq-row eq-nums' : 'eq-row'}>
      <span className="tone-price">{price}</span>
      <span className="eq-op">×</span>
      <span className="eq-pow">
        <span className="eq-base">({factor})</span>
        <sup>{years}</sup>
      </span>
      <span className="eq-op">=</span>
      <span className="tone-face">{result}</span>
    </span>
  )
}

function Stack({ top, bottom, small }: { top: ReactNode; bottom: ReactNode; small?: boolean }) {
  return (
    <span className={small ? 'frac frac-small' : 'frac'}>
      <span className="frac-top">{top}</span>
      <span className="frac-bottom">{bottom}</span>
    </span>
  )
}

function SolveLine({
  price,
  years,
  answer,
  numeric,
}: {
  price: ReactNode
  years: ReactNode
  answer?: ReactNode
  numeric?: boolean
}) {
  return (
    <span className={numeric ? 'eq-row eq-nums' : 'eq-row'}>
      <em className="tone-yield">yield</em>
      <span className="eq-op">=</span>
      <span className="eq-fenced">
        <span className="paren" aria-hidden="true">(</span>
        <Stack top={<span className="tone-face">100</span>} bottom={<span className="tone-price">{price}</span>} />
        <span className="paren" aria-hidden="true">)</span>
        <sup>
          <Stack top="1" bottom={<span className="tone-maturity">{years}</span>} small />
        </sup>
      </span>
      <span className="eq-op">− 1</span>
      {answer != null ? (
        <>
          <span className="eq-op">=</span>
          <span className="tone-yield">{answer}</span>
        </>
      ) : null}
    </span>
  )
}

function YieldFormula({ price, yieldPercent, years }: { price: number; yieldPercent: number; years: number }) {
  const factor = growthFactor(yieldPercent)
  const grown = money(grownAmount(price, yieldPercent, years), 2)
  const priceText = money(price, 2)
  const solved = price > 0 ? ((100 / price) ** (1 / years) - 1) * 100 : 0
  return (
    <div className="eq-block">
      <div
        className="eq"
        role="math"
        aria-label={`Price times 1 plus yield, to the power of years, equals 100. ${priceText} times ${factor} to the power of ${years} equals ${grown}.`}
      >
        <GrowLine
          price={<em>Price</em>}
          factor={<span>1 + <em className="tone-yield">yield</em></span>}
          years={<em className="tone-maturity">years</em>}
          result="100"
        />
        <GrowLine price={priceText} factor={<span className="tone-yield">{factor}</span>} years={years} result={grown} numeric />
      </div>
      <div
        className="eq"
        role="math"
        aria-label={`Yield equals 100 divided by price, to the power of 1 over years, minus 1. That is ${points(solved)}.`}
      >
        <SolveLine price={<em>Price</em>} years={<em>years</em>} />
        <SolveLine price={priceText} years={years} answer={points(solved)} numeric />
      </div>
    </div>
  )
}

function plain(partial: Pick<WorkshopState, 'couponPercent' | 'yieldPercent' | 'years'>): WorkshopState {
  return normalize({
    face: 100,
    frequency: 1,
    shockBps: 0,
    ...partial,
  })
}

function CurvePlayground({ seed }: { seed: WorkshopState }) {
  const [play, setPlay] = useState(seed)
  const bond = useMemo(() => toBond(play), [play])
  const result = useMemo(() => priceBond(bond), [bond])

  function update(patch: Partial<WorkshopState>) {
    setPlay((current) =>
      normalize({ ...current, ...patch, face: 100, couponPercent: 0, frequency: 1, shockBps: 0 }),
    )
  }

  return (
    <div className="play">
      <h2 className="play-title">The curve</h2>
      <PriceYieldChart
        bond={bond}
        result={result}
        yieldPercent={play.yieldPercent}
        shockBps={0}
        mode="curve"
        quiet
        showFaceLine
        xLabel="Yield"
        compareBond={STARTING_BOND}
        compareLabel="Zero, 10 years"
        onYieldPercent={(yieldPercent) => update({ yieldPercent })}
      />
      <h2 className="play-title">Cash flows</h2>
      <FlowChart result={result} years={play.years} mode="present" story />
      <SceneSlider
        id="maturity-play"
        label="Maturity"
        min={1}
        max={30}
        step={1}
        value={play.years}
        digits={0}
        suffix={play.years === 1 ? 'year' : 'years'}
        accent="#58c4dd"
        onChange={(years) => update({ years })}
      />
      <SceneSlider
        id="yield-play"
        label="Yield"
        min={0}
        max={12}
        step={0.1}
        value={play.yieldPercent}
        digits={2}
        suffix="%"
        accent="#ffe14a"
        onChange={(yieldPercent) => update({ yieldPercent })}
      />
    </div>
  )
}

function YieldSection({ seed }: { seed: WorkshopState }) {
  const [play, setPlay] = useState(() => plain({ couponPercent: 0, yieldPercent: seed.yieldPercent, years: seed.years }))
  const bond = useMemo(() => toBond(play), [play])
  const result = useMemo(() => priceBond(bond), [bond])

  return (
    <>
      <p className="kicker">Yield</p>
      <h1 className="tone-yield">Same 100, different price</h1>
      <p className="slide-line">
        Yield is what you earn for waiting. You pay less than 100 today and still receive 100 later. Raise the yield and
        you pay less. Lower it and you pay more. The 100 does not change.
      </p>
      <WorthChart price={result.price} face={play.face} />
      <p className="slide-line">
        The price grows at the yield once a year. After {play.years === 1 ? '1 year' : `${play.years} years`} it has to be
        100.
      </p>
      <YieldFormula price={result.price} yieldPercent={play.yieldPercent} years={play.years} />
      <p className="slide-line">
        The curve is that growth for every yield. The 100 at the end is fixed, so faster growth has to start from a
        lower price. That is why the curve falls as the yield rises.
      </p>
      <PriceYieldChart
        bond={bond}
        result={result}
        yieldPercent={play.yieldPercent}
        shockBps={0}
        mode="curve"
        quiet
        showFaceLine={false}
        xLabel="Yield"
        onYieldPercent={(yieldPercent) => setPlay((current) => plain({ ...current, yieldPercent }))}
      />
      <SceneSlider
        id="yield-concept"
        label="Yield"
        min={0}
        max={12}
        step={0.1}
        value={play.yieldPercent}
        digits={2}
        suffix="%"
        accent="#ffe14a"
        onChange={(yieldPercent) => setPlay((current) => plain({ ...current, yieldPercent }))}
      />
    </>
  )
}

function MaturitySection({ seed }: { seed: WorkshopState }) {
  const [play, setPlay] = useState(() => plain({ couponPercent: 0, yieldPercent: seed.yieldPercent, years: seed.years }))
  const bond = useMemo(() => toBond(play), [play])
  const result = useMemo(() => priceBond(bond), [bond])

  return (
    <>
      <p className="kicker">Maturity</p>
      <h1 className="tone-maturity">When the 100 arrives</h1>
      <p className="slide-line">
        The yearly growth is the yield. More years give that growth more time, so the price can start lower and still
        reach 100. A {COMPARE_YEARS}-year bond, the faint curve, has little time, so its price stays closer to 100.
      </p>
      <MaturityPair
        bond={bond}
        result={result}
        years={play.years}
        yieldPercent={play.yieldPercent}
        onYieldPercent={(yieldPercent) => setPlay((current) => plain({ ...current, yieldPercent }))}
      />
      <SceneSlider
        id="maturity-concept"
        label="Maturity"
        min={1}
        max={30}
        step={1}
        value={play.years}
        digits={0}
        suffix={play.years === 1 ? 'year' : 'years'}
        accent="#58c4dd"
        onChange={(years) => setPlay((current) => plain({ ...current, years }))}
      />
    </>
  )
}

function PriceSection({ seed }: { seed: WorkshopState }) {
  const [play, setPlay] = useState(() => plain({ couponPercent: 0, yieldPercent: seed.yieldPercent, years: seed.years }))
  const bond = useMemo(() => toBond(play), [play])
  const result = useMemo(() => priceBond(bond), [bond])

  return (
    <>
      <p className="kicker">Price</p>
      <h1 className="tone-price">What you pay today</h1>
      <p className="slide-line">
        The price is what you pay today. Yield is what you earn for paying that instead of the 100 you get later. Change
        the yield and the price changes. The 100 stays.
      </p>
      <p className="status tone-price">{money(result.price, 2)}</p>
      <PriceYieldChart
        bond={bond}
        result={result}
        yieldPercent={play.yieldPercent}
        shockBps={0}
        mode="curve"
        quiet
        showFaceLine={false}
        xLabel="Yield"
        onYieldPercent={(yieldPercent) => setPlay((current) => plain({ ...current, yieldPercent }))}
      />
      <SceneSlider
        id="price-concept"
        label="Yield"
        min={0}
        max={12}
        step={0.1}
        value={play.yieldPercent}
        digits={2}
        suffix="%"
        accent="#5cd0b3"
        onChange={(yieldPercent) => setPlay((current) => plain({ ...current, yieldPercent }))}
      />
    </>
  )
}

function CouponSection({ seed }: { seed: WorkshopState }) {
  const [play, setPlay] = useState(() => plain({ couponPercent: 5, yieldPercent: seed.yieldPercent, years: seed.years }))
  const bond = useMemo(() => toBond(play), [play])
  const result = useMemo(() => priceBond(bond), [bond])
  const zero = useMemo(() => ({ ...bond, couponRate: 0 }), [bond])
  const place =
    result.relationship === 'par'
      ? 'The price is 100.'
      : result.relationship === 'premium'
        ? `The price is ${money(result.price, 2)}, above 100.`
        : `The price is ${money(result.price, 2)}, below 100.`

  return (
    <>
      <p className="kicker">Coupon</p>
      <h1 className="tone-coupon">Payments along the way</h1>
      <p className="slide-line">
        A coupon bond pays you every year, then 100 at the end. The coupon rate is that yearly payment, as a percent of
        the 100. This one pays {money(result.couponPerPeriod, 2)} a year.
      </p>
      <FlowChart result={result} years={play.years} mode="nominal" story />
      <p className="slide-line">
        More coupon means more cash, so the whole curve lifts. Match the coupon to the yield, {points(play.yieldPercent)}, and
        the price is 100.
      </p>
      <p className={`status ${result.relationship === 'par' ? 'tone-price' : result.relationship === 'premium' ? 'tone-coupon' : 'tone-yield'}`}>
        {place}
      </p>
      <PriceYieldChart
        bond={bond}
        result={result}
        yieldPercent={play.yieldPercent}
        shockBps={0}
        mode="curve"
        quiet
        showFaceLine
        xLabel="Yield"
        compareBond={zero}
        compareLabel="No coupon"
        onYieldPercent={(yieldPercent) => setPlay((current) => plain({ ...current, yieldPercent }))}
      />
      <SceneSlider
        id="coupon-concept"
        label="Coupon"
        min={0}
        max={12}
        step={0.1}
        value={play.couponPercent}
        digits={2}
        suffix="%"
        accent="#83c167"
        onChange={(couponPercent) => setPlay((current) => plain({ ...current, couponPercent }))}
      />
    </>
  )
}

function openingState(): WorkshopState {
  const params = new URLSearchParams(window.location.search)
  const coupon = params.get('coupon')
  if (coupon != null && Number(coupon) !== 0) return DEFAULT_STATE
  const loaded = readState(window.location.search)
  return normalize({
    ...loaded,
    face: 100,
    couponPercent: 0,
    frequency: 1,
    shockBps: 0,
  })
}

export default function App() {
  const [state, setState] = useState<WorkshopState>(openingState)
  const [step, setStep] = useState(0)
  const [reached, setReached] = useState(0)
  const [explore, setExplore] = useState<ConceptId | null>(null)

  useEffect(() => {
    const next = `?${writeSearch(state)}`
    if (window.location.search !== next) {
      window.history.replaceState(null, '', next)
    }
  }, [state])

  const bond = useMemo(() => toBond(state), [state])
  const result = useMemo(() => priceBond(bond), [bond])

  function update(patch: Partial<WorkshopState>) {
    setState((current) =>
      normalize({
        ...current,
        ...patch,
        face: 100,
        couponPercent: 0,
        frequency: 1,
        shockBps: 0,
      }),
    )
  }

  function go(next: number) {
    const index = Math.min(STEPS.length - 1, Math.max(0, next))
    setExplore(null)
    setStep(index)
    setReached((current) => Math.max(current, index))
  }

  function openConcept(id: ConceptId) {
    setExplore(id)
    setReached((current) => Math.max(current, CHECKPOINT))
  }

  const atEnd = step === CHECKPOINT
  const showConcepts = reached >= CHECKPOINT

  return (
    <div className="app deck">
      <header className="top">
        <button className="brand" type="button" onClick={() => go(0)}>
          Plain Bond
        </button>
        {showConcepts ? (
          <nav className="nav" aria-label="Concepts">
            {CONCEPTS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={explore === item.id ? 'true' : undefined}
                onClick={() => openConcept(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>
        ) : null}
      </header>

      <main className="slide-well">
        <article key={explore ?? step} className="slide" aria-live="polite">
          {explore === 'yield' ? <YieldSection seed={state} /> : null}
          {explore === 'maturity' ? <MaturitySection seed={state} /> : null}
          {explore === 'price' ? <PriceSection seed={state} /> : null}
          {explore === 'coupon' ? <CouponSection seed={state} /> : null}

          {!explore && step === 0 ? (
            <>
              <h1>What is a bond?</h1>
              <p className="slide-line">You pay today. You receive 100 later.</p>
              <PromiseChart years={state.years} showWhen={false} />
            </>
          ) : null}

          {!explore && step === 1 ? (
            <>
              <h1>Why 100 later?</h1>
              <p className="slide-line">
                A bond is a loan. You lend money today. The borrower pays it back as a fixed 100. That 100 is the
                repayment, and it is set before anyone chooses a price.
              </p>
              <PromiseChart years={state.years} showWhen />
            </>
          ) : null}

          {!explore && step === 2 ? (
            <>
              <h1>You can pay less</h1>
              <p className="slide-line">
                The repayment is still 100. The price is what you pay today, and it does not have to be 100. Pay less,
                wait, and the difference is what you earn.
              </p>
              <WorthChart price={result.price} face={state.face} />
            </>
          ) : null}

          {!explore && step === 3 ? (
            <>
              <h1 className="tone-yield">That earning is the yield</h1>
              <p className="slide-line">
                Yield is what you earn for waiting. Raise it and you pay less for the same 100, so the earning is
                larger. Lower it and you pay closer to 100, so you earn less for the wait.
              </p>
              <WorthChart price={result.price} face={state.face} />
              <SceneSlider
                id="yield-intro"
                label="Yield"
                min={0}
                max={12}
                step={0.1}
                value={state.yieldPercent}
                digits={2}
                suffix="%"
                accent="#ffe14a"
                onChange={(yieldPercent) => update({ yieldPercent })}
              />
            </>
          ) : null}

          {!explore && step === 4 ? (
            <>
              <h1 className="tone-yield">It grows into 100</h1>
              <p className="slide-line">
                Take the price and grow it once a year at the yield. Do that for every year until maturity. It has to
                land on 100. That yearly growth is the yield.
              </p>
              <div className="eq">
                <GrowLine
                  price={money(result.price, 2)}
                  factor={<span className="tone-yield">{growthFactor(state.yieldPercent)}</span>}
                  years={state.years}
                  result={money(grownAmount(result.price, state.yieldPercent, state.years), 2)}
                  numeric
                />
              </div>
              <WorthChart price={result.price} face={state.face} />
              <SceneSlider
                id="yield-grow"
                label="Yield"
                min={0}
                max={12}
                step={0.1}
                value={state.yieldPercent}
                digits={2}
                suffix="%"
                accent="#ffe14a"
                onChange={(yieldPercent) => update({ yieldPercent })}
              />
            </>
          ) : null}

          {!explore && step === 5 ? (
            <>
              <h1 className="tone-yield">The formula</h1>
              <p className="slide-line">
                The first line grows today's price into the 100. The second line runs backwards, from the 100 and the
                price, and the result is the yield.
              </p>
              <YieldFormula price={result.price} yieldPercent={state.yieldPercent} years={state.years} />
              <SceneSlider
                id="yield-formula"
                label="Yield"
                min={0}
                max={12}
                step={0.1}
                value={state.yieldPercent}
                digits={2}
                suffix="%"
                accent="#ffe14a"
                onChange={(yieldPercent) => update({ yieldPercent })}
              />
            </>
          ) : null}

          {!explore && step === 6 ? (
            <>
              <h1 className="tone-yield">Why the yield changes the price</h1>
              <p className="slide-line">
                The 100 at the end is fixed. The yield is how fast today's price must grow to reach it. Faster growth
                can finish at 100 only if it starts lower, so the curve falls as you move right. Slower growth can start
                closer to 100, so the price rises. Every point is one yield and the price that grows into 100 at that
                rate.
              </p>
              <PriceYieldChart
                bond={bond}
                result={result}
                yieldPercent={state.yieldPercent}
                shockBps={0}
                mode="curve"
                quiet
                showFaceLine={false}
                xLabel="Yield"
                onYieldPercent={(yieldPercent) => update({ yieldPercent })}
              />
              <SceneSlider
                id="yield-curve"
                label="Yield"
                min={0}
                max={12}
                step={0.1}
                value={state.yieldPercent}
                digits={2}
                suffix="%"
                accent="#ffe14a"
                onChange={(yieldPercent) => update({ yieldPercent })}
              />
            </>
          ) : null}

          {!explore && step === 7 ? (
            <>
              <h1 className="tone-price">The price</h1>
              <p className="slide-line">
                The price is the starting amount in that growth. Grown at the yield until maturity, it becomes 100. Move
                the yield and the starting amount has to change. The 100 does not.
              </p>
              <p className="status tone-price">{money(result.price, 2)}</p>
              <PriceYieldChart
                bond={bond}
                result={result}
                yieldPercent={state.yieldPercent}
                shockBps={0}
                mode="curve"
                quiet
                showFaceLine={false}
                xLabel="Yield"
                onYieldPercent={(yieldPercent) => update({ yieldPercent })}
              />
              <SceneSlider
                id="yield-price"
                label="Yield"
                min={0}
                max={12}
                step={0.1}
                value={state.yieldPercent}
                digits={2}
                suffix="%"
                accent="#5cd0b3"
                onChange={(yieldPercent) => update({ yieldPercent })}
              />
            </>
          ) : null}

          {!explore && step === 8 ? (
            <>
              <h1 className="tone-maturity">Maturity</h1>
              <p className="slide-line">
                Maturity is how many years the price has to grow into 100. The curve is the price at each yield. The
                cash flow is the date that 100 is paid.
              </p>
              <MaturityPair
                bond={bond}
                result={result}
                years={state.years}
                yieldPercent={state.yieldPercent}
                onYieldPercent={(yieldPercent) => update({ yieldPercent })}
              />
              <SceneSlider
                id="maturity-control"
                label="Maturity"
                min={1}
                max={30}
                step={1}
                value={state.years}
                digits={0}
                suffix={state.years === 1 ? 'year' : 'years'}
                accent="#58c4dd"
                onChange={(years) => update({ years })}
              />
            </>
          ) : null}

          {!explore && step === 9 ? (
            <>
              <h1 className="tone-maturity">Why maturity changes the price</h1>
              <p className="slide-line">
                The yield is the same yearly growth. More years give that growth more time, so the price can start
                lower and still reach 100. A {COMPARE_YEARS}-year bond has little time, so its price stays closer to
                100. That is the faint curve. This bond waits longer, so its curve sits lower.
              </p>
              <PriceYieldChart
                bond={bond}
                result={result}
                yieldPercent={state.yieldPercent}
                shockBps={0}
                mode="curve"
                quiet
                showFaceLine={false}
                xLabel="Yield"
                compareYears={COMPARE_YEARS}
                onYieldPercent={(yieldPercent) => update({ yieldPercent })}
              />
              <SceneSlider
                id="maturity-curve"
                label="Maturity"
                min={1}
                max={30}
                step={1}
                value={state.years}
                digits={0}
                suffix={state.years === 1 ? 'year' : 'years'}
                accent="#58c4dd"
                onChange={(years) => update({ years })}
              />
            </>
          ) : null}

          {!explore && step === CHECKPOINT ? (
            <>
              <h1>That's a bond.</h1>
              <p className="slide-line">
                Maturity bends the curve. Yield moves the dot. The cash below is the 100 you wait for.
              </p>
              <p className="slide-line">Click a concept above to go further.</p>
              <CurvePlayground
                seed={normalize({ ...state, face: 100, couponPercent: 0, frequency: 1, shockBps: 0 })}
              />
            </>
          ) : null}
        </article>
      </main>

      <footer className="dock">
        <button type="button" className="dock-btn" onClick={() => (explore ? go(CHECKPOINT) : go(step - 1))} disabled={!explore && step === 0}>
          {explore ? 'Wrap-up' : 'Back'}
        </button>
        {explore ? (
          <div className="dots" />
        ) : (
          <div className="dots" role="group" aria-label="Scenes">
            {STEPS.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className="dot"
                aria-label={item.label}
                aria-current={step === index ? 'true' : undefined}
                disabled={index > reached}
                onClick={() => go(index)}
              />
            ))}
          </div>
        )}
        {explore ? (
          <button type="button" className="dock-btn pill-fill" onClick={() => go(CHECKPOINT)}>
            Wrap-up
          </button>
        ) : atEnd ? (
          <button type="button" className="dock-btn pill-fill" onClick={() => go(0)}>
            Again
          </button>
        ) : (
          <button type="button" className="dock-btn pill-fill" onClick={() => go(step + 1)}>
            Next
          </button>
        )}
      </footer>
    </div>
  )
}
