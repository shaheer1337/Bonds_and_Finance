import type { ReactNode } from 'react'
import { price } from '../bond/curve.ts'
import type { Terms } from '../bond/curve.ts'
import { money } from '../format.ts'
import { CurveChart } from '../stage/CurveChart.tsx'
import { C, EqLine, F, Frac, M, Op, P, Pow, Y } from '../stage/Formula.tsx'
import { TimeChart } from '../stage/TimeChart.tsx'
import type { Gradable } from './grade.ts'

export type Question = Gradable & {
  id: string
  topic: 'Price' | 'Yield' | 'Maturity' | 'Coupon'
  prompt: ReactNode
  /** Options for multiple choice. */
  options?: string[]
  /** Unit shown after the box for typed answers. */
  unit?: string
  /** The curve to click on, for place-on-the-graph questions. */
  curve?: Terms
  /** The answer as the reader should see it. */
  answerText: string
  /** Why, in words. */
  explain: ReactNode
  /** Why, in math. */
  math?: ReactNode
  /** Why, as a picture. Place questions mark the answer on their own curve. */
  visual?: ReactNode
}

const p = (terms: Terms) => money(price(terms), 2)
const change = (before: Terms, after: Terms) => ((price(after) / price(before) - 1) * 100).toFixed(1)

const twoYear = { yieldPct: 5, years: 2, couponPct: 0 }
const twentyYear = { yieldPct: 5, years: 20, couponPct: 0 }
const halfYield = (2 ** (1 / 10) - 1) * 100

export const QUESTIONS: Question[] = [
  {
    id: 'rise',
    topic: 'Yield',
    kind: 'choice',
    prompt: 'A bond promises 100 in one year. Yields rise. What happens to its price today?',
    options: ['It rises', 'It falls', 'It stays the same'],
    answer: 1,
    answerText: 'It falls',
    explain: (
      <>
        The 100 is fixed. A higher <Y /> means buyers want a bigger reward for waiting, and the only way to get it is to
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
    visual: <CurveChart terms={{ yieldPct: 7, years: 1, couponPct: 0 }} ghost={null} />,
  },
  {
    id: 'one-year-price',
    topic: 'Price',
    kind: 'fill',
    prompt: 'A 1-year zero-coupon bond pays 100 at maturity and yields 5%. What is its price today?',
    unit: 'per 100',
    answer: 95.24,
    tolerance: 0.05,
    answerText: '95.24',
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
          <P>95.24</P>
        </span>
      </EqLine>
    ),
    visual: <TimeChart terms={{ yieldPct: 5, years: 1, couponPct: 0 }} layers={{ face: true, price: 'value', growth: true, end: 'one-year' }} />,
  },
  {
    id: 'two-year-price',
    topic: 'Maturity',
    kind: 'fill',
    prompt: 'A 2-year zero-coupon bond yields 10%. What is its price today?',
    unit: 'per 100',
    answer: 82.64,
    tolerance: 0.05,
    answerText: '82.64',
    explain: (
      <>
        Two years of growth means multiplying by 1.10 twice. So divide the <F /> by 1.10 twice, which is 1.10² = 1.21.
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
          <P>82.64</P>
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
    visual: <CurveChart terms={{ ...twentyYear, yieldPct: 6 }} ghost={{ terms: { ...twoYear, yieldPct: 6 }, label: '2 years', dot: true }} />,
  },
  {
    id: 'coupon-below',
    topic: 'Coupon',
    kind: 'choice',
    prompt: 'A 10-year bond pays a 4% coupon. The market yield is 6%. Its price is…',
    options: ['Above 100', 'Exactly 100', 'Below 100'],
    answer: 2,
    answerText: 'Below 100',
    explain: (
      <>
        The <C>coupon</C> pays 4 a year, but buyers want 6% a year. To make up the shortfall, they pay less than 100 now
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
    prompt: 'This is a 10-year bond with a 6% coupon. Click the yield at which its price is exactly 100.',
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
    prompt: 'A 5-year bond pays a 5% coupon. How much does it pay in its final year, per 100 of face value?',
    options: ['5', '100', '105'],
    answer: 2,
    answerText: '105',
    explain: (
      <>
        In the final year you get the last <C>coupon</C> (5) and your <F /> back, both on the same date.
      </>
    ),
    math: (
      <EqLine>
        <span className="num">
          <C>5</C> + <F /> = 105
        </span>
      </EqLine>
    ),
    visual: <TimeChart terms={{ yieldPct: 5, years: 5, couponPct: 5 }} layers={{ face: true, coupons: true, years: true, values: true, end: 'maturity' }} />,
  },
  {
    id: 'coupon-cash',
    topic: 'Coupon',
    kind: 'fill',
    prompt: 'A bond has a 3.5% coupon rate. How much does it pay each year, per 100 of face value?',
    answer: 3.5,
    tolerance: 0.001,
    answerText: '3.5',
    explain: (
      <>
        The <C>coupon rate</C> is a percentage of the 100 face value: 3.5% of 100 is 3.5. It does not depend on the price
        or the yield.
      </>
    ),
    math: (
      <EqLine>
        <span className="num">
          <C>3.5%</C> × <F /> = <C>3.5</C>
        </span>
      </EqLine>
    ),
  },
  {
    id: 'half-place',
    topic: 'Maturity',
    kind: 'place',
    prompt: 'This is a 10-year zero-coupon bond. Click the yield at which its price is 50.',
    curve: { yieldPct: 0, years: 10, couponPct: 0 },
    answer: Math.round(halfYield * 100) / 100,
    tolerance: 0.35,
    answerText: `${halfYield.toFixed(2)}%`,
    explain: (
      <>
        A price of 50 means the money doubles to <F /> over 10 years. Doubling in 10 years takes about 7.2% a year. The
        "rule of 72" gives the same estimate: 72 ÷ 10 ≈ 7.2.
      </>
    ),
    math: (
      <>
        <EqLine>
          <span className="num">
            <Frac top={<F />} bottom={<Pow base={<span>(1 + <Y>y</Y>)</span>} exp={<M>10</M>} />} /> = 50 → (1 + <Y>y</Y>)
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
    options: ['The 100 at maturity is bigger', 'You receive extra cash before maturity', 'Coupons lower the yield'],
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
        ghost={{ terms: { yieldPct: 5, years: 10, couponPct: 0 }, label: 'No coupon', dot: true }}
      />
    ),
  },
]
