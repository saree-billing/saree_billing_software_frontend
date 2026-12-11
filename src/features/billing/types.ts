import type { TaxMode } from '../../lib/types'

/** A line-item draft held in the New Bill form. */
export interface BillLineDraft {
  /** Client-only stable key for React lists and focus handling. */
  id: string
  inventoryItemId: string | null
  /** Printed saree number(s); stays blank when picked from inventory. */
  description: string
  itemName: string
  hsnCode: string
  quantity: string
  rate: string
}

export interface BillReceiverDraft {
  name: string
  address: string
  mobile: string
  gstin: string
  stateCode: string
}

export interface BillRatesDraft {
  cgst: string
  sgst: string
  igst: string
}

export interface BillLineErrors {
  description?: string
  hsnCode?: string
  quantity?: string
  rate?: string
}

export interface BillFieldErrors {
  receiverName?: string
  receiverAddress?: string
  invoiceDate?: string
  invoiceType?: string
  discountPercent?: string
  rates?: string
  lines?: string
  /** Per-line errors keyed by BillLineDraft.id. */
  lineErrors: Record<string, BillLineErrors>
  /** Form-level server error not mapped to a field. */
  form?: string
}

export const TAX_MODE_DEFAULTS: Record<TaxMode, BillRatesDraft> = {
  INTRA: { cgst: '2.5', sgst: '2.5', igst: '0' },
  INTER: { cgst: '0', sgst: '0', igst: '5' },
  NONE: { cgst: '0', sgst: '0', igst: '0' },
}
