/**
 * Marking for quiz answers, kept apart from the UI so it can be tested.
 *
 * choice: the answer is the index of the right option.
 * fill:   the answer is a number; typed answers within `tolerance` count.
 * place:  the answer is a yield in percent, picked on the curve.
 */
export type Kind = 'choice' | 'fill' | 'place'

export type Gradable = {
  kind: Kind
  answer: number
  /** Allowed distance from the answer, for fill and place. */
  tolerance?: number
}

export function grade(question: Gradable, response: number | null): boolean {
  if (response == null || !Number.isFinite(response)) return false
  if (question.kind === 'choice') return response === question.answer
  return Math.abs(response - question.answer) <= (question.tolerance ?? 0) + 1e-9
}

/** Reads a typed number, allowing a % sign, spaces and thousands commas. */
export function readNumber(text: string): number | null {
  const cleaned = text.replace(/[%\s,]/g, '')
  if (cleaned === '' || !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return null
  return Number(cleaned)
}
