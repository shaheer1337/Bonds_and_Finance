import { duration, modifiedDuration, price } from '../bond/curve.ts'
import { usd } from '../format.ts'
import type { Question } from './questions.tsx'

/**
 * Questions that join two deep dives. One is offered, never forced, while you
 * read either dive once the other is finished, on the slide named in `at`.
 */
export type LinkQuestion = Question & {
  /** The two topics, as shown on the card. */
  joins: [string, string]
  /** For each of the two dives, the slide on which to offer it. */
  at: Record<string, string>
}

const TEN = { yieldPct: 5, years: 10, couponPct: 5 }
const NINE = { ...TEN, years: 9 }
const TWENTY = { ...TEN, years: 20 }
const CHEAP = { ...TEN, yieldPct: 6 }
const at6 = (terms: typeof TEN) => usd(price({ ...terms, yieldPct: 6 }), 2)
const years = (terms: typeof TEN) => duration(terms).toFixed(2)
const nextYear = price({ ...CHEAP, years: 9 })

export const LINKS: LinkQuestion[] = [
  {
    id: 'link-duration-pull',
    topic: 'Maturity',
    kind: 'choice',
    joins: ['Duration', 'Pull to par'],
    at: { duration: 'bend', pull: 'path' },
    prompt: `A 10-year, 5% bond has a duration of ${years(TEN)} years. A year passes and the yield stays at 5%. What happens to its duration?`,
    options: ['It gets shorter', 'It stays the same', 'It gets longer'],
    answer: 0,
    answerText: 'it gets shorter',
    explain: `Only 9 years are left, so your money waits less: the duration is now ${years(NINE)} years. As a bond nears its $100, its price also swings less when yields move.`,
  },
  {
    id: 'link-yield-duration',
    topic: 'Yield',
    kind: 'choice',
    joins: ['Yield to maturity', 'Duration'],
    at: { yield: 'name', duration: 'rule' },
    prompt: 'Two 5% bonds both have a yield to maturity of 5%. One lasts 10 years, the other 20. Yields rise to 6%. Which loses more?',
    options: ['The 10-year bond', 'The 20-year bond', 'Both lose the same, since their yields match'],
    answer: 1,
    answerText: 'the 20-year bond',
    explain: `The same yield does not mean the same risk. The durations are ${years(TEN)} and ${years(TWENTY)} years, so the 10-year bond falls to ${at6(TEN)} and the 20-year bond to ${at6(TWENTY)}.`,
  },
  {
    id: 'link-yield-pull',
    topic: 'Yield',
    kind: 'choice',
    joins: ['Yield to maturity', 'Pull to par'],
    at: { yield: 'lab', pull: 'below' },
    prompt: `You pay ${usd(price(CHEAP), 2)} for a 10-year, 5% bond, a yield to maturity of 6%. If the yield stays at 6%, where does the 6% come from in the first year?`,
    options: ['All from the $5 coupon', 'The $5 coupon plus a small rise in price', 'All from a rise in price'],
    answer: 1,
    answerText: 'the coupon plus a small rise in price',
    explain: `The price is pulled up towards $100, to ${usd(nextYear, 2)}. That gain of ${usd(nextYear - price(CHEAP), 2)} plus the $5 coupon is 6% of what you paid.`,
  },
  {
    id: 'link-credit-duration',
    topic: 'Credit',
    kind: 'choice',
    joins: ['Credit risk', 'Duration'],
    at: { credit: 'ratings', duration: 'lab' },
    prompt: "A company's 10-year, 5% bond yields 5%. It is downgraded and its spread widens by 1%. Safe yields do not move. What happens to its price?",
    options: ['Nothing, since safe yields did not move', 'It falls about 1%', `It falls about ${modifiedDuration(TEN).toFixed(1)}%`],
    answer: 2,
    answerText: `it falls about ${modifiedDuration(TEN).toFixed(1)}%`,
    explain: `A wider spread raises the bond's own yield, just as a rise in safe yields would. So the duration rule still works: ${modifiedDuration(TEN).toFixed(2)} × 1%.`,
  },
  {
    id: 'link-credit-yield',
    topic: 'Credit',
    kind: 'choice',
    joins: ['Credit risk', 'Yield to maturity'],
    at: { credit: 'spread', yield: 'current' },
    prompt: 'A shaky one-year bond costs $90.38 and promises $100, a yield to maturity of 10.6%. On average it pays $94. What do you earn on average?',
    options: ['10.6%', 'About 4%', '6%'],
    answer: 1,
    answerText: 'about 4%',
    explain: 'Yield to maturity assumes every payment arrives. On average you get $94 ÷ $90.38 = 1.04, a 4% return: the same as a safe bond. The other 6.6% only makes up for the defaults.',
  },
  {
    id: 'link-credit-pull',
    topic: 'Credit',
    kind: 'choice',
    joins: ['Credit risk', 'Pull to par'],
    at: { credit: 'lab', pull: 'lab' },
    prompt: 'A bond costs $80 because investors fear a default. Will its price be pulled to $100 as it nears the end?',
    options: ['Yes, every bond ends at $100', 'Only if the borrower can still pay', 'No, it stays at $80'],
    answer: 1,
    answerText: 'only if the borrower can still pay',
    explain: 'Pull to par happens because $100 is about to arrive. If the borrower defaults, the price heads to what lenders get back instead.',
  },
  {
    id: 'link-convexity-duration',
    topic: 'Maturity',
    kind: 'choice',
    joins: ['Convexity', 'Duration'],
    at: { convexity: 'measure', duration: 'lab' },
    prompt: 'Two bonds have the same price, yield and duration. One pays everything at once; the other spreads its payments widely. Yields jump. Which loses less?',
    options: ['The one that pays all at once', 'The one with spread-out payments', 'Neither: same duration, same loss'],
    answer: 1,
    answerText: 'the one with spread-out payments',
    explain: 'Duration only gives the straight line, which is the same for both. Payments spread further from the balance point bend the curve more, and more bend means a smaller loss.',
  },
  {
    id: 'link-convexity-pull',
    topic: 'Maturity',
    kind: 'choice',
    joins: ['Convexity', 'Pull to par'],
    at: { convexity: 'lab', pull: 'lab' },
    prompt: 'A 30-year bond ages until it has 2 years left. What happens to the bend in its price–yield curve?',
    options: ['It almost disappears', 'It stays the same', 'It gets stronger'],
    answer: 0,
    answerText: 'it almost disappears',
    explain: 'The bend comes from payments far in the future. With only 2 years left there are none, so the curve is close to a straight line and the rule works well.',
  },
]

/** The questions to offer on a slide: they join this dive to a finished one and are not answered yet. */
export function linksFor(deck: string, scene: string, finished: Set<string>, answered: Set<string>): LinkQuestion[] {
  return LINKS.filter(
    (link) =>
      link.at[deck] === scene &&
      !answered.has(link.id) &&
      Object.keys(link.at).every((id) => id === deck || finished.has(id)),
  )
}
