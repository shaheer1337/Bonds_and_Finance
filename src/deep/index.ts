import { CHAPTERS } from '../story.tsx'
import type { ChapterId, Deck } from '../story.tsx'
import { CONVEXITY_DECK } from './convexity.tsx'
import { CREDIT_DECK } from './credit.tsx'
import { DURATION_DECK } from './duration.tsx'
import { PULL_DECK } from './pull.tsx'
import { YIELD_DECK } from './yield.tsx'

/** Deep dives that are built. Each chapter has one per level. */
export const DECKS: Deck[] = [CREDIT_DECK, YIELD_DECK, DURATION_DECK, PULL_DECK, CONVEXITY_DECK]

/** Deep dives still to come, shown as "coming soon" on their chapter page. */
export const PLANNED: { chapter: ChapterId; level: number; title: string; blurb: string }[] = [
  {
    chapter: 'bond',
    level: 3,
    title: 'Who gets paid first?',
    blurb: 'Seniority and recovery: what bondholders get back when a borrower fails, and why it changes the spread.',
  },
  {
    chapter: 'yield',
    level: 3,
    title: 'Why do 2-year and 30-year yields differ?',
    blurb: 'The yield curve: a different yield for every maturity, and what its shape says.',
  },
  {
    chapter: 'coupon',
    level: 3,
    title: 'Where does my return come from?',
    blurb: 'Coupons, pull to par and reinvesting: the pieces of what a bond really earns.',
  },
]

export const levelOf = (deck: Deck) => deck.level ?? 2
export const DEEPEST = Math.max(...DECKS.map(levelOf), ...PLANNED.map((item) => item.level))

/** A chapter's deep dives and planned ones, by level. */
export function ladderFor(chapter: ChapterId) {
  const levels: { level: number; deck: Deck | null; planned: (typeof PLANNED)[number] | null }[] = []
  for (let level = 2; level <= DEEPEST; level += 1) {
    const deck = DECKS.find((item) => item.chapter === chapter && levelOf(item) === level) ?? null
    const planned = PLANNED.find((item) => item.chapter === chapter && item.level === level) ?? null
    if (deck || planned) levels.push({ level, deck, planned })
  }
  return levels
}

/**
 * Depth stays even across topics: a level opens once every chapter's dive at
 * the level below is finished. Level 2 is open after the walkthrough.
 */
export function isOpen(level: number, finished: Set<string>): boolean {
  if (level <= 2) return true
  return CHAPTERS.every((chapter) => {
    const below = DECKS.find((deck) => deck.chapter === chapter.id && levelOf(deck) === level - 1)
    return below == null || finished.has(below.id)
  })
}

/** The chapters still holding a level shut, with the dive to finish in each. */
export function blockers(level: number, finished: Set<string>): Deck[] {
  return DECKS.filter((deck) => levelOf(deck) === level - 1 && !finished.has(deck.id))
}

export const deckFor = (chapter: ChapterId) => DECKS.find((deck) => deck.chapter === chapter) ?? null
export const deckById = (id: string) => DECKS.find((deck) => deck.id === id) ?? null
