import { useLayoutEffect, useMemo, useState } from 'react'
import { MinusCircle, PlusCircle } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { SearchableSelect } from '../../components/ui/SearchableSelect'
import { Toast } from '../../components/ui/States'
import { businessRecordsApi, mastersApi, type BusinessCompany } from '../../lib/api'
import type { MasterRow } from '../masters/master-types'
import { MasterCardHeader } from '../masters/MasterPageChrome'
import { formatCurrency } from '../../lib/format'
import './business-modules.css'

type PurchaseLine = { id: string; brandName: string; itemName: string; price: string; discountPercent: string; qty: string; taxPercent: string }
const today = () => new Date().toISOString().slice(0, 10)
const line = (): PurchaseLine => ({ id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`, brandName: '', itemName: '', price: '', discountPercent: '0', qty: '1', taxPercent: '0' })
const companyName = (company: BusinessCompany) => company === 'sp-arul-baalaji-silks' ? 'S P Arul Baalaji Silks' : 'Sri Laxmi Traders'
const lineAmounts = (row: PurchaseLine) => { const total = Number(row.price || 0) * Number(row.qty || 0) * (1 - Number(row.discountPercent || 0) / 100); const gst = total * Number(row.taxPercent || 0) / 100; return { total, gst, net: total + gst } }

export function RawMaterialPurchasePage({ company }: { company: BusinessCompany }) {
  const [suppliers, setSuppliers] = useState<MasterRow[]>([]); const [materialOptions, setMaterialOptions] = useState<{ brands: string[]; items: string[] }>({ brands: [], items: [] }); const [supplierId, setSupplierId] = useState(''); const [date, setDate] = useState(today()); const [supplierBillNo, setSupplierBillNo] = useState(''); const [billNo, setBillNo] = useState(''); const [creditDays, setCreditDays] = useState('0'); const [lines, setLines] = useState<PurchaseLine[]>([line()]); const [saving, setSaving] = useState(false); const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null); const [confirm, setConfirm] = useState<null | 'save' | 'clear' | 'close' | { type: 'remove-line'; id: string; label: string }>(null)
  useLayoutEffect(() => {
    let active = true
    const cachedSuppliers = mastersApi.peekList('supplier')
    const cachedPurchases = businessRecordsApi.peekList(company, 'raw-material-purchase')
    if (cachedSuppliers) setSuppliers(cachedSuppliers)
    if (cachedPurchases) setMaterialOptions({ brands: [...new Set(cachedPurchases.map((record) => record.values.brandName).filter(Boolean))].sort(), items: [...new Set(cachedPurchases.map((record) => record.values.materialName).filter(Boolean))].sort() })
    Promise.all([mastersApi.list('supplier'), businessRecordsApi.list(company, 'raw-material-purchase')]).then(([supplierRows, purchases]) => {
      if (!active) return
      setSuppliers(supplierRows); setMaterialOptions({ brands: [...new Set(purchases.map((record) => record.values.brandName).filter(Boolean))].sort(), items: [...new Set(purchases.map((record) => record.values.materialName).filter(Boolean))].sort() })
    }).catch(() => { if (!active) return; if (!cachedSuppliers) setSuppliers([]); if (!cachedPurchases) setMaterialOptions({ brands: [], items: [] }) })
    return () => { active = false }
  }, [company])
  const supplier = suppliers.find((row) => row.id === supplierId); const gstin = supplier?.values.gstin ?? ''; const balance = supplier?.values.openingBalance ?? '0.00'
  const updateLine = (id: string, patch: Partial<PurchaseLine>) => setLines((current) => current.map((row) => row.id === id ? { ...row, ...patch } : row))
  const amounts = useMemo(() => lines.map(lineAmounts), [lines]); const summary = useMemo(() => amounts.reduce((acc, value) => ({ total: acc.total + value.total, gst: acc.gst + value.gst, net: acc.net + value.net }), { total: 0, gst: 0, net: 0 }), [amounts])
  const clear = () => { setSupplierId(''); setDate(today()); setSupplierBillNo(''); setBillNo(''); setCreditDays('0'); setLines([line()]); setNotice(null) }
  const lineHasData = (row: PurchaseLine) => Boolean(row.brandName.trim() || row.itemName.trim() || row.price || row.discountPercent !== '0' || row.qty !== '1' || row.taxPercent !== '0')
  const isDirty = () => Boolean(supplierId || date !== today() || supplierBillNo.trim() || billNo.trim() || creditDays !== '0' || lines.length > 1 || lines.some(lineHasData))
  const requestClear = () => { if (saving) return; if (isDirty()) setConfirm('clear'); else clear() }
  const requestClose = () => { if (saving) return; if (isDirty()) setConfirm('close'); else window.history.back() }
  const removeLine = (id: string) => setLines((current) => current.length > 1 ? current.filter((item) => item.id !== id) : current)
  const requestRemoveLine = (row: PurchaseLine) => { if (saving || lines.length <= 1) return; if (lineHasData(row)) setConfirm({ type: 'remove-line', id: row.id, label: row.itemName.trim() || row.brandName.trim() || 'this item' }); else removeLine(row.id) }
  const validate = () => { if (!supplier || !date || !supplierBillNo.trim() || !billNo.trim() || !/^\d+$/.test(creditDays) || lines.some((row) => !row.brandName.trim() || !row.itemName.trim() || !row.price || !row.qty)) { setNotice({ tone: 'error', text: 'Complete supplier, bill details, and every item row before saving.' }); return false } return true }
  const requestSave = () => { if (saving || !validate()) return; setConfirm('save') }
  const save = async () => {
    if (!validate()) return
    setSaving(true); setNotice(null)
    try { await Promise.all(lines.map((row) => businessRecordsApi.create(company, 'raw-material-purchase', { date, values: { supplierName: supplier?.values.name ?? '', supplierGstin: gstin, supplierBillNo, billNo, creditDays, balance, brandName: row.brandName, materialName: row.itemName, qty: row.qty, rate: row.price, discountPercent: row.discountPercent, taxPercent: row.taxPercent } }))); setSupplierId(''); setDate(today()); setSupplierBillNo(''); setBillNo(''); setCreditDays('0'); setLines([line()]); setNotice({ tone: 'success', text: `Raw material purchase ${billNo} saved with ${lines.length} item${lines.length === 1 ? '' : 's'}.` }) }
    catch (error) { setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to save the raw material purchase.' }) } finally { setSaving(false) }
  }
  return <div className="master-page records-page purchase-page">
    {notice ? <Toast tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Toast> : null}
    <section className="master-grid-section purchase-shell">
      <MasterCardHeader title="Raw Material Purchase" badge={companyName(company)}>
        <Button type="button" variant="secondary" onClick={requestClear} disabled={saving}>Clear entry</Button>
      </MasterCardHeader>
      <form className="purchase-card" onSubmit={(event) => { event.preventDefault(); requestSave() }}>
        <div className="purchase-header-grid">
        <div className="field"><span className="field__label">Supplier Name <span className="field__required">*</span></span><SearchableSelect value={supplierId} options={[{ value: '', label: 'Select Supplier Name' }, ...suppliers.map((row) => ({ value: row.id, label: row.values.name }))]} onChange={setSupplierId} ariaLabel="Supplier name" searchPlaceholder="Search supplier…" /></div>
        <label className="field"><span className="field__label">Date <span className="field__required">*</span></span><input className="input" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
        <label className="field"><span className="field__label">Supplier Bill No <span className="field__required">*</span></span><input className="input" value={supplierBillNo} onChange={(event) => setSupplierBillNo(event.target.value)} /></label>
        <label className="field"><span className="field__label">Bill No <span className="field__required">*</span></span><input className="input" value={billNo} onChange={(event) => setBillNo(event.target.value)} /></label>
        <label className="field"><span className="field__label">GST IN</span><input className="input input--readonly" value={gstin} readOnly tabIndex={-1} /></label>
        <label className="field"><span className="field__label">Balance</span><input className="input input--readonly" value={balance} readOnly tabIndex={-1} /></label>
        <label className="field"><span className="field__label">Credit Days <span className="field__required">*</span></span><input className="input" inputMode="numeric" value={creditDays} onChange={(event) => setCreditDays(event.target.value.replace(/\D/g, '').slice(0, 4))} /></label>
      </div>
      <datalist id="raw-material-brands">{materialOptions.brands.map((brand) => <option key={brand} value={brand} />)}</datalist><datalist id="raw-material-items">{materialOptions.items.map((item) => <option key={item} value={item} />)}</datalist><div className="purchase-table-wrap"><table className="purchase-table"><thead><tr><th>#</th><th>Brand Name</th><th>Item Name</th><th>Price</th><th>Discount</th><th>Qty</th><th>Total</th><th>Total GST</th><th>Net Total</th><th>Action</th></tr></thead><tbody>{lines.map((row, index) => { const value = amounts[index] ?? { total: 0, gst: 0, net: 0 }; return <tr key={row.id}><td>{index + 1}</td><td><input className="input" list="raw-material-brands" value={row.brandName} placeholder="Please select" onChange={(event) => updateLine(row.id, { brandName: event.target.value })} /></td><td><input className="input" list="raw-material-items" value={row.itemName} placeholder="Please select" onChange={(event) => updateLine(row.id, { itemName: event.target.value })} /></td><td><input className="input" type="number" min="0" step="0.01" value={row.price} onChange={(event) => updateLine(row.id, { price: event.target.value })} /></td><td><input className="input" type="number" min="0" max="100" step="0.01" value={row.discountPercent} onChange={(event) => updateLine(row.id, { discountPercent: event.target.value })} /></td><td><input className="input" type="number" min="1" value={row.qty} onChange={(event) => updateLine(row.id, { qty: event.target.value })} /></td><td className="money-amount">{formatCurrency(String(value.total))}</td><td><input className="input" type="number" min="0" max="100" step="0.01" aria-label="GST percentage" placeholder="GST %" value={row.taxPercent} onChange={(event) => updateLine(row.id, { taxPercent: event.target.value })} /><small className="purchase-gst-amount money-tax">{formatCurrency(String(value.gst))}</small></td><td className="purchase-table__net">{formatCurrency(String(value.net))}</td><td><span className="purchase-row-actions"><button type="button" aria-label="Add item row" className="purchase-action purchase-action--add" disabled={saving} onClick={() => setLines((current) => [...current, line()])}><PlusCircle size={20} /></button><button type="button" aria-label="Remove item row" className="purchase-action purchase-action--remove" disabled={saving || lines.length <= 1} onClick={() => requestRemoveLine(row)}><MinusCircle size={20} /></button></span></td></tr> })}</tbody><tfoot><tr><td colSpan={6}>Total</td><td>{formatCurrency(String(summary.total))}</td><td>{formatCurrency(String(summary.gst))}</td><td>{formatCurrency(String(summary.net))}</td><td /></tr></tfoot></table></div>
      <div className="purchase-actions"><Button type="submit" loading={saving}>Save</Button><Button type="button" variant="secondary" onClick={requestClear} disabled={saving}>Clear</Button><Button type="button" variant="danger-quiet" onClick={requestClose} disabled={saving}>Close</Button></div>
      </form>
    </section>
    {confirm ? <ConfirmDialog title={confirm === 'save' ? 'Save raw material purchase?' : confirm === 'clear' ? 'Clear purchase entry?' : confirm === 'close' ? 'Close without saving?' : 'Remove item row?'} tone={confirm === 'save' ? 'primary' : 'danger'} confirmLabel={confirm === 'save' ? 'Save purchase' : confirm === 'clear' ? 'Clear entry' : confirm === 'close' ? 'Close without saving' : 'Remove row'} description={confirm === 'save' ? <div className="stack"><p>Save purchase bill <strong>{billNo.trim()}</strong> from <strong>{supplier?.values.name ?? 'supplier'}</strong> with <strong>{lines.length} item{lines.length === 1 ? '' : 's'}</strong>?</p><p>Net total: <strong>{formatCurrency(String(summary.net))}</strong>. This purchase will be saved for {companyName(company)}.</p></div> : confirm === 'clear' ? <p>Supplier, bill details and all item rows will be reset. Unsaved purchase data will be lost.</p> : confirm === 'close' ? <p>This purchase has unsaved changes. Closing now will discard them.</p> : <p><strong>{confirm.label}</strong> will be removed from this purchase.</p>} onClose={() => { if (!saving) setConfirm(null) }} onConfirm={() => { const action = confirm; setConfirm(null); if (action === 'save') void save(); else if (action === 'clear') clear(); else if (action === 'close') window.history.back(); else removeLine(action.id) }} /> : null}
  </div>
}
