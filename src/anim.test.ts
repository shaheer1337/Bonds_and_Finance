import { describe, expect, it } from 'vitest'
import { springStep } from './anim.ts'

function run(omega: number, seconds: number, fps: number, target = 1) {
  let x = 0
  let v = 0
  const path: number[] = []
  for (let t = 0; t < seconds; t += 1 / fps) {
    ;[x, v] = springStep(x, v, target, omega, 1 / fps)
    path.push(x)
  }
  return path
}

describe('springStep', () => {
  it('starts slowly, never overshoots, and settles on the target', () => {
    const path = run(7, 2, 60)
    expect(path[0]).toBeLessThan(0.01)
    expect(Math.max(...path)).toBeLessThanOrEqual(1 + 1e-9)
    expect(path.at(-1)).toBeCloseTo(1, 3)
    for (let i = 1; i < path.length; i += 1) expect(path[i]).toBeGreaterThanOrEqual(path[i - 1] - 1e-12)
  })

  it('lands in the same place on slow and fast frame rates', () => {
    expect(run(7, 2, 4).at(-1)).toBeCloseTo(run(7, 2, 120).at(-1)!, 3)
  })
  it('follows a slider drag in one smooth glide, never jumping back', () => {
    let x = 5
    let v = 0
    const path: number[] = []
    for (let frame = 0; frame < 120; frame += 1) {
      const target = Math.min(11, 5 + frame * 0.3)
      ;[x, v] = springStep(x, v, target, 1.1 / 0.16, 1 / 60)
      path.push(x)
    }
    const steps = path.slice(1).map((value, i) => value - path[i])
    for (const step of steps) expect(step).toBeGreaterThanOrEqual(-1e-9)
    // No sudden lurches: the step size changes gradually from frame to frame.
    for (let i = 1; i < steps.length; i += 1) expect(Math.abs(steps[i] - steps[i - 1])).toBeLessThan(0.02)
    expect(path.at(-1)).toBeCloseTo(11, 2)
  })
})
