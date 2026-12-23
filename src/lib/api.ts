import type {
  AdminUser,
  ApiFieldError,
  ArchivedWeaver,
  BillingAccount,
  BillingAccountCode,
  Bill,
  BillListParams,
  BillSummary,
  BusinessProfile,
  CreateBillInput,
  CreateInventoryInput,
  CreateWeaverInput,
  InventoryItem,
  InventoryListParams,
  ListResult,
  PaginationMeta,
  UpdateWeaverInput,
  Weaver,
  WeaverListParams,
} from './types'
import type { AdvanceRow, MasterRow } from '../pages/masters/master-types'
import type { SavedEntry } from '../pages/sarees/sarees-types'

// Production API served through the HexTorq reverse proxy.
const API_BASE_URL = 'https://api.hextorq.tech/arulbalaaji-sales/api/v1'

export interface ApiErrorInit {
  status: number
  code: string
  message: string
  details?: ApiFieldError[]
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: ApiFieldError[]

  constructor(init: ApiErrorInit) {
    super(init.message)
    this.name = 'ApiError'
    this.status = init.status
    this.code = init.code
    this.details = init.details
  }
}

type UnauthorizedHandler = () => void

let unauthorizedHandler: UnauthorizedHandler | null = null

/** Registered by the auth provider so a 401 clears the session exactly once. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
  skipAuthRedirect?: boolean
}

interface ApiMeta extends Partial<PaginationMeta> {
  idempotentReplay?: boolean
}

interface ApiEnvelope<T> {
  data: T
  meta?: ApiMeta
}

const FALLBACK_MESSAGES: Record<number, string> = {
  400: 'Please correct the highlighted fields.',
  401: 'Your session has expired. Please sign in again.',
  403: 'You are not allowed to perform this action.',
  404: 'The requested record was not found.',
  409: 'This action conflicts with existing data.',
  429: 'Too many attempts. Please wait a moment and try again.',
  500: 'The server could not complete the request. Please try again.',
  502: 'The server is unavailable right now. Check that the backend is running and try again.',
  503: 'The server is unavailable right now. Check that the backend is running and try again.',
  504: 'The server took too long to respond. Please try again.',
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

function parseDetails(value: unknown): ApiFieldError[] | undefined {
  if (!Array.isArray(value)) return undefined
  const details: ApiFieldError[] = []
  for (const entry of value) {
    if (!isRecord(entry)) continue
    const message = typeof entry.message === 'string' ? entry.message : undefined
    if (!message) continue
    details.push({
      field: typeof entry.field === 'string' ? entry.field : undefined,
      message,
    })
  }
  return details.length > 0 ? details : undefined
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<ApiEnvelope<T>> {
  const { method = 'GET', body, signal, skipAuthRedirect = false } = options
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (isAbortError(error)) throw error
    throw new ApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message:
        'Unable to reach the server. Check your connection and that the backend is running, then try again.',
    })
  }

  if (response.status === 204) {
    return { data: undefined as T }
  }

  const text = await response.text()
  let payload: unknown = null
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = null
    }
  }

  if (!response.ok) {
    const errorBody = isRecord(payload) && isRecord(payload.error) ? payload.error : null
    const code =
      errorBody && typeof errorBody.code === 'string' ? errorBody.code : `HTTP_${response.status}`
    const message =
      errorBody && typeof errorBody.message === 'string' && errorBody.message.trim()
        ? errorBody.message
        : (FALLBACK_MESSAGES[response.status] ?? `The request failed (HTTP ${response.status}).`)
    const details = errorBody ? parseDetails(errorBody.details) : undefined

    if (
      response.status === 401 &&
      code === 'UNAUTHORIZED' &&
      !skipAuthRedirect &&
      unauthorizedHandler
    ) {
      unauthorizedHandler()
    }

    throw new ApiError({ status: response.status, code, message, details })
  }

  if (!isRecord(payload) || !('data' in payload)) {
    throw new ApiError({
      status: response.status,
      code: 'INVALID_RESPONSE',
      message: 'The server returned an unexpected response. Please try again.',
    })
  }

  return {
    data: payload.data as T,
    meta: isRecord(payload.meta) ? (payload.meta as ApiMeta) : undefined,
  }
}

function toQuery(params: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '') continue
    query.set(key, String(value))
  }
  const serialized = query.toString()
  return serialized ? `?${serialized}` : ''
}

function normalizeMeta(meta: ApiMeta | undefined, itemCount: number): PaginationMeta {
  const page = typeof meta?.page === 'number' ? meta.page : 1
  const pageSize = typeof meta?.pageSize === 'number' ? meta.pageSize : itemCount
  const total = typeof meta?.total === 'number' ? meta.total : itemCount
  const totalPages =
    typeof meta?.totalPages === 'number'
      ? meta.totalPages
      : pageSize > 0
        ? Math.ceil(total / pageSize)
        : 0
  return { page, pageSize, total, totalPages }
}

async function getData<T>(path: string, options?: RequestOptions): Promise<T> {
  const envelope = await request<T>(path, options)
  return envelope.data
}

async function listData<T>(
  path: string,
  options?: RequestOptions,
): Promise<ListResult<T>> {
  const envelope = await request<T[]>(path, options)
  const items = Array.isArray(envelope.data) ? envelope.data : []
  return { items, meta: normalizeMeta(envelope.meta, items.length) }
}

export const authApi = {
  async me(signal?: AbortSignal): Promise<AdminUser> {
    const envelope = await request<{ user: AdminUser }>('/auth/me', {
      signal,
      skipAuthRedirect: true,
    })
    return envelope.data.user
  },

  async login(username: string, password: string): Promise<AdminUser> {
    const envelope = await request<{ user: AdminUser }>('/auth/login', {
      method: 'POST',
      body: { username, password },
      skipAuthRedirect: true,
    })
    return envelope.data.user
  },

  async logout(): Promise<void> {
    await request<void>('/auth/logout', { method: 'POST', skipAuthRedirect: true })
  },
}

export const weaversApi = {
  list(params: WeaverListParams = {}, signal?: AbortSignal): Promise<ListResult<Weaver>> {
    return listData<Weaver>(
      `/weavers${toQuery({
        status: params.status ?? 'active',
        search: params.search,
        page: params.page,
        pageSize: params.pageSize,
      })}`,
      { signal },
    )
  },

  async listAllActive(signal?: AbortSignal): Promise<Weaver[]> {
    const all: Weaver[] = []
    let page = 1
    for (;;) {
      const result = await weaversApi.list({ status: 'active', page, pageSize: 100 }, signal)
      all.push(...result.items)
      if (result.items.length === 0 || page >= result.meta.totalPages || page >= 50) break
      page += 1
    }
    return all
  },

  get(id: string, signal?: AbortSignal): Promise<Weaver> {
    return getData<Weaver>(`/weavers/${encodeURIComponent(id)}`, { signal })
  },

  create(input: CreateWeaverInput): Promise<Weaver> {
    return getData<Weaver>('/weavers', { method: 'POST', body: input })
  },

  update(id: string, input: UpdateWeaverInput): Promise<Weaver> {
    return getData<Weaver>(`/weavers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: input,
    })
  },

  archive(id: string): Promise<ArchivedWeaver> {
    return getData<ArchivedWeaver>(`/weavers/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },
}

export const inventoryApi = {
  list(
    params: InventoryListParams = {},
    signal?: AbortSignal,
  ): Promise<ListResult<InventoryItem>> {
    return listData<InventoryItem>(
      `/inventory${toQuery({
        status: params.status ?? 'active',
        search: params.search,
        page: params.page,
        pageSize: params.pageSize,
      })}`,
      { signal },
    )
  },

  get(id: string, signal?: AbortSignal): Promise<InventoryItem> {
    return getData<InventoryItem>(`/inventory/${encodeURIComponent(id)}`, { signal })
  },

  create(input: CreateInventoryInput): Promise<InventoryItem> {
    return getData<InventoryItem>('/inventory', { method: 'POST', body: input })
  },
}

export const mastersApi = {
  list(kind: string, signal?: AbortSignal): Promise<MasterRow[]> {
    return getData(`/masters/${encodeURIComponent(kind)}`, { signal })
  },
  save(kind: string, id: string | null, values: Record<string, string>, advances: AdvanceRow[]): Promise<MasterRow> {
    const path = `/masters/${encodeURIComponent(kind)}${id ? `/${encodeURIComponent(id)}` : ''}`
    return getData(path, { method: id ? 'PATCH' : 'POST', body: { values, advances } })
  },
  remove(kind: string, id: string): Promise<void> {
    return getData(`/masters/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },
}

export const sareeEntriesApi = {
  list(signal?: AbortSignal): Promise<SavedEntry[]> { return getData('/saree-entries', { signal }) },
  get(id: string): Promise<SavedEntry & { lines: Array<{ id: string; siCode: string; refCode: string; description: string; qty: string; image: { name: string; data: string } | null }>; inventory: Array<{ sareeCode: string; date: string; weaverName: string; description: string; qty: string; status: 'SOLD' | 'AVAILABLE'; price: string; customerName: string; billedCompany: string; billNo: string }>; activityLog: Array<{ sareeCode: string; event: 'SOLD' | 'RETURNED'; date: string; time: string; company: string; invoiceNo: string; customerName: string; price: string; reason: string; returned: boolean }> }> { return getData(`/saree-entries/${encodeURIComponent(id)}`) },
  nextSiCode(signal?: AbortSignal): Promise<{ siCode: string }> { return getData('/saree-entries/next-si-code', { signal }) },
  create(input: unknown): Promise<SavedEntry[]> { return getData('/saree-entries', { method: 'POST', body: input }) },
  remove(id: string): Promise<void> { return getData(`/saree-entries/${encodeURIComponent(id)}`, { method: 'DELETE' }) },
}

export type BusinessCompany = 'sp-arul-baalaji-silks' | 'sri-laxmi-traders'
export type BusinessRecordKind = 'raw-material-purchase' | 'raw-material-purchase-return' | 'third-party-purchase' | 'third-party-purchase-return' | 'weaver-sarees' | 'sales-entry' | 'return-credit-debit-note' | 'payment-entry' | 'stock-barcode'
export interface BusinessRecord { id: string; date: string; values: Record<string, string>; createdAt: string }
export interface SareeAvailability { sareeCode: string; available: boolean; reason?: string; description?: string; qty?: string; weaverName?: string }
export interface PosSaleLine { sareeCode: string; price: string; qty: string; discountPercent: string; taxPercent: string }
export interface ReturnLookupSale { id: string; date: string; company: string; values: Record<string, string> }
export interface SareeInventoryRow { id: string; sareeCode: string; refCode: string; date: string; weaverName: string; description: string; qty: string; status: 'AVAILABLE' | 'SOLD'; sale: { date: string; company: string; customerName: string; invoiceNo: string; price: string } | null }
export const sareeInventoryApi = {
  list(params: { search?: string; status?: 'all' | 'available' | 'sold'; company?: 'all' | BusinessCompany; customer?: string; from?: string; to?: string } = {}, signal?: AbortSignal): Promise<SareeInventoryRow[]> {
    return getData(`/saree-inventory${toQuery(params)}`, { signal })
  },
}
export const businessRecordsApi = {
  createPayment(company: BusinessCompany, input: { invoiceNo: string; date: string; amount: string; mode: string; referenceNo: string; notes: string }): Promise<BusinessRecord> { return getData(`/business-records/${company}/payment-entry`, { method: 'POST', body: input }) },
  lookupReturn(company: BusinessCompany, query: string): Promise<ReturnLookupSale[]> { return getData(`/business-records/${company}/return-credit-debit-note/lookup?query=${encodeURIComponent(query)}`) },
  returnSales(company: BusinessCompany, saleRecordIds: string[], reason: string): Promise<BusinessRecord[]> { return getData(`/business-records/${company}/return-credit-debit-note/return`, { method: 'POST', body: { saleRecordIds, reason } }) },
  lookupPurchaseReturn(company: BusinessCompany, kind: 'raw-material-purchase-return' | 'third-party-purchase-return', invoiceNo: string): Promise<BusinessRecord[]> { return getData(`/business-records/${company}/${kind}/purchase-lookup?invoiceNo=${encodeURIComponent(invoiceNo)}`) },
  returnPurchases(company: BusinessCompany, kind: 'raw-material-purchase-return' | 'third-party-purchase-return', purchaseRecordIds: string[], reason: string): Promise<BusinessRecord[]> { return getData(`/business-records/${company}/${kind}/purchase-return`, { method: 'POST', body: { purchaseRecordIds, reason } }) },
  checkSaree(company: BusinessCompany, sareeCode: string): Promise<SareeAvailability> { return getData(`/business-records/${company}/sales-entry/check/${encodeURIComponent(sareeCode)}`) },
  nextPosInvoice(company: BusinessCompany): Promise<{ invoiceNo: string }> { return getData(`/business-records/${company}/sales-entry/next-invoice-number`) },
  createPosSale(company: BusinessCompany, input: { date: string; customerName: string; creditDays: string; lines: PosSaleLine[] }): Promise<BusinessRecord[]> { return getData(`/business-records/${company}/sales-entry/pos`, { method: 'POST', body: input }) },
  list(company: BusinessCompany, kind: BusinessRecordKind, params: { from?: string; to?: string } = {}, signal?: AbortSignal): Promise<BusinessRecord[]> {
    const query = new URLSearchParams()
    if (params.from) query.set('from', params.from)
    if (params.to) query.set('to', params.to)
    return getData(`/business-records/${company}/${kind}${query.size ? `?${query}` : ''}`, { signal })
  },
  create(company: BusinessCompany, kind: BusinessRecordKind, input: { date: string; values: Record<string, string> }): Promise<BusinessRecord> {
    return getData(`/business-records/${company}/${kind}`, { method: 'POST', body: input })
  },
  update(company: BusinessCompany, kind: BusinessRecordKind, id: string, input: { date: string; values: Record<string, string> }): Promise<BusinessRecord> {
    return getData(`/business-records/${company}/${kind}/${encodeURIComponent(id)}`, { method: 'PATCH', body: input })
  },
  remove(company: BusinessCompany, kind: BusinessRecordKind, id: string): Promise<void> {
    return getData(`/business-records/${company}/${kind}/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },
}
export type CompanyInvoiceProfile = Record<string, string>
export const companyInvoiceProfilesApi = {
  get(company: BusinessCompany): Promise<CompanyInvoiceProfile> { return getData(`/company-invoice-profiles/${company}`) },
  save(company: BusinessCompany, values: CompanyInvoiceProfile): Promise<CompanyInvoiceProfile> { return getData(`/company-invoice-profiles/${company}`, { method: 'PATCH', body: { values } }) },
}

export const billingAccountsApi = {
  list(signal?: AbortSignal): Promise<BillingAccount[]> {
    return getData<BillingAccount[]>('/billing-accounts', { signal })
  },
}

export interface CreateBillResult {
  bill: Bill
  idempotentReplay: boolean
}

export const billsApi = {
  async create(accountKey: BillingAccountCode, input: CreateBillInput): Promise<CreateBillResult> {
    const envelope = await request<Bill>(
      `/billing-accounts/${encodeURIComponent(accountKey)}/bills`,
      { method: 'POST', body: input },
    )
    return { bill: envelope.data, idempotentReplay: envelope.meta?.idempotentReplay === true }
  },

  history(
    accountKey: BillingAccountCode,
    params: BillListParams = {},
    signal?: AbortSignal,
  ): Promise<ListResult<BillSummary>> {
    return listData<BillSummary>(
      `/billing-accounts/${encodeURIComponent(accountKey)}/bills${toQuery({
        page: params.page,
        pageSize: params.pageSize,
        search: params.search,
      })}`,
      { signal },
    )
  },

  get(id: string, signal?: AbortSignal): Promise<Bill> {
    return getData<Bill>(`/bills/${encodeURIComponent(id)}`, { signal })
  },

  printData(id: string, signal?: AbortSignal): Promise<Bill> {
    return getData<Bill>(`/bills/${encodeURIComponent(id)}/print-data`, { signal })
  },
}

export const businessProfileApi = {
  get(signal?: AbortSignal): Promise<BusinessProfile> {
    return getData<BusinessProfile>('/business-profile', { signal })
  },
}

/** Convenience for form validation: returns the first message for a named field. */
export function fieldErrorFrom(error: unknown, fieldName: string): string | undefined {
  if (!(error instanceof ApiError) || !error.details) return undefined
  const match = error.details.find(
    (detail) =>
      detail.field === fieldName ||
      detail.field === `body.${fieldName}` ||
      detail.field?.endsWith(`.${fieldName}`),
  )
  return match?.message
}
