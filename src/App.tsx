import { useCallback, useEffect, useState } from 'react'
import type { Terms } from './bond/curve.ts'
import { YIELD_MAX } from './bond/curve.ts'
import { Quiz } from './quiz/Quiz.tsx'
import { CHAPTERS, SCENES, START } from './story.tsx'
import type { Ctx } from './story.tsx'

const LAST = SCENES.length - 1

function clean(terms: Terms): Terms {
  const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(value) ? value : lo))
  return {
    yieldPct: Math.round(clamp(terms.yieldPct, 0, YIELD_MAX) * 10) / 10,
    years: Math.round(clamp(terms.years, 1, 30)),
    couponPct: Math.round(clamp(terms.couponPct, 0, YIELD_MAX) * 10) / 10,
  }
}

/** Terms a scene sets when it is opened at a given beat. */
function arrive(terms: Terms, index: number, beat: number): Terms {
  const scene = SCENES[index]
  let next = { ...terms, ...scene.enter?.(terms) }
  for (let b = 1; b <= beat; b += 1) next = { ...next, ...scene.onBeat?.[b]?.(next) }
  return clean(next)
}

export default function App() {
  const [index, setIndex] = useState(0)
  const [beat, setBeat] = useState(0)
  const [reached, setReached] = useState(0)
  const [visit, setVisit] = useState(0)
  const [terms, setTerms] = useState<Terms>(() => arrive(START, 0, 0))
  const [quiz, setQuiz] = useState(false)

  const scene = SCENES[index]
  const finished = reached >= LAST

  const go = useCallback((nextIndex: number, nextBeat = 0) => {
    setQuiz(false)
    const target = Math.min(LAST, Math.max(0, nextIndex))
    setIndex(target)
    setBeat(nextBeat)
    setReached((current) => Math.max(current, target))
    setVisit((count) => count + 1)
    setTerms((current) => arrive(current, target, nextBeat))
  }, [])

  const next = useCallback(() => {
    if (beat < scene.beats.length - 1) {
      const nextBeat = beat + 1
      setBeat(nextBeat)
      const patch = scene.onBeat?.[nextBeat]
      if (patch) setTerms((current) => clean({ ...current, ...patch(current) }))
    } else if (index < LAST) {
      go(index + 1)
    } else {
      go(0)
    }
  }, [beat, go, index, scene])

  const back = useCallback(() => {
    if (beat > 0) setBeat(beat - 1)
    else if (index > 0) go(index - 1, SCENES[index - 1].beats.length - 1)
  }, [beat, go, index])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (quiz) return
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.getAttribute('role') === 'slider')) return
      if (event.key === 'ArrowRight' || event.key === ' ' || event.key === 'PageDown') {
        event.preventDefault()
        next()
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault()
        back()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [back, next, quiz])

  const set = useCallback((patch: Partial<Terms>) => setTerms((current) => clean({ ...current, ...patch })), [])
  const openQuiz = useCallback(() => setQuiz(true), [])
  const ctx: Ctx = { beat, terms, set, visit, openQuiz }
  const formula = scene.formula?.(ctx)
  const controls = scene.controls?.(ctx)
  const corner = scene.corner?.(ctx)
  const atEnd = index === LAST

  return (
    <div className="deck">
      <header className="top">
        <button className="brand" type="button" onClick={() => go(0)}>
          Plain Bond
        </button>
        {finished ? (
          <nav className="chapters" aria-label="Chapters">
            {CHAPTERS.map((chapter) => (
              <button
                key={chapter.id}
                type="button"
                aria-current={!quiz && scene.chapter === chapter.id ? 'true' : undefined}
                onClick={() => go(SCENES.findIndex((item) => item.chapter === chapter.id))}
              >
                {chapter.label}
              </button>
            ))}
            <button type="button" className="nav-test" aria-current={quiz ? 'true' : undefined} onClick={openQuiz}>
              Test yourself
            </button>
          </nav>
        ) : null}
      </header>

      {quiz ? (
        <main className="scroll">
          <Quiz onLeave={() => go(LAST)} />
        </main>
      ) : (
        <>
          <main className="scroll">
            <div className={atEnd ? 'slide slide-play' : 'slide'}>
              <div className="copy" key={scene.id}>
                <h1>{scene.title}</h1>
                <div className="captions" aria-live="polite">
                  {/* The current line and the one before it: enough context, room left for the chart. */}
                  {scene.beats.map((line, i) =>
                    i <= beat && i >= beat - 1 ? (
                      <p key={i} className={i < beat ? 'cap past' : 'cap'}>
                        {line(ctx)}
                      </p>
                    ) : null,
                  )}
                </div>
              </div>
              {formula ? (
                <div className="formula" key={`f-${scene.id}`}>
                  {formula}
                </div>
              ) : null}
              <div className="visual">
                {scene.visual(ctx)}
                {corner ? (
                  <div className="corner" key={`c-${scene.id}`}>
                    {corner}
                  </div>
                ) : null}
              </div>
              {controls ? <div className="controls">{controls}</div> : null}
            </div>
          </main>

          <footer className="dock">
            <button type="button" className="dock-btn" onClick={back} disabled={index === 0 && beat === 0}>
              Back
            </button>
            <div className="progress" role="group" aria-label="Chapters">
              {CHAPTERS.map((chapter) => {
                const members = SCENES.map((item, i) => ({ item, i })).filter(({ item }) => item.chapter === chapter.id)
                const here = scene.chapter === chapter.id
                return (
                  <div key={chapter.id} className={here ? 'chapter here' : 'chapter'}>
                    <div className="dots">
                      {members.map(({ item, i }) => (
                        <button
                          key={item.id}
                          type="button"
                          className="dot"
                          aria-label={`${chapter.label}, scene ${i + 1}`}
                          aria-current={i === index ? 'true' : undefined}
                          disabled={i > reached}
                          onClick={() => go(i)}
                        />
                      ))}
                    </div>
                    <span className="chapter-name">{chapter.label}</span>
                  </div>
                )
              })}
            </div>
            <button type="button" className="dock-btn pill-fill" onClick={next}>
              {atEnd ? 'Start over' : 'Next'}
            </button>
          </footer>
        </>
      )}
    </div>
  )
}
