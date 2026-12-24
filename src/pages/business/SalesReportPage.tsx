import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Printer } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { TableViewFooter } from '../../components/TableViewFooter'
import { Alert, EmptyState, LoadingState } from '../../components/ui/States'
import { businessRecordsApi, companyInvoiceProfilesApi, mastersApi, type BusinessCompany, type BusinessRecord } from '../../lib/api'
import { formatCurrency } from '../../lib/format'
import { companySalesInvoiceHtml } from '../../print/company-sales-invoice'
import './business-modules.css'

type SalesMode = 'with-gst' | 'without-gst'
type ReportRow = { invoiceNo: string; date: string; customerName: string; sareeCodes: string[]; qty: number; returnedQty: number; total: number; sgst: number; cgst: number; igst: number; netTotal: number }
const amount = (value: string | undefined) => Number(value ?? 0) || 0

function makeRows(records: BusinessRecord[], customer: string, withGst: boolean): ReportRow[] {
  const groups = new Map<string, ReportRow>()
  for (const record of records) {
    const values = record.values; const customerName = values.customerName ?? ''; if (customer && customerName !== customer) continue
    const invoiceNo = values.invoiceNo || '-'; const key = `${invoiceNo}-${record.date}-${customerName}`; const taxable = amount(values.price) * amount(values.qty) * (1 - amount(values.discountPercent) / 100); const gst = withGst ? taxable * amount(values.taxPercent) / 100 : 0
    const group = groups.get(key) ?? { invoiceNo, date: record.date, customerName, sareeCodes: [], qty: 0, returnedQty: 0, total: 0, sgst: 0, cgst: 0, igst: 0, netTotal: 0 }
    group.sareeCodes.push(values.sareeCode || values.siCode || '-'); group.qty += amount(values.qty); if (values.returned === 'true') group.returnedQty += amount(values.qty); group.total += taxable; group.sgst += withGst ? amount(values.sgstAmount) || (values.taxType === 'INTER' ? 0 : gst / 2) : 0; group.cgst += withGst ? amount(values.cgstAmount) || (values.taxType === 'INTER' ? 0 : gst / 2) : 0; group.igst += withGst ? amount(values.igstAmount) || (values.taxType === 'INTER' ? gst : 0) : 0; group.netTotal += taxable + gst; groups.set(key, group)
  }
  return [...groups.values()].sort((a, b) => b.date.localeCompare(a.date) || b.invoiceNo.localeCompare(a.invoiceNo))
}

export function SalesReportPage({ company }: { company: BusinessCompany }) {
  const [mode, setMode] = useState<SalesMode>('with-gst'); const [customers, setCustomers] = useState<string[]>([]); const [customerDetails, setCustomerDetails] = useState<Record<string, Record<string, string>>>({}); const [selectedCustomer, setSelectedCustomer] = useState(''); const [appliedCustomer, setAppliedCustomer] = useState(''); const [selectedMonth, setSelectedMonth] = useState(''); const [fromDate, setFromDate] = useState(''); const [toDate, setToDate] = useState(''); const [records, setRecords] = useState<BusinessRecord[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1); const [pageSize, setPageSize] = useState(10); const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc')
  const [preview, setPreview] = useState<{ invoiceNo: string; html: string } | null>(null); const [previewScale, setPreviewScale] = useState(.5); const previewFrame = useRef<HTMLIFrameElement>(null); const previewStage = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    let active = true
    setError(null)
    const cachedSales = businessRecordsApi.peekList(company, 'sales-entry')
    const cachedCustomers = mastersApi.peekList('customer')
    if (cachedSales) { setRecords(cachedSales); setLoading(false) } else setLoading(true)
    if (cachedCustomers) {
      setCustomers(cachedCustomers.map((row) => row.values.name).filter(Boolean))
      setCustomerDetails(Object.fromEntries(cachedCustomers.map((row) => [row.values.name, row.values])))
    }
    Promise.all([businessRecordsApi.list(company, 'sales-entry'), mastersApi.list('customer')]).then(([sales, customerRows]) => {
      if (!active) return
      setRecords(sales); setCustomers(customerRows.map((row) => row.values.name).filter(Boolean)); setCustomerDetails(Object.fromEntries(customerRows.map((row) => [row.values.name, row.values])))
    }).catch((e: Error) => { if (active) setError(e.message || 'Unable to load the sales report.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [company])
  const filteredRecords = useMemo(() => records.filter((record) => (!selectedMonth || record.date.startsWith(selectedMonth)) && (!fromDate || record.date >= fromDate) && (!toDate || record.date <= toDate)), [records, selectedMonth, fromDate, toDate]); const rows = useMemo(() => makeRows(filteredRecords, appliedCustomer, mode === 'with-gst'), [filteredRecords, appliedCustomer, mode]); useEffect(() => { setPage(1) }, [rows, pageSize]); const sortedRows = useMemo(() => [...rows].sort((a, b) => a.date.localeCompare(b.date) * (sortDirection === 'asc' ? 1 : -1)), [rows, sortDirection]); const pageRows = sortedRows.slice((page - 1) * pageSize, page * pageSize); const totals = useMemo(() => rows.reduce((sum, row) => ({ qty: sum.qty + row.qty, total: sum.total + row.total, sgst: sum.sgst + row.sgst, cgst: sum.cgst + row.cgst, igst: sum.igst + row.igst, net: sum.net + row.netTotal }), { qty: 0, total: 0, sgst: 0, cgst: 0, igst: 0, net: 0 }), [rows])
  const withGst = mode === 'with-gst'
  const openInvoice = (row: ReportRow) => { void companyInvoiceProfilesApi.get(company).then((profile) => { setPreviewScale(.5); setPreview({ invoiceNo: row.invoiceNo, html: companySalesInvoiceHtml(company, { invoiceNo: row.invoiceNo, date: row.date, customerName: row.customerName, customer: customerDetails[row.customerName], profile, lines: records.filter((record) => record.values.invoiceNo === row.invoiceNo && record.date === row.date && record.values.customerName === row.customerName) }, false, false) }) }).catch((error: unknown) => setError(error instanceof Error ? error.message : 'Unable to open the invoice preview.')) }
  return <div className="master-page records-page sales-report-page">
    <header className="master-page-header business-report-header"><div><h1 className="master-title">Customer Wise Sales Reports</h1></div><div className="master-page-header__actions"><Link className="btn btn--secondary" to={`/admin/${company}/payment-entry`}>Payment Entry</Link><Link className="btn btn--secondary" to={`/admin/${company}/sales-return-report`}>Sales Return Report</Link></div></header>
    {error ? <Alert tone="error" onDismiss={() => setError(null)}>{error}</Alert> : null}
    <section className="sales-report-card">
      <div className="sales-report-tabs" role="tablist" aria-label="Sales report type"><button type="button" role="tab" aria-selected={withGst} className={withGst ? 'is-active' : ''} onClick={() => setMode('with-gst')}>Customer Wise Sales With GST</button><button type="button" role="tab" aria-selected={!withGst} className={!withGst ? 'is-active' : ''} onClick={() => setMode('without-gst')}>Customer Wise Sales Without GST</button></div>
      <div className="sales-report-title-row"><h2>{withGst ? 'Customer Wise Sales With GST' : 'Customer Wise Sales Without GST'}</h2></div>
      <div className="sales-report-filters sales-report-filters--sales"><label className="field"><span className="field__label">Customer Name</span><select className="input" value={selectedCustomer} onChange={(e) => { setSelectedCustomer(e.target.value); setAppliedCustomer(e.target.value) }}><option value="">All customers</option>{customers.map((customer) => <option key={customer} value={customer}>{customer}</option>)}</select></label><label className="field"><span className="field__label">Month</span><input className="input" type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} /></label><label className="field"><span className="field__label">From date</span><input className="input" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} /></label><label className="field"><span className="field__label">To date</span><input className="input" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} /></label><Button type="button" variant="ghost" onClick={() => { setSelectedCustomer(''); setAppliedCustomer(''); setSelectedMonth(''); setFromDate(''); setToDate('') }}>Clear</Button></div>
      {loading ? <LoadingState label="Loading customer sales report..." /> : rows.length === 0 ? <EmptyState title="No sales found" description={appliedCustomer ? 'No saved sales were found for this customer.' : 'Sales saved through the company Sales Entry page appear here.'} /> : <><div className="sales-report-table-wrap"><table className="sales-report-table"><thead><tr><th>S.No</th><th><button type="button" className="master-sort" onClick={() => setSortDirection((value) => value === 'asc' ? 'desc' : 'asc')}>Date {sortDirection === 'asc' ? '\u2191' : '\u2193'}</button></th><th>Bill No</th><th>Customer Name</th><th>Saree Code</th><th>Qty</th><th>Status</th><th>Total</th>{withGst ? <><th>SGST</th><th>CGST</th><th>IGST</th></> : null}<th>Net Total</th><th>Options</th></tr></thead><tbody>{pageRows.map((row, index) => <tr key={`${row.invoiceNo}-${row.date}-${row.customerName}`}><td>{(page - 1) * pageSize + index + 1}</td><td>{row.date.split('-').reverse().join('-')}</td><td className="data-table__id">{row.invoiceNo}</td><td>{row.customerName}</td><td className="sales-report-codes">{row.sareeCodes.join(', ')}</td><td>{row.qty}</td><td><span className={`sales-report-status sales-report-status--${row.returnedQty === 0 ? 'active' : row.returnedQty === row.qty ? 'returned' : 'partly-returned'}`}>{row.returnedQty === 0 ? 'Active' : row.returnedQty === row.qty ? 'Returned' : 'Partly returned'}</span></td><td>{formatCurrency(String(row.total))}</td>{withGst ? <><td>{formatCurrency(String(row.sgst))}</td><td>{formatCurrency(String(row.cgst))}</td><td>{formatCurrency(String(row.igst))}</td></> : null}<td className="sales-report-net">{formatCurrency(String(row.netTotal))}</td><td><span className="sales-report-actions"><button type="button" onClick={() => void openInvoice(row)}>View</button></span></td></tr>)}</tbody><tfoot><tr><td colSpan={5}>Total</td><td>{totals.qty}</td><td /> <td>{formatCurrency(String(totals.total))}</td>{withGst ? <><td>{formatCurrency(String(totals.sgst))}</td><td>{formatCurrency(String(totals.cgst))}</td><td>{formatCurrency(String(totals.igst))}</td></> : null}<td>{formatCurrency(String(totals.net))}</td><td /></tr></tfoot></table></div><TableViewFooter page={page} pageSize={pageSize} total={sortedRows.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1) }} itemLabel="invoices" /></>}
    </section>{preview ? <Modal title={`Invoice ${preview.invoiceNo}`} description="Review the complete invoice, then print when ready." size="lg" className="invoice-preview-modal" onClose={() => setPreview(null)} footer={<><Button type="button" variant="secondary" onClick={() => setPreview(null)}>Close</Button><Button type="button" onClick={() => previewFrame.current?.contentWindow?.print()}><Printer size={16} /> Print</Button></>}><div ref={previewStage} className="invoice-preview-stage"><iframe ref={previewFrame} className="invoice-preview-frame" style={{ transform: `scale(${previewScale})` }} title={`Invoice ${preview.invoiceNo}`} srcDoc={preview.html} onLoad={(event) => { const frame = event.currentTarget; const stage = previewStage.current; const document = frame.contentDocument; if (!stage || !document) return; const pageWidth = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth); const pageHeight = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight); setPreviewScale(Math.min((stage.clientWidth - 12) / pageWidth, (stage.clientHeight - 12) / pageHeight, 1)) }} /></div></Modal> : null}
  </div>
}
