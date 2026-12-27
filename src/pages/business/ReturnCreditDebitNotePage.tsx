import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { CirclePlus, Printer, Search, Undo2 } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Modal } from '../../components/ui/Modal'
import { SearchableSelect } from '../../components/ui/SearchableSelect'
import { EmptyState, LoadingState, Toast } from '../../components/ui/States'
import { TableViewFooter } from '../../components/TableViewFooter'
import {
  businessRecordsApi,
  type BusinessCompany,
  type BusinessRecord,
  type ReturnLookupSale,
} from '../../lib/api'
import { formatCurrency } from '../../lib/format'
import './business-modules.css'

const companyName = (company: BusinessCompany) =>
  company === 'sp-arul-baalaji-silks' ? 'S P Arul Baalaji Silks' : 'Sri Laxmi Traders'
const today = () => new Date().toISOString().slice(0, 10)

type ReturnHistoryRow = {
  id: string
  date: string
  invoiceNo: string
  customerName: string
  sareeCode: string
  qty: number
  total: number
  gst: number
  net: number
  reason: string
}

const makeHistoryRows = (records: BusinessRecord[]): ReturnHistoryRow[] =>
  records
    .map((record) => {
      const values = record.values
      const total =
        Number(values.price || 0) *
        Number(values.qty || 0) *
        (1 - Number(values.discountPercent || 0) / 100)
      const hasSavedSplit =
        values.cgstAmount !== undefined ||
        values.sgstAmount !== undefined ||
        values.igstAmount !== undefined
      const gst = hasSavedSplit
        ? Number(values.cgstAmount || 0) +
          Number(values.sgstAmount || 0) +
          Number(values.igstAmount || 0)
        : (total * Number(values.taxPercent || 0)) / 100
      return {
        id: record.id,
        date: record.date,
        invoiceNo: values.invoiceNo || values.originalInvoiceNo || '—',
        customerName: values.customerName || '—',
        sareeCode: values.sareeCode || values.siCode || '—',
        qty: Number(values.qty || 0),
        total,
        gst,
        net: total + gst,
        reason: values.returnReason || '—',
      }
    })
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.invoiceNo.localeCompare(a.invoiceNo),
    )

export function ReturnCreditDebitNotePage({ company }: { company: BusinessCompany }) {
  const [query, setQuery] = useState('')
  const [rows, setRows] = useState<ReturnLookupSale[] | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [reason, setReason] = useState('')
  const [searching, setSearching] = useState(false)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  )
  const [confirm, setConfirm] = useState<'save' | 'clear' | 'close' | null>(null)
  const [returnOpen, setReturnOpen] = useState(false)

  const [history, setHistory] = useState<BusinessRecord[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyPage, setHistoryPage] = useState(1)
  const [historyPageSize, setHistoryPageSize] = useState(10)
  const [month, setMonth] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [printing, setPrinting] = useState(false)

  const [salesRecords, setSalesRecords] = useState<BusinessRecord[]>([])
  const [salesLoading, setSalesLoading] = useState(true)

  useLayoutEffect(() => {
    const controller = new AbortController()
    const cachedSales = businessRecordsApi.peekList(company, 'sales-entry')
    if (cachedSales) {
      setSalesRecords(cachedSales)
      setSalesLoading(false)
    } else {
      setSalesRecords([])
      setSalesLoading(true)
    }
    businessRecordsApi
      .list(company, 'sales-entry', {}, controller.signal)
      .then((fresh) => {
        if (!controller.signal.aborted) setSalesRecords(fresh)
      })
      .catch(() => undefined)
      .finally(() => {
        if (!controller.signal.aborted) setSalesLoading(false)
      })
    return () => controller.abort()
  }, [company])

  useLayoutEffect(() => {
    const controller = new AbortController()
    const cached = businessRecordsApi.peekList(company, 'return-credit-debit-note')
    if (cached) {
      setHistory(cached)
      setHistoryLoading(false)
    } else {
      setHistory([])
      setHistoryLoading(true)
    }
    businessRecordsApi
      .list(company, 'return-credit-debit-note', {}, controller.signal)
      .then((fresh) => {
        if (!controller.signal.aborted) setHistory(fresh)
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setNotice({
            tone: 'error',
            text:
              error instanceof Error ? error.message : 'Unable to load sales return history.',
          })
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setHistoryLoading(false)
      })
    return () => controller.abort()
  }, [company])

  const historyRows = useMemo(() => makeHistoryRows(history), [history])
  const reportRows = useMemo(
    () =>
      historyRows.filter(
        (row) =>
          (!month || row.date.startsWith(month)) &&
          (!fromDate || row.date >= fromDate) &&
          (!toDate || row.date <= toDate),
      ),
    [historyRows, month, fromDate, toDate],
  )
  const reportTotals = useMemo(
    () =>
      reportRows.reduce(
        (sum, row) => ({
          qty: sum.qty + row.qty,
          total: sum.total + row.total,
          gst: sum.gst + row.gst,
          net: sum.net + row.net,
        }),
        { qty: 0, total: 0, gst: 0, net: 0 },
      ),
    [reportRows],
  )
  const returnedSaleIds = useMemo(
    () =>
      new Set(
        history
          .map((record) => record.values.originalSaleId?.trim())
          .filter((id): id is string => Boolean(id)),
      ),
    [history],
  )
  const invoiceOptions = useMemo(() => {
    const invoices = new Map<string, { invoiceNo: string; customerName: string; date: string }>()
    for (const record of salesRecords) {
      const values = record.values
      if (values.returned === 'true' || returnedSaleIds.has(record.id)) continue
      const invoiceNo = (values.invoiceNo ?? '').trim()
      if (!invoiceNo) continue
      const existing = invoices.get(invoiceNo)
      if (!existing) {
        invoices.set(invoiceNo, {
          invoiceNo,
          customerName: values.customerName ?? '',
          date: record.date,
        })
      } else if (!existing.customerName && values.customerName) {
        existing.customerName = values.customerName
      }
    }
    return [...invoices.values()]
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) ||
          b.invoiceNo.localeCompare(a.invoiceNo, undefined, { numeric: true }),
      )
      .map((invoice) => ({
        value: invoice.invoiceNo,
        label: `${invoice.invoiceNo} — ${invoice.customerName || 'Unknown customer'}`,
      }))
  }, [salesRecords, returnedSaleIds])

  useEffect(() => {
    setHistoryPage(1)
  }, [reportRows.length, historyPageSize, company, month, fromDate, toDate])

  const historyPageCount = Math.max(1, Math.ceil(reportRows.length / historyPageSize))
  const safeHistoryPage = Math.min(historyPage, historyPageCount)
  const historyPageRows = reportRows.slice(
    (safeHistoryPage - 1) * historyPageSize,
    safeHistoryPage * historyPageSize,
  )
  const visibleReportRows = printing ? reportRows : historyPageRows

  const clearAll = () => {
    setQuery('')
    setRows(null)
    setSelected([])
    setReason('')
    setNotice(null)
  }

  const isDirty = () =>
    Boolean(query.trim() || rows !== null || selected.length || reason.trim())

  const openReturnModal = () => {
    clearAll()
    setReturnOpen(true)
    void businessRecordsApi
      .list(company, 'sales-entry')
      .then(setSalesRecords)
      .catch(() => undefined)
  }

  const closeReturnModal = () => {
    if (searching || saving) return
    clearAll()
    setReturnOpen(false)
  }

  const requestClear = () => {
    if (searching || saving) return
    if (isDirty()) setConfirm('clear')
    else clearAll()
  }

  const requestReturnClose = () => {
    if (searching || saving) return
    if (isDirty()) setConfirm('close')
    else closeReturnModal()
  }

  const search = async (invoiceQuery?: string) => {
    const target = (invoiceQuery ?? query).trim()
    if (!target) {
      setNotice({ tone: 'error', text: 'Select the original Invoice Number.' })
      return
    }
    setSearching(true)
    setNotice(null)
    try {
      const found = await businessRecordsApi.lookupReturn(company, target)
      setRows(found)
      setSelected([])
    } catch (error) {
      setNotice({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Unable to find the original sale.',
      })
      setRows([])
    } finally {
      setSearching(false)
    }
  }

  const requestSave = () => {
    if (!selected.length) {
      setNotice({ tone: 'error', text: 'Select at least one SI Code to return.' })
      return
    }
    setConfirm('save')
  }

  const returnItems = async () => {
    if (!selected.length) {
      setNotice({ tone: 'error', text: 'Select at least one SI Code to return.' })
      return
    }
    setSaving(true)
    try {
      const returned = await businessRecordsApi.returnSales(company, selected, reason)
      setNotice({
        tone: 'success',
        text: `${returned.length} SI Code${returned.length === 1 ? '' : 's'} returned. The stock is available for sale again.`,
      })
      setHistory((current) => [
        ...returned,
        ...current.filter((item) => !returned.some((record) => record.id === item.id)),
      ])
      void businessRecordsApi
        .list(company, 'return-credit-debit-note')
        .then(setHistory)
        .catch(() => undefined)
      void businessRecordsApi
        .list(company, 'sales-entry')
        .then(setSalesRecords)
        .catch(() => undefined)
      setRows(null)
      setSelected([])
      setQuery('')
      setReason('')
      setReturnOpen(false)
    } catch (error) {
      setNotice({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Unable to complete the return.',
      })
    } finally {
      setSaving(false)
    }
  }

  const toggle = (id: string) =>
    setSelected((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    )

  const amounts = (row: ReturnLookupSale) => {
    const values = row.values
    const total =
      Number(values.price || 0) *
      Number(values.qty || 0) *
      (1 - Number(values.discountPercent || 0) / 100)
    const hasSavedSplit =
      values.cgstAmount !== undefined ||
      values.sgstAmount !== undefined ||
      values.igstAmount !== undefined
    const gst = hasSavedSplit
      ? Number(values.cgstAmount || 0) +
        Number(values.sgstAmount || 0) +
        Number(values.igstAmount || 0)
      : (total * Number(values.taxPercent || 0)) / 100
    return { total, gst, net: total + gst }
  }

  const totals = useMemo(
    () =>
      (rows ?? [])
        .filter((row) => selected.includes(row.id))
        .reduce(
          (sum, row) => {
            const value = amounts(row)
            return {
              qty: sum.qty + Number(row.values.qty || 0),
              total: sum.total + value.total,
              gst: sum.gst + value.gst,
              net: sum.net + value.net,
            }
          },
          { qty: 0, total: 0, gst: 0, net: 0 },
        ),
    [rows, selected],
  )

  const original = rows?.[0]

  return (
    <div className="master-page records-page return-page">
      {notice ? (
        <Toast tone={notice.tone} onDismiss={() => setNotice(null)}>
          {notice.text}
        </Toast>
      ) : null}

      <section className="master-grid-section">
        <div className="return-page__header">
          <div className="return-page__heading">
            <div className="master-list-title-row">
              <h2 className="master-grid-title">Sales Entry Return</h2>
              <span className="master-count">{companyName(company)}</span>
            </div>
            <div className="return-history-title-row">
              <h3 className="return-history-title">Sales Return Report</h3>
              <span className="master-count">{reportRows.length}</span>
            </div>
          </div>
          <div className="return-page__actions business-header-actions">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setPrinting(true)
                window.setTimeout(() => {
                  window.print()
                  window.setTimeout(() => setPrinting(false), 300)
                }, 0)
              }}
            >
              <Printer size={16} aria-hidden="true" /> Print report
            </Button>
            <Button type="button" className="master-add-button" onClick={openReturnModal}>
              <CirclePlus size={16} aria-hidden="true" /> New Sales Return
            </Button>
          </div>
        </div>

        <div className="sales-report-filters return-report-filters">
          <label className="field">
            <span className="field__label">Month</span>
            <input className="input" type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
          </label>
          <label className="field">
            <span className="field__label">From date</span>
            <input className="input" type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} />
          </label>
          <label className="field">
            <span className="field__label">To date</span>
            <input className="input" type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} />
          </label>
          <Button type="button" variant="ghost" onClick={() => { setMonth(''); setFromDate(''); setToDate('') }}>
            Clear
          </Button>
        </div>

        {historyLoading ? (
          <LoadingState label="Loading sales return history…" />
        ) : reportRows.length === 0 ? (
          <EmptyState
            title="No sales returns found"
            description="Saved sales returns for this company will appear here."
          />
        ) : (
          <>
            <div className="return-history-table-wrap">
              <table className="sales-report-table return-history-table">
                <thead>
                  <tr>
                    <th>S.No</th>
                    <th>Return Date</th>
                    <th>Bill No</th>
                    <th>Customer Name</th>
                    <th>SI Code</th>
                    <th>Qty</th>
                    <th>Total</th>
                    <th>GST</th>
                    <th>Net Total</th>
                    <th>Return Reason</th>
                    <th>Company</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleReportRows.map((row, index) => (
                    <tr key={row.id}>
                      <td>{(printing ? 0 : (safeHistoryPage - 1) * historyPageSize) + index + 1}</td>
                      <td>{row.date.split('-').reverse().join('-')}</td>
                      <td className="data-table__id">{row.invoiceNo}</td>
                      <td>{row.customerName}</td>
                      <td className="data-table__id">{row.sareeCode}</td>
                      <td>{row.qty}</td>
                      <td className="sales-report-net">
                        {formatCurrency(String(row.total))}
                      </td>
                      <td>{formatCurrency(String(row.gst))}</td>
                      <td className="sales-report-net">
                        {formatCurrency(String(row.net))}
                      </td>
                      <td>{row.reason}</td>
                      <td>{companyName(company)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={5}>Total</td>
                    <td>{reportTotals.qty}</td>
                    <td>{formatCurrency(String(reportTotals.total))}</td>
                    <td>{formatCurrency(String(reportTotals.gst))}</td>
                    <td>{formatCurrency(String(reportTotals.net))}</td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>
            <TableViewFooter
              page={safeHistoryPage}
              pageSize={historyPageSize}
              total={reportRows.length}
              onPageChange={setHistoryPage}
              onPageSizeChange={(size) => {
                setHistoryPageSize(size)
                setHistoryPage(1)
              }}
              itemLabel="returns"
            />
          </>
        )}
      </section>

      {returnOpen ? (
        <Modal
          title="New Sales Return"
          description="Check the original invoice, select the SI Codes to return, and save the return."
          size="lg"
          className="return-entry-modal"
          closeDisabled={searching || saving}
          onClose={requestReturnClose}
          footer={
            <>
              <Button
                type="button"
                variant="secondary"
                disabled={saving || searching}
                onClick={requestReturnClose}
              >
                Close
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={saving || searching}
                onClick={requestClear}
              >
                Clear
              </Button>
              <Button
                type="button"
                loading={saving}
                disabled={!rows?.length || searching}
                onClick={requestSave}
              >
                <Undo2 size={16} aria-hidden="true" /> Save return
              </Button>
            </>
          }
        >
          <div className="return-card return-bill-card">
            <div className="return-search">
              <div className="field">
                <span className="field__label">
                  Invoice No <span className="field__required">*</span>
                </span>
                <SearchableSelect
                  value={query}
                  options={invoiceOptions}
                  onChange={(next) => {
                    setQuery(next)
                    setRows(null)
                    setSelected([])
                    setReason('')
                    setNotice(null)
                    if (next) void search(next)
                  }}
                  placeholder={
                    salesLoading
                      ? 'Loading invoices…'
                      : invoiceOptions.length
                        ? 'Select invoice number'
                        : 'No active invoices found'
                  }
                  disabled={searching || salesLoading}
                  ariaLabel="Invoice number"
                  searchPlaceholder="Search invoice or customer…"
                  noResultsText="No active sales invoices found"
                />
              </div>
              <Button type="button" loading={searching} onClick={() => void search()}>
                <Search size={16} /> Check
              </Button>
            </div>

            {rows?.length === 0 ? (
              <EmptyState
                title="No active sale found"
                description="Check the original Invoice Number. Returned SI Codes are not shown again."
              />
            ) : rows?.length ? (
              <>
                <div className="return-bill-details">
                  <label className="field return-bill-customer">
                    <span className="field__label">Customer Name</span>
                    <input
                      className="input input--readonly"
                      value={original?.values.customerName ?? ''}
                      readOnly
                    />
                  </label>
                  <label className="field return-bill-invoice-no">
                    <span className="field__label">Invoice No</span>
                    <input
                      className="input input--readonly"
                      value={original?.values.invoiceNo ?? ''}
                      readOnly
                    />
                  </label>
                  <label className="field return-bill-invoice-date">
                    <span className="field__label">Invoice Date</span>
                    <input
                      className="input input--readonly"
                      value={original?.date?.split('-').reverse().join('-') ?? ''}
                      readOnly
                    />
                  </label>
                  <label className="field return-bill-return-no">
                    <span className="field__label">Return No</span>
                    <input
                      className="input input--readonly"
                      value="Generated after saving"
                      readOnly
                    />
                  </label>
                  <label className="field return-bill-return-date">
                    <span className="field__label">Return Date</span>
                    <input
                      className="input input--readonly"
                      value={today().split('-').reverse().join('-')}
                      readOnly
                    />
                  </label>
                  <label className="field return-bill-reason">
                    <span className="field__label">Return reason</span>
                    <input
                      className="input"
                      value={reason}
                      placeholder="Optional note"
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </label>
                </div>
                <div className="return-table-wrap">
                  <table className="return-table return-bill-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>SI Code</th>
                        <th>Brand Name</th>
                        <th>Item Name</th>
                        <th>Price</th>
                        <th>Dis %</th>
                        <th>Qty</th>
                        <th>Total</th>
                        <th>Total GST</th>
                        <th>Net Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, index) => {
                        const value = amounts(row)
                        return (
                          <tr
                            key={row.id}
                            className={selected.includes(row.id) ? '' : 'is-unselected'}
                          >
                            <td>
                              <label className="return-check">
                                <input
                                  type="checkbox"
                                  checked={selected.includes(row.id)}
                                  onChange={() => toggle(row.id)}
                                />
                                <span>{index + 1}</span>
                              </label>
                            </td>
                            <td className="data-table__id">{row.values.sareeCode}</td>
                            <td>{row.values.brandName || '—'}</td>
                            <td>
                              {row.values.itemName || row.values.description || 'Saree'}
                            </td>
                            <td>{formatCurrency(row.values.price || '0')}</td>
                            <td>{row.values.discountPercent || '0'}%</td>
                            <td>{row.values.qty}</td>
                            <td>{formatCurrency(String(value.total))}</td>
                            <td>{formatCurrency(String(value.gst))}</td>
                            <td className="sales-report-net">
                              {formatCurrency(String(value.net))}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={6}>Total</td>
                        <td>{totals.qty}</td>
                        <td>{formatCurrency(String(totals.total))}</td>
                        <td>{formatCurrency(String(totals.gst))}</td>
                        <td>{formatCurrency(String(totals.net))}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </>
            ) : null}
          </div>
        </Modal>
      ) : null}

      {confirm ? (
        <ConfirmDialog
          title={
            confirm === 'save'
              ? 'Save sales return?'
              : confirm === 'close'
                ? 'Close sales return?'
                : 'Clear sales return?'
          }
          tone={confirm === 'save' ? 'primary' : 'danger'}
          confirmLabel={
            confirm === 'save'
              ? 'Save return'
              : confirm === 'close'
                ? 'Close without saving'
                : 'Clear return'
          }
          description={
            confirm === 'save' ? (
              <div className="stack">
                <p>
                  Return <strong>{selected.length}</strong> of{' '}
                  <strong>{rows?.length ?? 0}</strong> SI Code
                  {rows?.length === 1 ? '' : 's'} from invoice{' '}
                  <strong>{original?.values.invoiceNo || query.trim()}</strong>?
                </p>
                <p>
                  The selected sarees will be restored to {companyName(company)} stock and
                  available for sale again. Saved returns cannot be undone.
                </p>
              </div>
            ) : confirm === 'close' ? (
              <p>
                The invoice lookup, selected SI Codes and return reason will be discarded.
                No return will be saved.
              </p>
            ) : (
              <p>The invoice lookup, selected SI Codes and return reason will be cleared.</p>
            )
          }
          onClose={() => {
            if (!saving) setConfirm(null)
          }}
          onConfirm={() => {
            const action = confirm
            setConfirm(null)
            if (action === 'save') void returnItems()
            else if (action === 'clear') clearAll()
            else closeReturnModal()
          }}
        />
      ) : null}
    </div>
  )
}
