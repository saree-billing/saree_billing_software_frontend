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
import { readCachedRequest, writeCachedRequest } from './api-cache'
import { beginApiLoading } from './api-loading'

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
  /** Cache GET responses in localStorage. Defaults to true. */
  cache?: boolean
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

function getRequestLoadingLabel(path: string, method: NonNullable<RequestOptions['method']>): string {
  const endpoint = path.split('?')[0]
  if (endpoint === '/auth/me') return 'Checking your session…'
  if (endpoint === '/auth/login') return 'Signing you in…'
  if (endpoint === '/auth/logout') return 'Signing you out…'
  if (endpoint.includes('/weavers/')) return method === 'GET' ? 'Loading weaver details…' : method === 'DELETE' ? 'Removing weaver…' : 'Updating weaver…'
  if (endpoint === '/weavers') return method === 'POST' ? 'Saving weaver…' : 'Loading weavers…'
  if (endpoint.includes('/saree-entries/next-si-code')) return 'Preparing saree code…'
  if (endpoint.includes('/saree-entries/')) return method === 'DELETE' ? 'Removing saree entry…' : 'Loading saree entry details…'
  if (endpoint === '/saree-entries') return method === 'POST' ? 'Saving saree entry…' : 'Loading saree entries…'
  if (endpoint.startsWith('/inventory')) return endpoint === '/inventory' && method === 'POST' ? 'Saving inventory…' : 'Loading inventory…'
  if (endpoint.includes('/sales-entry/check/')) return 'Checking saree availability…'
  if (endpoint.includes('/next-invoice-number')) return 'Preparing invoice number…'
  if (endpoint.includes('/lookup') || endpoint.includes('/purchase-lookup')) return 'Looking up invoice details…'
  if (endpoint.includes('/print-data')) return 'Preparing invoice for print…'
  if (endpoint.includes('/return')) return method === 'GET' ? 'Loading return details…' : 'Saving return details…'
  if (endpoint.includes('/payment-entry')) return method === 'POST' ? 'Saving payment entry…' : 'Loading payment entries…'
  if (endpoint.includes('/business-records/')) return method === 'POST' ? 'Saving record…' : method === 'PATCH' ? 'Updating record…' : method === 'DELETE' ? 'Removing record…' : 'Loading records…'
  if (endpoint.includes('/masters/')) return method === 'POST' ? 'Saving master details…' : method === 'PATCH' ? 'Updating master details…' : method === 'DELETE' ? 'Removing master details…' : 'Loading master details…'
  if (endpoint.includes('/bills/')) return 'Loading bill details…'
  if (endpoint.includes('/billing-accounts')) return 'Loading billing accounts…'
  if (endpoint.includes('/business-profile')) return 'Loading business profile…'
  return method === 'GET' ? 'Loading data…' : method === 'DELETE' ? 'Removing details…' : 'Saving details…'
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
  const {
    method = 'GET',
    body,
    signal,
    skipAuthRedirect = false,
    cache: cacheResponse = true,
  } = options
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response: Response
  const finishLoading = beginApiLoading(getRequestLoadingLabel(path, method))
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    finishLoading()
    if (isAbortError(error)) throw error
    throw new ApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message:
        'Unable to reach the server. Check your connection and that the backend is running, then try again.',
    })
  }
  finishLoading()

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

  const data = payload.data as T
  const meta = isRecord(payload.meta) ? (payload.meta as ApiMeta) : undefined

  if (method === 'GET' && cacheResponse) {
    const cached = readCachedRequest<T>(path)
    if (cached) {
      try {
        if (JSON.stringify(cached.data) === JSON.stringify(data)) {
          writeCachedRequest(path, { data: cached.data, meta })
          // Keep the cached object reference so React state does not reset
          // pagination when the background refresh returned identical data.
          return { data: cached.data, meta }
        }
      } catch {
        // Fall through and replace the cache with the fresh response.
      }
    }
    writeCachedRequest(path, { data, meta })
  }

  return { data, meta }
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

function readCachedData<T>(path: string): T | undefined {
  return readCachedRequest<T>(path)?.data
}

function readCachedList<T>(path: string): ListResult<T> | undefined {
  const cached = readCachedRequest<T[]>(path)
  if (!cached) return undefined
  const items = Array.isArray(cached.data) ? cached.data : []
  return { items, meta: normalizeMeta(cached.meta as ApiMeta | undefined, items.length) }
}

export const authApi = {
  async me(signal?: AbortSignal): Promise<AdminUser> {
    const envelope = await request<{ user: AdminUser }>('/auth/me', {
      signal,
      skipAuthRedirect: true,
      cache: false,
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

function weaverListPath(params: WeaverListParams = {}): string {
  return `/weavers${toQuery({
    status: params.status ?? 'active',
    search: params.search,
    page: params.page,
    pageSize: params.pageSize,
  })}`
}

export const weaversApi = {
  list(params: WeaverListParams = {}, signal?: AbortSignal): Promise<ListResult<Weaver>> {
    return listData<Weaver>(weaverListPath(params), { signal })
  },

  /** Synchronous cache lookup for first paint while `list()` refreshes in the background. */
  peekList(params: WeaverListParams = {}): ListResult<Weaver> | undefined {
    return readCachedList<Weaver>(weaverListPath(params))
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

  peekGet(id: string): Weaver | undefined {
    return readCachedData<Weaver>(`/weavers/${encodeURIComponent(id)}`)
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

function inventoryListPath(params: InventoryListParams = {}): string {
  return `/inventory${toQuery({
    status: params.status ?? 'active',
    search: params.search,
    page: params.page,
    pageSize: params.pageSize,
  })}`
}

export const inventoryApi = {
  list(
    params: InventoryListParams = {},
    signal?: AbortSignal,
  ): Promise<ListResult<InventoryItem>> {
    return listData<InventoryItem>(inventoryListPath(params), { signal })
  },

  peekList(params: InventoryListParams = {}): ListResult<InventoryItem> | undefined {
    return readCachedList<InventoryItem>(inventoryListPath(params))
  },

  get(id: string, signal?: AbortSignal): Promise<InventoryItem> {
    return getData<InventoryItem>(`/inventory/${encodeURIComponent(id)}`, { signal })
  },

  peekGet(id: string): InventoryItem | undefined {
    return readCachedData<InventoryItem>(`/inventory/${encodeURIComponent(id)}`)
  },

  create(input: CreateInventoryInput): Promise<InventoryItem> {
    return getData<InventoryItem>('/inventory', { method: 'POST', body: input })
  },
}

function masterListPath(kind: string): string {
  return `/masters/${encodeURIComponent(kind)}`
}

export const mastersApi = {
  list(kind: string, signal?: AbortSignal): Promise<MasterRow[]> {
    return getData(masterListPath(kind), { signal })
  },
  peekList(kind: string): MasterRow[] | undefined {
    return readCachedData<MasterRow[]>(masterListPath(kind))
  },
  save(kind: string, id: string | null, values: Record<string, string>, advances: AdvanceRow[]): Promise<MasterRow> {
    const path = `/masters/${encodeURIComponent(kind)}${id ? `/${encodeURIComponent(id)}` : ''}`
    return getData(path, { method: id ? 'PATCH' : 'POST', body: { values, advances } })
  },
  remove(kind: string, id: string): Promise<void> {
    return getData(`/masters/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },
}

export type SareeEntryDetail = SavedEntry & { lines: Array<{ id: string; siCode: string; refCode: string; description: string; qty: string; image: { name: string; data: string } | null }>; inventory: Array<{ sareeCode: string; date: string; weaverName: string; description: string; qty: string; status: 'SOLD' | 'AVAILABLE'; price: string; customerName: string; billedCompany: string; billNo: string }>; activityLog: Array<{ sareeCode: string; event: 'SOLD' | 'RETURNED'; date: string; time: string; company: string; invoiceNo: string; customerName: string; price: string; reason: string; returned: boolean }> }

export const sareeEntriesApi = {
  list(signal?: AbortSignal): Promise<SavedEntry[]> { return getData('/saree-entries', { signal }) },
  peekList(): SavedEntry[] | undefined { return readCachedData<SavedEntry[]>('/saree-entries') },
  get(id: string): Promise<SareeEntryDetail> { return getData<SareeEntryDetail>(`/saree-entries/${encodeURIComponent(id)}`) },
  peekGet(id: string): SareeEntryDetail | undefined { return readCachedData<SareeEntryDetail>(`/saree-entries/${encodeURIComponent(id)}`) },
  nextSiCode(signal?: AbortSignal): Promise<{ siCode: string }> { return getData('/saree-entries/next-si-code', { signal, cache: false }) },
  create(input: unknown): Promise<SavedEntry[]> { return getData('/saree-entries', { method: 'POST', body: input }) },
  remove(id: string): Promise<void> { return getData(`/saree-entries/${encodeURIComponent(id)}`, { method: 'DELETE' }) },
}

export type BusinessCompany = 'sp-arul-baalaji-silks' | 'sri-laxmi-traders'
export type BusinessRecordKind = 'raw-material-purchase' | 'raw-material-purchase-return' | 'third-party-purchase' | 'third-party-purchase-return' | 'weaver-sarees' | 'sales-entry' | 'return-credit-debit-note' | 'payment-entry' | 'third-party-payment'
export interface BusinessRecord { id: string; date: string; values: Record<string, string>; createdAt: string }
export interface ThirdPartyLedgerStatement {
  company: { name: string; address: string; mobile: string }
  party: { id: string; name: string; gstin: string; address: string }
  mode: 'GST' | 'NON_GST'
  from: string
  to: string
  openingBalance: string
  rows: Array<{ id: string; date: string; particulars: string; credit: string; debit: string; closingBalance: string }>
  totalCredit: string
  totalDebit: string
  closingBalance: string
}
export interface SareeAvailability { sareeCode: string; available: boolean; reason?: string; description?: string; qty?: string; weaverName?: string; basePrice?: string }
export interface PosSaleLine { sareeCode: string; price: string; qty: string; discountPercent: string; taxPercent: string; marginPercent?: string }
export interface ReturnLookupSale { id: string; date: string; company: string; values: Record<string, string> }
export interface SareeInventoryRow { id: string; sareeCode: string; refCode: string; date: string; weaverName: string; basePrice?: string; description: string; qty: string; status: 'AVAILABLE' | 'SOLD'; sale: { date: string; company: string; customerName: string; invoiceNo: string; price: string } | null }
function sareeInventoryPath(params: { search?: string; status?: 'all' | 'available' | 'sold'; company?: 'all' | BusinessCompany; customer?: string; from?: string; to?: string } = {}): string {
  return `/saree-inventory${toQuery(params)}`
}

export const sareeInventoryApi = {
  list(params: { search?: string; status?: 'all' | 'available' | 'sold'; company?: 'all' | BusinessCompany; customer?: string; from?: string; to?: string } = {}, signal?: AbortSignal): Promise<SareeInventoryRow[]> {
    return getData(sareeInventoryPath(params), { signal })
  },
  peekList(params: { search?: string; status?: 'all' | 'available' | 'sold'; company?: 'all' | BusinessCompany; customer?: string; from?: string; to?: string } = {}): SareeInventoryRow[] | undefined {
    return readCachedData<SareeInventoryRow[]>(sareeInventoryPath(params))
  },
}

function businessRecordsListPath(company: BusinessCompany, kind: BusinessRecordKind, params: { from?: string; to?: string } = {}): string {
  const query = new URLSearchParams()
  if (params.from) query.set('from', params.from)
  if (params.to) query.set('to', params.to)
  const serialized = query.toString()
  return `/business-records/${company}/${kind}${serialized ? `?${serialized}` : ''}`
}

export const businessRecordsApi = {
  thirdPartyLedger(company: BusinessCompany, input: { partyId: string; mode: 'GST' | 'NON_GST'; from: string; to: string }, signal?: AbortSignal): Promise<ThirdPartyLedgerStatement> {
    const query = new URLSearchParams(input)
    return getData(`/business-records/${company}/third-party-ledger?${query.toString()}`, { signal, cache: false })
  },
  createPayment(company: BusinessCompany, input: { invoiceNo: string; date: string; amount: string; mode: string; notes: string }): Promise<BusinessRecord> { return getData(`/business-records/${company}/payment-entry`, { method: 'POST', body: input }) },
  createThirdPartyPayment(company: BusinessCompany, input: { purchaseId: string; date: string; amount: string; mode: string; notes: string }): Promise<BusinessRecord> { return getData(`/business-records/${company}/third-party-payment`, { method: 'POST', body: input }) },
  createCustomerPayment(company: BusinessCompany, input: { customerName: string; date: string; amount: string; mode: string; notes: string }): Promise<{ records: BusinessRecord[]; allocations: Array<{ invoiceNo: string; amount: number; outstanding: number }>; unappliedAmount: string }> { return getData(`/business-records/${company}/customer-payment-entry`, { method: 'POST', body: input }) },
  lookupReturn(company: BusinessCompany, query: string): Promise<ReturnLookupSale[]> { return getData(`/business-records/${company}/return-credit-debit-note/lookup?query=${encodeURIComponent(query)}`, { cache: false }) },
  returnSales(company: BusinessCompany, saleRecordIds: string[], reason: string): Promise<BusinessRecord[]> { return getData(`/business-records/${company}/return-credit-debit-note/return`, { method: 'POST', body: { saleRecordIds, reason } }) },
  lookupPurchaseReturn(company: BusinessCompany, kind: 'raw-material-purchase-return' | 'third-party-purchase-return', invoiceNo: string): Promise<BusinessRecord[]> { return getData(`/business-records/${company}/${kind}/purchase-lookup?invoiceNo=${encodeURIComponent(invoiceNo)}`, { cache: false }) },
  returnPurchases(company: BusinessCompany, kind: 'raw-material-purchase-return' | 'third-party-purchase-return', purchaseRecordIds: string[], reason: string): Promise<BusinessRecord[]> { return getData(`/business-records/${company}/${kind}/purchase-return`, { method: 'POST', body: { purchaseRecordIds, reason } }) },
  returnThirdPartyPurchaseLines(company: BusinessCompany, purchaseId: string, lineIndexes: number[], reason: string): Promise<BusinessRecord> { return getData(`/business-records/${company}/third-party-purchase-return/lines`, { method: 'POST', body: { purchaseId, lineIndexes, reason } }) },
  checkSaree(company: BusinessCompany, sareeCode: string): Promise<SareeAvailability> { return getData(`/business-records/${company}/sales-entry/check/${encodeURIComponent(sareeCode)}`, { cache: false }) },
  nextPosInvoice(company: BusinessCompany): Promise<{ invoiceNo: string }> { return getData(`/business-records/${company}/sales-entry/next-invoice-number`, { cache: false }) },
  createPosSale(company: BusinessCompany, input: { date: string; customerName: string; creditDays: string; lines: PosSaleLine[] }): Promise<BusinessRecord[]> { return getData(`/business-records/${company}/sales-entry/pos`, { method: 'POST', body: input }) },
  list(company: BusinessCompany, kind: BusinessRecordKind, params: { from?: string; to?: string } = {}, signal?: AbortSignal): Promise<BusinessRecord[]> {
    return getData(businessRecordsListPath(company, kind, params), { signal })
  },
  peekList(company: BusinessCompany, kind: BusinessRecordKind, params: { from?: string; to?: string } = {}): BusinessRecord[] | undefined {
    return readCachedData<BusinessRecord[]>(businessRecordsListPath(company, kind, params))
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
function companyInvoiceProfilePath(company: BusinessCompany): string {
  return `/company-invoice-profiles/${company}`
}
export const companyInvoiceProfilesApi = {
  get(company: BusinessCompany): Promise<CompanyInvoiceProfile> { return getData(companyInvoiceProfilePath(company)) },
  peekGet(company: BusinessCompany): CompanyInvoiceProfile | undefined { return readCachedData<CompanyInvoiceProfile>(companyInvoiceProfilePath(company)) },
  async save(company: BusinessCompany, values: CompanyInvoiceProfile): Promise<CompanyInvoiceProfile> {
    const path = companyInvoiceProfilePath(company)
    const saved = await getData<CompanyInvoiceProfile>(path, { method: 'PATCH', body: { values } })
    writeCachedRequest(path, { data: saved })
    return saved
  },
}

export const billingAccountsApi = {
  list(signal?: AbortSignal): Promise<BillingAccount[]> {
    return getData<BillingAccount[]>('/billing-accounts', { signal })
  },
  peekList(): BillingAccount[] | undefined {
    return readCachedData<BillingAccount[]>('/billing-accounts')
  },
}

export interface CreateBillResult {
  bill: Bill
  idempotentReplay: boolean
}

function billHistoryPath(accountKey: BillingAccountCode, params: BillListParams = {}): string {
  return `/billing-accounts/${encodeURIComponent(accountKey)}/bills${toQuery({
    page: params.page,
    pageSize: params.pageSize,
    search: params.search,
  })}`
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
    return listData<BillSummary>(billHistoryPath(accountKey, params), { signal })
  },

  peekHistory(
    accountKey: BillingAccountCode,
    params: BillListParams = {},
  ): ListResult<BillSummary> | undefined {
    return readCachedList<BillSummary>(billHistoryPath(accountKey, params))
  },

  get(id: string, signal?: AbortSignal): Promise<Bill> {
    return getData<Bill>(`/bills/${encodeURIComponent(id)}`, { signal })
  },

  peekGet(id: string): Bill | undefined {
    return readCachedData<Bill>(`/bills/${encodeURIComponent(id)}`)
  },

  printData(id: string, signal?: AbortSignal): Promise<Bill> {
    return getData<Bill>(`/bills/${encodeURIComponent(id)}/print-data`, { signal })
  },

  peekPrintData(id: string): Bill | undefined {
    return readCachedData<Bill>(`/bills/${encodeURIComponent(id)}/print-data`)
  },
}

export const businessProfileApi = {
  get(signal?: AbortSignal): Promise<BusinessProfile> {
    return getData<BusinessProfile>('/business-profile', { signal })
  },
  peekGet(): BusinessProfile | undefined {
    return readCachedData<BusinessProfile>('/business-profile')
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
