# Plain Bond

An animated, step-by-step explainer of how bonds work. One idea per slide, every number live, every chart draggable.

**Try it:** https://shaheer1337.github.io/Bonds_and_Finance/

## What is in it

- **Intro (level 1):** 13 slides from "What is a bond?" through price, yield, maturity and coupons, ending in a playground.
- **Deep dives (level 2):** credit risk, yield to maturity, duration, and pull to par.
- **Deep dives (level 3):** who gets paid first (seniority), the yield curve, convexity, and where returns come from.
- **Bond maker:** design a bond, compare it with a plain $100 bond or a second one, and see what each difference does to the price.
- **Questions:** 40 quiz questions, plus 12 optional ones that join two topics.

Finishing the intro lands you on the Bond chapter page; **Intro** in the menu runs it again. Reaching a dive's last slide marks it done. A level opens once every chapter's dive at the level below is done. Once you have finished two related dives, a small card may offer one question about how they connect. Progress is kept in your browser only.

## Run

```bash
npm install
npm run dev
```

Use Next, or the → and Space keys, to reveal the next step. ← goes back. Every slider also has a box you can type a value into; values outside the slider's range are refused with a message.

## Check and publish

```bash
npm test
npm run deploy
```

`deploy` tests, builds, and pushes the build to the `gh-pages` branch, which GitHub Pages serves. It publishes the files as they are on disk, so commit first.

## Layout

- `src/story.tsx`: the intro. Every scene, its lines of text (one per beat), and which visual and sliders it shows.
- `src/deep/`: the deep dives, one file each. `index.ts` lists them, the planned ones, and the rules for opening levels.
- `src/Hub.tsx`: the chapter pages. `src/Maker.tsx`: the bond maker.
- `src/stage/`: the visuals, formula pieces and sliders.
- `src/quiz/`: the questions (`questions.tsx`), the questions that join two dives (`links.tsx`), the marking (`grade.ts`), and the quiz screen.
- `src/bond/`: the math. `curve.ts` (price, yield to maturity, duration, convexity), `credit.ts` (default risk), `seniority.ts` (who gets paid first), `term.ts` (the yield curve), `returns.ts` (where returns come from), `maker.ts` (price steps between two bonds).
- `src/anim.ts`: easing hooks. Charts draw from eased values, so changes glide instead of jumping.
- `src/progress.ts`: what is remembered between visits.

## What the math assumes

Coupons are paid once a year, the bond is valued on a coupon date, and the 100 face value is repaid at maturity. The yield is the yield to maturity, compounded yearly. Credit risk uses a simple one-year model: a chance of default and an amount recovered. The yield curve is a teaching model, not market data: expected one-year yields drift towards a level, plus a premium for waiting.
