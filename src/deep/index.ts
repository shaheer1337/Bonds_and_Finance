import type { ChapterId, Deck } from '../story.tsx'
import { YIELD_DECK } from './yield.tsx'

/** Deep dives that are built, one per chapter at most. */
export const DECKS: Deck[] = [YIELD_DECK]

/** Deep dives still to come, shown as "coming soon" on their chapter page. */
export const PLANNED: { chapter: ChapterId; title: string; blurb: string }[] = [
  { chapter: 'maturity', title: 'How much will my price move?', blurb: 'Duration: the balance point of the cash flows, and a rule of thumb for price moves.' },
  { chapter: 'coupon', title: 'What happens to the price as time passes?', blurb: 'Pull to par: why every bond drifts toward $100 as maturity nears.' },
]

export const deckFor = (chapter: ChapterId) => DECKS.find((deck) => deck.chapter === chapter) ?? null
export const deckById = (id: string) => DECKS.find((deck) => deck.id === id) ?? null
