import type { ReactNode } from 'react'
import { useSmooth } from '../anim.ts'
import type { Terms } from '../bond/curve.ts'

/**
 * Renders children with eased terms, so a live calculation glides to its new
 * numbers and settles, instead of flickering with every slider tick.
 */
export function Smoothed({ terms, children }: { terms: Terms; children: (terms: Terms) => ReactNode }) {
  const eased = useSmooth(terms)
  return (
    <>
      {children({
        yieldPct: Math.round(eased.yieldPct * 10) / 10,
        years: Math.round(eased.years),
        couponPct: Math.round(eased.couponPct * 10) / 10,
      })}
    </>
  )
}
