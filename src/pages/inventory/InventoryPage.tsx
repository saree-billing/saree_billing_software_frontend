import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RefreshIcon, SearchIcon } from '../../components/icons'
import { RecordsHeader } from '../../components/RecordsHeader'
import { Button } from '../../components/ui/Button'
import { TableViewFooter } from '../../components/TableViewFooter'
import { Alert, EmptyState, LoadingState } from '../../components/ui/States'
import { ApiError, sareeInventoryApi, type BusinessCompany, type SareeInventoryRow } from '../../lib/api'
import { formatCurrency } from '../../lib/format'

export function InventoryPage() {
  const navigate = useNavigate()
  const [rows, setRows] = useState<SareeInventoryRow[]>([])
  const [search, setSearch] = useState(''); const [status, setStatus] = useState<'all' | 'available' | 'sold'>('all')
  const [company, setCompany] = useState<'all' | BusinessCompany>('all'); const [customer, setCustomer] = useState('')
  const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null); const [reload, setReload] = useState(0)
  const [page, setPage] = useState(1); const [pageSize, setPageSize] = useState(20); const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc')
  useEffect(() => { const controller = new AbortController(); setLoading(true); setError(null); sareeInventoryApi.list({ search: search.trim(), status, company, customer: customer.trim(), from, to }, controller.signal).then(setRows).catch((e: unknown) => { if (!controller.signal.aborted) setError(e instanceof ApiError ? e.message : 'Inventory could not be loaded.') }).finally(() => { if (!controller.signal.aborted) setLoading(false) }); return () => controller.abort() }, [search, status, company, customer, from, to, reload])
  const clearFilters = () => { setSearch(''); setStatus('all'); setCompany('all'); setCustomer(''); setFrom(''); setTo('') }
  useEffect(() => { setPage(1) }, [rows, pageSize])
  const sortedRows = useMemo(() => [...rows].sort((a, b) => (Number(a.sareeCode) - Number(b.sareeCode)) * (sortDirection === 'asc' ? 1 : -1)), [rows, sortDirection])
  const pageRows = sortedRows.slice((page - 1) * pageSize, page * pageSize)
  return <div className="master-page records-page">
    <RecordsHeader title="Saree Inventory" description="Shared stock from Saree Entry. Sales are recorded only in the two company Sales Entry pages." action="Go to Saree Entry" onAdd={() => navigate('/admin/weavers-sarees')} />
    {error ? <Alert tone="error" onDismiss={() => setError(null)}>{error}</Alert> : null}
    <section className="master-grid-section records-list" aria-label="Shared saree inventory">
      <div className="master-list-header"><div><div className="master-list-title-row"><h2 className="master-grid-title">All sarees</h2><span className="master-count">{rows.length}</span></div><p className="master-list-description">Available and billed sarees in one shared register.</p></div></div>
      <div className="business-report-filters">
        <label className="search-field"><span className="search-field__icon" aria-hidden="true"><SearchIcon size={17} /></span><span className="visually-hidden">Search saree inventory</span><input className="input" type="search" placeholder="Search code, weaver, saree or bill" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <label className="field"><span className="field__label">Status</span><select className="input" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}><option value="all">All status</option><option value="available">Available</option><option value="sold">Sold</option></select></label>
        <label className="field"><span className="field__label">Billed Company</span><select className="input" value={company} onChange={(e) => setCompany(e.target.value as typeof company)}><option value="all">All companies</option><option value="sp-arul-baalaji-silks">S P Arul Baalaji Silks</option><option value="sri-laxmi-traders">Sri Laxmi Traders</option></select></label>
        <label className="field"><span className="field__label">Customer</span><input className="input" value={customer} placeholder="Filter customer" onChange={(e) => setCustomer(e.target.value)} /></label>
        <label className="field"><span className="field__label">Entry from</span><input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="field"><span className="field__label">Entry to</span><input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <Button type="button" variant="secondary" onClick={clearFilters}>Clear filters</Button><Button type="button" variant="secondary" onClick={() => setReload((v) => v + 1)} disabled={loading}><RefreshIcon size={16} /> Refresh</Button>
      </div>
      {loading ? <LoadingState label="Loading shared saree inventory…" /> : rows.length === 0 ? <EmptyState title="No sarees match these filters" description="Clear filters or add sarees through Sarees Entry." /> : <><div className="table-wrap master-table-wrap"><table className="data-table master-table"><thead><tr><th><button type="button" className="master-sort" onClick={() => setSortDirection((value) => value === 'asc' ? 'desc' : 'asc')}>Saree Code {sortDirection === 'asc' ? '↑' : '↓'}</button></th><th>Date</th><th>Weaver</th><th>Description</th><th>Qty</th><th>Status</th><th>Price</th><th>Customer</th><th>Billed Company</th><th>Bill No.</th></tr></thead><tbody>{pageRows.map((row) => <tr key={`${row.id}-${row.sareeCode}`}><td className="data-table__id">{row.sareeCode}</td><td>{row.date.split('-').reverse().join('-')}</td><td>{row.weaverName}</td><td>{row.description || '—'}</td><td>{row.qty}</td><td><span className={`inventory-status inventory-status--${row.status.toLowerCase()}`}>{row.status === 'SOLD' ? 'Sold' : 'Available'}</span></td><td>{row.sale?.price ? formatCurrency(row.sale.price) : '—'}</td><td>{row.sale?.customerName || '—'}</td><td>{row.sale?.company || '—'}</td><td>{row.sale?.invoiceNo || '—'}</td></tr>)}</tbody></table></div><TableViewFooter page={page} pageSize={pageSize} total={sortedRows.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1) }} itemLabel="sarees" /></>}
    </section>
  </div>
}
