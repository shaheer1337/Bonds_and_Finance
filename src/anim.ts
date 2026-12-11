import { useCallback, useEffect, useReducer, useRef, useState } from 'react'

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * One step of a critically damped spring: the value accelerates toward the
 * target and slows as it arrives, without overshooting. Its speed carries
 * over when the target moves, so a slider drag gives one smooth glide rather
 * than a jerk on every tick. Large steps are split up so slow frames stay
 * stable.
 */
export function springStep(x: number, v: number, target: number, omega: number, dt: number): [number, number] {
  const parts = Math.max(1, Math.ceil(dt / (1 / 240)))
  const h = dt / parts
  for (let i = 0; i < parts; i += 1) {
    const accel = omega * omega * (target - x) - 2 * omega * v
    v += accel * h
    x += v * h
  }
  return [x, v]
}

/**
 * Follows a set of target numbers on a spring: a slow start, a smooth glide
 * and a slow settle. Every chart draws from these values, so a slider drag, a
 * scene change or a new beat all glide instead of jumping. `tau` sets the
 * pace in seconds; smaller is quicker.
 */
export function useSmooth<T extends Record<string, number>>(target: T, tau = 0.16): T {
  const [, redraw] = useReducer((count: number) => count + 1, 0)
  const current = useRef<T>({ ...target })
  const speed = useRef<Record<string, number>>({})
  const goal = useRef<T>(target)
  const frame = useRef(0)
  goal.current = target
  const key = Object.keys(target)
    .map((name) => `${name}:${target[name]}`)
    .join('|')

  useEffect(() => {
    if (reducedMotion()) {
      current.current = { ...goal.current }
      speed.current = {}
      redraw()
      return
    }
    const omega = 1.1 / tau
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min(0.25, (now - last) / 1000)
      last = now
      const next = { ...current.current }
      let moving = false
      for (const name of Object.keys(goal.current) as (keyof T & string)[]) {
        const want = goal.current[name]
        const have = next[name] ?? want
        const [x, v] = springStep(have, speed.current[name] ?? 0, want, omega, dt)
        const scale = Math.max(1, Math.abs(want))
        if (Math.abs(want - x) < 1e-4 * scale && Math.abs(v) < 1e-3 * scale) {
          next[name] = want
          speed.current[name] = 0
        } else {
          next[name] = x as T[keyof T & string]
          speed.current[name] = v
          moving = true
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
