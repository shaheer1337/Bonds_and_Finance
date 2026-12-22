import { describe, expect, it } from 'vitest'
import { DECKS } from '../deep/index.ts'
import { LINKS, linksFor } from './links.tsx'

describe('questions that join two dives', () => {
  it('each points at two real dives and real slides, with a valid answer', () => {
    for (const link of LINKS) {
      const spots = Object.entries(link.at)
      expect(spots).toHaveLength(2)
      for (const [id, scene] of spots) {
        const deck = DECKS.find((item) => item.id === id)
        expect(deck?.scenes.some((item) => item.id === scene), `${link.id}: ${id}/${scene}`).toBe(true)
      }
      expect(link.options?.[link.answer]).toBeTruthy()
    }
  })

  it('is offered only once the other dive is finished, until it is answered', () => {
    const none = new Set<string>()
    const duration = new Set(['duration'])
    expect(linksFor('pull', 'path', none, none)).toHaveLength(0)
    expect(linksFor('pull', 'path', duration, none).map((l) => l.id)).toEqual(['link-duration-pull'])
    expect(linksFor('pull', 'path', duration, new Set(['link-duration-pull']))).toHaveLength(0)
    // And the other way round, for someone who did pull to par first.
    expect(linksFor('duration', 'bend', new Set(['pull']), none)).toHaveLength(1)
  })
})
