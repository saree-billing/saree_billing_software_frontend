const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** Formats a Decimal string/number as INR with exactly two decimals. */
export function formatCurrency(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—'
  const amount = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(amount)) return '—'
  return inr.format(amount)
}

export function formatQuantity(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—'
  const quantity = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(quantity)) return '—'
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(quantity)
}

/**
 * Validates a non-negative currency input with at most two decimals.
 * Returns the value normalized to two decimals, or null when invalid.
 */
export function normalizeAmountInput(raw: string): string | null {
  const trimmed = raw.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null
  const amount = Number(trimmed)
  if (!Number.isFinite(amount) || amount < 0 || amount > 9_999_999_999.99) return null
  return amount.toFixed(2)
}

/** Converts an API/date-only value into a readable date without timezone drift. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}
