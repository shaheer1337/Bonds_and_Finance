import { useCallback, useEffect, useState } from 'react'
import type { Terms } from './bond/curve.ts'
import { YIELD_MAX } from './bond/curve.ts'
import { deckById, deckFor, PLANNED } from './deep/index.ts'
import { Hub } from './Hub.tsx'
import { Maker } from './Maker.tsx'
import type { Design } from './bond/maker.ts'
import { addTo, loadSet, SAVED } from './progress.ts'
import { LinkPrompt } from './quiz/LinkPrompt.tsx'
import { linksFor } from './quiz/links.tsx'
import { QUESTIONS } from './quiz/questions.tsx'
import { Quiz } from './quiz/Quiz.tsx'
import { Smoothed } from './stage/Smoothed.tsx'
import { CHAPTERS, SCENES, START } from './story.tsx'
import type { ChapterId, Ctx, Scene } from './story.tsx'

/** The walkthrough is the deck called 'main'; deep dives have their own ids. */
const MAIN = 'main'
const scenesOf = (deck: string): Scene[] => (deck === MAIN ? SCENES : (deckById(deck)?.scenes ?? SCENES))
const MAIN_LAST = SCENES.length - 1

function clean(terms: Terms): Terms {
  const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(value) ? value : lo))
  return {
    yieldPct: Math.round(clamp(terms.yieldPct, 0, YIELD_MAX) * 10000) / 10000,
    years: Math.round(clamp(terms.years, 1, 30)),
    couponPct: Math.round(clamp(terms.couponPct, 0, YIELD_MAX) * 10) / 10,
  }
}

/**
 * Steps through a scene. Most scenes open on the question alone (step 0);
 * each Next then reveals one beat. Scenes with `ask: false` start on beat 0.
 */
const opensOnQuestion = (scene: Scene) => scene.ask !== false
const stepCount = (scene: Scene) => scene.beats.length + (opensOnQuestion(scene) ? 1 : 0)
const beatAt = (scene: Scene, step: number) => Math.max(0, opensOnQuestion(scene) ? step - 1 : step)
const questionOnly = (scene: Scene, step: number) => opensOnQuestion(scene) && step === 0

/** Terms a scene sets when it is opened at a given step. */
function arrive(terms: Terms, scene: Scene, step: number): Terms {
  const beat = beatAt(scene, step)
  let next = { ...terms, ...scene.enter?.(terms) }
  for (let b = 1; b <= beat; b += 1) next = { ...next, ...scene.onBeat?.[b]?.(next) }
  return clean(next)
}

/** Chapters with a deep dive, built or planned, open a chapter page; others jump straight in. */
const hasPage = (chapter: ChapterId) => deckFor(chapter) != null || PLANNED.some((item) => item.chapter === chapter)

type View = { kind: 'deck' } | { kind: 'hub'; chapter: ChapterId } | { kind: 'quiz'; deck: string | null } | { kind: 'maker'; seed: Design | null; from: View | null }

export default function App() {
  const [deck, setDeck] = useState(MAIN)
  const [index, setIndex] = useState(0)
  const [step, setStep] = useState(0)
  // The intro is remembered between visits, so coming back opens on the chapters, not slide one.
  const [introDone] = useState(() => loadSet(SAVED.intro).has(MAIN) || loadSet(SAVED.dives).size > 0)
  const [reached, setReached] = useState<Record<string, number>>({ [MAIN]: introDone ? MAIN_LAST : 0 })
  const [visit, setVisit] = useState(0)
  const [terms, setTerms] = useState<Terms>(() => arrive(START, SCENES[0], 0))
  const [aux, setAuxState] = useState(0)
  const [view, setView] = useState<View>(introDone ? { kind: 'hub', chapter: 'bond' } : { kind: 'deck' })
  /** The visit on which the scene's opening animation finished. */
  const [doneVisit, setDoneVisit] = useState(-1)
  /** Deep dives read to the end, kept between visits; they open the next level. */
  const [finishedDecks, setFinishedDecks] = useState(() => loadSet(SAVED.dives))
  const finishDeck = useCallback((id: string) => setFinishedDecks((current) => addTo(SAVED.dives, current, id)), [])
  /** Answered questions that join two dives; they are not offered again. */
  const [answered, setAnswered] = useState(() => loadSet(SAVED.links))
  const answerLink = useCallback((id: string) => setAnswered((current) => addTo(SAVED.links, current, id)), [])

  const scenes = scenesOf(deck)
  const last = scenes.length - 1
  const scene = scenes[Math.min(index, last)]
  const inDeep = deck !== MAIN
  const deepDeck = inDeep ? deckById(deck) : null
  const finished = (reached[MAIN] ?? 0) >= MAIN_LAST
  const beat = beatAt(scene, step)
  const veiled = questionOnly(scene, step)

  const go = useCallback((nextDeck: string, nextIndex: number, nextStep = 0) => {
    const list = scenesOf(nextDeck)
    const at = Math.min(list.length - 1, Math.max(0, nextIndex))
    setView({ kind: 'deck' })
    setDeck(nextDeck)
    setIndex(at)
    setStep(nextStep)
    setReached((current) => ({ ...current, [nextDeck]: Math.max(current[nextDeck] ?? 0, at) }))
    setVisit((count) => count + 1)
    setTerms((current) => arrive(current, list[at], nextStep))
    const start = list[at].aux
    if (start != null) setAuxState(start)
    // Reaching the last slide is what counts, however you leave it: Finish, the quiz, the bond maker or the menu.
    if (at === list.length - 1) {
      if (nextDeck === MAIN) addTo(SAVED.intro, new Set(), MAIN)
      else finishDeck(nextDeck)
    }
  }, [finishDeck])

  const openHub = useCallback((chapter: ChapterId) => setView({ kind: 'hub', chapter }), [])

  const next = useCallback(() => {
    if (step < stepCount(scene) - 1) {
      const nextStep = step + 1
      setStep(nextStep)
      const patch = scene.onBeat?.[beatAt(scene, nextStep)]
      if (patch && beatAt(scene, nextStep) !== beatAt(scene, step)) {
        setTerms((current) => clean({ ...current, ...patch(current) }))
      }
    } else if (index < last) {
      go(deck, index + 1)
    } else if (deepDeck) {
      finishDeck(deepDeck.id)
      openHub(deepDeck.chapter)
    } else {
      openHub('bond')
    }
  }, [step, go, index, last, scene, deck, deepDeck, openHub, finishDeck])

  const back = useCallback(() => {
    if (step > 0) setStep(step - 1)
    else if (index > 0) go(deck, index - 1, stepCount(scenes[index - 1]) - 1)
    else if (deepDeck) openHub(deepDeck.chapter)
  }, [step, go, index, deck, scenes, deepDeck, openHub])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (view.kind !== 'deck') return
      const el = event.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.getAttribute?.('role') === 'slider')) return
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
  }, [back, next, view.kind])

  const set = useCallback((patch: Partial<Terms>) => setTerms((current) => clean({ ...current, ...patch })), [])
  const setAux = useCallback((value: number) => setAuxState(Math.round(value * 100) / 100), [])
  const openQuiz = useCallback((quizDeck?: string) => setView({ kind: 'quiz', deck: quizDeck ?? null }), [])
  const markDone = useCallback(() => setDoneVisit(visit), [visit])
  // Opening the bond maker from a lab remembers the lab, so "Back" returns to it.
  const [makerRun, setMakerRun] = useState(0)
  const openMaker = useCallback((seed: Design | null) => {
    setMakerRun((count) => count + 1)
    setView((current) => ({ kind: 'maker', seed, from: current.kind === 'maker' ? current.from : current }))
  }, [])
  const ctx: Ctx = { beat, terms, set, visit, openQuiz, shown: !veiled, done: doneVisit === visit, markDone, aux, setAux, openMaker }
  // Eased like the corner, so its numbers glide and settle instead of jumping with each slider tick.
  const formula = scene.formula?.(ctx) != null ? <Smoothed terms={terms}>{(eased) => scene.formula?.({ ...ctx, terms: eased })}</Smoothed> : null
  const controls = scene.controls?.(ctx)
  // Mounted fresh when it appears, so its numbers start where the chart is.
  const corner = scene.corner?.(ctx) != null ? <Smoothed terms={terms}>{(eased) => scene.corner?.({ ...ctx, terms: eased })}</Smoothed> : null
  const veil = veiled ? ' veiled' : ''
  const atEnd = index === last
  // Offered on a dive's slide once all of it is on screen, so it never cuts in on an explanation.
  const links = deepDeck && !veiled && step === stepCount(scene) - 1 ? linksFor(deck, scene.id, finishedDecks, answered) : []

  // While the intro runs again, Intro is the one lit, not the chapter it is passing through.
  const currentChapter = view.kind === 'hub' ? view.chapter : view.kind === 'deck' && (inDeep || scene.chapter === 'play') ? scene.chapter : null
  const quizDeck = view.kind === 'quiz' ? view.deck : null
  const quizList = quizDeck ? QUESTIONS.filter((q) => q.deck === quizDeck) : QUESTIONS.filter((q) => !q.deck)

  return (
    <div className="deck">
      <header className="top">
        <button className="brand" type="button" onClick={() => (finished ? openHub('bond') : go(MAIN, 0))}>
          Plain Bond
        </button>
        {finished ? (
          <nav className="chapters" aria-label="Chapters">
            <button
              type="button"
              className="nav-intro"
              aria-current={view.kind === 'deck' && !inDeep && scene.chapter !== 'play' ? 'true' : undefined}
              onClick={() => go(MAIN, 0)}
            >
              Intro
            </button>
            {CHAPTERS.map((chapter) => (
              <button
                key={chapter.id}
                type="button"
                aria-current={currentChapter === chapter.id ? 'true' : undefined}
                onClick={() =>
                  hasPage(chapter.id) ? openHub(chapter.id) : go(MAIN, SCENES.findIndex((item) => item.chapter === chapter.id))
                }
              >
                {chapter.label}
              </button>
            ))}
            <button
              type="button"
              className="nav-test"
              aria-current={view.kind === 'quiz' && quizDeck == null ? 'true' : undefined}
              onClick={() => openQuiz()}
            >
              Test yourself
            </button>
          </nav>
        ) : null}
        {/* The sandbox is open from the start: it is for trying things, not a reward. */}
        <button
          type="button"
          className="nav-maker"
          aria-current={view.kind === 'maker' ? 'true' : undefined}
          onClick={() => (view.kind === 'maker' ? setView(view.from ?? { kind: 'deck' }) : openMaker(null))}
        >
          {view.kind === 'maker' ? (view.from?.kind === 'hub' ? 'Back to the chapter' : 'Back to the slides') : 'Bond maker'}
        </button>
      </header>

      {view.kind === 'maker' ? (
        <main className="scroll">
          <Maker key={makerRun} seed={view.seed} />
        </main>
      ) : view.kind === 'quiz' ? (
        <main className="scroll">
          <Quiz
            key={quizDeck ?? 'all'}
            questions={quizList}
            leaveLabel={quizDeck ? 'Back to the chapter' : 'Back to the playground'}
            onLeave={() => {
              const from = quizDeck ? deckById(quizDeck) : null
              if (from) openHub(from.chapter)
              else go(MAIN, MAIN_LAST)
            }}
          />
        </main>
      ) : view.kind === 'hub' ? (
        <main className="scroll">
          <Hub
            chapter={view.chapter}
            finished={finishedDecks}
            onReplay={() => go(MAIN, SCENES.findIndex((item) => item.chapter === view.chapter))}
            onOpen={(id) => go(id, 0)}
            onQuiz={(id) => openQuiz(id)}
            onChapter={openHub}
          />
        </main>
      ) : (
        <>
          <main className="scroll">
            <div className={scene.ask === false ? 'slide slide-play' : 'slide'}>
              <div className="copy" key={`${deck}-${scene.id}`}>
                {deepDeck ? <p className="kicker deep-kicker">Deep dive · {CHAPTERS.find((c) => c.id === deepDeck.chapter)?.label}</p> : null}
                <h1>{scene.title}</h1>
                <div className="captions" aria-live="polite">
                  {/* The current line and the one before it: enough context, room left for the chart. */}
                  {scene.beats.map((line, i) =>
                    !veiled && i <= beat && i >= beat - 1 ? (
                      <p key={i} className={i < beat ? 'cap past' : 'cap'}>
                        {/* Numbers in the text glide and settle like the corner, rather than flicker. */}
                        <Smoothed terms={terms}>{(eased) => line({ ...ctx, terms: eased })}</Smoothed>
                      </p>
                    ) : null,
                  )}
                </div>
              </div>
              {formula ? (
                <div className={`formula${veil}`} key={`f-${deck}-${scene.id}`}>
                  {formula}
                </div>
              ) : null}
              <div className={`visual${veil}`}>
                {scene.visual(ctx)}
                {corner ? (
                  <div className="corner" key={`c-${deck}-${scene.id}`}>
                    {corner}
                  </div>
                ) : null}
              </div>
              {controls ? <div className={`controls${veil}`}>{controls}</div> : null}
            </div>
            {deepDeck && !veiled && step === stepCount(scene) - 1 ? (
              <LinkPrompt key={`${deck}-${scene.id}-${visit}`} links={links} onAnswered={answerLink} />
            ) : null}
          </main>

          <footer className="dock">
            <button type="button" className="dock-btn" onClick={back} disabled={!inDeep && index === 0 && step === 0}>
              Back
            </button>
            <div className="progress" role="group" aria-label={inDeep ? 'Deep dive slides' : 'Chapters'}>
              {inDeep && deepDeck ? (
                <div className="chapter here">
                  <div className="dots">
                    {scenes.map((item, i) => (
                      <button
                        key={item.id}
                        type="button"
                        className="dot"
                        aria-label={`Deep dive, slide ${i + 1}`}
                        aria-current={i === index ? 'true' : undefined}
                        disabled={i > (reached[deck] ?? 0)}
                        onClick={() => go(deck, i)}
                      />
                    ))}
                  </div>
                  <span className="chapter-name">{CHAPTERS.find((c) => c.id === deepDeck.chapter)?.label} · deep dive</span>
                </div>
              ) : (
                CHAPTERS.map((chapter) => {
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
                            disabled={i > (reached[MAIN] ?? 0)}
                            onClick={() => go(MAIN, i)}
                          />
                        ))}
                      </div>
                      <span className="chapter-name">{chapter.label}</span>
                    </div>
                  )
                })
              )}
            </div>
            <button type="button" className="dock-btn pill-fill" onClick={next}>
              {atEnd ? (inDeep ? 'Finish' : 'Go deeper') : 'Next'}
            </button>
          </footer>
        </>
      )}
    </div>
  )
}
