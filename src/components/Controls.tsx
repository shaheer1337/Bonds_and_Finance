import type { CSSProperties, ReactNode } from 'react'
import type { BondResult } from '../bond/math.ts'
import { FACES, PRESETS } from '../bond/model.ts'
import type { WorkshopState } from '../bond/model.ts'
import { money, points } from '../format.ts'

function Field({
  id,
  label,
  hint,
  min,
  max,
  step,
  value,
  digits,
  suffix,
  accent,
  onChange,
}: {
  id: string
  label: string
  hint: string
  min: number
  max: number
  step: number
  value: number
  digits: number
  suffix: string
  accent?: boolean
  onChange: (value: number) => void
}) {
  const span = max - min || 1
  const filled = ((value - min) / span) * 100
  const set = (next: number) => {
    if (!Number.isFinite(next)) return
    onChange(next)
  }

  return (
    <div className={`field ${accent ? 'field-accent' : ''}`}>
      <div className="field-top">
        <label htmlFor={id}>{label}</label>
        <span className="field-value">
          <input
            aria-label={label}
            type="number"
            min={min}
            max={max}
            step={step}
            value={Number(value.toFixed(digits))}
            onChange={(event) => set(event.target.valueAsNumber)}
          />
          <span>{suffix}</span>
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{
          background: `linear-gradient(90deg, var(--track) ${filled}%, var(--line) ${filled}%)`,
        }}
        onChange={(event) => set(event.target.valueAsNumber)}
      />
      <p className="hint">{hint}</p>
    </div>
  )
}

export function Controls({
  state,
  result,
  onChange,
}: {
  state: WorkshopState
  result: BondResult
  onChange: (patch: Partial<WorkshopState>) => void
}) {
  const yieldHint =
    state.frequency === 1
      ? 'The yield to maturity, compounded once a year. It discounts the cashflows. It does not change them.'
      : `The yield to maturity as a yearly rate. Each half-year is discounted at ${points(state.yieldPercent / 2)}.`

  return (
    <form className="controls" onSubmit={(event) => event.preventDefault()}>
      <div className="controls-head">
        <h2>The bond</h2>
        <p>One fixed coupon, redeemed at face.</p>
      </div>

      <dl className="readout">
        <div>
          <dt>Price</dt>
          <dd>{money(result.price, 2)}</dd>
        </div>
        <div>
          <dt>Modified duration</dt>
          <dd data-testid="modified-duration">{result.modifiedDuration.toFixed(2)}</dd>
        </div>
        <div>
          <dt>Yield</dt>
          <dd>{points(state.yieldPercent)}</dd>
        </div>
        <div>
          <dt>Macaulay duration</dt>
          <dd data-testid="macaulay">{result.macaulayDuration.toFixed(2)}</dd>
        </div>
      </dl>

      <div className="presets" role="group" aria-label="Example bonds">
        {PRESETS.map((preset) => {
          const pressed =
            state.couponPercent === preset.couponPercent &&
            state.yieldPercent === preset.yieldPercent &&
            state.years === preset.years &&
            state.frequency === preset.frequency
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={pressed}
              onClick={() =>
                onChange({
                  couponPercent: preset.couponPercent,
                  yieldPercent: preset.yieldPercent,
                  years: preset.years,
                  frequency: preset.frequency,
                })
              }
            >
              {preset.label}
            </button>
          )
        })}
      </div>

      <div className="segment-block">
        <span id="face-label">Face value</span>
        <div className="segment" role="group" aria-labelledby="face-label">
          {FACES.map((face) => (
            <button
              key={face}
              type="button"
              aria-pressed={state.face === face}
              onClick={() => onChange({ face })}
            >
              {money(face, 0)}
            </button>
          ))}
        </div>
      </div>

      <div className="segment-block">
        <span id="freq-label">Coupon dates</span>
        <div className="segment" role="group" aria-labelledby="freq-label">
          <button
            type="button"
            aria-pressed={state.frequency === 1}
            onClick={() => onChange({ frequency: 1 })}
          >
            Annual
          </button>
          <button
            type="button"
            aria-pressed={state.frequency === 2}
            onClick={() => onChange({ frequency: 2 })}
          >
            Semiannual
          </button>
        </div>
      </div>

      <Field
        id="coupon"
        label="Coupon rate"
        hint={`The contract rate. Each date pays ${money(result.couponPerPeriod, 2)}.`}
        min={0}
        max={12}
        step={0.1}
        value={state.couponPercent}
        digits={2}
        suffix="%"
        onChange={(couponPercent) => onChange({ couponPercent })}
      />
      <Field
        id="yield"
        label="Yield"
        hint={yieldHint}
        min={0}
        max={12}
        step={0.1}
        value={state.yieldPercent}
        digits={2}
        suffix="%"
        accent
        onChange={(yieldPercent) => onChange({ yieldPercent })}
      />
      <Field
        id="maturity"
        label="Maturity"
        hint="When the face value is paid back."
        min={1}
        max={30}
        step={1}
        value={state.years}
        digits={0}
        suffix={state.years === 1 ? 'year' : 'years'}
        onChange={(years) => onChange({ years })}
      />

    </form>
  )
}

export function SceneSlider({
  id,
  label,
  min,
  max,
  step,
  value,
  digits,
  suffix,
  accent,
  onChange,
}: {
  id: string
  label: string
  min: number
  max: number
  step: number
  value: number
  digits: number
  suffix: string
  accent: string
  onChange: (value: number) => void
}) {
  const span = max - min || 1
  const filled = ((value - min) / span) * 100
  const shown = value.toFixed(digits)
  return (
    <div className="scene-slider" style={{ '--accent': accent } as CSSProperties}>
      <div className="scene-slider-top">
        <label htmlFor={id}>{label}</label>
        <span className="scene-readout">
          <input
            id={id}
            aria-label={label}
            type="number"
            min={min}
            max={max}
            step={step}
            value={shown}
            onChange={(event) => {
              if (!Number.isFinite(event.target.valueAsNumber)) return
              onChange(event.target.valueAsNumber)
            }}
          />
          <span>{suffix}</span>
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={`${label} slider`}
        style={{ background: `linear-gradient(90deg, var(--accent) ${filled}%, #3a3a3a ${filled}%)` }}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
    </div>
  )
}

export function ShockControl({
  value,
  min,
  max,
  onChange,
}: {
  value: number
  min: number
  max: number
  onChange: (shockBps: number) => void
}) {
  const span = max - min || 1
  const filled = ((value - min) / span) * 100
  return (
    <div className="field field-accent shock-field">
      <div className="field-top">
        <label htmlFor="shock">Yield shock</label>
        <span className="field-value">
          <input
            aria-label="Yield shock in basis points"
            type="number"
            min={min}
            max={max}
            step={1}
            value={value}
            onChange={(event) => {
              if (!Number.isFinite(event.target.valueAsNumber)) return
              onChange(event.target.valueAsNumber)
            }}
          />
          <span>bp</span>
        </span>
      </div>
      <input
        id="shock"
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        style={{
          background: `linear-gradient(90deg, var(--track) ${filled}%, var(--line) ${filled}%)`,
        }}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
      <p className="hint">
        A what-if on the yield. One basis point is 0.01 percentage points. The price on the curve stays put until you
        move the yield itself.
      </p>
    </div>
  )
}

export function MathBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="math">
      <h3>{title}</h3>
      {children}
    </section>
  )
}
