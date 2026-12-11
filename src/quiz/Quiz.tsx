import { useState } from 'react'
import { CurveChart } from '../stage/CurveChart.tsx'
import { grade, readNumber } from './grade.ts'
import { QUESTIONS } from './questions.tsx'
import type { Question } from './questions.tsx'

type Result = { response: number; correct: boolean }

/**
 * Test yourself: one question at a time. After checking, the reader sees
 * whether they were right and why, in words, math and a chart.
 */
export function Quiz({ onLeave }: { onLeave: () => void }) {
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<(Result | null)[]>(() => QUESTIONS.map(() => null))
  const [done, setDone] = useState(false)

  if (done) {
    const score = results.filter((result) => result?.correct).length
    return (
      <div className="quiz">
        <p className="kicker">Your score</p>
        <h1>
          {score} of {QUESTIONS.length}
        </h1>
        <ul className="score-list">
          {QUESTIONS.map((q, i) => (
            <li key={q.id} className={results[i]?.correct ? 'good' : 'bad'}>
              <span className="score-mark" aria-hidden="true">
                {results[i]?.correct ? '✓' : '✗'}
              </span>
              <button
                type="button"
                className="link"
                onClick={() => {
                  setIndex(i)
                  setDone(false)
                }}
              >
                {q.prompt}
              </button>
            </li>
          ))}
        </ul>
        <div className="quiz-actions">
          <button
            type="button"
            onClick={() => {
              setResults(QUESTIONS.map(() => null))
              setIndex(0)
              setDone(false)
            }}
          >
            Try again
          </button>
          <button type="button" className="pill-fill" onClick={onLeave}>
            Back to the playground
          </button>
        </div>
      </div>
    )
  }

  const question = QUESTIONS[index]
  const last = index === QUESTIONS.length - 1
  return (
    <div className="quiz">
      <div className="quiz-head">
        <p className="kicker">
          Question {index + 1} of {QUESTIONS.length} · {question.topic}
        </p>
        <div className="quiz-bar" aria-hidden="true">
          {QUESTIONS.map((q, i) => (
            <span key={q.id} className={results[i] ? (results[i]?.correct ? 'good' : 'bad') : i === index ? 'here' : ''} />
          ))}
        </div>
      </div>
      <QuestionCard
        key={question.id}
        question={question}
        result={results[index]}
        onAnswer={(result) => setResults((current) => current.map((item, i) => (i === index ? result : item)))}
      />
      <div className="quiz-actions">
        <button type="button" onClick={() => setIndex(index - 1)} disabled={index === 0}>
          Previous
        </button>
        {results[index] ? (
          <button type="button" className="pill-fill" onClick={() => (last ? setDone(true) : setIndex(index + 1))}>
            {last ? 'See your score' : 'Next question'}
          </button>
        ) : null}
      </div>
    </div>
  )
}

function QuestionCard({
  question,
  result,
  onAnswer,
}: {
  question: Question
  result: Result | null
  onAnswer: (result: Result) => void
}) {
  const [picked, setPicked] = useState<number | null>(result?.response ?? null)
  const [typed, setTyped] = useState(result && question.kind === 'fill' ? String(result.response) : '')
  const [problem, setProblem] = useState<string | null>(null)
  const checked = result != null

  function check() {
    let response = picked
    if (question.kind === 'fill') {
      response = readNumber(typed)
      if (response == null) {
        setProblem(typed.trim() === '' ? 'Type an answer first.' : 'That is not a number. Use digits, like 95.24.')
        return
      }
    }
    if (response == null) {
      setProblem(question.kind === 'place' ? 'Click the curve to pick a yield first.' : 'Pick an answer first.')
      return
    }
    setProblem(null)
    onAnswer({ response, correct: grade(question, response) })
  }

  return (
    <div className="question">
      <h2 className="quiz-prompt">{question.prompt}</h2>

      {question.kind === 'choice' && question.options ? (
        <div className="options" role="radiogroup" aria-label="Answers">
          {question.options.map((option, i) => {
            const state = checked
              ? i === question.answer
                ? 'right'
                : i === picked
                  ? 'wrong'
                  : 'off'
              : i === picked
                ? 'picked'
                : ''
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={i === picked}
                className={`option ${state}`}
                disabled={checked}
                onClick={() => setPicked(i)}
              >
                {option}
              </button>
            )
          })}
        </div>
      ) : null}

      {question.kind === 'fill' ? (
        <div className="fill">
          <input
            className={problem ? 'fill-box invalid' : 'fill-box'}
            type="text"
            inputMode="decimal"
            aria-label="Your answer"
            aria-invalid={problem ? true : undefined}
            value={typed}
            disabled={checked}
            placeholder="Your answer"
            onChange={(event) => {
              setTyped(event.target.value)
              setProblem(null)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !checked) check()
            }}
          />
          {question.unit ? <span className="fill-unit">{question.unit}</span> : null}
        </div>
      ) : null}

      {question.kind === 'place' && question.curve ? (
        <div className="place">
          <CurveChart
            terms={{ ...question.curve, yieldPct: picked ?? 0 }}
            hideDot={picked == null}
            hideLabel={!checked}
            showFace
            onYield={checked ? undefined : (yieldPct) => setPicked(yieldPct)}
            marker={checked ? { yieldPct: question.answer, tone: 'good', label: `Answer: ${question.answerText}` } : null}
          />
          <p className="place-note">
            {picked == null ? 'Click or drag on the chart to pick a yield.' : `Your pick: ${picked.toFixed(1)}%`}
          </p>
        </div>
      ) : null}

      {problem ? (
        <p className="quiz-problem" role="alert">
          {problem}
        </p>
      ) : null}

      {!checked ? (
        <button type="button" className="pill-fill check" onClick={check}>
          Check
        </button>
      ) : (
        <div className={result.correct ? 'feedback good' : 'feedback bad'} role="status">
          <p className="verdict">{result.correct ? 'Correct.' : `Not quite. The answer is ${question.answerText}.`}</p>
          <p className="why">{question.explain}</p>
          {question.math ? <div className="why-math">{question.math}</div> : null}
          {question.visual ? <div className="why-visual">{question.visual}</div> : null}
        </div>
      )}
    </div>
  )
}
