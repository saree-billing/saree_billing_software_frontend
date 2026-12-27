import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { Printer } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { SearchableSelect } from '../../components/ui/SearchableSelect'
import { TableViewFooter } from '../../components/TableViewFooter'
import { EmptyState, LoadingState, Toast } from '../../components/ui/States'
import { businessRecordsApi, type BusinessCompany, type BusinessRecord } from '../../lib/api'
import { formatCurrency } from '../../lib/format'
import { MasterCardHeader } from '../masters/MasterPageChrome'
import './business-modules.css'

type ReportRow = { billNo: string; supplierBillNo: string; date: string; supplierName: string; brands: string[]; materials: string[]; qty: number; total: number; sgst: number; cgst: number; igst: number; netTotal: number }
const amount = (value: string | undefined) => Number(value ?? 0) || 0

function makeRows(records: BusinessRecord[], supplier: string): ReportRow[] {
  const groups = new Map<string, ReportRow>()
  for (const record of records) {
    const v = record.values; const supplierName = v.supplierName ?? ''
    if (supplier && supplierName !== supplier) continue
    const billNo = v.billNo || '—'; const key = `${billNo}-${record.date}-${supplierName}`
    const base = amount(v.rate) * amount(v.qty) * (1 - amount(v.discountPercent) / 100); const gst = base * amount(v.taxPercent) / 100
    const group = groups.get(key) ?? { billNo, supplierBillNo: v.supplierBillNo ?? '—', date: record.date, supplierName, brands: [], materials: [], qty: 0, total: 0, sgst: 0, cgst: 0, igst: 0, netTotal: 0 }
    if (v.brandName) group.brands.push(v.brandName); if (v.materialName) group.materials.push(v.materialName)
    group.qty += amount(v.qty); group.total += base; group.sgst += gst / 2; group.cgst += gst / 2; group.netTotal += base + gst; groups.set(key, group)
  }
  return [...groups.values()].sort((a, b) => b.date.localeCompare(a.date) || b.billNo.localeCompare(a.billNo))
}

export function RawMaterialReportPage({ company }: { company: BusinessCompany }) {
  const [records, setRecords] = useState<BusinessRecord[]>([]); const [supplier, setSupplier] = useState(''); const [appliedSupplier, setAppliedSupplier] = useState(''); const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null); const [page, setPage] = useState(1); const [pageSize, setPageSize] = useState(10); const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc')
  useLayoutEffect(() => {
    const controller = new AbortController()
    const cached = businessRecordsApi.peekList(company, 'raw-material-purchase')
    if (cached) { setRecords(cached); setLoading(false) } else setLoading(true)
    setError(null)
    businessRecordsApi.list(company, 'raw-material-purchase', {}, controller.signal).then((fresh) => { if (!controller.signal.aborted) setRecords(fresh) }).catch((e: Error) => { if (!controller.signal.aborted) setError(e.message || 'Unable to load the raw material report.') }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [company])
  const suppliers = useMemo(() => [...new Set(records.map((record) => record.values.supplierName).filter(Boolean))].sort(), [records])
  const rows = useMemo(() => makeRows(records, appliedSupplier), [records, appliedSupplier]); useEffect(() => { setPage(1) }, [rows, pageSize]); const sortedRows = useMemo(() => [...rows].sort((a, b) => a.date.localeCompare(b.date) * (sortDirection === 'asc' ? 1 : -1)), [rows, sortDirection]); const pageRows = sortedRows.slice((page - 1) * pageSize, page * pageSize)
  const totals = useMemo(() => rows.reduce((sum, row) => ({ qty: sum.qty + row.qty, total: sum.total + row.total, sgst: sum.sgst + row.sgst, cgst: sum.cgst + row.cgst, igst: sum.igst + row.igst, net: sum.net + row.netTotal }), { qty: 0, total: 0, sgst: 0, cgst: 0, igst: 0, net: 0 }), [rows])
  return <div className="master-page records-page sales-report-page">
    {error ? <Toast tone="error" onDismiss={() => setError(null)}>{error}</Toast> : null}
    <section className="master-grid-section sales-report-card">
      <MasterCardHeader title="Raw Material Purchase Reports" badge={`${sortedRows.length} bill${sortedRows.length === 1 ? '' : 's'}`}>
        <Button type="button" variant="secondary" onClick={() => window.print()}><Printer size={16} /> Print</Button>
      </MasterCardHeader>
      <div className="sales-report-filters">
        <div className="field"><span className="field__label">Supplier Name</span><SearchableSelect value={supplier} options={[{ value: '', label: 'All suppliers' }, ...suppliers.map((name) => ({ value: name, label: name }))]} onChange={setSupplier} ariaLabel="Supplier name" searchPlaceholder="Search supplier…" /></div>
        <Button type="button" onClick={() => setAppliedSupplier(supplier)}>Search</Button>
        <Button type="button" variant="ghost" onClick={() => { setSupplier(''); setAppliedSupplier('') }}>Clear</Button>
      </div>
      {loading ? <LoadingState label="Loading raw material purchases…" /> : rows.length === 0 ? <EmptyState title="No purchases found" description={appliedSupplier ? 'No purchases were found for this supplier.' : 'Raw material purchases saved for this company appear here.'} /> : <>
        <div className="sales-report-table-wrap"><table className="sales-report-table raw-material-report-table"><thead><tr><th>S.No</th><th><button type="button" className="master-sort" onClick={() => setSortDirection((value) => value === 'asc' ? 'desc' : 'asc')}>Date {sortDirection === 'asc' ? '↑' : '↓'}</button></th><th>Bill No</th><th>Supplier Bill No</th><th>Supplier Name</th><th>Brand / Material</th><th>Qty</th><th>Total</th><th>SGST</th><th>CGST</th><th>IGST</th><th>Net Total</th></tr></thead><tbody>{pageRows.map((row, index) => <tr key={`${row.billNo}-${row.date}-${row.supplierName}`}><td>{(page - 1) * pageSize + index + 1}</td><td>{row.date.split('-').reverse().join('-')}</td><td className="data-table__id">{row.billNo}</td><td>{row.supplierBillNo}</td><td>{row.supplierName}</td><td className="sales-report-codes">{row.brands.map((brand, item) => `${brand}${row.materials[item] ? ` — ${row.materials[item]}` : ''}`).join(', ') || '—'}</td><td>{row.qty}</td><td className="money-amount">{formatCurrency(String(row.total))}</td><td className="money-tax">{formatCurrency(String(row.sgst))}</td><td className="money-tax">{formatCurrency(String(row.cgst))}</td><td className="money-tax">{formatCurrency(String(row.igst))}</td><td className="sales-report-net">{formatCurrency(String(row.netTotal))}</td></tr>)}</tbody><tfoot><tr><td colSpan={6}>Total</td><td>{totals.qty}</td><td>{formatCurrency(String(totals.total))}</td><td>{formatCurrency(String(totals.sgst))}</td><td>{formatCurrency(String(totals.cgst))}</td><td>{formatCurrency(String(totals.igst))}</td><td>{formatCurrency(String(totals.net))}</td></tr></tfoot></table></div>
        <TableViewFooter page={page} pageSize={pageSize} total={sortedRows.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
      </>}
    </section>
  </div>
}
