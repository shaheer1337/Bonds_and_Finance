# Plain Bond

An animated, step-by-step explainer of how a bond is priced. It starts from "What is a bond?" and adds one idea at a time: price, yield, maturity, then coupons. It ends in a playground where you can reshape the price-yield curve with every factor.

## Run

```bash
npm install
npm run dev
```

Use Next, or the → and Space keys, to reveal the next step. ← goes back. Every slider also has a box you can type a value into; values outside the slider's range are refused with a message.

After the story, **Test yourself** asks ten questions: multiple choice, type-in numbers, and clicks on the price-yield curve. Each answer comes with an explanation in words, math and a chart.

## Checks

```bash
npm test
```

## Layout

- `src/story.tsx`: every scene, its lines of text (one per beat), and which visual and sliders it shows.
- `src/stage/`: the visuals. `TimeChart` (money over time), `CurveChart` (price-yield curve), `Playground`, the formula pieces and sliders.
- `src/quiz/`: the questions (`questions.tsx`), the marking (`grade.ts`), and the quiz screen.
- `src/anim.ts`: easing hooks. Charts draw from eased values, so changes glide instead of jumping.
- `src/bond/curve.ts`: the price of a bond with yearly coupons. `src/bond/math.ts` also has duration and convexity, for later chapters.

## What the math assumes

Coupons are paid once a year, the bond is valued on a coupon date, and the 100 face value is repaid at maturity. The yield is the yield to maturity, compounded yearly.
