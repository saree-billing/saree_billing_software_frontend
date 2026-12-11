/**
 * Types mirror docs/API_CONTRACT.md (v1, frozen).
 * Money is always a string with two decimals; dates are YYYY-MM-DD.
 */

export interface AdminUser {
  id: string
  username: string
}

export type WeaverStatus = 'ACTIVE' | 'ARCHIVED'

export interface Weaver {
  id: string
  displayId: string
  name: string
  details?: Record<string, string>
  advances?: Array<{ id: string; date: string; amount: string; description: string }>
  status: WeaverStatus
  createdAt: string
  updatedAt: string
}

export interface InventoryWeaver {
  id: string
  displayId: string
  name: string
  status?: WeaverStatus
}

export interface InventoryItem {
  id: string
  displayId: string
  name: string
  hsnCode: string
  amount: string
  weaver: InventoryWeaver
  status: 'ACTIVE' | 'ARCHIVED'
  createdAt: string
  updatedAt: string
}

export interface PaginationMeta {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface ListResult<T> {
  items: T[]
  meta: PaginationMeta
}

export interface ApiFieldError {
  field?: string
  message: string
}

export type WeaverListStatus = 'active' | 'archived' | 'all'

export interface WeaverListParams {
  status?: WeaverListStatus
  search?: string
  page?: number
  pageSize?: number
}

export interface InventoryListParams {
  status?: 'active' | 'archived' | 'all'
  search?: string
  page?: number
  pageSize?: number
}

export interface CreateWeaverInput {
  name: string
  details?: Record<string, string>
  advances?: Array<{ id: string; date: string; amount: string; description: string }>
}

export interface UpdateWeaverInput {
  name: string
  details?: Record<string, string>
  advances?: Array<{ id: string; date: string; amount: string; description: string }>
}

export interface CreateInventoryInput {
  name: string
  hsnCode: string
  amount: string
  weaverId: string
}

export interface ArchivedWeaver {
  id: string
  displayId: string
  status: 'ARCHIVED'
}

/* ─── Billing (consumed by the upcoming billing/invoice wave) ─────────────── */

export type BillingAccountCode = 'ACCOUNT_1' | 'ACCOUNT_2'
export type TaxMode = 'INTRA' | 'INTER' | 'NONE'
export type BillStatus = 'ISSUED' | string

export interface BillingAccount {
  id: string
  accountCode: BillingAccountCode
  displayName: string
  templateKey: string
  isConfigured: boolean
  isActive: boolean
}

export interface BillReceiver {
  name: string
  address: string
  mobile: string
  gstin: string
  stateCode: string
}

export interface BillSeller {
  businessName: string
  address: string
  mobile: string
  officePhone: string
  gstin: string
  logoUrl: string
  bankName: string
  accountName: string
  accountNumber: string
  ifscCode: string
}

export interface BillItemSnapshot {
  lineNumber: number
  description: string
  itemName: string
  hsnCode: string
  quantity: string
  rate: string
  amount: string
}

export interface Bill {
  id: string
  accountCode: BillingAccountCode
  templateKey: string
  invoiceNumber: string
  invoiceDate: string
  invoiceType: string
  status: BillStatus
  receiver: BillReceiver
  seller: BillSeller
  items: BillItemSnapshot[]
  totalQuantity: string
  subtotal: string
  discountPercent: string
  discountAmount: string
  taxableAmount: string
  cgstRate: string
  cgstAmount: string
  sgstRate: string
  sgstAmount: string
  igstRate: string
  igstAmount: string
  totalAfterTax: string
  amountInWords: string
  createdAt: string
}

export interface CreateBillItemInput {
  inventoryItemId?: string | null
  description: string
  itemName?: string
  hsnCode: string
  quantity: string
  rate: string
}

export interface CreateBillInput {
  idempotencyKey: string
  invoiceDate: string
  invoiceType: string
  receiver: BillReceiver
  discountPercent: string
  taxMode: TaxMode
  rates: {
    cgst: string
    sgst: string
    igst: string
  }
  items: CreateBillItemInput[]
}

export interface BillSummary {
  id: string
  invoiceNumber: string
  invoiceDate: string
  invoiceType: string
  receiverName: string
  totalAfterTax: string
  createdAt: string
}

export interface BillListParams {
  page?: number
  pageSize?: number
  search?: string
}

export interface BusinessProfile {
  businessName: string
  address: string
  mobile: string
  officePhone: string
  gstin: string
  logoUrl: string
  bankName: string
  accountName: string
  accountNumber: string
  ifscCode: string
}
