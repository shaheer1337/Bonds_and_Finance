import { useEffect, useId, useRef } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { usePlayback, useSmooth } from '../anim.ts'
import { FACE, YIELD_MAX, convexity, price, slope, solveYield } from '../bond/curve.ts'
import type { Terms } from '../bond/curve.ts'
import { usd } from '../format.ts'

/**
 * The price-yield curve. The curve, the dot and the axis range are all drawn
 * from the same eased values, so they move as one: changing maturity or coupon
 * morphs the curve while the axis follows it exactly.
 */
export type Ghost = { terms: Terms; label: string; dot?: boolean }
export type Marker = { yieldPct: number; tone: 'good' | 'bad' | 'neutral'; label?: string }

const W = 760
const H = 400
const L = 64
const R = 110
const T = 26
const B = 50
const SAMPLES = 96

function niceTicks(min: number, max: number): number[] {
  const span = max - min
  if (!(span > 0)) return [min]
  const raw = span / 4
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const residual = raw / magnitude
  const step = (residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 2.5 ? 2.5 : residual <= 5 ? 5 : 10) * magnitude
  const ticks: number[] = []
  for (let value = Math.ceil(min / step) * step; value <= max + 1e-9; value += step) {
    ticks.push(Math.round(value * 1e6) / 1e6)
  }
  return ticks
}

type Shape = { years: number; couponPct: number }

function range(shapes: Shape[]) {
  const values: number[] = [FACE]
  for (const shape of shapes) {
    values.push(price({ ...shape, yieldPct: 0 }), price({ ...shape, yieldPct: YIELD_MAX }))
  }
  const low = Math.min(...values)
  const high = Math.max(...values)
  const pad = Math.max((high - low) * 0.1, 2)
  return { lo: Math.max(0, low - pad), hi: high + pad }
}

export function CurveChart({
  terms,
  ghost,
  showFace = false,
  showParPoint = false,
  trace = null,
  tracePaused = false,
  onYield,
  hideDot = false,
  hideLabel = false,
  marker = null,
  label,
  onTraceEnd,
  target = null,
  marks = [],
  tangent = null,
}: {
  /**
   * The straight line touching the curve at the dot: the duration estimate.
   * With `shift`, the estimate and the real price after that yield move are marked.
   */
  /** The straight-line rule touching the curve; `bend` also draws the rule with convexity added, as a curve. */
  tangent?: { shift?: number; bend?: boolean } | null
  /** A price you pay, drawn as a flat line. With `cross`, the yield where the curve meets it is marked. */
  /** `hidden` keeps the line in place but invisible, so it fades in rather than sliding in. */
  target?: { price: number; cross?: boolean; hideValue?: boolean; hidden?: boolean } | null
  /** Earlier guesses, left as small rings on the curve. */
  marks?: { yieldPct: number; verdict: 'high' | 'low' | 'match' }[]
  /** Called when the sweep finishes on its own, with the dot at 12%. */
  onTraceEnd?: () => void
  terms: Terms
  /** Name of the main curve, written at its right end when there is a second curve. */
  label?: string
  ghost?: Ghost | null
  showFace?: boolean
  showParPoint?: boolean
  /** A new key replays the sweep that draws the curve from 0% to 12%. */
  trace?: string | null
  /** Holds the sweep at its start, for a chart that is still hidden. */
  tracePaused?: boolean
  onYield?: (yieldPct: number) => void
  hideDot?: boolean
  /** Hide the price next to the dot, for questions that ask for it. */
  hideLabel?: boolean
  /** A ring at a given yield, used to show an answer. */
  marker?: Marker | null
}) {
  const svgRef = useRef<SVGSVGElement>(null)
  const dragging = useRef(false)
  const clip = useId().replace(/:/g, '')
  const [sweep, stopSweep] = usePlayback(trace, 2.6, 0.4, tracePaused)
  const tracing = sweep < 1

  // Touching the yield during the sweep ends it, so the reader is in control.
  const lastYield = useRef(terms.yieldPct)
  const interrupted = useRef(false)
  useEffect(() => {
    if (terms.yieldPct !== lastYield.current && tracing) {
      interrupted.current = true
      stopSweep()
    }
    lastYield.current = terms.yieldPct
  }, [terms.yieldPct, tracing, stopSweep])

  // When the sweep ends on its own, tell the scene, so it can leave the yield
  // where the dot stopped instead of pulling it back.
  const wasTracing = useRef(false)
  const traceEnd = useRef(onTraceEnd)
  traceEnd.current = onTraceEnd
  useEffect(() => {
    if (wasTracing.current && !tracing && !interrupted.current) traceEnd.current?.()
    if (tracing) interrupted.current = false
    wasTracing.current = tracing
  }, [tracing])

  const eased = useSmooth(
    {
      // On the one render between the sweep ending and the scene moving the yield to 12%, keep aiming at the end, so there is no dip.
      yieldPct: tracing ? sweep * YIELD_MAX : wasTracing.current && !interrupted.current ? YIELD_MAX : terms.yieldPct,
      years: terms.years,
      couponPct: terms.couponPct,
      gYears: ghost?.terms.years ?? terms.years,
      gCoupon: ghost?.terms.couponPct ?? terms.couponPct,
      gYield: ghost?.terms.yieldPct ?? terms.yieldPct,
      ghost: ghost ? 1 : 0,
      face: showFace ? 1 : 0,
      dot: hideDot ? 0 : 1,
      par: showParPoint && terms.couponPct > 0 && terms.couponPct <= YIELD_MAX ? 1 : 0,
      target: target?.price ?? FACE,
      targetOn: target && !target.hidden ? 1 : 0,
      cross: target?.cross && !target.hidden ? 1 : 0,
      tangent: tangent ? 1 : 0,
      shift: tangent?.shift ?? 0,
      bend: tangent?.bend ? 1 : 0,
    },
    0.16,
    tracing ? ['yieldPct'] : [],
  )

  const shape = { years: eased.years, couponPct: eased.couponPct }
  const ghostShape = { years: eased.gYears, couponPct: eased.gCoupon }
  const { lo, hi } = range(ghost ? [shape, ghostShape] : [shape])
  const plotW = W - L - R
  const plotH = H - T - B
  const xOf = (y: number) => L + (y / YIELD_MAX) * plotW
  const yOf = (p: number) => T + (1 - (p - lo) / (hi - lo || 1)) * plotH

  const line = (s: Shape, upTo = YIELD_MAX) => {
    const parts: string[] = []
    for (let i = 0; i <= SAMPLES; i += 1) {
      const y = (i / SAMPLES) * upTo
      parts.push(`${i === 0 ? 'M' : 'L'} ${xOf(y).toFixed(2)} ${yOf(price({ ...s, yieldPct: y })).toFixed(2)}`)
    }
    return parts.join(' ')
  }

  const reach = tracing ? sweep * YIELD_MAX : YIELD_MAX
  const main = line(shape, Math.max(0.0001, reach))
  const fill = `${main} L ${xOf(reach)} ${T + plotH} L ${xOf(0)} ${T + plotH} Z`
  // During the sweep the eased yield is pinned to the tip of the curve, so the
  // dot rides it exactly and is already at rest when the sweep hands over.
  const dotYield = eased.yieldPct
  const dotPrice = price({ ...shape, yieldPct: dotYield })
  const dotX = xOf(dotYield)
  const dotY = yOf(dotPrice)
  const ghostEnd = price({ ...ghostShape, yieldPct: YIELD_MAX })
  const mainEnd = price({ ...shape, yieldPct: YIELD_MAX })
  const labelGap = Math.abs(yOf(ghostEnd) - yOf(mainEnd)) < 16
  const ghostDotPrice = price({ ...ghostShape, yieldPct: eased.gYield })
  // The price label slides along with the dot and stops short of the right edge, instead of flipping sides.
  const labelX = Math.min(dotX + 14, L + plotW - 64)

  function yieldFrom(event: PointerEvent<SVGElement>): number | null {
    const svg = svgRef.current
    const matrix = svg?.getScreenCTM()
    if (!svg || !matrix) return null
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    const ratio = (point.x - L) / plotW
    if (ratio < -0.05 || ratio > 1.05) return null
    return Math.round(Math.min(YIELD_MAX, Math.max(0, ratio * YIELD_MAX)) * 10) / 10
  }

  function onDown(event: PointerEvent<SVGSVGElement>) {
    if (!onYield) return
    const next = yieldFrom(event)
    if (next == null) return
    dragging.current = true
    event.currentTarget.setPointerCapture(event.pointerId)
    onYield(next)
  }

  function onMove(event: PointerEvent<SVGSVGElement>) {
    if (!dragging.current || !onYield) return
    const next = yieldFrom(event)
    if (next != null) onYield(next)
  }

  function onKey(event: KeyboardEvent<SVGSVGElement>) {
    if (!onYield) return
    const delta =
      event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -0.1 : event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 0.1 : 0
    if (!delta) return
    event.preventDefault()
    event.stopPropagation()
    onYield(Math.round(Math.min(YIELD_MAX, Math.max(0, terms.yieldPct + delta)) * 10) / 10)
  }

  const interactive = Boolean(onYield)

  return (
    <svg
      ref={svgRef}
      className={interactive ? 'chart curve-chart interactive' : 'chart curve-chart'}
      viewBox={`0 0 ${W} ${H}`}
      role={interactive ? 'slider' : 'img'}
      tabIndex={interactive ? 0 : undefined}
      aria-label={
        hideLabel
          ? `Price-yield curve.${interactive ? ' Click or use the arrow keys to choose a yield.' : ''}`
          : `Price-yield curve. At a yield of ${terms.yieldPct.toFixed(1)}%, the price is ${usd(price(terms), 2)}.${
              interactive ? ' Drag across the chart or use the arrow keys to change the yield.' : ''
            }`
      }
      aria-valuemin={interactive ? 0 : undefined}
      aria-valuemax={interactive ? YIELD_MAX : undefined}
      aria-valuenow={interactive ? terms.yieldPct : undefined}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
      onKeyDown={onKey}
    >
      <defs>
        <clipPath id={clip}>
          <rect x={L} y={T - 6} width={plotW + 8} height={plotH + 6} />
        </clipPath>
      </defs>

      {niceTicks(lo, hi).map((tick) => (
        <g key={tick}>
          <line className="grid" x1={L} x2={L + plotW} y1={yOf(tick)} y2={yOf(tick)} />
          <text className="tick-label" x={L - 10} y={yOf(tick) + 4} textAnchor="end">
            {usd(tick, 0)}
          </text>
        </g>
      ))}
      {[0, 3, 6, 9, 12].map((tick) => (
        <text key={tick} className="tick-label" x={xOf(tick)} y={T + plotH + 22} textAnchor="middle">
          {tick}%
        </text>
      ))}
      <text className="axis-title" x={L + plotW / 2} y={H - 4} textAnchor="middle">
        Yield
      </text>
      <text className="axis-title" x={14} y={T + plotH / 2} textAnchor="middle" transform={`rotate(-90 14 ${T + plotH / 2})`}>
        Price
      </text>

      <g clipPath={`url(#${clip})`}>
        {eased.face > 0.01 ? <line className="face-line" opacity={eased.face} x1={L} x2={L + plotW} y1={yOf(FACE)} y2={yOf(FACE)} /> : null}
        {eased.ghost > 0.01 ? <path className="ghost-curve" opacity={eased.ghost} d={line(ghostShape)} /> : null}
        <path className="curve-fill" d={fill} />
        <path className="curve" d={main} />
      </g>

      {eased.face > 0.01 ? (
        <text className="face-tag" opacity={eased.face} x={L + plotW + 8} y={yOf(FACE) + 4}>
          $100
        </text>
      ) : null}
      {eased.ghost > 0.01 && ghost ? (
        <>
          <text
            className="ghost-tag"
            opacity={eased.ghost}
            x={L + plotW + 8}
            y={yOf(ghostEnd) + 4 + (labelGap ? (ghostEnd > mainEnd ? -9 : 9) : 0)}
          >
            {ghost.label}
          </text>
          {label ? (
            <text className="main-tag" x={L + plotW + 8} y={yOf(mainEnd) + 4 + (labelGap ? (ghostEnd > mainEnd ? 9 : -9) : 0)}>
              {label}
            </text>
          ) : null}
        </>
      ) : null}

      {eased.par > 0.01 ? (
        <g opacity={eased.par}>
          <line className="par-drop" x1={xOf(eased.couponPct)} x2={xOf(eased.couponPct)} y1={yOf(FACE)} y2={T + plotH} />
          <circle className="par-ring" cx={xOf(eased.couponPct)} cy={yOf(FACE)} r={9} />
          <text className="par-tag" x={xOf(eased.couponPct) - 12} y={yOf(FACE) + 22} textAnchor="end">
            yield = coupon
          </text>
        </g>
      ) : null}

      {eased.targetOn > 0.01 ? (
        <g opacity={eased.targetOn}>
          <line className="target-line" x1={L} x2={L + plotW} y1={yOf(eased.target)} y2={yOf(eased.target)} />
          <text className="target-tag" x={L + plotW + 8} y={yOf(eased.target) + 4}>
            pay {usd(eased.target, 2)}
          </text>
        </g>
      ) : null}
      {(() => {
        const found = eased.cross > 0.01 ? solveYield(eased.target, shape) : null
        if (found == null || found > YIELD_MAX) return null
        return (
          <g className="cross" opacity={eased.cross}>
            <line x1={xOf(found)} x2={xOf(found)} y1={yOf(eased.target)} y2={T + plotH} />
            <circle cx={xOf(found)} cy={yOf(eased.target)} r={10} />
            <text x={xOf(found)} y={T + plotH - 8} dx={found > 9 ? -8 : 8} textAnchor={found > 9 ? 'end' : 'start'}>
              {target?.hideValue ? 'yield = ?' : `YTM ${found.toFixed(2)}%`}
            </text>
          </g>
        )
      })()}
      {eased.tangent > 0.01
        ? (() => {
            const rate = slope({ ...shape, yieldPct: eased.yieldPct })
            const along = (y: number) => dotPrice + rate * (y - eased.yieldPct)
            const a = Math.max(0, eased.yieldPct - 6)
            const b = Math.min(YIELD_MAX, eased.yieldPct + 6)
            const to = Math.min(YIELD_MAX, Math.max(0, eased.yieldPct + eased.shift))
            const moved = Math.abs(to - eased.yieldPct) > 0.02
            const real = price({ ...shape, yieldPct: to })
            const guess = along(to)
            // The rule with the bend: P × (1 − D·dy + ½·C·dy²), written through the slope so it matches the line at the dot.
            const cx = convexity({ ...shape, yieldPct: eased.yieldPct })
            const bent = (y: number) => along(y) + 0.5 * cx * dotPrice * ((y - eased.yieldPct) / 100) ** 2
            const bentPath = Array.from({ length: 41 }, (_, k) => a + ((b - a) * k) / 40)
              .map((y, k) => `${k === 0 ? 'M' : 'L'} ${xOf(y).toFixed(1)} ${yOf(bent(y)).toFixed(1)}`)
              .join(' ')
            const right = to < YIELD_MAX - 3
            const anchor = right ? 'start' : 'end'
            const dx = right ? 14 : -14
            // Actual above, estimate below (or the reverse), pushed apart so they never overlap on small moves.
            const above = real > guess
            let actY = yOf(real) + (above ? -8 : 16)
            let estY = yOf(guess) + (above ? 16 : -8)
            const gap = above ? estY - actY : actY - estY
            if (gap < 20) {
              const push = (20 - gap) / 2
              actY += above ? -push : push
              estY += above ? push : -push
            }
            // The line's name runs along it, on the side away from the move; it fades across as the move changes sign.
            const tilt = (Math.atan2(yOf(along(b)) - yOf(along(a)), xOf(b) - xOf(a)) * 180) / Math.PI
            const leftSide = Math.min(1, Math.max(0, eased.shift + 0.5))
            const names = [
              { y: (a + eased.yieldPct) / 2, opacity: leftSide },
              { y: (b + eased.yieldPct) / 2, opacity: 1 - leftSide },
            ]
            return (
              <g opacity={eased.tangent}>
                {names.map((spot, k) => (
                  <text
                    key={k}
                    className="rule-name"
                    opacity={spot.opacity}
                    textAnchor="middle"
                    transform={`translate(${xOf(spot.y)} ${yOf(along(spot.y))}) rotate(${tilt}) translate(0 20)`}
                  >
                    the rule
                  </text>
                ))}
                <g clipPath={`url(#${clip})`}>
                  <line className="tangent-line" x1={xOf(a)} x2={xOf(b)} y1={yOf(along(a))} y2={yOf(along(b))} />
                  {eased.bend > 0.01 ? <path className="bend-line" d={bentPath} opacity={eased.bend} /> : null}
                </g>
                {moved && eased.bend > 0.01 ? (
                  <g opacity={eased.bend}>
                    <circle className="bend-ring" cx={xOf(to)} cy={yOf(bent(to))} r={5} />
                    <text className="bend-tag" x={xOf(to) - dx * 1.4} y={yOf(bent(to)) + 4} textAnchor={right ? 'end' : 'start'}>
                      with bend {usd(bent(to), 2)}
                    </text>
                  </g>
                ) : null}
                {moved ? (
                  <g className="shift">
                    <line className="shift-drop" x1={xOf(to)} x2={xOf(to)} y1={T} y2={T + plotH} />
                    <line className="gap-line" x1={xOf(to)} x2={xOf(to)} y1={yOf(guess)} y2={yOf(real)} />
                    <circle className="est-ring" cx={xOf(to)} cy={yOf(guess)} r={6} />
                    <circle className="act-dot" cx={xOf(to)} cy={yOf(real)} r={6} />
                    <text className="est-tag" x={xOf(to) + dx} y={estY} textAnchor={anchor}>
                      estimate {usd(guess, 2)}
                    </text>
                    <text className="act-tag" x={xOf(to) + dx} y={actY} textAnchor={anchor}>
                      actual {usd(real, 2)}
                    </text>
                  </g>
                ) : null}
              </g>
            )
          })()
        : null}
      {marks.map((mark) => (
        <g key={mark.yieldPct} className={`guess ${mark.verdict}`}>
          <circle cx={xOf(mark.yieldPct)} cy={yOf(price({ ...shape, yieldPct: mark.yieldPct }))} r={5} />
          {eased.dot > 0.5 && Math.abs(mark.yieldPct - eased.yieldPct) < 0.6 ? null : (
            <text x={xOf(mark.yieldPct)} y={yOf(price({ ...shape, yieldPct: mark.yieldPct })) + (mark.verdict === 'high' ? -12 : 20)} textAnchor="middle">
              {mark.yieldPct}%
            </text>
          )}
        </g>
      ))}

      {ghost?.dot && eased.ghost > 0.01 ? (
        <g opacity={eased.ghost}>
          <circle className="ghost-dot" cx={xOf(eased.gYield)} cy={yOf(ghostDotPrice)} r={6} />
          <text className="ghost-tag" x={xOf(eased.gYield) + 12} y={yOf(ghostDotPrice) - 10}>
            {usd(ghostDotPrice, 2)}
          </text>
        </g>
      ) : null}

      {marker ? (
        <g className={`marker ${marker.tone}`}>
          <line x1={xOf(marker.yieldPct)} x2={xOf(marker.yieldPct)} y1={T} y2={T + plotH} />
          <circle cx={xOf(marker.yieldPct)} cy={yOf(price({ ...shape, yieldPct: marker.yieldPct }))} r={10} />
          {marker.label ? (
            <text x={xOf(marker.yieldPct) + 14} y={T + 14}>
              {marker.label}
            </text>
          ) : null}
        </g>
      ) : null}

      {eased.dot > 0.01 ? (
        <g opacity={eased.dot}>
          {hideLabel ? null : (
            <text className="dot-label" x={labelX} y={Math.max(T + 12, dotY - 16)} textAnchor="start">
              {usd(dotPrice, 2)}
            </text>
          )}
          <circle className="dot" cx={dotX} cy={dotY} r={7} />
        </g>
      ) : null}
    </svg>
  )
}
