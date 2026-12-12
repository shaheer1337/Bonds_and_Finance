import type { ChapterId, Deck } from '../story.tsx'
import { DURATION_DECK } from './duration.tsx'
import { PULL_DECK } from './pull.tsx'
import { YIELD_DECK } from './yield.tsx'

/** Deep dives that are built, one per chapter at most. */
export const DECKS: Deck[] = [YIELD_DECK, DURATION_DECK, PULL_DECK]

/** Deep dives still to come, shown as "coming soon" on their chapter page. */
export const PLANNED: { chapter: ChapterId; title: string; blurb: string }[] = []

export const deckFor = (chapter: ChapterId) => DECKS.find((deck) => deck.chapter === chapter) ?? null
export const deckById = (id: string) => DECKS.find((deck) => deck.id === id) ?? null
