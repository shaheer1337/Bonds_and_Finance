import { CHAPTERS, SCENES } from './story.tsx'
import type { ChapterId, Deck } from './story.tsx'
import { PLANNED } from './deep/index.ts'

const TONE: Partial<Record<ChapterId, string>> = { yield: 'tone-yield', maturity: 'tone-maturity', coupon: 'tone-coupon' }

/**
 * A chapter's page, reached from the header after the walkthrough: replay the
 * chapter, or go deeper with its extra deck.
 */
export function Hub({
  chapter,
  deck,
  onReplay,
  onDeep,
  onQuiz,
}: {
  chapter: ChapterId
  deck: Deck | null
  onReplay: () => void
  onDeep: () => void
  onQuiz: () => void
}) {
  const info = CHAPTERS.find((item) => item.id === chapter)!
  const scenes = SCENES.filter((scene) => scene.chapter === chapter)
  const planned = PLANNED.find((item) => item.chapter === chapter)

  return (
    <div className="hub" key={chapter}>
      <p className="kicker">Chapter</p>
      <h1 className={TONE[chapter]}>{info.label}</h1>
      <p className="hub-blurb">{info.blurb}</p>
      <div className="hub-cards">
        <button type="button" className="hub-card" onClick={onReplay}>
          <span className="hub-kicker">Replay</span>
          <strong>The {info.label.toLowerCase()} chapter</strong>
          <span className="hub-meta">{scenes.length} slides</span>
        </button>
        {deck ? (
          <button type="button" className="hub-card deep" onClick={onDeep}>
            <span className="hub-kicker">Go deeper</span>
            <strong>{deck.title}</strong>
            <span>{deck.blurb}</span>
            <span className="hub-meta">{deck.scenes.length} slides, then a short quiz</span>
          </button>
        ) : planned ? (
          <div className="hub-card soon" aria-disabled="true">
            <span className="hub-kicker">Go deeper · coming soon</span>
            <strong>{planned.title}</strong>
            <span>{planned.blurb}</span>
          </div>
        ) : null}
      </div>
      {deck ? (
        <button type="button" className="hub-quiz" onClick={onQuiz}>
          Test yourself on this deep dive
        </button>
      ) : null}
    </div>
  )
}
