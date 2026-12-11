import { useId, useMemo, useRef } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import type { BondInput, BondResult } from '../bond/math.ts'
import { priceAtYield, projectPrice } from '../bond/math.ts'
import { money } from '../format.ts'

type Pad = { l: number; r: number; t: number; b: number }

const WIDTH = 720
const HEIGHT = 390
const PAD: Pad = { l: 68, r: 20, t: 18, b: 46 }

function plotWidth() {
  return WIDTH - PAD.l - PAD.r
}

function plotHeight() {
  return HEIGHT - PAD.t - PAD.b
}

function xAt(value: number, min: number, max: number) {
  const span = max - min || 1
  return PAD.l + ((value - min) / span) * plotWidth()
}

function yAt(value: number, min: number, max: number) {
  const span = max - min || 1
  return PAD.t + (1 - (value - min) / span) * plotHeight()
}

function niceTicks(min: number, max: number): number[] {
  const span = max - min
  if (!(span > 0)) return [min]
  const raw = span / 4
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const residual = raw / magnitude
  const nice = residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 2.5 ? 2.5 : residual <= 5 ? 5 : 10
  const step = nice * magnitude
  const start = Math.ceil((min - step * 1e-6) / step) * step
  const ticks: number[] = []
  for (let index = 0; index < 8; index += 1) {
    const value = start + index * step
    if (value > max + step * 1e-6) break
    if (value >= min - step * 1e-6) ticks.push(Math.round(value * 1e8) / 1e8)
  }
  return ticks.length > 0 ? ticks : [min, max]
}

function yearTicks(years: number): number[] {
  const step = years <= 8 ? 1 : years <= 16 ? 2 : 5
  const ticks: number[] = []
  for (let year = 0; year <= years; year += step) ticks.push(year)
  if (ticks[ticks.length - 1] !== years) ticks.push(years)
  return ticks
}

function formatTick(value: number): string {
  const rounded = Math.round(value * 1000) / 1000
  if (Math.abs(rounded) >= 100 || Number.isInteger(rounded)) return money(rounded, 0)
  return money(rounded, 1)
}

function Axes({
  xTicks,
  yTicks,
  xMin,
  xMax,
  yMin,
  yMax,
  xLabel,
  formatX,
}: {
  xTicks: number[]
  yTicks: number[]
  xMin: number
  xMax: number
  yMin: number
  yMax: number
  xLabel: string
  formatX: (value: number) => string
}) {
  return (
    <>
      {yTicks.map((tick) => (
        <g key={`y-${tick}`}>
          <line className="grid" x1={PAD.l} x2={WIDTH - PAD.r} y1={yAt(tick, yMin, yMax)} y2={yAt(tick, yMin, yMax)} />
          <text x={PAD.l - 8} y={yAt(tick, yMin, yMax) + 4} textAnchor="end">
            {formatTick(tick)}
          </text>
        </g>
      ))}
      {xTicks.map((tick, index) => (
        <text
          key={`x-${tick}`}
          x={xAt(tick, xMin, xMax)}
          y={HEIGHT - 22}
          textAnchor={index === 0 ? 'start' : index === xTicks.length - 1 ? 'end' : 'middle'}
        >
          {formatX(tick)}
        </text>
      ))}
      <text className="axis-title" x={WIDTH / 2} y={HEIGHT - 4} textAnchor="middle">
        {xLabel}
      </text>
    </>
  )
}

function Legend({ items }: { items: { className: string; label: string }[] }) {
  return (
    <ul className="legend">
      {items.map((item) => (
        <li key={item.label}>
          <i className={item.className} />
          {item.label}
        </li>
      ))}
    </ul>
  )
}

function ChartFrame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="chart-scroll">
      <svg className="chart" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label}>
        {children}
      </svg>
    </div>
  )
}

export function FlowChart({
  result,
  years,
  mode,
  story = false,
}: {
  result: BondResult
  years: number
  mode: 'nominal' | 'present' | 'weight'
  story?: boolean
}) {
  const maxAmount = result.cashflows.reduce((max, row) => Math.max(max, row.amount), 0)
  const maxWeight = result.cashflows.reduce((max, row) => Math.max(max, row.weight), 0)
  const yMax = mode === 'weight' ? Math.max(maxWeight * 1.18, 0.05) : Math.max(maxAmount * 1.12, 1)
  const yMin = 0
  const yTicks = niceTicks(yMin, yMax).filter((tick) => tick >= -1e-9)
  const slot = plotWidth() / result.periods
  const barWidth = Math.min(26, slot * 0.62)
  const baseline = yAt(0, yMin, yMax)
  const hasCoupon = result.cashflows.some((row) => row.coupon > 1e-8)
  const label = story
    ? mode === 'present'
      ? `Cash flows over ${years} years. Outlines are the cash paid. Solid bars are what that cash is worth today.`
      : `Cash flows over ${years} years. The last bar repays 100.`
    : mode === 'weight'
      ? `Present-value weights across ${years} years. Macaulay duration is ${result.macaulayDuration.toFixed(2)} years.`
      : mode === 'present'
        ? 'Each payment reduced to its present value. The outline is the cash the issuer still pays.'
        : 'Coupon payments, with the face value added on the final date.'

  return (
    <figure className="figure">
      <ChartFrame label={label}>
        <Axes
          xTicks={yearTicks(years)}
          yTicks={yTicks}
          xMin={0}
          xMax={years}
          yMin={yMin}
          yMax={yMax}
          xLabel="Years from today"
          formatX={(value) => (value === 0 ? 'Now' : String(value))}
        />
        {result.cashflows.map((row) => {
          const center = xAt(row.timeYears, 0, years)
          const x = Math.min(Math.max(center - barWidth / 2, PAD.l), WIDTH - PAD.r - barWidth)
          if (mode === 'weight') {
            const principalWeight = (row.principal * row.discountFactor) / result.price
            const principalTop = yAt(principalWeight, yMin, yMax)
            const totalTop = yAt(row.weight, yMin, yMax)
            return (
              <g key={row.period}>
                <rect className="principal" x={x} y={principalTop} width={barWidth} height={baseline - principalTop} />
                <rect className="coupon" x={x} y={totalTop} width={barWidth} height={Math.max(0, principalTop - totalTop)} />
              </g>
            )
          }
          const principalValue = mode === 'present' ? row.principal * row.discountFactor : row.principal
          const couponValue = mode === 'present' ? row.coupon * row.discountFactor : row.coupon
          const principalTop = yAt(principalValue, yMin, yMax)
          const totalTop = yAt(principalValue + couponValue, yMin, yMax)
          return (
            <g key={row.period}>
              {mode === 'present' ? (
                <rect className="ghost" x={x} y={yAt(row.amount, yMin, yMax)} width={barWidth} height={baseline - yAt(row.amount, yMin, yMax)} />
              ) : null}
              <rect className="principal" x={x} y={principalTop} width={barWidth} height={Math.max(0, baseline - principalTop)} />
              <rect className="coupon" x={x} y={totalTop} width={barWidth} height={Math.max(0, principalTop - totalTop)} />
            </g>
          )
        })}
        {mode === 'weight' ? (
          <g>
            <line
              className="duration-mark"
              x1={xAt(result.macaulayDuration, 0, years)}
              x2={xAt(result.macaulayDuration, 0, years)}
              y1={PAD.t}
              y2={PAD.t + plotHeight()}
            />
            <text
              className="duration-label"
              x={xAt(result.macaulayDuration, 0, years) + (result.macaulayDuration > years * 0.72 ? -8 : 8)}
              y={PAD.t + 16}
              textAnchor={result.macaulayDuration > years * 0.72 ? 'end' : 'start'}
            >
              {result.macaulayDuration.toFixed(2)}y
            </text>
          </g>
        ) : null}
      </ChartFrame>
      <Legend
        items={
          story
            ? [
                ...(hasCoupon ? [{ className: 'swatch swatch-coupon', label: 'Coupon' }] : []),
                { className: 'swatch swatch-principal', label: '100 back' },
                ...(mode === 'present' ? [{ className: 'swatch swatch-ghost', label: 'Cash paid' }] : []),
              ]
            : mode === 'weight'
              ? [
                  { className: 'swatch swatch-coupon', label: 'Coupon weight' },
                  { className: 'swatch swatch-principal', label: 'Face weight' },
                  { className: 'swatch swatch-tangent', label: 'Macaulay duration' },
                ]
              : [
                  { className: 'swatch swatch-coupon', label: 'Coupon' },
                  { className: 'swatch swatch-principal', label: 'Face repaid' },
                  ...(mode === 'present' ? [{ className: 'swatch swatch-ghost', label: 'Undiscounted payment' }] : []),
                ]
        }
      />
    </figure>
  )
}

export function PromiseChart({ years, showWhen }: { years: number; showWhen: boolean }) {
  const start = 110
  const end = showWhen ? 168 + ((years - 1) / 29) * 440 : 560
  const y = 108
  const when = years === 1 ? '1 year' : `${years} years`
  return (
    <figure className="figure">
      <svg
        className="chart promise"
        viewBox="0 0 720 230"
        role="img"
        aria-label={showWhen ? `You pay today and receive 100 in ${when}.` : 'You pay today and receive 100 later.'}
      >
        <line className="promise-line" pathLength={1} x1={start} x2={end} y1={y} y2={y} />
        <circle className="promise-now" cx={start} cy={y} r={7} />
        <circle className="promise-later" cx={end} cy={y} r={34} />
        <text className="promise-amount" x={end} y={y} textAnchor="middle" dominantBaseline="central">
          100
        </text>
        <text className="promise-caption" x={start} y={y + 52} textAnchor="middle">
          Today
        </text>
        <text className="promise-caption promise-when" x={end} y={y + 58} textAnchor="middle">
          {showWhen ? when : 'Later'}
        </text>
      </svg>
    </figure>
  )
}

export function WorthChart({ price, face }: { price: number; face: number }) {
  const ratio = face > 0 ? Math.min(1, Math.max(0, price / face)) : 1
  const radius = 18 + ratio * 54
  const left = 230
  const right = 500
  const y = 132
  return (
    <figure className="figure">
      <svg
        className="chart worth"
        viewBox="0 0 720 280"
        role="img"
        aria-label={`You pay ${money(price, 2)} today and receive ${money(face, 0)} later.`}
      >
        <line className="promise-line worth-bridge" x1={left + radius + 16} x2={right - 100} y1={y} y2={y} />
        <text className="worth-price" data-testid="price" x={left} y={y - radius - 14} textAnchor="middle">
          {money(price, 2)}
        </text>
        <circle className="worth-now" cx={left} cy={y} r={radius} />
        <text className="promise-caption" x={left} y={y + radius + 28} textAnchor="middle">
          You pay
        </text>
        <circle className="promise-later" cx={right} cy={y} r={72} />
        <text className="promise-amount worth-face" x={right} y={y} textAnchor="middle" dominantBaseline="central">
          {money(face, 0)}
        </text>
        <text className="promise-caption" x={right} y={y + 108} textAnchor="middle">
          You receive
        </text>
      </svg>
    </figure>
  )
}

export function PriceYieldChart({
  bond,
  result,
  yieldPercent,
  shockBps,
  mode,
  onYieldPercent,
  compareYears,
  compareBond,
  compareLabel,
  quiet = false,
  xLabel = 'Yield to maturity',
  showFaceLine = true,
}: {
  bond: BondInput
  result: BondResult
  yieldPercent: number
  shockBps: number
  mode: 'curve' | 'duration'
  onYieldPercent: (yieldPercent: number) => void
  compareYears?: number
  compareBond?: BondInput
  compareLabel?: string
  quiet?: boolean
  xLabel?: string
  showFaceLine?: boolean
}) {
  const svgRef = useRef<SVGSVGElement>(null)
  const dragging = useRef(false)
  const clipId = useId().replace(/:/g, '')
  const curve = useMemo(() => {
    const points: { yieldPercent: number; price: number }[] = []
    for (let step = 0; step <= 120; step += 1) {
      const sample = (step / 120) * 12
      points.push({ yieldPercent: sample, price: priceAtYield(bond, sample / 100) })
    }
    return points
  }, [bond])

  const compareCurve = useMemo(() => {
    const other = compareBond ?? (compareYears == null ? null : { ...bond, years: compareYears })
    if (other == null) return null
    const points: { yieldPercent: number; price: number }[] = []
    for (let step = 0; step <= 120; step += 1) {
      const sample = (step / 120) * 12
      points.push({ yieldPercent: sample, price: priceAtYield(other, sample / 100) })
    }
    return points
  }, [bond, compareYears, compareBond])

  const shockedPercent = Math.min(12, Math.max(0, yieldPercent + shockBps / 100))
  const linearAt = (samplePercent: number) =>
    projectPrice(result.price, result.modifiedDuration, result.convexity, (samplePercent - yieldPercent) / 100).linear
  const estimatePrice = linearAt(shockedPercent)
  const actualShock = priceAtYield(bond, shockedPercent / 100)
  const curvePrices = curve.map((point) => point.price)
  const domainValues = [...curvePrices, result.price]
  if (showFaceLine) domainValues.push(bond.face)
  if (compareCurve) domainValues.push(...compareCurve.map((point) => point.price))
  if (mode === 'duration') {
    domainValues.push(actualShock)
    const curveMax = Math.max(...curvePrices)
    if (estimatePrice > 0 && estimatePrice <= curveMax * 1.25) domainValues.push(estimatePrice)
  }
  const dataMin = Math.min(...domainValues)
  const dataMax = Math.max(...domainValues)
  const slack = (dataMax - dataMin) * 0.08 || 1
  let yMin = dataMin - slack
  const yMax = dataMax + slack
  if (dataMin >= 0 && yMin < 0) yMin = 0

  const toLine = (points: { yieldPercent: number; price: number }[]) =>
    points
      .map((point, index) => {
        const command = index === 0 ? 'M' : 'L'
        return `${command} ${xAt(point.yieldPercent, 0, 12)} ${yAt(point.price, yMin, yMax)}`
      })
      .join(' ')
  const line = toLine(curve)
  const compareLine = compareCurve ? toLine(compareCurve) : null
  const ghostLabel = compareLabel ?? (compareYears != null ? `${compareYears}-year wait` : null)
  const showEstimate = mode === 'duration' && shockBps !== 0
  const dotX = xAt(yieldPercent, 0, 12)
  const dotY = yAt(result.price, yMin, yMax)
  const labelOnLeft = dotX > WIDTH - 150

  function percentFromEvent(event: ReactPointerEvent<SVGElement>) {
    const svg = svgRef.current
    if (!svg) return null
    const point = svg.createSVGPoint()
    point.x = event.clientX
    point.y = event.clientY
    const matrix = svg.getScreenCTM()
    if (!matrix) return null
    const local = point.matrixTransform(matrix.inverse())
    const ratio = (local.x - PAD.l) / plotWidth()
    if (ratio < -0.02 || ratio > 1.02) return null
    return Math.round(Math.min(12, Math.max(0, ratio * 12)) * 100) / 100
  }

  function onPlotPointerDown(event: ReactPointerEvent<SVGSVGElement>) {
    if (event.pointerType === 'touch') return
    const next = percentFromEvent(event)
    if (next == null) return
    dragging.current = true
    event.currentTarget.setPointerCapture(event.pointerId)
    onYieldPercent(next)
  }

  function onPlotPointerMove(event: ReactPointerEvent<SVGSVGElement>) {
    if (!dragging.current || event.pointerType === 'touch') return
    const next = percentFromEvent(event)
    if (next != null) onYieldPercent(next)
  }

  function onHandlePointerDown(event: ReactPointerEvent<SVGCircleElement>) {
    event.stopPropagation()
    dragging.current = true
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function onHandlePointerMove(event: ReactPointerEvent<SVGCircleElement>) {
    if (!dragging.current) return
    const next = percentFromEvent(event)
    if (next != null) onYieldPercent(next)
  }

  function stopDrag() {
    dragging.current = false
  }

  function onKeyDown(event: ReactKeyboardEvent<SVGSVGElement>) {
    const step = event.shiftKey ? 0.01 : 0.1
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault()
      onYieldPercent(Math.round(Math.max(0, yieldPercent - step) * 100) / 100)
    }
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault()
      onYieldPercent(Math.round(Math.min(12, yieldPercent + step) * 100) / 100)
    }
  }

  return (
    <figure className="figure">
      <div className="chart-scroll">
        <svg
          ref={svgRef}
          className="chart chart-interactive"
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="slider"
          tabIndex={0}
          aria-valuemin={0}
          aria-valuemax={12}
          aria-valuenow={Number(yieldPercent.toFixed(2))}
          aria-label={`Price-yield curve. Yield is ${yieldPercent.toFixed(2)} percent and price is ${money(result.price, 2)}. Drag across the chart or use the arrow keys.`}
          onPointerDown={onPlotPointerDown}
          onPointerMove={onPlotPointerMove}
          onPointerUp={stopDrag}
          onPointerCancel={stopDrag}
          onKeyDown={onKeyDown}
        >
          <defs>
            <clipPath id={clipId}>
              <rect x={PAD.l} y={PAD.t} width={plotWidth()} height={plotHeight()} />
            </clipPath>
          </defs>
          <Axes
            xTicks={[0, 3, 6, 9, 12]}
            yTicks={niceTicks(yMin, yMax)}
            xMin={0}
            xMax={12}
            yMin={yMin}
            yMax={yMax}
            xLabel={xLabel}
            formatX={(value) => `${value}%`}
          />
          <g clipPath={`url(#${clipId})`}>
            <path
              className="curve-fill"
              d={`${line} L ${xAt(12, 0, 12)} ${yAt(yMin, yMin, yMax)} L ${xAt(0, 0, 12)} ${yAt(yMin, yMin, yMax)} Z`}
            />
            {showFaceLine && bond.face >= yMin && bond.face <= yMax ? (
              <line className="par" x1={PAD.l} x2={WIDTH - PAD.r} y1={yAt(bond.face, yMin, yMax)} y2={yAt(bond.face, yMin, yMax)} />
            ) : null}
            {compareLine ? <path className="curve-compare" d={compareLine} /> : null}
            <path className="curve" d={line} />
            {mode === 'duration' ? (
              <line
                className="tangent"
                x1={xAt(0, 0, 12)}
                y1={yAt(linearAt(0), yMin, yMax)}
                x2={xAt(12, 0, 12)}
                y2={yAt(linearAt(12), yMin, yMax)}
              />
            ) : null}
            {showEstimate ? (
              <g>
                <line
                  className="shock-guide"
                  x1={xAt(shockedPercent, 0, 12)}
                  x2={xAt(shockedPercent, 0, 12)}
                  y1={PAD.t}
                  y2={PAD.t + plotHeight()}
                />
                <circle className="estimate-dot" cx={xAt(shockedPercent, 0, 12)} cy={yAt(estimatePrice, yMin, yMax)} r={5} />
                <circle className="shock-dot" cx={xAt(shockedPercent, 0, 12)} cy={yAt(actualShock, yMin, yMax)} r={4.5} />
              </g>
            ) : null}
          </g>
          <text
            className="dot-label"
            x={dotX + (labelOnLeft ? -14 : 14)}
            y={Math.max(PAD.t + 14, dotY - 16)}
            textAnchor={labelOnLeft ? 'end' : 'start'}
          >
            {money(result.price, 2)}
          </text>
          <circle
            className="handle-hit"
            cx={dotX}
            cy={dotY}
            r={18}
            style={{ touchAction: 'none' }}
            onPointerDown={onHandlePointerDown}
            onPointerMove={onHandlePointerMove}
            onPointerUp={stopDrag}
            onPointerCancel={stopDrag}
          />
          <circle className="handle" cx={dotX} cy={dotY} r={6.5} />
        </svg>
      </div>
      {quiet ? (
        ghostLabel ? (
          <Legend
            items={[
              { className: 'swatch swatch-ink', label: compareBond ? 'This bond' : 'This maturity' },
              { className: 'swatch swatch-compare', label: ghostLabel },
              ...(showFaceLine ? [{ className: 'swatch swatch-face', label: '100' }] : []),
            ]}
          />
        ) : null
      ) : (
        <>
          <Legend
            items={[
              { className: 'swatch swatch-ink', label: 'Price' },
              ...(showFaceLine ? [{ className: 'swatch swatch-face', label: 'Face value' }] : []),
              ...(mode === 'duration' ? [{ className: 'swatch swatch-tangent', label: 'Duration estimate' }] : []),
              ...(showEstimate ? [{ className: 'swatch swatch-principal', label: 'Price after the shock' }] : []),
            ]}
          />
          <p className="fine-print">Drag across the curve, or focus it and use the arrow keys. Hold Shift for a 0.01% step.</p>
        </>
      )}
    </figure>
  )
}
