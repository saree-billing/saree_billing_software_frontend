/**
 * Invoice money + words helpers shared by the billing workspace (client-side
 * preview) and the Account 1 print template (formatting of snapshot values).
 *
 * The backend is always authoritative for saved totals; everything here is
 * either a clearly-labelled preview or a pure formatter for stored strings.
 */

/** Rounds a value to whole paise (half-up), mirroring the backend's 2 dp rule. */
export function toPaise(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0
  const amount = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(amount)) return 0
  return Math.round(amount * 100)
}

/** Formats whole paise as a plain 2-dp string ("134100.00"). */
function formatPaise(paise: number): string {
  const sign = paise < 0 ? '-' : ''
  const absolute = Math.abs(Math.round(paise))
  const rupees = Math.floor(absolute / 100)
  const fraction = absolute % 100
  return `${sign}${rupees}.${String(fraction).padStart(2, '0')}`
}

/** Plain 2-dp money string for editable inputs and the invoice sheet. */
export function formatMoneyPlain(value: string | number | null | undefined): string {
  return formatPaise(toPaise(value))
}

/** Quantity without trailing zeros ("9", "1.5"). */
export function formatQty(value: string | number | null | undefined): string {
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(number)) return ''
  if (Number.isInteger(number)) return String(number)
  return String(Number(number.toFixed(2)))
}

/** Rate without trailing zeros ("2.5", "0", "5"). */
export function formatRate(value: string | number | null | undefined): string {
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(number)) return '0'
  return String(Number(number.toFixed(2)))
}

/** Converts an ISO date (YYYY-MM-DD) into the invoice's DD-MM-YYYY display. */
export function formatInvoiceDate(value: string | null | undefined): string {
  const text = String(value ?? '').trim()
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(text)
  if (iso) return `${iso[3]}-${iso[2]}-${iso[1]}`
  return text
}

const ONES = [
  '', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE',
  'TEN', 'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN',
  'SEVENTEEN', 'EIGHTEEN', 'NINETEEN',
]
const TENS = ['', '', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY', 'SIXTY', 'SEVENTY', 'EIGHTY', 'NINETY']

function wordsUnder100(value: number): string {
  if (value < 20) return ONES[value]
  const unit = value % 10
  return TENS[Math.floor(value / 10)] + (unit ? ` ${ONES[unit]}` : '')
}

function wordsUnder1000(value: number): string {
  const parts: string[] = []
  const hundreds = Math.floor(value / 100)
  const remainder = value % 100
  if (hundreds) parts.push(`${ONES[hundreds]} HUNDRED`)
  if (remainder) parts.push(wordsUnder100(remainder))
  return parts.join(' ')
}

function rupeesInWords(value: number): string {
  const number = Math.floor(Math.abs(value))
  if (!number) return 'ZERO'
  const parts: string[] = []
  const crore = Math.floor(number / 10_000_000)
  const lakh = Math.floor((number % 10_000_000) / 100_000)
  const thousand = Math.floor((number % 100_000) / 1000)
  const hundred = number % 1000
  if (crore) parts.push(`${rupeesInWords(crore)} CRORE`)
  if (lakh) parts.push(`${wordsUnder100(lakh)} LAKH`)
  if (thousand) parts.push(`${wordsUnder100(thousand)} THOUSAND`)
  if (hundred) parts.push(wordsUnder1000(hundred))
  return parts.join(' ')
}

/** Indian-numbering amount in words, uppercase, ending in RUPEES ONLY. */
export function amountInWords(value: string | number | null | undefined): string {
  const totalPaise = Math.abs(toPaise(value))
  const rupees = Math.floor(totalPaise / 100)
  const paise = totalPaise % 100
  let words = `${rupeesInWords(rupees)} RUPEES`
  if (paise) words += ` AND ${wordsUnder100(paise)} PAISE`
  return `${words} ONLY`
}

export interface PreviewLine {
  quantity: string
  rate: string
}

export interface PreviewRates {
  cgst: string
  sgst: string
  igst: string
}

export interface PreviewTotals {
  quantity: number
  lineAmounts: string[]
  subtotal: number
  discountAmount: number
  taxableAmount: number
  cgstAmount: number
  sgstAmount: number
  igstAmount: number
  totalAfterTax: number
  amountInWords: string
}

/**
 * Client-side preview mirroring docs/API_CONTRACT.md §6 (display only).
 * The backend recalculates everything when a bill is saved.
 */
export function computePreviewTotals(
  lines: PreviewLine[],
  discountPercent: string,
  rates: PreviewRates,
): PreviewTotals {
  const linePaise = lines.map((line) => {
    const quantity = Number(line.quantity)
    const rate = Number(line.rate)
    if (!Number.isFinite(quantity) || !Number.isFinite(rate)) return 0
    return Math.round(quantity * rate * 100)
  })

  const subtotalPaise = linePaise.reduce((sum, amount) => sum + amount, 0)
  const discountPct = Number(discountPercent)
  const discountPaise = Number.isFinite(discountPct)
    ? Math.round((subtotalPaise * discountPct) / 100)
    : 0
  const taxablePaise = subtotalPaise - discountPaise

  const rateToPaise = (rate: string): number => {
    const parsed = Number(rate)
    if (!Number.isFinite(parsed)) return 0
    return Math.round((taxablePaise * parsed) / 100)
  }

  const cgstPaise = rateToPaise(rates.cgst)
  const sgstPaise = rateToPaise(rates.sgst)
  const igstPaise = rateToPaise(rates.igst)
  const totalPaise = taxablePaise + cgstPaise + sgstPaise + igstPaise

  const quantity = lines.reduce((sum, line) => {
    const parsed = Number(line.quantity)
    return sum + (Number.isFinite(parsed) ? parsed : 0)
  }, 0)

  return {
    quantity,
    lineAmounts: linePaise.map(formatPaise),
    subtotal: subtotalPaise / 100,
    discountAmount: discountPaise / 100,
    taxableAmount: taxablePaise / 100,
    cgstAmount: cgstPaise / 100,
    sgstAmount: sgstPaise / 100,
    igstAmount: igstPaise / 100,
    totalAfterTax: totalPaise / 100,
    amountInWords: amountInWords(totalPaise / 100),
  }
}
