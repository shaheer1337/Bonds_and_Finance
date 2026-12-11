import type { BondInput, Frequency } from './math.ts'

export type WorkshopState = {
  face: 100 | 1000 | 10000
  couponPercent: number
  yieldPercent: number
  years: number
  frequency: Frequency
  shockBps: number
}

export const FACES = [100, 1000, 10000] as const

export const PRESETS = [
  { id: 'discount', label: 'Discount', couponPercent: 5, yieldPercent: 6, years: 10, frequency: 1 as Frequency },
  { id: 'par', label: 'Par', couponPercent: 5, yieldPercent: 5, years: 10, frequency: 1 as Frequency },
  { id: 'premium', label: 'Premium', couponPercent: 5, yieldPercent: 4, years: 10, frequency: 1 as Frequency },
  { id: 'zero', label: 'Zero', couponPercent: 0, yieldPercent: 5, years: 10, frequency: 1 as Frequency },
  { id: 'long', label: 'Long 30y', couponPercent: 5, yieldPercent: 6, years: 30, frequency: 1 as Frequency },
] as const

export const DEFAULT_STATE: WorkshopState = {
  face: 100,
  couponPercent: 0,
  yieldPercent: 5,
  years: 10,
  frequency: 1,
  shockBps: 0,
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, value))
}

export function roundTo(value: number, decimals: number): number {
  const scale = 10 ** decimals
  return Math.round(value * scale) / scale
}

export function shockLimits(yieldPercent: number): { min: number; max: number } {
  return {
    min: Math.max(-300, Math.round(-yieldPercent * 100)),
    max: Math.min(300, Math.round((12 - yieldPercent) * 100)),
  }
}

export function normalize(state: WorkshopState): WorkshopState {
  const couponPercent = clamp(roundTo(state.couponPercent, 2), 0, 12)
  const yieldPercent = clamp(roundTo(state.yieldPercent, 2), 0, 12)
  const years = Math.round(clamp(state.years, 1, 30))
  const frequency: Frequency = state.frequency === 2 ? 2 : 1
  const face = state.face === 1000 || state.face === 10000 ? state.face : 100
  const limits = shockLimits(yieldPercent)
  const shockBps = Math.round(clamp(state.shockBps, limits.min, limits.max))
  return { face, couponPercent, yieldPercent, years, frequency, shockBps }
}

export function toBond(state: WorkshopState): BondInput {
  const clean = normalize(state)
  return {
    face: clean.face,
    couponRate: clean.couponPercent / 100,
    yieldRate: clean.yieldPercent / 100,
    years: clean.years,
    frequency: clean.frequency,
  }
}

export function shockedYieldPercent(state: WorkshopState): number {
  const clean = normalize(state)
  return roundTo(clean.yieldPercent + clean.shockBps / 100, 2)
}

function numberOr(value: string | null, fallback: number): number {
  if (value == null || value.trim() === '') return fallback
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

export function readState(search: string): WorkshopState {
  const query = search.startsWith('?') ? search.slice(1) : search
  const params = new URLSearchParams(query)
  const faceRaw = Number(params.get('face'))
  const frequencyRaw = Number(params.get('freq'))
  return normalize({
    face: faceRaw === 1000 || faceRaw === 10000 ? faceRaw : 100,
    couponPercent: numberOr(params.get('coupon'), DEFAULT_STATE.couponPercent),
    yieldPercent: numberOr(params.get('yield'), DEFAULT_STATE.yieldPercent),
    years: numberOr(params.get('years'), DEFAULT_STATE.years),
    frequency: frequencyRaw === 2 ? 2 : 1,
    shockBps: numberOr(params.get('shock'), DEFAULT_STATE.shockBps),
  })
}

export function writeSearch(state: WorkshopState): string {
  const clean = normalize(state)
  const params = new URLSearchParams()
  params.set('face', String(clean.face))
  params.set('coupon', clean.couponPercent.toFixed(2))
  params.set('yield', clean.yieldPercent.toFixed(2))
  params.set('years', String(clean.years))
  params.set('freq', String(clean.frequency))
  params.set('shock', String(clean.shockBps))
  return params.toString()
}
