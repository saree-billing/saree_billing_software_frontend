import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Search, Trash2 } from 'lucide-react'
import { RecordsHeader } from '../../components/RecordsHeader'
import { PlusIcon } from '../../components/icons'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/States'
import { businessRecordsApi, mastersApi, type BusinessCompany, type PosSaleLine, type SareeAvailability } from '../../lib/api'
import { formatCurrency } from '../../lib/format'
import './business-modules.css'

type SaleLine = PosSaleLine & { id: string; codeInput: string; checked?: SareeAvailability; checking: boolean }
const today = () => new Date().toISOString().slice(0, 10)
const newLine = (): SaleLine => ({ id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`, codeInput: '', sareeCode: '', price: '', qty: '1', discountPercent: '0', taxPercent: '5', checking: false })
const companyName = (company: BusinessCompany) => company === 'sp-arul-baalaji-silks' ? 'S P Arul Baalaji Silks' : 'Sri Laxmi Traders'

export function SalesEntryPage({ company }: { company: BusinessCompany }) {
  const [date, setDate] = useState(today()); const [customerName, setCustomerName] = useState(''); const [invoiceNo, setInvoiceNo] = useState(''); const [creditDays, setCreditDays] = useState('0')
  const [customers, setCustomers] = useState<string[]>([]); const [lines, setLines] = useState<SaleLine[]>([newLine()]); const [saving, setSaving] = useState(false); const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  useEffect(() => { mastersApi.list('customer').then((rows) => setCustomers(rows.map((row) => row.values.name).filter(Boolean))).catch(() => setCustomers([])) }, [])
  const loadNextInvoice = () => businessRecordsApi.nextPosInvoice(company).then(({ invoiceNo: next }) => setInvoiceNo(next)).catch(() => setInvoiceNo(''))
  useEffect(() => { void loadNextInvoice() }, [company])
  const update = (id: string, patch: Partial<SaleLine>) => setLines((current) => current.map((line) => line.id === id ? { ...line, ...patch } : line))
  const check = async (line: SaleLine) => {
    const code = line.codeInput.replace(/\D/g, '').slice(0, 4); update(line.id, { codeInput: code, sareeCode: '', checked: undefined, checking: true })
    try { const checked = await businessRecordsApi.checkSaree(company, code); update(line.id, { checking: false, checked, sareeCode: checked.available ? checked.sareeCode : '', qty: checked.available ? checked.qty ?? '1' : line.qty }) }
    catch (error) { update(line.id, { checking: false, checked: { sareeCode: code, available: false, reason: error instanceof Error ? error.message : 'Unable to check this Saree Code.' } }) }
  }
  const total = useMemo(() => lines.reduce((sum, line) => { const base = Number(line.price || 0) * Number(line.qty || 0) * (1 - Number(line.discountPercent || 0) / 100); return sum + base * (1 + Number(line.taxPercent || 0) / 100) }, 0), [lines])
  const reset = () => { setDate(today()); setCustomerName(''); setCreditDays('0'); setLines([newLine()]); setNotice(null); void loadNextInvoice() }
  const save = async () => {
    if (!date || !customerName || !/^\d+$/.test(creditDays) || lines.some((line) => !line.checked?.available || !line.sareeCode || !line.price || !line.qty)) { setNotice({ tone: 'error', text: 'Complete customer details, then Check every Saree Code before saving.' }); return }
    setSaving(true); setNotice(null)
    try { const saved = await businessRecordsApi.createPosSale(company, { date, customerName, creditDays, lines: lines.map(({ sareeCode, price, qty, discountPercent, taxPercent }) => ({ sareeCode, price, qty, discountPercent, taxPercent })) }); const savedInvoiceNo = saved[0]?.values.invoiceNo ?? invoiceNo; setNotice({ tone: 'success', text: `Sales bill ${savedInvoiceNo} saved with ${saved.length} saree${saved.length === 1 ? '' : 's'}. Inventory is updated.` }); setLines([newLine()]); void loadNextInvoice() }
    catch (error) { setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to save the sales bill.' }) } finally { setSaving(false) }
  }
  return <div className="master-page records-page sales-pos-page">
    <RecordsHeader title="Sales Entry With GST" description={`POS billing workspace for ${companyName(company)}. Check each Saree Code before adding it to this bill.`} action="View Inventory" onAdd={() => { window.location.assign('/admin/inventory') }} />
    {notice ? <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Alert> : null}
    <form className="sales-pos-card" onSubmit={(event) => { event.preventDefault(); void save() }}>
      <section><div className="sales-pos-card__head"><div><h2>Bill particulars</h2><p>Select the customer and enter the invoice details for this company only.</p></div><span className="sales-pos-company">{companyName(company)}</span></div><div className="billing-form-grid">
        <label className="field"><span className="field__label">Invoice Date <span className="field__required">*</span></span><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="field"><span className="field__label">Invoice No.</span><input className="input input--readonly" value={invoiceNo || 'Generating…'} readOnly tabIndex={-1} /></label>
        <label className="field"><span className="field__label">Customer Name <span className="field__required">*</span></span><select className="input" value={customerName} onChange={(e) => setCustomerName(e.target.value)}><option value="">Select customer</option>{customers.map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
        <label className="field"><span className="field__label">Credit Days <span className="field__required">*</span></span><input className="input" inputMode="numeric" value={creditDays} onChange={(e) => setCreditDays(e.target.value.replace(/\D/g, '').slice(0, 4))} /></label>
      </div></section>
      <section><div className="sales-pos-card__head"><div><h2>Sale particulars</h2><p>Enter a four-digit Saree Code and select <strong>Check</strong>. Only available sarees can be billed.</p></div></div><div className="sales-pos-table-wrap"><table className="sales-pos-table"><thead><tr><th>#</th><th>Saree Code</th><th>Check</th><th>Availability / particulars</th><th>Qty</th><th>Price</th><th>Discount %</th><th>GST %</th><th>Total</th><th /></tr></thead><tbody>{lines.map((line, index) => { const lineTotal = Number(line.price || 0) * Number(line.qty || 0) * (1 - Number(line.discountPercent || 0) / 100) * (1 + Number(line.taxPercent || 0) / 100); return <tr key={line.id}><td>{index + 1}</td><td><input className="input" inputMode="numeric" maxLength={4} placeholder="0001" value={line.codeInput} onChange={(e) => update(line.id, { codeInput: e.target.value.replace(/\D/g, '').slice(0, 4), sareeCode: '', checked: undefined })} /></td><td><Button type="button" size="sm" variant="secondary" loading={line.checking} disabled={line.codeInput.length !== 4 || saving} onClick={() => void check(line)}><Search size={15} /> Check</Button></td><td className="sales-pos-availability">{line.checked ? line.checked.available ? <span className="sales-pos-available"><CheckCircle2 size={16} /> Available — {line.checked.description || 'Saree'} ({line.checked.weaverName})</span> : <span className="sales-pos-unavailable">Not available — {line.checked.reason}</span> : <span className="data-table__muted">Check the Saree Code</span>}</td><td><input className="input" type="number" min="1" value={line.qty} disabled={!line.checked?.available} onChange={(e) => update(line.id, { qty: e.target.value })} /></td><td><input className="input" type="number" min="0" step="0.01" value={line.price} disabled={!line.checked?.available} onChange={(e) => update(line.id, { price: e.target.value })} /></td><td><input className="input" type="number" min="0" max="100" step="0.01" value={line.discountPercent} disabled={!line.checked?.available} onChange={(e) => update(line.id, { discountPercent: e.target.value })} /></td><td><input className="input" type="number" min="0" max="100" step="0.01" value={line.taxPercent} disabled={!line.checked?.available} onChange={(e) => update(line.id, { taxPercent: e.target.value })} /></td><td className="sales-pos-total">{formatCurrency(String(lineTotal || 0))}</td><td><button className="sales-pos-remove" type="button" aria-label={`Remove line ${index + 1}`} disabled={lines.length === 1 || saving} onClick={() => setLines((current) => current.filter((item) => item.id !== line.id))}><Trash2 size={17} /></button></td></tr> })}</tbody></table></div><Button type="button" variant="secondary" onClick={() => setLines((current) => [...current, newLine()])} disabled={saving}><PlusIcon size={16} /> Add particular</Button></section>
      <footer className="sales-pos-footer"><div><span>Bill total (incl. GST)</span><strong>{formatCurrency(String(total))}</strong></div><div className="inline-actions"><Button type="button" variant="secondary" onClick={reset} disabled={saving}>Clear bill</Button><Button type="submit" loading={saving} loadingLabel="Saving sales bill…">Save sales bill</Button></div></footer>
    </form>
  </div>
}
