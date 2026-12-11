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

export function signedMoney(value: number, digits = 4): string {
  return formatter(digits, true).format(value)
}

/** A decimal rate, such as 0.06, formatted as 6.00%. */
export function percent(decimal: number, digits = 2): string {
  return `${formatter(digits, false).format(decimal * 100)}%`
}

/** A percent already expressed in percentage points, such as 6 formatted as 6.00%. */
export function points(percentValue: number, digits = 2): string {
  return `${formatter(digits, false).format(percentValue)}%`
}

export function yearLabel(years: number): string {
  if (Math.abs(years - 0.5) < 1e-9) return '6 months'
  if (Number.isInteger(years)) return years === 1 ? '1 year' : `${years} years`
  return `${years.toFixed(1)} years`
}

export function basisPoints(bps: number): string {
  const amount = Math.abs(bps)
  const unit = amount === 1 ? 'basis point' : 'basis points'
  return `${amount} ${unit}`
}
