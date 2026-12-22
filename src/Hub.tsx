import { CHAPTERS, SCENES } from './story.tsx'
import type { ChapterId } from './story.tsx'
import { blockers, DECKS, isOpen, ladderFor, levelOf } from './deep/index.ts'

const TONE: Partial<Record<ChapterId, string>> = { yield: 'tone-yield', maturity: 'tone-maturity', coupon: 'tone-coupon' }
const chapterName = (id: ChapterId) => CHAPTERS.find((item) => item.id === id)!.label

/**
 * A chapter's page, reached from the header after the walkthrough. Its dives
 * stack by level; a level opens once every chapter's dive below it is done,
 * so all topics go equally deep. The strip at the bottom shows that progress.
 */
export function Hub({
  chapter,
  finished,
  onReplay,
  onOpen,
  onQuiz,
  onChapter,
}: {
  chapter: ChapterId
  finished: Set<string>
  onReplay: () => void
  onOpen: (deckId: string) => void
  onQuiz: (deckId: string) => void
  onChapter: (chapter: ChapterId) => void
}) {
  const info = CHAPTERS.find((item) => item.id === chapter)!
  const scenes = SCENES.filter((scene) => scene.chapter === chapter)
  const ladder = ladderFor(chapter)
  const levels = [...new Set(DECKS.map(levelOf))].sort()

  return (
    <div className="hub" key={chapter}>
      <p className="kicker">Chapter</p>
      <h1 className={TONE[chapter]}>{info.label}</h1>
      <p className="hub-blurb">{info.blurb}</p>
      <div className="hub-ladder">
        <button type="button" className="hub-card" onClick={onReplay}>
          <span className="hub-kicker">Level 1 · Walkthrough</span>
          <strong>The {info.label.toLowerCase()} chapter</strong>
          <span className="hub-meta">{scenes.length} slides · done</span>
        </button>
        {ladder.map(({ level, deck, planned }) => {
          const open = isOpen(level, finished)
          if (deck && open) {
            const done = finished.has(deck.id)
            return (
              <div key={level} className="hub-rung">
                <button type="button" className={`hub-card deep${done ? ' done' : ''}`} onClick={() => onOpen(deck.id)}>
                  <span className="hub-kicker">
                    Level {level} · {done ? 'done' : 'go deeper'}
                  </span>
                  <strong>{deck.title}</strong>
                  <span>{deck.blurb}</span>
                  <span className="hub-meta">{deck.scenes.length} slides, then a short quiz</span>
                </button>
                <button type="button" className="hub-quiz" onClick={() => onQuiz(deck.id)}>
                  Test yourself on level {level}
                </button>
              </div>
            )
          }
          const title = deck?.title ?? planned?.title
          const blurb = deck?.blurb ?? planned?.blurb
          const waiting = blockers(level, finished)
          // This level is open but not built here: point to the chapters where it is ready.
          const ready = !deck && open ? DECKS.filter((item) => levelOf(item) === level) : []
          return (
            <div key={level} className="hub-card soon" aria-disabled="true">
              <span className="hub-kicker">
                Level {level} · {!deck ? 'coming soon' : 'locked'}
              </span>
              <strong>{title}</strong>
              <span>{blurb}</span>
              {deck && !open ? (
                <span className="hub-meta">
                  Opens once every chapter's level {level - 1} is done. Still to go:{' '}
                  {waiting.map((item) => chapterName(item.chapter)).join(', ')}.
                </span>
              ) : null}
              {ready.map((item) => (
                <button key={item.id} type="button" onClick={() => onChapter(item.chapter)}>
                  Level {level} is open in {chapterName(item.chapter)}
                </button>
              ))}
            </div>
          )
        })}
      </div>

      <div className="depth" aria-label="How deep each chapter goes">
        <span className="depth-title">Depth so far</span>
        {/* Play is a playground, not a topic, so it has no levels. */}
        {CHAPTERS.filter((item) => ladderFor(item.id).length > 0).map((item) => (
          <div key={item.id} className={`depth-row${item.id === chapter ? ' here' : ''}`}>
            <span className="depth-name">{item.label}</span>
            <span className="depth-pips">
              <span className="pip on" title="Level 1: walkthrough" />
              {levels.map((level) => {
                const deck = DECKS.find((d) => d.chapter === item.id && levelOf(d) === level)
                const state = deck ? (finished.has(deck.id) ? 'on' : isOpen(level, finished) ? 'open' : '') : 'none'
                return <span key={level} className={`pip ${state}`} title={deck ? `Level ${level}: ${deck.title}` : `Level ${level}: coming soon`} />
              })}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
