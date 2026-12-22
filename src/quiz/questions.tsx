import type { ReactNode } from 'react'
import { currentYield, price, solveYield } from '../bond/curve.ts'
import type { Terms } from '../bond/curve.ts'
import { usd } from '../format.ts'
import { CurveChart } from '../stage/CurveChart.tsx'
import { C, EqLine, F, Frac, M, Op, P, Pow, Y } from '../stage/Formula.tsx'
import { PullChart } from '../stage/PullChart.tsx'
import { TimeChart } from '../stage/TimeChart.tsx'
import type { Guide } from './Guide.tsx'
import type { Gradable } from './grade.ts'

export type Question = Gradable & {
  id: string
  topic: 'Price' | 'Yield' | 'Maturity' | 'Coupon' | 'Credit'
  prompt: ReactNode
  /** Options for multiple choice. */
  options?: string[]
  /** Shown before the box for typed answers, such as $. */
  prefix?: string
  /** Shown after the box for typed answers. */
  unit?: string
  /** A step-by-step build-up for number questions. */
  guide?: Guide
  /** The curve to click on, for place-on-the-graph questions. */
  curve?: Terms
  /** A price drawn as a flat line on the curve. */
  targetPrice?: number
  /** The deep dive this question belongs to. Left out of the walkthrough quiz. */
  deck?: string
  /** The answer as the reader should see it. */
  answerText: string
  /** Why, in words. */
  explain: ReactNode
  /** Why, in math. */
  math?: ReactNode
  /** Why, as a picture. Place questions mark the answer on their own curve. */
  visual?: ReactNode
}

const p = (terms: Terms) => usd(price(terms), 2)
const change = (before: Terms, after: Terms) => ((price(after) / price(before) - 1) * 100).toFixed(1)

const twoYear = { yieldPct: 5, years: 2, couponPct: 0 }
const twentyYear = { yieldPct: 5, years: 20, couponPct: 0 }
const halfYield = (2 ** (1 / 10) - 1) * 100
const placeYtm = solveYield(92, { years: 10, couponPct: 5 }) ?? 6.09

export const QUESTIONS: Question[] = [
  {
    id: 'rise',
    topic: 'Yield',
    kind: 'choice',
    prompt: 'A bond will pay you $100 in one year. Yields rise. What happens to its price today?',
    options: ['It rises', 'It falls', 'It stays the same'],
    answer: 1,
    answerText: 'It falls',
    explain: (
      <>
        The $100 is fixed. A higher <Y /> means buyers want a bigger reward for waiting, and the only way to get it is to
        pay less today.
      </>
    ),
    math: (
      <EqLine>
        <P />
        <Op>=</Op>
        <Frac top={<F />} bottom={<span>1 + <Y /></span>} />
        <Op>:</Op>
        <span className="eq-note">a bigger bottom means a smaller price</span>
      </EqLine>
    ),
    visual: <CurveChart terms={{ yieldPct: 7, years: 1, couponPct: 0 }} />,
  },
  {
    id: 'one-year-price',
    topic: 'Price',
    kind: 'fill',
    prompt: 'A 1-year zero-coupon bond pays $100 at maturity and yields 5%. What is its price today?',
    prefix: '$',
    answer: 95.24,
    tolerance: 0.05,
    answerText: '$95.24',
    guide: {
      years: 1,
      rows: ['Value of the $100'],
      cells: [
        { col: 1, row: 0, value: 100, prompt: 'What do you receive in 1 year?', hint: 'The bond repays its face value at maturity.' },
        {
          col: 0,
          row: 0,
          value: 95.24,
          via: '÷ 1.05',
          prompt: 'What is that $100 worth today?',
          hint: 'Undo one year of 5% growth: divide by 1.05 (divide, do not subtract).',
          how: '100 ÷ 1.05 = 95.24',
        },
      ],
    },
    explain: (
      <>
        The <P>price</P> has to grow by 5% in one year and land on <F />. Work backwards: divide 100 by 1.05.
      </>
    ),
    math: (
      <EqLine>
        <P />
        <Op>=</Op>
        <span className="num">
          <Frac top={<F />} bottom={<Y>1.05</Y>} />
          <Op>=</Op>
          <P>$95.24</P>
        </span>
      </EqLine>
    ),
    visual: <TimeChart terms={{ yieldPct: 5, years: 1, couponPct: 0 }} layers={{ face: true, price: 'value', growth: true, end: 'one-year' }} />,
  },
  {
    id: 'two-year-price',
    topic: 'Maturity',
    kind: 'fill',
    prompt: 'A 2-year zero-coupon bond pays $100 at maturity and yields 10%. What is its price today?',
    prefix: '$',
    answer: 82.64,
    tolerance: 0.05,
    answerText: '$82.64',
    guide: {
      years: 2,
      rows: ['Value of the $100'],
      cells: [
        { col: 2, row: 0, value: 100, prompt: 'What do you receive at maturity, in year 2?', hint: 'The bond repays its face value at maturity.' },
        {
          col: 1,
          row: 0,
          value: 90.91,
          via: '÷ 1.10',
          prompt: 'What is that $100 worth one year earlier, in year 1?',
          hint: 'Undo one year of 10% growth: divide by 1.10.',
          how: '100 ÷ 1.10 = 90.91',
        },
        {
          col: 0,
          row: 0,
          value: 82.64,
          via: '÷ 1.10',
          prompt: 'And today, one more year earlier?',
          hint: 'Undo another year of growth: divide your year-1 value, $90.91, by 1.10.',
          how: '90.91 ÷ 1.10 = 82.64. That is the same as 100 ÷ 1.10².',
        },
      ],
    },
    explain: (
      <>
        Two years of growth means multiplying by 1.10 twice. So divide the <F /> by 1.10 twice, which is the same as dividing by 1.10² = 1.21.
        A common slip is dividing by 1.20 (adding the yield twice instead of compounding it).
      </>
    ),
    math: (
      <EqLine>
        <P />
        <Op>=</Op>
        <span className="num">
          <Frac top={<F />} bottom={<Pow base={<Y>1.10</Y>} exp={<M>2</M>} />} />
          <Op>=</Op>
          <Frac top={<F />} bottom="1.21" />
          <Op>=</Op>
          <P>$82.64</P>
        </span>
      </EqLine>
    ),
    visual: (
      <TimeChart terms={{ yieldPct: 10, years: 2, couponPct: 0 }} layers={{ face: true, price: 'value', growth: true, years: true, end: 'maturity' }} />
    ),
  },
  {
    id: 'which-falls',
    topic: 'Maturity',
    kind: 'choice',
    prompt: 'Two zero-coupon bonds both yield 5%. One matures in 2 years, the other in 20. Yields rise to 6%. Which price falls more, in percent?',
    options: ['The 2-year bond', 'The 20-year bond', 'They fall by the same amount'],
    answer: 1,
    answerText: 'The 20-year bond',
    explain: (
      <>
        The 20-year bond's <F /> is divided by (1 + <Y />) twenty times, so a change in <Y /> is compounded twenty times.
        Its curve is steeper, so the same move in yield moves its price much further.
      </>
    ),
    math: (
      <>
        <EqLine>
          <span className="num">
            2-year: {p(twoYear)} → {p({ ...twoYear, yieldPct: 6 })} ({change(twoYear, { ...twoYear, yieldPct: 6 })}%)
          </span>
        </EqLine>
        <EqLine>
          <span className="num">
            20-year: {p(twentyYear)} → {p({ ...twentyYear, yieldPct: 6 })} ({change(twentyYear, { ...twentyYear, yieldPct: 6 })}%)
          </span>
        </EqLine>
      </>
    ),
    visual: (
      <CurveChart terms={{ ...twentyYear, yieldPct: 6 }} label="20 years" ghost={{ terms: { ...twoYear, yieldPct: 6 }, label: '2 years', dot: true }} />
    ),
  },
  {
    id: 'coupon-below',
    topic: 'Coupon',
    kind: 'choice',
    prompt: 'A 10-year bond pays a 4% coupon. The market yield is 6%. Its price is…',
    options: ['Above $100', 'Exactly $100', 'Below $100'],
    answer: 2,
    answerText: 'Below $100',
    explain: (
      <>
        The <C>coupon</C> pays $4 a year, but buyers want 6% a year. To make up the shortfall, they pay less than $100 now
        and collect the difference at maturity. That is a discount bond.
      </>
    ),
    math: (
      <EqLine>
        <span className="num">
          <C>4%</C> &lt; <Y>6%</Y> → <P>{p({ yieldPct: 6, years: 10, couponPct: 4 })}</P> &lt; <F />
        </span>
      </EqLine>
    ),
    visual: <CurveChart terms={{ yieldPct: 6, years: 10, couponPct: 4 }} showFace showParPoint />,
  },
  {
    id: 'par-place',
    topic: 'Coupon',
    kind: 'place',
    prompt: 'This is a 10-year bond with a 6% coupon. Click the yield at which its price is exactly $100.',
    curve: { yieldPct: 0, years: 10, couponPct: 6 },
    answer: 6,
    tolerance: 0.3,
    answerText: '6%',
    explain: (
      <>
        When the <Y /> equals the <C>coupon</C>, the coupon already pays the return buyers want, so there is nothing to
        make up and the <P>price</P> is exactly <F />. This works for any maturity.
      </>
    ),
    math: (
      <EqLine>
        <span className="num">
          <Y>yield</Y> = <C>coupon</C> = 6% → <P>price</P> = <F />
        </span>
      </EqLine>
    ),
  },
  {
    id: 'final-payment',
    topic: 'Coupon',
    kind: 'choice',
    prompt: 'A 5-year bond with a $100 face value pays a 5% coupon. How much does it pay in its final year?',
    options: ['$5', '$100', '$105'],
    answer: 2,
    answerText: '$105',
    explain: (
      <>
        In the final year you get the last <C>coupon</C> ($5) and your <F /> back, both on the same date.
      </>
    ),
    math: (
      <EqLine>
        <span className="num">
          <C>$5</C> + <F /> = $105
        </span>
      </EqLine>
    ),
    visual: <TimeChart terms={{ yieldPct: 5, years: 5, couponPct: 5 }} layers={{ face: true, coupons: true, years: true, values: true, end: 'maturity' }} />,
  },
  {
    id: 'two-year-coupon',
    topic: 'Coupon',
    kind: 'fill',
    prompt: 'A 2-year bond with a $100 face value pays a 5% coupon every year. The yield is 5%. What is its price today?',
    prefix: '$',
    answer: 100,
    tolerance: 0.05,
    answerText: '$100.00',
    guide: {
      years: 2,
      rows: ['Cash paid', 'Worth today'],
      cells: [
        { col: 1, row: 0, value: 5, prompt: 'How much cash do you get in year 1?', hint: 'The coupon is 5% of the $100 face value.' },
        {
          col: 2,
          row: 0,
          value: 105,
          prompt: 'And in year 2, the final year?',
          hint: 'The final year pays the last coupon and the face value.',
          how: '$5 coupon + $100 face value = $105',
        },
        {
          col: 1,
          row: 1,
          value: 4.76,
          via: '÷ 1.05',
          prompt: 'What is the year-1 cash worth today?',
          hint: 'It is one year away: divide by 1.05 once.',
          how: '5 ÷ 1.05 = 4.76',
        },
        {
          col: 2,
          row: 1,
          value: 95.24,
          via: '÷ 1.05²',
          prompt: 'What is the year-2 cash worth today?',
          hint: 'It is two years away: divide by 1.05 twice, which is 105 ÷ 1.1025.',
          how: '105 ÷ 1.05² = 95.24',
        },
        {
          col: 0,
          row: 1,
          value: 100,
          via: 'add',
          prompt: 'So what is the price today?',
          hint: 'The price is what all the payments are worth today, added up.',
          how: '4.76 + 95.24 = 100.00',
        },
      ],
    },
    explain: (
      <>
        Price every payment by dividing it by (1 + <Y />) once for each year you wait, then add them up. The answer is
        exactly <F /> because the <C>coupon</C> equals the <Y />.
      </>
    ),
    math: (
      <EqLine>
        <span className="num">
          <P />
          <Op>=</Op>
          <Frac top={<C>5</C>} bottom={<Y>1.05</Y>} />
          <Op>+</Op>
          <Frac top={<>105</>} bottom={<Pow base={<Y>1.05</Y>} exp={<M>2</M>} />} />
          <Op>=</Op>
          4.76 + 95.24 = <P>$100.00</P>
        </span>
      </EqLine>
    ),
    visual: (
      <TimeChart
        terms={{ yieldPct: 5, years: 2, couponPct: 5 }}
        layers={{ face: true, coupons: true, discount: true, values: true, price: 'value', stack: true, years: true, end: 'maturity' }}
      />
    ),
  },
  {
    id: 'coupon-cash',
    topic: 'Coupon',
    kind: 'fill',
    prompt: 'A bond with a $100 face value has a 3.5% coupon rate. How much does it pay you each year?',
    prefix: '$',
    answer: 3.5,
    tolerance: 0.001,
    answerText: '$3.50',
    explain: (
      <>
        The <C>coupon rate</C> is a percentage of the face value: 3.5% of $100 is $3.50. It does not depend on the price
        or the yield.
      </>
    ),
    math: (
      <EqLine>
        <span className="num">
          <C>3.5%</C> × <F /> = <C>$3.50</C>
        </span>
      </EqLine>
    ),
  },
  {
    id: 'half-place',
    topic: 'Maturity',
    kind: 'place',
    prompt: 'This is a 10-year zero-coupon bond that pays $100 at maturity. Click the yield at which its price is $50.',
    curve: { yieldPct: 0, years: 10, couponPct: 0 },
    answer: Math.round(halfYield * 100) / 100,
    tolerance: 0.35,
    answerText: `${halfYield.toFixed(2)}%`,
    explain: (
      <>
        A price of $50 means the money doubles to <F /> over 10 years. Doubling in 10 years takes about 7.2% a year. The
        "rule of 72" gives the same estimate: 72 ÷ 10 ≈ 7.2.
      </>
    ),
    math: (
      <>
        <EqLine>
          <span className="num">
            <Frac top={<F />} bottom={<Pow base={<span>(1 + <Y>y</Y>)</span>} exp={<M>10</M>} />} /> = $50 → (1 + <Y>y</Y>)
            <sup>10</sup> = 2
          </span>
        </EqLine>
        <EqLine>
          <span className="num">
            <Y>y</Y> = 2<sup>1/10</sup> − 1 = <Y>{halfYield.toFixed(2)}%</Y>
          </span>
        </EqLine>
      </>
    ),
  },
  {
    id: 'why-coupon',
    topic: 'Coupon',
    kind: 'choice',
    prompt: 'At the same yield and maturity, a bond with a coupon costs more than one without. Why?',
    options: ['The $100 at maturity is bigger', 'You receive extra cash before maturity', 'Coupons lower the yield'],
    answer: 1,
    answerText: 'You receive extra cash before maturity',
    explain: (
      <>
        Both bonds repay the same <F />. The coupon bond also pays cash every year, and each of those payments is worth
        something today, so the <P>price</P> is higher. The yield is the same by assumption.
      </>
    ),
    visual: (
      <CurveChart
        terms={{ yieldPct: 5, years: 10, couponPct: 5 }}
        label="5% coupon"
        ghost={{ terms: { yieldPct: 5, years: 10, couponPct: 0 }, label: 'No coupon', dot: true }}
      />
    ),
  },
  // ── Deep dive: finding the yield ──────────────────────────
  {
    id: 'ytm-place',
    deck: 'yield',
    topic: 'Yield',
    kind: 'place',
    prompt: 'A 10-year bond pays a 5% coupon and costs $92. Click its yield to maturity.',
    curve: { yieldPct: 0, years: 10, couponPct: 5 },
    targetPrice: 92,
    answer: Math.round(placeYtm * 100) / 100,
    tolerance: 0.3,
    answerText: `${placeYtm.toFixed(2)}%`,
    explain: (
      <>
        The yield to maturity is where the bond's curve crosses the <P>price</P> you pay. At $92, below $100, it has to be
        above the 5% <C>coupon</C>.
      </>
    ),
    math: (
      <EqLine>
        <span className="num">
          <P>$92</P> = <Frac top={<C>5</C>} bottom={<span>1 + <Y>y</Y></span>} /> + … +{' '}
          <Frac top={<>105</>} bottom={<Pow base={<span>(1 + <Y>y</Y>)</span>} exp={<M>10</M>} />} /> → <Y>y</Y> ={' '}
          {placeYtm.toFixed(2)}%
        </span>
      </EqLine>
    ),
  },
  {
    id: 'guess-direction',
    deck: 'yield',
    topic: 'Yield',
    kind: 'choice',
    prompt: 'You are searching for a bond\'s yield. A guess of 6% gives a price of $102, but the bond costs $95. What should you try next?',
    options: ['A higher yield', 'A lower yield', '6% is the answer'],
    answer: 0,
    answerText: 'A higher yield',
    explain: (
      <>
        Your guess priced the bond too high. A higher <Y /> means a lower <P>price</P>, so raise the guess, then keep
        halving the gap.
      </>
    ),
    visual: <CurveChart terms={{ yieldPct: 6, years: 5, couponPct: 6.5 }} target={{ price: 95, cross: true }} />,
  },
  {
    id: 'current-yield',
    deck: 'yield',
    topic: 'Yield',
    kind: 'fill',
    prompt: 'A bond pays a $6 coupon each year and costs $120. What is its current yield?',
    unit: '%',
    answer: 5,
    tolerance: 0.05,
    answerText: '5%',
    explain: (
      <>
        Current yield is one year's <C>coupon</C> divided by the <P>price</P> you pay. It ignores what happens to the
        price by maturity.
      </>
    ),
    math: (
      <EqLine>
        <span className="num">
          <C>$6</C> ÷ <P>$120</P> = 0.05 = {currentYield(6, 120).toFixed(0)}%
        </span>
      </EqLine>
    ),
  },
  {
    id: 'ytm-vs-current',
    deck: 'yield',
    topic: 'Yield',
    kind: 'choice',
    prompt: 'A bond costs $90 and repays $100 at maturity. Which is higher?',
    options: ['Its current yield', 'Its yield to maturity', 'They are equal'],
    answer: 1,
    answerText: 'Its yield to maturity',
    explain: (
      <>
        Current yield counts only the <C>coupons</C>. YTM also counts the $10 you gain as the price rises from $90 to{' '}
        <F /> by maturity, so it comes out higher.
      </>
    ),
  },
  {
    id: 'par-ytm',
    deck: 'yield',
    topic: 'Yield',
    kind: 'choice',
    prompt: 'A bond with a 4% coupon costs exactly $100. What is its yield to maturity?',
    options: ['3%', '4%', '5%'],
    answer: 1,
    answerText: '4%',
    explain: (
      <>
        At $100 there is no gain or loss by maturity, so the only return is the <C>coupon</C>: YTM, current yield and
        coupon rate are all 4%.
      </>
    ),
  },
  // ── Deep dive: duration ───────────────────────────────────
  {
    id: 'zero-duration',
    deck: 'duration',
    topic: 'Maturity',
    kind: 'choice',
    prompt: 'What is the duration of a 7-year zero-coupon bond?',
    options: ['Less than 7 years', 'Exactly 7 years', 'More than 7 years'],
    answer: 1,
    answerText: 'Exactly 7 years',
    explain: (
      <>
        A zero-coupon bond has a single payment, at <M>maturity</M>. All the weight sits there, so the balance point, its
        duration, is the maturity itself.
      </>
    ),
  },
  {
    id: 'coupon-duration',
    deck: 'duration',
    topic: 'Maturity',
    kind: 'choice',
    prompt: 'Two 10-year bonds at the same yield: one pays a 2% coupon, the other 8%. Which has the longer duration?',
    options: ['The 2% coupon bond', 'The 8% coupon bond', 'They are the same'],
    answer: 0,
    answerText: 'The 2% coupon bond',
    explain: (
      <>
        Bigger <C>coupons</C> put more weight on the early years, pulling the balance point earlier. The 2% bond keeps most
        of its weight at the end, so its duration is longer and its <P>price</P> moves more.
      </>
    ),
  },
  {
    id: 'rule-estimate',
    deck: 'duration',
    topic: 'Maturity',
    kind: 'fill',
    prompt: 'A bond costs $100 and has a modified duration of 6. Yields rise by 1%. What does the rule of thumb say the new price is?',
    prefix: '$',
    answer: 94,
    tolerance: 0.05,
    answerText: '$94',
    explain: (
      <>
        Modified duration is the % price change for a 1% move in <Y />, the other way. A 1% rise costs about 6% of $100.
      </>
    ),
    math: (
      <EqLine>
        <span className="num">
          <P>$100</P> × (1 − 6 × 1%) = <P>$94</P>
        </span>
      </EqLine>
    ),
  },
  {
    id: 'convexity-side',
    deck: 'duration',
    topic: 'Maturity',
    kind: 'choice',
    prompt: 'Yields jump by 3%. The straight-line rule says the price falls to $85. Where will the actual price be?',
    options: ['Above $85', 'Exactly $85', 'Below $85'],
    answer: 0,
    answerText: 'Above $85',
    explain: (
      <>
        The curve bends up, away from the straight line, so the real <P>price</P> is always above the estimate: you lose
        less than the rule says. That bend is convexity.
      </>
    ),
    visual: <CurveChart terms={{ yieldPct: 5, years: 10, couponPct: 5 }} tangent={{ shift: 3 }} />,
  },
  // ── Deep dive: convexity ──────────────────────────────────
  {
    id: 'bend-maturity',
    deck: 'convexity',
    topic: 'Maturity',
    kind: 'choice',
    prompt: 'Two bonds both cost $100 and pay a 5% coupon: one matures in 5 years, the other in 25. Whose price–yield curve bends more?',
    options: ['The 5-year', 'The 25-year', 'They bend the same'],
    answer: 1,
    answerText: 'The 25-year',
    explain: (
      <>
        A payment's bend grows with roughly years², so far-off payments bend far more. The 25-year bond has much of its
        weight decades away.
      </>
    ),
  },
  {
    id: 'bend-coupon',
    deck: 'convexity',
    topic: 'Maturity',
    kind: 'choice',
    prompt: 'Two 10-year bonds at the same yield: a zero-coupon bond and a 10% coupon bond. Which bends more?',
    options: ['The zero-coupon bond', 'The 10% coupon bond', 'They bend the same'],
    answer: 0,
    answerText: 'The zero-coupon bond',
    explain: (
      <>
        The zero-coupon bond keeps all its weight at year 10, where the bend is biggest. Big <C>coupons</C> move weight to
        the early years, where each payment's curve is nearly straight.
      </>
    ),
  },
  {
    id: 'bend-rule',
    deck: 'convexity',
    topic: 'Maturity',
    kind: 'fill',
    prompt: 'A bond costs $100, with modified duration 10 and convexity 150. Yields rise 2%. What does the rule with the bend give?',
    prefix: '$',
    answer: 83,
    tolerance: 0.05,
    answerText: '$83',
    explain: (
      <>
        The straight line takes 10 × 2% = 20% off. The bend adds back ½ × 150 × (0.02)² = 3%. So the price changes by about
        −17%.
      </>
    ),
    math: (
      <EqLine>
        <span className="num">
          <P>$100</P> × (1 − 10 × 0.02 + ½ × 150 × 0.02²) = <P>$83</P>
        </span>
      </EqLine>
    ),
  },
  // ── Deep dive: who gets paid first ────────────────────────
  {
    id: 'queue-share',
    deck: 'seniority',
    topic: 'Credit',
    kind: 'fill',
    prompt: 'A failed company has $60 million left. It owes a secured loan of $20 million, then senior bonds of $50 million. What do senior bonds recover per $100?',
    prefix: '$',
    answer: 80,
    tolerance: 0.5,
    answerText: '$80',
    explain: <>The secured loan takes its $20 million first. That leaves $40 million for $50 million of senior bonds.</>,
    math: (
      <EqLine>
        <span className="num">
          (60 − 20) ÷ 50 = 0.80, so <P>$80</P> per $100
        </span>
      </EqLine>
    ),
  },
  {
    id: 'queue-spread',
    deck: 'seniority',
    topic: 'Credit',
    kind: 'choice',
    prompt: 'A company has senior and junior bonds. Why do the junior ones yield more?',
    options: ['The junior bonds are more likely to default', 'They get less back if the company fails', 'They always last longer'],
    answer: 1,
    answerText: 'They get less back if the company fails',
    explain: <>In this simple picture the company fails or it does not, so the chance is shared. The junior bonds stand further back, so they recover less, and ask for a wider spread.</>,
  },
  {
    id: 'queue-ahead',
    deck: 'seniority',
    topic: 'Credit',
    kind: 'choice',
    prompt: 'You hold a senior bond. The company takes out a big new secured loan and spends the money, so there is no more to share out if it fails. What happens to your bond?',
    options: ['Nothing, your bond did not change', 'It is worth less', 'It is worth more'],
    answer: 1,
    answerText: 'It is worth less',
    explain: <>The new loan stands in front of you, so less reaches you after a failure. Your spread widens and the <P>price</P> falls. That is why many bonds limit how much secured debt a company may add.</>,
  },
  // ── Deep dive: the yield curve ────────────────────────────
  {
    id: 'curve-average',
    deck: 'term',
    topic: 'Yield',
    kind: 'fill',
    prompt: 'One-year bonds yield 2% today, and everyone expects 4% next year. With no premium for waiting, about what does a two-year bond yield?',
    unit: '%',
    answer: 3,
    tolerance: 0.05,
    answerText: 'about 3%',
    explain: <>It must match lending for one year twice, so it is about the average of 2% and 4%.</>,
    math: (
      <EqLine>
        <span className="num">
          √(1.02 × 1.04) − 1 = <Y>3.00%</Y>
        </span>
      </EqLine>
    ),
  },
  {
    id: 'curve-inverted',
    deck: 'term',
    topic: 'Yield',
    kind: 'choice',
    prompt: 'Two-year bonds yield 5% and ten-year bonds yield 4%. What are investors most likely expecting?',
    options: ['Yields to fall', 'Yields to rise', 'Yields to stay at 5%'],
    answer: 0,
    answerText: 'Yields to fall',
    explain: <>A long yield is roughly the average of the short yields people expect. For it to be lower than today's, they must expect lower ones ahead. This is an inverted curve.</>,
  },
  {
    id: 'curve-premium',
    deck: 'term',
    topic: 'Yield',
    kind: 'choice',
    prompt: 'Nobody expects yields to change, yet 30-year bonds still yield more than 2-year ones. Why?',
    options: ['Governments are more likely to default within 2 years', 'Investors want extra for bigger price swings', 'Long bonds always pay bigger coupons'],
    answer: 1,
    answerText: 'Investors want extra for bigger price swings',
    explain: <>A 30-year bond has a long duration, so its <P>price</P> swings more. The extra <Y /> for living with that is the term premium.</>,
  },
  // ── Deep dive: where returns come from ────────────────────
  {
    id: 'return-zero',
    deck: 'returns',
    topic: 'Coupon',
    kind: 'choice',
    prompt: 'You will hold a bond to maturity and want to be certain of its yield today. Which should you buy?',
    options: ['A 10% coupon bond', 'A 5% coupon bond', 'A zero-coupon bond'],
    answer: 2,
    answerText: 'A zero-coupon bond',
    explain: <>With no <C>coupons</C> there is nothing to reinvest, so future yields cannot change your return.</>,
  },
  {
    id: 'return-pieces',
    deck: 'returns',
    topic: 'Coupon',
    kind: 'fill',
    prompt: 'You buy a 5-year, 4% coupon bond for $96 and keep every coupon in a drawer, earning nothing. How much do you gain in total by maturity?',
    prefix: '$',
    answer: 24,
    tolerance: 0.05,
    answerText: '$24',
    explain: <>Five <C>coupons</C> of $4 are $20, and the pull from $96 to $100 is $4. Interest on coupons is zero.</>,
    math: (
      <EqLine>
        <span className="num">
          5 × $4 + ($100 − $96) + $0 = <P>$24</P>
        </span>
      </EqLine>
    ),
  },
  {
    id: 'return-early',
    deck: 'returns',
    topic: 'Coupon',
    kind: 'choice',
    prompt: 'Yields rise just after you buy a 10-year bond with a duration of 8 years. When are you worse off than you planned?',
    options: ['If you sell after 2 years', 'If you hold all 10 years', 'Always'],
    answer: 0,
    answerText: 'If you sell after 2 years',
    explain: <>Early on, the drop in <P>price</P> outweighs the better reinvesting. After about 8 years, the duration, the two cancel. Beyond that you are ahead.</>,
  },
  // ── Deep dive: pull to par ────────────────────────────────
  {
    id: 'premium-drift',
    deck: 'pull',
    topic: 'Coupon',
    kind: 'choice',
    prompt: 'A bond costs $110 today. If yields never change, what happens to its price as maturity gets closer?',
    options: ['It falls toward $100', 'It stays at $110', 'It rises'],
    answer: 0,
    answerText: 'It falls toward $100',
    explain: (
      <>
        At maturity the bond is worth just its <F /> repayment, so a price above $100 must drift down to it. That is pull
        to par.
      </>
    ),
    visual: <PullChart years={10} bonds={[{ couponPct: 6.3, yieldPct: 5, label: '$110 bond', tone: 'premium' }]} passed={0} />,
  },
  {
    id: 'zero-rise',
    deck: 'pull',
    topic: 'Coupon',
    kind: 'fill',
    prompt: 'A 1-year zero-coupon bond pays $100 at maturity and costs $95.24 at a 5% yield. If yields do not change, how much does its price rise by maturity?',
    prefix: '$',
    answer: 4.76,
    tolerance: 0.02,
    answerText: '$4.76',
    explain: (
      <>
        It climbs from <P>$95.24</P> to the <F /> it repays. With no coupon, that rise is the whole return: 5% of $95.24.
      </>
    ),
    math: (
      <EqLine>
        <span className="num">
          <F /> − <P>$95.24</P> = $4.76 = 5% × $95.24
        </span>
      </EqLine>
    ),
  },
  {
    id: 'premium-loss',
    deck: 'pull',
    topic: 'Coupon',
    kind: 'choice',
    prompt: 'A bond priced above $100 loses a little value every year, even though yields do not move. Have its owners lost money?',
    options: ['Yes, the price fell', 'No, the coupons make up for it', 'Only if they sell'],
    answer: 1,
    answerText: 'No, the coupons make up for it',
    explain: (
      <>
        The <C>coupons</C> are bigger than the <Y /> needs, and the price drop exactly uses up the extra. Coupon plus price
        change still earns the <Y /> each year.
      </>
    ),
  },
  // ── Deep dive: credit risk ────────────────────────────────
  {
    id: 'riskier-yield',
    deck: 'credit',
    topic: 'Credit',
    kind: 'choice',
    prompt: 'Two companies each promise to pay $100 in one year. One is far more likely to go bust. Which bond has the higher yield?',
    options: ['The riskier company', 'The safer company', 'They are the same'],
    answer: 0,
    answerText: 'The riskier company',
    explain: (
      <>
        Buyers pay less for a promise that might be broken. A lower <P>price</P> for the same $100 means a higher <Y />:
        the extra is the credit spread.
      </>
    ),
  },
  {
    id: 'expected-payment',
    deck: 'credit',
    topic: 'Credit',
    kind: 'fill',
    prompt: 'A bond promises $100 in one year. There is a 20% chance the borrower defaults, and then you get back $50. What do you receive on average?',
    prefix: '$',
    answer: 90,
    tolerance: 0.05,
    answerText: '$90',
    explain: <>Weight each outcome by its chance and add them up.</>,
    math: (
      <EqLine>
        <span className="num">0.8 × $100 + 0.2 × $50 = $80 + $10 = $90</span>
      </EqLine>
    ),
  },
  {
    id: 'risky-price',
    deck: 'credit',
    topic: 'Credit',
    kind: 'fill',
    prompt: 'A bond pays $90 on average in one year. The safe yield is 5%. Pricing the average like a safe payment, what is the bond worth today?',
    prefix: '$',
    answer: 85.71,
    tolerance: 0.05,
    answerText: '$85.71',
    explain: (
      <>
        Divide the average payment by one year of safe growth, exactly as for a safe bond.
      </>
    ),
    math: (
      <EqLine>
        <span className="num">
          <P />
          <Op>=</Op>
          <Frac top="$90" bottom={<Y>1.05</Y>} />
          <Op>=</Op>
          <P>$85.71</P>
        </span>
      </EqLine>
    ),
  },
  {
    id: 'spread-size',
    deck: 'credit',
    topic: 'Credit',
    kind: 'choice',
    prompt: 'A safe bond yields 4%. A company bond with the same maturity yields 7%. What is its credit spread?',
    options: ['3%', '7%', '11%'],
    answer: 0,
    answerText: '3%',
    explain: <>The spread is the extra over the safe yield: 7% − 4% = 3%. It is what buyers demand for the risk of not being paid.</>,
  },
  {
    id: 'downgrade',
    deck: 'credit',
    topic: 'Credit',
    kind: 'choice',
    prompt: 'A company is downgraded from A to BB. The safe yield does not change. What happens to the price of its bonds?',
    options: ['It falls', 'It rises', 'It stays the same'],
    answer: 0,
    answerText: 'It falls',
    explain: (
      <>
        More risk means buyers want a wider spread, so a higher <Y />. The promised payments are the same, so the{' '}
        <P>price</P> has to fall.
      </>
    ),
  },
]
