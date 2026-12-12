import { useEffect, useMemo, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { RecordsHeader } from '../../components/RecordsHeader'
import { Button } from '../../components/ui/Button'
import { Alert, LoadingState } from '../../components/ui/States'
import { businessRecordsApi, type BusinessCompany, type BusinessRecord, type BusinessRecordKind } from '../../lib/api'

type Module = BusinessRecordKind | 'raw-material-report' | 'third-party-report' | 'sales-report'
const companyName: Record<BusinessCompany, string> = { 'sp-arul-baalaji-silks': 'S P Arul Baalaji Silks', 'sri-laxmi-traders': 'Sri Laxmi Traders' }
const meta: Record<Module, { title: string; kind?: BusinessRecordKind; fields: Array<[string, string, string]> }> = {
  'raw-material-purchase': { title: 'Raw Material Purchase', kind: 'raw-material-purchase', fields: [['supplierName', 'Supplier Name', 'text'], ['billNo', 'Bill No', 'text'], ['materialName', 'Raw Material', 'text'], ['qty', 'Qty', 'number'], ['unit', 'Unit', 'text'], ['rate', 'Rate', 'number'], ['taxPercent', 'GST %', 'number'], ['notes', 'Notes', 'text']] },
  'third-party-purchase': { title: 'Third-Party Purchase', kind: 'third-party-purchase', fields: [['partyName', 'Third-Party Name', 'text'], ['billNo', 'Bill No', 'text'], ['itemName', 'Item Name', 'text'], ['qty', 'Qty', 'number'], ['rate', 'Rate', 'number'], ['taxPercent', 'GST %', 'number'], ['notes', 'Notes', 'text']] },
  'weaver-sarees': { title: 'Weavers Sarees', kind: 'weaver-sarees', fields: [['weaverName', 'Weaver Name', 'text'], ['siCode', 'SI Code', 'text'], ['brandName', 'Brand Name', 'text'], ['itemName', 'Item Name', 'text'], ['qty', 'Qty', 'number'], ['rate', 'Rate', 'number']] },
  'sales-entry': { title: 'Sales Entry With GST', kind: 'sales-entry', fields: [['customerName', 'Customer Name', 'text'], ['invoiceNo', 'Invoice No', 'text'], ['creditDays', 'Credit Days', 'number'], ['siCode', 'SI Code', 'text'], ['price', 'Price', 'number'], ['discountPercent', 'Discount %', 'number'], ['qty', 'Qty', 'number'], ['taxPercent', 'GST %', 'number']] },
  'return-credit-debit-note': { title: 'Return Credit/Debit-note', kind: 'return-credit-debit-note', fields: [['invoiceNo', 'Original Bill No', 'text'], ['customerName', 'Customer Name', 'text'], ['siCode', 'SI Code', 'text'], ['qty', 'Returned Qty', 'number'], ['amount', 'Refund / Credit Amount', 'number'], ['reason', 'Reason', 'text']] },
  'stock-barcode': { title: 'Stock & Barcode', kind: 'stock-barcode', fields: [['siCode', 'SI Code', 'text'], ['itemName', 'Item Name', 'text'], ['qty', 'Stock Qty', 'number'], ['barcode', 'Barcode', 'text']] },
  'raw-material-report': { title: 'Raw Material Reports', fields: [] },
  'third-party-report': { title: 'Third-Party Reports', fields: [] },
  'sales-report': { title: 'Customer Wise Sales With GST', fields: [] },
}
const today = () => new Date().toISOString().slice(0, 10)
const amount = (v: Record<string, string>) => {
  const qty = Number(v.qty || 0); const rate = Number(v.rate || v.price || v.amount || 0); const discount = Number(v.discountPercent || 0)
  return qty * rate * (1 - discount / 100)
}

export function BusinessModulePage({ company, module }: { company: BusinessCompany; module: Module }) {
  const info = meta[module]
  const reportKind: BusinessRecordKind | undefined = module === 'sales-report' ? 'sales-entry' : module === 'raw-material-report' ? 'raw-material-purchase' : module === 'third-party-report' ? 'third-party-purchase' : info.kind
  const [rows, setRows] = useState<BusinessRecord[]>([]); const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false)
  const [date, setDate] = useState(today()); const [values, setValues] = useState<Record<string, string>>({}); const [notice, setNotice] = useState<string | null>(null)
  const [from, setFrom] = useState(''); const [to, setTo] = useState('')
  const isReport = module.endsWith('report')
  const load = () => { if (!reportKind) return; setLoading(true); businessRecordsApi.list(company, reportKind, isReport ? { from, to } : {}).then(setRows).catch((e: Error) => setNotice(e.message)).finally(() => setLoading(false)) }
  useEffect(() => { load() }, [company, reportKind])
  const totals = useMemo(() => rows.reduce((sum, row) => sum + amount(row.values), 0), [rows])
  const save = async () => { if (!info.kind) return; if (info.fields.some(([key]) => !values[key]?.trim())) { setNotice('Please complete all fields.'); return }; setSaving(true); try { const row = await businessRecordsApi.create(company, info.kind, { date, values }); setRows((current) => [row, ...current]); setValues({}); setDate(today()); setNotice('Record saved.'); } catch (e) { setNotice(e instanceof Error ? e.message : 'Could not save the record.') } finally { setSaving(false) } }
  const remove = async (id: string) => { if (!info.kind || !confirm('Delete this record?')) return; await businessRecordsApi.remove(company, info.kind, id); setRows((current) => current.filter((row) => row.id !== id)) }
  return <div className="master-page records-page">
    <RecordsHeader title={info.title} description={`${companyName[company]} — separate company records`} action="New entry" onAdd={() => { setValues({}); setDate(today()); setNotice(null) }} />
    {notice ? <Alert tone="info" onDismiss={() => setNotice(null)}>{notice}</Alert> : null}
    {isReport ? <section className="master-grid-section"><div className="master-list-header"><div><h2 className="master-grid-title">{info.title}</h2><p className="master-list-description">Date-wise entries and totals</p></div></div><div className="form-grid"><label className="field"><span className="field__label">From Date</span><input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label className="field"><span className="field__label">To Date</span><input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label><Button onClick={load}>Search</Button></div><RecordTable rows={rows} report={module} total={totals} /></section> : <><section className="master-grid-section"><div className="form-grid"><label className="field"><span className="field__label">Date *</span><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>{info.fields.map(([key, label, type]) => <label className="field" key={key}><span className="field__label">{label} *</span><input className="input" type={type} min={type === 'number' ? 0 : undefined} value={values[key] ?? ''} onChange={(e) => setValues((current) => ({ ...current, [key]: e.target.value }))} /></label>)}</div><Button loading={saving} onClick={save}>Save</Button></section><section className="master-grid-section">{loading ? <LoadingState label="Loading records…" /> : <RecordTable rows={rows} onDelete={remove} total={totals} />}</section></>}
  </div>
}
function RecordTable({ rows, onDelete, total }: { rows: BusinessRecord[]; report?: Module; onDelete?: (id: string) => void; total: number }) { return <div className="table-wrap"><table className="master-grid"><thead><tr><th>S No</th><th>Date</th><th>Bill No</th><th>Customer / Party</th><th>SI Code</th><th>Qty</th><th>Total</th>{onDelete ? <th /> : null}</tr></thead><tbody>{rows.map((row, index) => <tr key={row.id}><td>{index + 1}</td><td>{row.date.split('-').reverse().join('-')}</td><td>{row.values.invoiceNo || row.values.billNo || '—'}</td><td>{row.values.customerName || row.values.supplierName || row.values.partyName || row.values.weaverName || '—'}</td><td>{row.values.siCode || '—'}</td><td>{row.values.qty || '—'}</td><td>{amount(row.values).toFixed(2)}</td>{onDelete ? <td><button className="icon-btn" onClick={() => onDelete(row.id)} aria-label="Delete record"><Trash2 size={17} /></button></td> : null}</tr>)}{rows.length === 0 ? <tr><td colSpan={onDelete ? 8 : 7}>No records found.</td></tr> : null}</tbody><tfoot><tr><td colSpan={6}>Total</td><td>{total.toFixed(2)}</td>{onDelete ? <td /> : null}</tr></tfoot></table></div> }
