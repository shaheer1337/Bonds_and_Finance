import { useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { usd } from '../format.ts'
import { grade, readNumber } from './grade.ts'

/**
 * A guided build-up for number questions: a cash-flow chart with blank
 * values. Each step asks one small question above one payment. The method is
 * kept behind a Hint button; a second wrong answer shows the working.
 * At the end, the final value is the answer to the question.
 */
export type GuideCell = {
  /** Column: 0 is today, 1 is year 1, and so on. */
  col: number
  row: number
  value: number
  /** Shown from the start, not asked. */
  given?: boolean
  /** The small question asked above this cell. */
  prompt?: ReactNode
  /** The method, shown only when the reader asks for a hint. */
  hint?: ReactNode
  /** The working, shown if the reader needs the answer. */
  how?: ReactNode
  /** The operation that leads here, such as "÷ 1.10". */
  via?: string
  tolerance?: number
}

export type Guide = {
  years: number
  /** Names of the rows, such as "Cash paid" and "Worth today". */
  rows: string[]
  cells: GuideCell[]
}

const TOP = 110

export function GuideBuilder({ guide, onFinish }: { guide: Guide; onFinish?: (value: number) => void }) {
  const steps = guide.cells.filter((cell) => !cell.given)
  const [at, setAt] = useState(0)
  const [typed, setTyped] = useState('')
  const [tries, setTries] = useState(0)
  const [note, setNote] = useState<ReactNode>(null)
  const [revealed, setRevealed] = useState(false)
  const [hinted, setHinted] = useState(false)
  const active = steps[at]
  const finished = at >= steps.length

  function check() {
    if (!active) return
    const value = readNumber(typed)
    if (value == null) {
      setNote('Type a number, like 90.91.')
      return
    }
    if (grade({ kind: 'fill', answer: active.value, tolerance: active.tolerance ?? 0.05 }, value)) {
      advance()
      return
    }
    if (tries === 0) {
      setTries(1)
      setNote(active.hint && !hinted ? 'Not quite. Try again, or ask for a hint.' : 'Not quite. Try once more.')
    } else {
      setRevealed(true)
      setNote(active.how ?? `It is ${usd(active.value, 2)}.`)
    }
  }

  function advance() {
    setAt(at + 1)
    setTyped('')
    setTries(0)
    setNote(null)
    setRevealed(false)
    setHinted(false)
  }

  const done = (cell: GuideCell) => cell.given || steps.indexOf(cell) < at
  const cols = guide.years + 1

  return (
    <div className="guide" style={{ '--cols': cols } as CSSProperties}>
      {guide.rows.map((name, row) => (
        <div key={name} className="guide-row">
          <span className="guide-row-name">{name}</span>
          {Array.from({ length: cols }, (_, col) => {
            const cell = guide.cells.find((item) => item.col === col && item.row === row)
            if (!cell) return <span key={col} className="guide-cell empty" />
            const isActive = cell === active
            const shown = done(cell)
            return (
              <span key={col} className={`guide-cell${isActive ? ' active' : ''}${shown ? ' done' : ''}`}>
                {cell.via && shown && !cell.given ? <span className="guide-via">{cell.via}</span> : null}
                <span className="guide-value">{shown ? usd(cell.value, 2) : '?'}</span>
                <span className="guide-bar-area">
                  <span
                    className={`guide-bar${row === guide.rows.length - 1 && guide.rows.length > 1 ? ' worth' : ''}`}
                    style={{ height: `${shown ? (Math.min(cell.value, TOP) / TOP) * 100 : 45}%` }}
                  />
                </span>
              </span>
            )
          })}
        </div>
      ))}
      <div className="guide-row guide-axis">
        <span className="guide-row-name" />
        {Array.from({ length: cols }, (_, col) => (
          <span key={col} className="guide-cell axis">
            {col === 0 ? 'Today' : `Year ${col}`}
          </span>
        ))}
      </div>

      {!finished && active ? (
        <div className="guide-ask" key={at}>
          <p className="guide-prompt">
            <span className="guide-step">
              Step {at + 1} of {steps.length}
            </span>
            {active.prompt}
          </p>
          <div className="guide-answer">
            <span className="fill-unit">$</span>
            <input
              className={tries > 0 && !revealed ? 'fill-box small invalid' : 'fill-box small'}
              type="text"
              inputMode="decimal"
              aria-label={`Step ${at + 1} answer`}
              value={revealed ? String(active.value) : typed}
              disabled={revealed}
              onChange={(event) => {
                setTyped(event.target.value)
                setNote(null)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') (revealed ? advance : check)()
              }}
              autoFocus
            />
            {revealed ? (
              <button type="button" className="pill-fill" onClick={advance}>
                Continue
              </button>
            ) : (
              <>
                <button type="button" onClick={check}>
                  Check step
                </button>
                {active.hint && !hinted ? (
                  <button type="button" className="hint-btn" onClick={() => setHinted(true)}>
                    Hint
                  </button>
                ) : null}
              </>
            )}
          </div>
          {hinted && !revealed ? <p className="guide-hint">Hint: {active.hint}</p> : null}
          {note ? (
            <p className={revealed ? 'guide-note how' : 'guide-note'} role="status">
              {note}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="guide-ask finished">
          <p className="guide-prompt">Built it. The answer is {usd(steps[steps.length - 1].value, 2)}.</p>
          {onFinish ? (
            <button type="button" className="pill-fill" onClick={() => onFinish(steps[steps.length - 1].value)}>
              Use this answer
            </button>
          ) : null}
        </div>
      )}
    </div>
  )
}
