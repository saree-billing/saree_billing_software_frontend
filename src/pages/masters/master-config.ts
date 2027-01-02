import type { AdvanceRow, MasterFieldDef, MasterPageConfig } from './master-types'
import { INDIAN_STATES_AND_TERRITORIES } from '../../lib/indian-states'

/** Client "Masters" screens are UI-only for now — see master-types.ts. */
export const MASTERS_PREVIEW_NOTE =
  'Preview only — not yet saved to the database. Backend wiring pending owner confirmation.'

export const WEAVER_PENDING_NOTE =
  'Weaver details, including salary, are saved with each weaver record.'

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `row-${Math.random().toString(36).slice(2)}-${Date.now()}`
}

export function emptyAdvance(): AdvanceRow {
  return { id: newId(), date: '', amount: '0.00', description: '' }
}

export function createEmptyValues(fields: MasterFieldDef[]): Record<string, string> {
  const values: Record<string, string> = {}
  for (const field of fields) {
    values[field.key] = field.defaultValue ?? (field.kind === 'checkbox' ? '' : '')
  }
  return values
}

/* ─── Field sets (match docs/MASTERS_SPEC.md §3–§7) ───────────────────────── */

const CUSTOMER_FIELDS: MasterFieldDef[] = [
  { key: 'name', label: 'Customer Name', required: true, col: 1, autoComplete: 'off' },
  { key: 'state', label: 'State', required: true, kind: 'select', options: [...INDIAN_STATES_AND_TERRITORIES], col: 1 },
  { key: 'gstin', label: 'GST IN', required: true, col: 1, autoComplete: 'off' },
  { key: 'address', label: 'Address', required: true, kind: 'textarea', col: 1, autoComplete: 'off' },
  { key: 'mobile', label: 'Mobile No', col: 2, autoComplete: 'off' },
  { key: 'stateCode', label: 'State Code', required: true, readOnly: true, col: 2, autoComplete: 'off' },
  {
    key: 'openingBalance',
    label: 'Opening Balance',
    required: true,
    redLabel: true,
    kind: 'number',
    defaultValue: '0.00',
    col: 2,
  },
  { key: 'shippingAddress', label: 'Shipping Address', kind: 'textarea', col: 2, autoComplete: 'off' },
]

const SUPPLIER_FIELDS: MasterFieldDef[] = [
  { key: 'name', label: 'Supplier Name', required: true, col: 1, autoComplete: 'off' },
  { key: 'state', label: 'State', required: true, kind: 'select', options: [...INDIAN_STATES_AND_TERRITORIES], col: 1 },
  { key: 'gstin', label: 'GST IN', required: true, col: 1, autoComplete: 'off' },
  { key: 'address', label: 'Address', required: true, kind: 'textarea', col: 1, autoComplete: 'off' },
  { key: 'mobile', label: 'Mobile No', col: 2, autoComplete: 'off' },
  { key: 'stateCode', label: 'State Code', required: true, readOnly: true, col: 2, autoComplete: 'off' },
  {
    key: 'openingBalance',
    label: 'Opening Balance',
    required: true,
    redLabel: true,
    kind: 'number',
    defaultValue: '0.00',
    col: 2,
  },
  { key: 'shippingAddress', label: 'Shipping Address', kind: 'textarea', col: 2, autoComplete: 'off' },
]

const WEAVER_FIELDS: MasterFieldDef[] = [
  { key: 'name', label: 'Name', required: true, col: 1, autoComplete: 'off' },
  { key: 'state', label: 'State', required: true, kind: 'select', options: [...INDIAN_STATES_AND_TERRITORIES], col: 1 },
  { key: 'mobile', label: 'Mobile No', col: 1, autoComplete: 'off' },
  { key: 'address', label: 'Address', kind: 'textarea', col: 1, autoComplete: 'off' },
  { key: 'stateCode', label: 'State Code', required: true, readOnly: true, col: 2, autoComplete: 'off' },
  {
    key: 'openingBalance',
    label: 'Opening Balance',
    required: true,
    redLabel: true,
    kind: 'number',
    defaultValue: '0.00',
    col: 2,
  },
  {
    key: 'salary',
    label: 'Salary',
    kind: 'number',
    defaultValue: '0.00',
    col: 2,
  },
  {
    key: 'basePrice',
    label: 'Base Saree Price',
    required: true,
    redLabel: true,
    kind: 'number',
    defaultValue: '0.00',
    col: 2,
  },
]

/* Third-Party Master: no screenshot was supplied. Fields derived from the other
 * masters (docs/MASTERS_SPEC.md §6). Marked as an assumption to confirm. */
const THIRD_PARTY_FIELDS: MasterFieldDef[] = [
  { key: 'name', label: 'Name', required: true, col: 1, autoComplete: 'off' },
  { key: 'state', label: 'State', kind: 'select', options: [...INDIAN_STATES_AND_TERRITORIES], col: 1 },
  { key: 'address', label: 'Address', kind: 'textarea', col: 1, autoComplete: 'off' },
  { key: 'mobile', label: 'Mobile No', col: 2, autoComplete: 'off' },
  { key: 'stateCode', label: 'State Code', readOnly: true, col: 2, autoComplete: 'off' },
  {
    key: 'openingBalance',
    label: 'Opening Balance',
    required: true,
    redLabel: true,
    kind: 'number',
    defaultValue: '0.00',
    col: 2,
  },
]

const FINANCIAL_YEAR_FIELDS: MasterFieldDef[] = [
  { key: 'label', label: 'Financial Year', required: true, placeholder: '2026-2027', col: 1 },
  { key: 'startDate', label: 'Start Date', required: true, kind: 'date', col: 2 },
  { key: 'endDate', label: 'End Date', required: true, kind: 'date', col: 1 },
  { key: 'isActive', label: 'Active', kind: 'checkbox', defaultValue: 'false', col: 2 },
]

/* ─── Page configs (grid columns match the screenshots) ───────────────────── */

export const CUSTOMER_CONFIG: MasterPageConfig = {
  title: 'Customer Master',
  noun: 'customer',
  fields: CUSTOMER_FIELDS,
  hasAdvances: true,
  ledger: 'customer',
  columns: [
    { key: 'name', header: 'Customer Name', value: (row) => row.values.name ?? '' },
    { key: 'state', header: 'State', value: (row) => row.values.state ?? '' },
    {
      key: 'openingBalance',
      header: 'Opening Balance',
      align: 'right',
      value: (row) => row.values.openingBalance || '0.00',
    },
    { key: 'currentBalance', header: 'Current Balance', align: 'right', value: (row) => row.values.currentBalance || '0.00' },
  ],
}

export const SUPPLIER_CONFIG: MasterPageConfig = {
  title: 'Supplier Master',
  noun: 'supplier',
  fields: SUPPLIER_FIELDS,
  hasAdvances: true,
  ledger: 'supplier',
  columns: [
    { key: 'name', header: 'Supplier Name', value: (row) => row.values.name ?? '' },
    { key: 'mobile', header: 'Mobile No', value: (row) => row.values.mobile ?? '' },
    { key: 'gstin', header: 'GST IN', value: (row) => row.values.gstin ?? '' },
    {
      key: 'openingBalance',
      header: 'Opening Balance',
      align: 'right',
      value: (row) => row.values.openingBalance || '0.00',
    },
    { key: 'currentBalance', header: 'Current Balance', align: 'right', value: (row) => row.values.currentBalance || '0.00' },
  ],
}

export const WEAVER_CONFIG: MasterPageConfig = {
  title: 'Weaver Master',
  noun: 'weaver',
  fields: WEAVER_FIELDS,
  hasAdvances: true,
  columns: [
    {
      key: 'name',
      header: 'Name',
      value: (row) => row.values.name ?? '',
      muted: (row) => row.displayId,
    },
    { key: 'mobile', header: 'Mobile No', value: (row) => row.values.mobile ?? '' },
    {
      key: 'salary',
      header: 'Salary',
      align: 'right',
      value: (row) => row.values.salary || '0.00',
    },
    {
      key: 'openingBalance',
      header: 'Opening Balance',
      align: 'right',
      value: (row) => row.values.openingBalance || '0.00',
    },
    {
      key: 'basePrice',
      header: 'Base Saree Price',
      align: 'right',
      value: (row) => row.values.basePrice || '0.00',
    },
  ],
}

export const THIRD_PARTY_CONFIG: MasterPageConfig = {
  title: 'Third-Party Master',
  noun: 'third party',
  fields: THIRD_PARTY_FIELDS,
  hasAdvances: true,
  ledger: 'third-party',
  columns: [
    { key: 'name', header: 'Name', value: (row) => row.values.name ?? '' },
    { key: 'mobile', header: 'Mobile No', value: (row) => row.values.mobile ?? '' },
    { key: 'state', header: 'State', value: (row) => row.values.state ?? '' },
    {
      key: 'openingBalance',
      header: 'Opening Balance',
      align: 'right',
      value: (row) => row.values.openingBalance || '0.00',
    },
    { key: 'currentBalance', header: 'Current Balance', align: 'right', value: (row) => row.values.currentBalance || '0.00' },
  ],
}

export const FINANCIAL_YEAR_CONFIG: MasterPageConfig = {
  title: 'Financial Year',
  noun: 'financial year',
  fields: FINANCIAL_YEAR_FIELDS,
  hasAdvances: false,
  columns: [
    { key: 'label', header: 'Financial Year', value: (row) => row.values.label ?? '' },
    { key: 'startDate', header: 'Start Date', value: (row) => row.values.startDate ?? '' },
    { key: 'endDate', header: 'End Date', value: (row) => row.values.endDate ?? '' },
    {
      key: 'status',
      header: 'Status',
      value: (row) => (row.values.isActive === 'true' ? 'Active' : 'Inactive'),
    },
  ],
}
