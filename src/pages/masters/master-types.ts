/**
 * UI-only models for the client "Master" screens (docs/MASTERS_SPEC.md).
 *
 * Owner scope (2026-12-11): these screens are PREVIEW ONLY for now. They hold
 * their data in local React state and make no API calls. Backend wiring for
 * Customer / Supplier / Third-Party / Financial Year is pending confirmation.
 * The Weaver Master still talks to the existing weaver API for name/archive.
 */

export type MasterFieldKind = 'text' | 'textarea' | 'number' | 'date' | 'select' | 'checkbox'

export interface MasterFieldDef {
  key: string
  label: string
  required?: boolean
  /** Render the whole label in red (the screenshot's "Opening Balance*"). */
  redLabel?: boolean
  kind?: MasterFieldKind
  defaultValue?: string
  placeholder?: string
  autoComplete?: string
  readOnly?: boolean
  options?: string[]
  /** 1 = left column, 2 = right column (matches the screenshot layout). */
  col: 1 | 2
}

export interface MasterRow {
  id: string
  values: Record<string, string>
  /** Server-allocated id shown muted beneath the name (weaver "W00"). */
  displayId?: string
  advances?: AdvanceRow[]
}

export interface MasterGridColumnDef {
  key: string
  header: string
  align?: 'right'
  value: (row: MasterRow) => string
  muted?: (row: MasterRow) => string | undefined
}

export interface AdvanceRow {
  id: string
  date: string
  amount: string
  description: string
}

export interface MasterPageConfig {
  /** Bold module title, e.g. "Customer Master". */
  title: string
  /** Lower-case noun for counts/messages, e.g. "customer". */
  noun: string
  fields: MasterFieldDef[]
  columns: MasterGridColumnDef[]
  hasAdvances: boolean
  ledger?: 'customer' | 'supplier' | 'third-party'
  /** Columns the screenshot's grid shows even before any rows exist. */
  gridNote?: string
}
