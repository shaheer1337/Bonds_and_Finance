import { useState } from 'react'
import { FACE, price } from '../bond/curve.ts'
import type { Terms } from '../bond/curve.ts'
import { usd } from '../format.ts'
import { CurveChart } from './CurveChart.tsx'
import { ParChip } from './Readouts.tsx'
import { CouponSlider, MaturitySlider, YieldSlider } from './Slider.tsx'
import { TimeChart } from './TimeChart.tsx'

/**
 * The wrap-up: the price-yield curve, the cash flows behind the price, and
 * every factor that shapes them. The purple curve is where you started, so each
 * change shows as a difference.
 */
export function Playground({
  terms,
  set,
  openQuiz,
  openMaker,
}: {
  terms: Terms
  set: (patch: Partial<Terms>) => void
  openQuiz: () => void
  openMaker: () => void
}) {
  const [start, setStart] = useState(terms)
  const value = price(terms)
  const versus =
    Math.abs(value - FACE) < 0.005 ? 'exactly $100' : value > FACE ? `${usd(value - FACE, 2)} above $100` : `${usd(FACE - value, 2)} below $100`
  const moved =
    Math.abs(start.yieldPct - terms.yieldPct) > 1e-9 ||
    Math.abs(start.years - terms.years) > 1e-9 ||
    Math.abs(start.couponPct - terms.couponPct) > 1e-9

  return (
    <div className="playground">
      <div className="play-charts">
        <div className="play-cell">
          <span className="cell-title">Price–yield curve</span>
          <CurveChart
            terms={terms}
            ghost={moved ? { terms: start, label: 'Start' } : null}
            label="Now"
            showFace
            showParPoint
            onYield={(yieldPct) => set({ yieldPct })}
          />
        </div>
        <div className="play-cell">
          <span className="cell-title">Cash flows · outlines are cash, solid is worth today</span>
          <TimeChart
            terms={terms}
            layers={{ face: true, coupons: true, discount: true, values: true, price: 'value', stack: true, years: true, end: 'maturity' }}
          />
        </div>
      </div>
      <div className="play-side">
        <div className="readout">
          <span className="readout-name">Price</span>
          <span className="readout-value tone-price">{usd(value, 2)}</span>
          <span className="readout-note">{versus}</span>
        </div>
        <YieldSlider value={terms.yieldPct} onChange={(yieldPct) => set({ yieldPct })} />
        <MaturitySlider value={terms.years} onChange={(years) => set({ years })} />
        <CouponSlider value={terms.couponPct} onChange={(couponPct) => set({ couponPct })} />
        <ParChip terms={terms} />
        <div className="play-actions">
          <button type="button" onClick={() => setStart(terms)} disabled={!moved}>
            Pin as start
          </button>
          <button type="button" onClick={() => set(start)} disabled={!moved}>
            Reset
          </button>
          <button type="button" onClick={openMaker}>
            Open in the bond maker
          </button>
        </div>
        <button type="button" className="pill-fill" onClick={openQuiz}>
          Test yourself
        </button>
      </div>
    </div>
  )
}
