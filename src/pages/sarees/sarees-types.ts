/**
 * Local types + helpers for the "Weavers Sarees" entry screen.
 *
 * This screen is UI-only for now (APP_STRUCTURE.md §2 / MASTERS_SPEC.md): all
 * state lives in this browser tab, there are no backend writes and no image
 * upload. Types stay in this folder so the shared lib/types.ts is untouched.
 */

/** A locally chosen image: an object URL preview plus the source file name. */
export interface ImageValue {
  url: string
  name: string
}

/** One editable line row of the entry table. */
export interface SareeLine {
  id: string
  siCode: string
  refCode: string
  description: string
  qty: string
  price: string
  marginPercent: string
  image: ImageValue | null
}

/** One entry added to the local result grid when Save is pressed. */
export interface SavedEntry {
  id: string
  siCodes: string
  weaverId: string
  weaverName: string
  date: string
  lineCount: number
  imageCount: number
  createdAt: number
  status?: 'SOLD' | 'AVAILABLE'
  price?: string
  customerName?: string
  billedCompany?: string
  billNo?: string
}

export function newRowId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `row-${Math.random().toString(36).slice(2)}-${Date.now()}`
}

export function emptyLine(): SareeLine {
  return {
    id: newRowId(),
    siCode: '',
    refCode: '1',
    description: '',
    qty: '1',
    price: '',
    marginPercent: '',
    image: null,
  }
}

/** Saree codes are four-digit, zero-padded sequential numbers, starting at 0001. */
export function formatSiCode(value: number): string {
  return String(value).padStart(4, '0')
}

export function siCodeNumber(value: string): number | null {
  const match = /^(\d{4})$/.exec(value)
  return match ? Number(match[1]) : null
}

/** Today's date in the dd-mm-yyyy format used by the entry form. */
export function todayDdMmYyyy(): string {
  const now = new Date()
  return `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`
}

/* ─── dd-mm-yyyy date helpers (the client screen shows dd-mm-yyyy) ─────────── */

export function maskDdMmYyyy(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8)
  const parts: string[] = []
  if (digits.length > 0) parts.push(digits.slice(0, 2))
  if (digits.length > 2) parts.push(digits.slice(2, 4))
  if (digits.length > 4) parts.push(digits.slice(4, 8))
  return parts.join('-')
}

export function isValidDdMmYyyy(value: string): boolean {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value)
  if (!match) return false
  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return false
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

/** yyyy-mm-dd (native date input value) -> dd-mm-yyyy. */
export function isoToDdMmYyyy(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return ''
  return `${match[3]}-${match[2]}-${match[1]}`
}

/** dd-mm-yyyy -> yyyy-mm-dd, or '' when the value is not a valid date. */
export function ddMmYyyyToIso(value: string): string {
  if (!isValidDdMmYyyy(value)) return ''
  return `${value.slice(6, 10)}-${value.slice(3, 5)}-${value.slice(0, 2)}`
}
