import type { ReactNode } from 'react'

/**
 * Small building blocks for equations. Each line or term can be revealed on a
 * beat, so a formula is assembled in front of the reader instead of appearing
 * whole.
 */
export function EqLine({ on = true, dim = false, children }: { on?: boolean; dim?: boolean; children: ReactNode }) {
  return <div className={`eq-line${on ? ' on' : ''}${dim ? ' dim' : ''}`}>{children}</div>
}

export function Frac({ top, bottom }: { top: ReactNode; bottom: ReactNode }) {
  return (
    <span className="frac">
      <span className="frac-top">{top}</span>
      <span className="frac-bottom">{bottom}</span>
    </span>
  )
}

export function Pow({ base, exp }: { base: ReactNode; exp: ReactNode }) {
  return (
    <span className="pow">
      {base}
      <sup>{exp}</sup>
    </span>
  )
}

export const Op = ({ children }: { children: ReactNode }) => <span className="op">{children}</span>

/** Colored words, so a concept keeps the same color everywhere it appears. */
export const P = ({ children = 'Price', className }: { children?: ReactNode; className?: string }) => (
  <span className={className ? `tone-price ${className}` : 'tone-price'}>{children}</span>
)
export const Y = ({ children = 'yield' }: { children?: ReactNode }) => <span className="tone-yield">{children}</span>
export const M = ({ children = 'years' }: { children?: ReactNode }) => <span className="tone-maturity">{children}</span>
export const C = ({ children = 'coupon' }: { children?: ReactNode }) => <span className="tone-coupon">{children}</span>
export const F = ({ children = '$100' }: { children?: ReactNode }) => <span className="tone-face">{children}</span>
