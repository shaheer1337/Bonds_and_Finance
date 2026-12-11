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

/** The yearly growth factor 1 + yield, such as 1.05, without trailing zeros. */
export function factor(yieldPct: number): string {
  const text = (1 + yieldPct / 100).toFixed(4)
  return text.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}

/** A dollar amount, such as $95.24. */
export function usd(value: number, digits = 2): string {
  return `$${money(value, digits)}`
}

/** A dollar amount without trailing zeros, such as $3 or $3.5. */
export function usdShort(value: number): string {
  return `$${Number(value.toFixed(2))}`
}
