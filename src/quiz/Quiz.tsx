import { useState } from 'react'
import { CurveChart } from '../stage/CurveChart.tsx'
import { GuideBuilder } from './Guide.tsx'
import { grade, readNumber } from './grade.ts'
import { QUESTIONS } from './questions.tsx'
import type { Question } from './questions.tsx'

type Result = { response: number; correct: boolean }

/**
 * Test yourself: one question at a time. After checking, the reader sees
 * whether they were right and why, in words, math and a chart.
 */
export function Quiz({
  onLeave,
  questions: list = QUESTIONS,
  leaveLabel = 'Back to the playground',
}: {
  onLeave: () => void
  questions?: Question[]
  leaveLabel?: string
}) {
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<(Result | null)[]>(() => list.map(() => null))
  const [done, setDone] = useState(false)

  if (done) {
    const score = results.filter((result) => result?.correct).length
    return (
      <div className="quiz">
        <p className="kicker">Your score</p>
        <h1>
          {score} of {list.length}
        </h1>
        <ul className="score-list">
          {list.map((q, i) => (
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
              setResults(list.map(() => null))
              setIndex(0)
              setDone(false)
            }}
          >
            Try again
          </button>
          <button type="button" className="pill-fill" onClick={onLeave}>
            {leaveLabel}
          </button>
        </div>
      </div>
    )
  }

  const question = list[index]
  const last = index === list.length - 1
  return (
    <div className="quiz">
      <div className="quiz-head">
        <p className="kicker">
          Question {index + 1} of {list.length} · {question.topic}
        </p>
        <div className="quiz-bar" aria-hidden="true">
          {list.map((q, i) => (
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

export function QuestionCard({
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
  const [guiding, setGuiding] = useState(false)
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
          {question.prefix ? <span className="fill-unit">{question.prefix}</span> : null}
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
          {question.guide && !checked && !guiding ? (
            <button type="button" className="hint-btn" onClick={() => setGuiding(true)}>
              Build it step by step
            </button>
          ) : null}
        </div>
      ) : null}

      {question.guide && guiding && !checked ? (
        <GuideBuilder
          guide={question.guide}
          onFinish={(value) => {
            setTyped(String(Number(value.toFixed(2))))
            setProblem(null)
          }}
        />
      ) : null}

      {question.kind === 'place' && question.curve ? (
        <div className="place">
          <CurveChart
            terms={{ ...question.curve, yieldPct: picked ?? 0 }}
            hideDot={picked == null}
            hideLabel={!checked}
            showFace={question.targetPrice == null}
            target={question.targetPrice != null ? { price: question.targetPrice, cross: checked } : null}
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
          {question.guide && !result.correct ? (
            guiding ? (
              <GuideBuilder guide={question.guide} />
            ) : (
              <button type="button" className="hint-btn" onClick={() => setGuiding(true)}>
                Walk through it step by step
              </button>
            )
          ) : null}
        </div>
      )}
    </div>
  )
}
