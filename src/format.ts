const cache = new Map<string, Intl.NumberFormat>()

function formatter(digits: number, sign: boolean): Intl.NumberFormat {
  const key = `${digits}-${sign}`
  const existing = cache.get(key)
  if (existing) return existing
  const created = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    signDisplay: sign ? 'exceptZero' : 'auto',
  })
  cache.set(key, created)
  return created
}

export function money(value: number, digits = 2): string {
  return formatter(digits, false).format(value)
}

/**
 * The yearly growth factor 1 + yield, always with three decimals, such as
 * 1.050 or 1.125 (four when the yield needs it). A fixed width keeps live
 * calculations from jumping sideways as the yield is dragged.
 */
export function factor(yieldPct: number): string {
  const text = (1 + yieldPct / 100).toFixed(4)
  return text.endsWith('0') ? text.slice(0, -1) : text
}

/** A dollar amount, such as $95.24. */
export function usd(value: number, digits = 2): string {
  return `$${money(value, digits)}`
}

/**
 * A coupon-sized dollar amount with two decimals, such as $3.00 or $3.50.
 * Fixed decimals keep live text from changing width as a slider moves.
 */
export function usdShort(value: number): string {
  return usd(value, 2)
}
