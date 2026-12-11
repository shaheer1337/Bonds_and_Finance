import { useCallback, useEffect, useReducer, useRef, useState } from 'react'

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Follows a set of target numbers, easing toward them frame by frame. Every
 * chart draws from these eased values, so a slider drag, a scene change or a
 * new beat all glide instead of jumping. `tau` is the time constant in seconds.
 */
export function useSmooth<T extends Record<string, number>>(target: T, tau = 0.16): T {
  const [, redraw] = useReducer((count: number) => count + 1, 0)
  const current = useRef<T>({ ...target })
  const goal = useRef<T>(target)
  const frame = useRef(0)
  goal.current = target
  const key = Object.keys(target)
    .map((name) => `${name}:${target[name]}`)
    .join('|')

  useEffect(() => {
    if (reducedMotion()) {
      current.current = { ...goal.current }
      redraw()
      return
    }
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min(0.5, (now - last) / 1000)
      last = now
      const pull = 1 - Math.exp(-dt / tau)
      const next = { ...current.current }
      let moving = false
      for (const name of Object.keys(goal.current) as (keyof T)[]) {
        const want = goal.current[name]
        const have = next[name] ?? want
        const gap = want - have
        if (Math.abs(gap) > 1e-4 * Math.max(1, Math.abs(want))) {
          next[name] = (have + gap * pull) as T[keyof T]
          moving = true
        } else {
          next[name] = want
        }
      }
      current.current = next
      redraw()
      if (moving) frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame.current)
  }, [key, tau])

  return current.current
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

/**
 * Plays a one-shot animation from 0 to 1 each time `runKey` changes to a new
 * non-null value. Returns the progress, 1 when idle, and a function that ends
 * the animation early, for when the reader takes over.
 */
export function usePlayback(runKey: string | null, seconds: number, delay = 0.4): [number, () => void] {
  const [progress, setProgress] = useState(runKey == null ? 1 : 0)
  const frame = useRef(0)
  useEffect(() => {
    if (runKey == null || reducedMotion()) {
      setProgress(1)
      return
    }
    setProgress(0)
    const start = performance.now() + delay * 1000
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / (seconds * 1000)))
      setProgress(easeInOut(t))
      if (t < 1) frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame.current)
  }, [runKey, seconds, delay])
  const stop = useCallback(() => {
    cancelAnimationFrame(frame.current)
    setProgress(1)
  }, [])
  return [progress, stop]
}
