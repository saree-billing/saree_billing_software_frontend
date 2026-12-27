import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye } from 'lucide-react'
import { RefreshIcon, SearchIcon } from '../../components/icons'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { SearchableSelect } from '../../components/ui/SearchableSelect'
import { TableViewFooter } from '../../components/TableViewFooter'
import { EmptyState, LoadingState, Toast } from '../../components/ui/States'
import { ApiError, sareeEntriesApi, sareeInventoryApi, type BusinessCompany, type SareeInventoryRow } from '../../lib/api'
import { formatCurrency } from '../../lib/format'
import '../sarees/sarees.css'

export function InventoryPage() {
  const navigate = useNavigate()
  const [rows, setRows] = useState<SareeInventoryRow[]>([])
  const [search, setSearch] = useState(''); const [status, setStatus] = useState<'all' | 'available' | 'sold'>('all')
  const [company, setCompany] = useState<'all' | BusinessCompany>('all'); const [customer, setCustomer] = useState('')
  const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null); const [reload, setReload] = useState(0)
  const [page, setPage] = useState(1); const [pageSize, setPageSize] = useState(10); const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc')
  const [viewEntry, setViewEntry] = useState<Awaited<ReturnType<typeof sareeEntriesApi.get>> | null>(null)
  useLayoutEffect(() => {
    const controller = new AbortController()
    const params = { search: search.trim(), status, company, customer: customer.trim(), from, to }
    const cached = sareeInventoryApi.peekList(params)
    if (cached) {
      setRows(cached)
      setLoading(false)
    } else {
      setLoading(true)
    }
    setError(null)
    sareeInventoryApi.list(params, controller.signal).then(setRows).catch((e: unknown) => { if (!controller.signal.aborted) setError(e instanceof ApiError ? e.message : 'Inventory could not be loaded.') }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [search, status, company, customer, from, to, reload])
  const clearFilters = () => { setSearch(''); setStatus('all'); setCompany('all'); setCustomer(''); setFrom(''); setTo('') }
  useEffect(() => { setPage(1) }, [rows, pageSize])
  const sortedRows = useMemo(() => [...rows].sort((a, b) => (Number(a.sareeCode) - Number(b.sareeCode)) * (sortDirection === 'asc' ? 1 : -1)), [rows, sortDirection])
  const pageRows = sortedRows.slice((page - 1) * pageSize, page * pageSize)
  const showEntry = async (id: string) => {
    const cached = sareeEntriesApi.peekGet(id)
    if (cached) { setViewEntry(cached); setError(null) }
    try { setViewEntry(await sareeEntriesApi.get(id)) }
    catch (reason) { if (!cached) setError(reason instanceof Error ? reason.message : 'Unable to load saree details.') }
  }
  return <div className="master-page records-page">
    {error ? <Toast tone="error" onDismiss={() => setError(null)}>{error}</Toast> : null}
    <section className="master-grid-section records-list inventory-list" aria-label="Shared saree inventory">
      <div className="master-list-header"><div><div className="master-list-title-row"><h2 className="master-grid-title">All sarees</h2><span className="master-count">{rows.length}</span></div></div><Button className="master-add-button" onClick={() => navigate('/admin/weavers-sarees')}>Add saree entry</Button></div>
      <div className="business-report-filters inventory-filters">
        <label className="search-field"><span className="search-field__icon" aria-hidden="true"><SearchIcon size={17} /></span><span className="visually-hidden">Search saree inventory</span><input className="input" type="search" placeholder="Search code, weaver, saree or bill" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <div className="field"><span className="field__label">Status</span><SearchableSelect value={status} options={[{ value: 'all', label: 'All status' }, { value: 'available', label: 'Available' }, { value: 'sold', label: 'Sold' }]} onChange={(next) => setStatus(next as typeof status)} ariaLabel="Status" searchPlaceholder="Search status…" /></div>
        <div className="field"><span className="field__label">Billed Company</span><SearchableSelect value={company} options={[{ value: 'all', label: 'All companies' }, { value: 'sp-arul-baalaji-silks', label: 'S P Arul Baalaji Silks' }, { value: 'sri-laxmi-traders', label: 'Sri Laxmi Traders' }]} onChange={(next) => setCompany(next as typeof company)} ariaLabel="Billed company" searchPlaceholder="Search company…" /></div>
        <label className="field"><span className="field__label">Customer</span><input className="input" value={customer} placeholder="Filter customer" onChange={(e) => setCustomer(e.target.value)} /></label>
        <label className="field"><span className="field__label">Entry from</span><input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="field"><span className="field__label">Entry to</span><input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <div className="inventory-filter-actions">
          <Button type="button" variant="secondary" onClick={clearFilters}>Clear</Button>
          <Button type="button" variant="secondary" onClick={() => setReload((v) => v + 1)} disabled={loading}><RefreshIcon size={15} /> Refresh</Button>
        </div>
      </div>
      {loading ? <LoadingState label="Loading shared saree inventory…" /> : rows.length === 0 ? <EmptyState title="No sarees match these filters" description="Clear filters or add sarees through Sarees Entry." /> : <><div className="table-wrap master-table-wrap"><table className="data-table master-table"><thead><tr><th><button type="button" className="master-sort" onClick={() => setSortDirection((value) => value === 'asc' ? 'desc' : 'asc')}>Saree Code {sortDirection === 'asc' ? '↑' : '↓'}</button></th><th>Date</th><th>Weaver</th><th>Description</th><th>Qty</th><th>Status</th><th>Price</th><th>Customer</th><th>Billed Company</th><th>Bill No.</th><th>Action</th></tr></thead><tbody>{pageRows.map((row) => <tr key={`${row.id}-${row.sareeCode}`}><td className="data-table__id">{row.sareeCode}</td><td>{row.date.split('-').reverse().join('-')}</td><td>{row.weaverName}</td><td>{row.description || '—'}</td><td>{row.qty}</td><td><span className={`inventory-status inventory-status--${row.status.toLowerCase()}`}>{row.status === 'SOLD' ? 'Sold' : 'Available'}</span></td><td>{row.sale?.price ? formatCurrency(row.sale.price) : '—'}</td><td>{row.sale?.customerName || '—'}</td><td>{row.sale?.company || '—'}</td><td>{row.sale?.invoiceNo || '—'}</td><td><button type="button" className="master-action" aria-label={`View details for saree ${row.sareeCode}`} title="View details" onClick={() => { void showEntry(row.id) }}><Eye size={16} aria-hidden="true" /></button></td></tr>)}</tbody></table></div><TableViewFooter page={page} pageSize={pageSize} total={sortedRows.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1) }} itemLabel="sarees" /></>}
    </section>
    {viewEntry ? <Modal title="Saree entry" size="lg" onClose={() => setViewEntry(null)}>
      <p>{viewEntry.weaverName} · {viewEntry.date}</p>
      <div className="sarees-table-wrap"><table className="sarees-table"><thead><tr><th>Saree Code</th><th>Ref. Code</th><th className="sarees-col--description">Saree Description</th><th>Qty</th><th>Image</th></tr></thead><tbody>{viewEntry.lines.map((line) => <tr key={line.id}><td>{line.siCode}</td><td>{line.refCode}</td><td>{line.description}</td><td>{line.qty}</td><td>{line.image ? <a href={line.image.data} download={line.image.name}><img src={line.image.data} alt={line.image.name} style={{ maxWidth: 80, maxHeight: 80 }} /></a> : 'No image'}</td></tr>)}</tbody></table></div>
      <h3 className="sarees-detail-heading">Current inventory and billing details</h3>
      <div className="sarees-table-wrap"><table className="sarees-table sarees-table--result"><thead><tr><th>Saree Code</th><th>Date</th><th>Weaver</th><th className="sarees-col--description">Description</th><th>Qty</th><th>Status</th><th>Price</th><th>Customer</th><th>Billed Company</th><th>Bill No.</th></tr></thead><tbody>{viewEntry.inventory.map((item) => <tr key={item.sareeCode}><td>{item.sareeCode}</td><td>{item.date.split('-').reverse().join('-')}</td><td>{item.weaverName}</td><td>{item.description || '—'}</td><td>{item.qty}</td><td><span className={`sarees-status sarees-status--${item.status.toLowerCase()}`}>{item.status === 'SOLD' ? 'Sold' : 'Available'}</span></td><td>{item.price ? formatCurrency(item.price) : '—'}</td><td>{item.customerName || '—'}</td><td>{item.billedCompany || '—'}</td><td>{item.billNo || '—'}</td></tr>)}</tbody></table></div>
      <h3 className="sarees-detail-heading">Sale and return activity</h3>
      {viewEntry.activityLog.length ? <div className="sarees-table-wrap"><table className="sarees-table"><thead><tr><th>Time</th><th>Activity</th><th>Saree Code</th><th>Bill No.</th><th>Customer</th><th>Company</th><th>Price</th><th>Return reason</th></tr></thead><tbody>{viewEntry.activityLog.map((item, index) => <tr key={`${item.event}-${item.time}-${index}`}><td>{new Date(item.time).toLocaleString('en-IN')}</td><td><span className={`sarees-status sarees-status--${item.event.toLowerCase()}`}>{item.event === 'SOLD' ? 'Sold' : 'Returned'}</span></td><td>{item.sareeCode}</td><td>{item.invoiceNo}</td><td>{item.customerName}</td><td>{item.company}</td><td>{item.price ? formatCurrency(item.price) : '—'}</td><td>{item.reason || '—'}</td></tr>)}</tbody></table></div> : <p className="sarees-detail-empty">This saree has not yet been sold or returned.</p>}
    </Modal> : null}
  </div>
}
