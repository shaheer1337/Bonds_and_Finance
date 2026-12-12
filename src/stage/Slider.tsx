import { useId, useState } from 'react'
import type { CSSProperties } from 'react'

/**
 * A slider with a typable box. Typed values are checked before they are used:
 * anything that is not a number, is out of range, or is not a whole number of
 * years is refused with a short message, and the slider keeps its value.
 */
export function checkTyped(text: string, min: number, max: number, whole: boolean): { value: number } | { error: string } {
  const cleaned = text.replace(/[%$\s,]|years?$/gi, '')
  if (cleaned === '') return { error: 'Enter a number' }
  const value = Number(cleaned)
  if (!Number.isFinite(value)) return { error: 'Enter a number' }
  if (value < min || value > max) return { error: `Enter ${min} to ${max}` }
  if (whole && !Number.isInteger(value)) return { error: 'Whole years only' }
  return { value }
}

export function Slider({
  label,
  min,
  max,
  step,
  value,
  digits,
  suffix,
  tone,
  prefix,
  onChange,
}: {
  label: string
  min: number
  max: number
  step: number
  value: number
  digits: number
  suffix: string
  tone: 'yield' | 'maturity' | 'coupon' | 'price' | 'risk'
  /** Shown before the box, such as $. */
  prefix?: string
  onChange: (value: number) => void
}) {
  const id = useId()
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const filled = ((value - min) / (max - min || 1)) * 100

  function commit() {
    if (draft == null) return
    const result = checkTyped(draft, min, max, step >= 1)
    if ('error' in result) {
      setError(result.error)
      return
    }
    onChange(result.value)
    setDraft(null)
    setError(null)
  }

  return (
    <div className={`slider tone-${tone}`} style={{ '--filled': `${filled}%` } as CSSProperties}>
      <div className="slider-top">
        <label className="slider-name" htmlFor={`${id}-range`}>
          {label}
        </label>
        <span className="slider-value">
          {prefix ? <small className="slider-prefix">{prefix}</small> : null}
          <input
            className={error ? 'slider-box invalid' : 'slider-box'}
            type="text"
            inputMode="decimal"
            aria-label={`${label}, type a value`}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            value={draft ?? value.toFixed(digits)}
            onFocus={(event) => event.target.select()}
            onChange={(event) => {
              setDraft(event.target.value)
              setError(null)
            }}
            onBlur={() => {
              if (error) {
                setDraft(null)
                setError(null)
              } else commit()
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') commit()
              if (event.key === 'Escape') {
                setDraft(null)
                setError(null)
              }
            }}
          />
          <small>{suffix}</small>
        </span>
      </div>
      <input
        id={`${id}-range`}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => {
          setDraft(null)
          setError(null)
          onChange(event.target.valueAsNumber)
        }}
      />
      {error ? (
        <span className="slider-error" id={`${id}-error`} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  )
}

export function YieldSlider({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <Slider label="Yield" min={0} max={12} step={0.1} value={value} digits={1} suffix="%" tone="yield" onChange={onChange} />
}

export function MaturitySlider({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <Slider
      label="Maturity"
      min={1}
      max={30}
      step={1}
      value={value}
      digits={0}
      suffix={value === 1 ? 'year' : 'years'}
      tone="maturity"
      onChange={onChange}
    />
  )
}

export function CouponSlider({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <Slider label="Coupon" min={0} max={12} step={0.1} value={value} digits={1} suffix="%" tone="coupon" onChange={onChange} />
}

export function PriceSlider({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (value: number) => void }) {
  return <Slider label="Price you pay" min={min} max={max} step={0.5} value={value} digits={2} prefix="$" suffix="" tone="price" onChange={onChange} />
}

export function ShiftSlider({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <Slider label="Yield move" min={-3} max={3} step={0.1} value={value} digits={1} suffix="%" tone="yield" onChange={onChange} />
}

export function PassedSlider({ value, max, onChange }: { value: number; max: number; onChange: (value: number) => void }) {
  return <Slider label="Years passed" min={0} max={max} step={0.1} value={value} digits={1} suffix="years" tone="maturity" onChange={onChange} />
}
