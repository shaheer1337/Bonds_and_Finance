import { describe, expect, it } from 'vitest'
import { grade, readNumber } from './grade.ts'
import { QUESTIONS } from './questions.tsx'
import { checkTyped } from '../stage/Slider.tsx'

describe('grade', () => {
  it('marks multiple choice by index', () => {
    expect(grade({ kind: 'choice', answer: 2 }, 2)).toBe(true)
    expect(grade({ kind: 'choice', answer: 2 }, 1)).toBe(false)
    expect(grade({ kind: 'choice', answer: 2 }, null)).toBe(false)
  })

  it('accepts typed numbers within the tolerance', () => {
    const q = { kind: 'fill' as const, answer: 95.24, tolerance: 0.05 }
    expect(grade(q, 95.2)).toBe(true)
    expect(grade(q, 95.29)).toBe(true)
    expect(grade(q, 95.3)).toBe(false)
  })
})

describe('readNumber', () => {
  it('reads plain, percent and comma numbers', () => {
    expect(readNumber('95.24')).toBe(95.24)
    expect(readNumber(' 7.2 % ')).toBe(7.2)
    expect(readNumber('1,000')).toBe(1000)
    expect(readNumber('.5')).toBe(0.5)
  })

  it('refuses text that is not a number', () => {
    expect(readNumber('')).toBeNull()
    expect(readNumber('abc')).toBeNull()
    expect(readNumber('9.5.1')).toBeNull()
  })
})

describe('questions', () => {
  it('have answers their own grading accepts', () => {
    for (const q of QUESTIONS) {
      expect(grade(q, q.answer), q.id).toBe(true)
      if (q.kind === 'choice') expect(q.options?.[q.answer], q.id).toBeTruthy()
    }
  })

  it('build up, step by step, to their own answer', () => {
    for (const q of QUESTIONS) {
      if (!q.guide) continue
      const steps = q.guide.cells.filter((cell) => !cell.given)
      expect(steps.at(-1)?.value, q.id).toBeCloseTo(q.answer, 2)
      for (const cell of q.guide.cells) {
        expect(cell.col, q.id).toBeLessThanOrEqual(q.guide.years)
        expect(cell.row, q.id).toBeLessThan(q.guide.rows.length)
      }
    }
  })

  it('have unique ids', () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length)
  })
})

describe('typed slider values', () => {
  it('accepts values in range', () => {
    expect(checkTyped('7.5', 0, 12, false)).toEqual({ value: 7.5 })
    expect(checkTyped('7.5%', 0, 12, false)).toEqual({ value: 7.5 })
    expect(checkTyped('20 years', 1, 30, true)).toEqual({ value: 20 })
  })

  it('refuses bad values with a reason', () => {
    expect(checkTyped('abc', 0, 12, false)).toEqual({ error: 'Enter a number' })
    expect(checkTyped('15', 0, 12, false)).toEqual({ error: 'Enter 0 to 12' })
    expect(checkTyped('2.5', 1, 30, true)).toEqual({ error: 'Whole years only' })
    expect(checkTyped('', 0, 12, false)).toEqual({ error: 'Enter a number' })
  })
})
