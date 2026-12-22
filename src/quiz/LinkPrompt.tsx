import { useState } from 'react'
import type { LinkQuestion } from './links.tsx'
import { QuestionCard } from './Quiz.tsx'

/**
 * A small card at the side of a slide, offering one question that joins this
 * dive to one already finished. It never blocks the slide: ignore it, close
 * it, or answer it.
 */
export function LinkPrompt({ links, onAnswered }: { links: LinkQuestion[]; onAnswered: (id: string) => void }) {
  // Chosen once, so the card keeps showing its explanation after the answer is saved.
  const [link] = useState(() => links[0])
  const [stage, setStage] = useState<'offer' | 'open' | 'closed'>('offer')
  const [result, setResult] = useState<{ response: number; correct: boolean } | null>(null)
  if (!link || stage === 'closed') return null
  return (
    <aside
      className={`link-prompt ${stage}`}
      aria-label="Optional question"
      // Keys pressed in here belong to the card, not to the slides behind it.
      onKeyDown={(event) => {
        event.stopPropagation()
        if (event.key === 'Escape') setStage('closed')
      }}
    >
      <p className="kicker">
        {link.joins[0]} + {link.joins[1]}
      </p>
      {stage === 'offer' ? (
        <div className="link-actions">
          <button type="button" className="pill-fill" onClick={() => setStage('open')}>
            How do they connect?
          </button>
          <button type="button" onClick={() => setStage('closed')}>
            Not now
          </button>
        </div>
      ) : (
        <>
          <QuestionCard
            question={link}
            result={result}
            onAnswer={(answer) => {
              setResult(answer)
              onAnswered(link.id)
            }}
          />
          <div className="link-actions">
            <button type="button" onClick={() => setStage('closed')}>
              {result ? 'Back to the slide' : 'Close'}
            </button>
          </div>
        </>
      )}
    </aside>
  )
}
