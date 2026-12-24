import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { TableViewFooter } from '../../components/TableViewFooter'
import { EmptyState, LoadingState, Toast } from '../../components/ui/States'
import { businessRecordsApi, type BusinessCompany, type BusinessRecord } from '../../lib/api'
import { formatCurrency } from '../../lib/format'
import { MasterCardHeader } from '../masters/MasterPageChrome'
import './business-modules.css'

type ReturnRow = {
  id: string
  date: string
  invoiceNo: string
  customerName: string
  sareeCode: string
  qty: number
  total: number
  gst: number
  reason: string
}

const number = (value: string | undefined) => Number(value ?? 0) || 0
const companyName = (company: BusinessCompany) => company === 'sp-arul-baalaji-silks' ? 'S P Arul Baalaji Silks' : 'Sri Laxmi Traders'

function makeRows(records: BusinessRecord[]): ReturnRow[] {
  return records.map((record) => {
    const values = record.values
    const total = number(values.price) * number(values.qty) * (1 - number(values.discountPercent) / 100)
    const hasSavedSplit = values.cgstAmount !== undefined || values.sgstAmount !== undefined || values.igstAmount !== undefined
    return {
      id: record.id,
      date: record.date,
      invoiceNo: values.invoiceNo || values.originalInvoiceNo || '—',
      customerName: values.customerName || '—',
      sareeCode: values.sareeCode || values.siCode || '—',
      qty: number(values.qty),
      total,
      gst: hasSavedSplit ? number(values.cgstAmount) + number(values.sgstAmount) + number(values.igstAmount) : total * number(values.taxPercent) / 100,
      reason: values.returnReason || '—',
    }
  }).sort((a, b) => b.date.localeCompare(a.date) || b.invoiceNo.localeCompare(a.invoiceNo))
}

export function SalesReturnReportPage({ company }: { company: BusinessCompany }) {
  const [records, setRecords] = useState<BusinessRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [month, setMonth] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  useLayoutEffect(() => {
    const controller = new AbortController()
    const cached = businessRecordsApi.peekList(company, 'return-credit-debit-note')
    if (cached) { setRecords(cached); setLoading(false) } else setLoading(true)
    setError(null)
    businessRecordsApi.list(company, 'return-credit-debit-note', {}, controller.signal).then((fresh) => { if (!controller.signal.aborted) setRecords(fresh) }).catch((cause: unknown) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to load the sales return report.') }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [company])

  const rows = useMemo(() => makeRows(records).filter((row) => (!month || row.date.startsWith(month)) && (!fromDate || row.date >= fromDate) && (!toDate || row.date <= toDate)), [records, month, fromDate, toDate])
  const totals = useMemo(() => rows.reduce((sum, row) => ({ qty: sum.qty + row.qty, total: sum.total + row.total, gst: sum.gst + row.gst, net: sum.net + row.total + row.gst }), { qty: 0, total: 0, gst: 0, net: 0 }), [rows])
  useEffect(() => { setPage(1) }, [rows, pageSize])
  const pageRows = rows.slice((page - 1) * pageSize, page * pageSize)
  const salesReportPath = `/admin/${company}/sales-reports`

  return <div className="master-page records-page sales-report-page">
    {error ? <Toast tone="error" onDismiss={() => setError(null)}>{error}</Toast> : null}
    <section className="master-grid-section sales-report-card">
      <MasterCardHeader title="Sales Return Report" badge={`${rows.length} return${rows.length === 1 ? '' : 's'}`}>
        <Link className="btn btn--secondary" to={salesReportPath}>Sales Reports</Link>
      </MasterCardHeader>
      <div className="sales-report-filters"><label className="field"><span className="field__label">Month</span><input className="input" type="month" value={month} onChange={(event) => setMonth(event.target.value)} /></label><label className="field"><span className="field__label">From date</span><input className="input" type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} /></label><label className="field"><span className="field__label">To date</span><input className="input" type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} /></label><Button type="button" variant="ghost" onClick={() => { setMonth(''); setFromDate(''); setToDate('') }}>Clear</Button></div>
      {loading ? <LoadingState label="Loading sales returns…" /> : rows.length === 0 ? <EmptyState title="No sales returns found" description="Returned SI Codes for this company will appear here." /> : <>
        <div className="sales-report-table-wrap"><table className="sales-report-table"><thead><tr><th>S.No</th><th>Date</th><th>Bill No</th><th>Customer Name</th><th>SI Code</th><th>Qty</th><th>Total</th><th>GST</th><th>Net Total</th><th>Return Reason</th><th>Company</th></tr></thead><tbody>{pageRows.map((row, index) => <tr key={row.id}><td>{(page - 1) * pageSize + index + 1}</td><td>{row.date.split('-').reverse().join('-')}</td><td className="data-table__id">{row.invoiceNo}</td><td>{row.customerName}</td><td className="data-table__id">{row.sareeCode}</td><td>{row.qty}</td><td>{formatCurrency(String(row.total))}</td><td>{formatCurrency(String(row.gst))}</td><td className="sales-report-net">{formatCurrency(String(row.total + row.gst))}</td><td>{row.reason}</td><td>{companyName(company)}</td></tr>)}</tbody><tfoot><tr><td colSpan={5}>Total</td><td>{totals.qty}</td><td>{formatCurrency(String(totals.total))}</td><td>{formatCurrency(String(totals.gst))}</td><td>{formatCurrency(String(totals.net))}</td><td colSpan={2} /></tr></tfoot></table></div>
        <TableViewFooter page={page} pageSize={pageSize} total={rows.length} onPageChange={setPage} onPageSizeChange={setPageSize} itemLabel="returns" />
      </>}
    </section>
  </div>
}
