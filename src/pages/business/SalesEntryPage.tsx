import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, CircleX, Search } from 'lucide-react'
import { RecordsHeader } from '../../components/RecordsHeader'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/States'
import { businessRecordsApi, mastersApi, type BusinessCompany, type BusinessRecord, type PosSaleLine, type SareeAvailability } from '../../lib/api'
import { formatCurrency } from '../../lib/format'
import { openCompanySalesInvoice } from '../../print/company-sales-invoice'
import './business-modules.css'

type SaleLine = PosSaleLine & { id: string; description: string; weaverName: string }
const today = () => new Date().toISOString().slice(0, 10)
const lineFrom = (item: SareeAvailability): SaleLine => ({ id: crypto.randomUUID?.() ?? `${Date.now()}-${item.sareeCode}`, sareeCode: item.sareeCode, description: item.description ?? '', weaverName: item.weaverName ?? '', price: '', qty: item.qty ?? '1', discountPercent: '0', taxPercent: '5' })
const companyName = (company: BusinessCompany) => company === 'sp-arul-baalaji-silks' ? 'S P Arul Baalaji Silks' : 'Sri Laxmi Traders'

export function SalesEntryPage({ company }: { company: BusinessCompany }) {
  const [date, setDate] = useState(today()); const [customerName, setCustomerName] = useState(''); const [invoiceNo, setInvoiceNo] = useState(''); const [creditDays, setCreditDays] = useState('0')
  const [customers, setCustomers] = useState<string[]>([]); const [codesInput, setCodesInput] = useState(''); const [availability, setAvailability] = useState<SareeAvailability[]>([]); const [checking, setChecking] = useState(false); const [lines, setLines] = useState<SaleLine[]>([]); const [saving, setSaving] = useState(false); const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [lastSaved, setLastSaved] = useState<{ invoiceNo: string; lines: BusinessRecord[] } | null>(null)
  useEffect(() => { mastersApi.list('customer').then((rows) => setCustomers(rows.map((row) => row.values.name).filter(Boolean))).catch(() => setCustomers([])) }, [])
  const loadNextInvoice = () => businessRecordsApi.nextPosInvoice(company).then(({ invoiceNo: next }) => setInvoiceNo(next)).catch(() => setInvoiceNo(''))
  useEffect(() => { void loadNextInvoice() }, [company])
  const updateLine = (id: string, patch: Partial<SaleLine>) => setLines((current) => current.map((line) => line.id === id ? { ...line, ...patch } : line))
  const checkCodes = async () => {
    const codes = codesInput.split(',').map((code) => code.trim()).filter(Boolean).map((code) => /^\d{1,4}$/.test(code) && Number(code) > 0 ? String(Number(code)).padStart(4, '0') : code)
    if (!codes.length) { setNotice({ tone: 'error', text: 'Enter one or more Saree Codes separated by commas.' }); return }
    setChecking(true); setNotice(null); setLines([])
    const seen = new Set<string>(); const results = await Promise.all(codes.map(async (code) => {
      if (!/^\d{4}$/.test(code)) return { sareeCode: code, available: false, reason: 'Use a four-digit Saree Code, for example 0001.' }
      if (seen.has(code)) return { sareeCode: code, available: false, reason: 'This Saree Code is entered more than once.' }
      seen.add(code)
      try { return await businessRecordsApi.checkSaree(company, code) } catch (error) { return { sareeCode: code, available: false, reason: error instanceof Error ? error.message : 'Unable to check this Saree Code.' } }
    }))
    setAvailability(results); setChecking(false)
    if (results.every((item) => item.available)) { setLines(results.map(lineFrom)); setNotice({ tone: 'success', text: `${results.length} Saree Code${results.length === 1 ? ' is' : 's are'} available. Enter the price and GST details below.` }) }
    else setNotice({ tone: 'error', text: 'Some Saree Codes are unavailable. Correct them and click Check again.' })
  }
  const total = useMemo(() => lines.reduce((sum, line) => { const base = Number(line.price || 0) * Number(line.qty || 0) * (1 - Number(line.discountPercent || 0) / 100); return sum + base * (1 + Number(line.taxPercent || 0) / 100) }, 0), [lines])
  const reset = () => { setDate(today()); setCustomerName(''); setCreditDays('0'); setCodesInput(''); setAvailability([]); setLines([]); setNotice(null); void loadNextInvoice() }
  const save = async () => {
    if (!date || !customerName || !/^\d+$/.test(creditDays) || !lines.length || lines.some((line) => !line.price || !line.qty)) { setNotice({ tone: 'error', text: 'Complete customer details and the price for every available saree before saving.' }); return }
    setSaving(true); setNotice(null)
    try { const saved = await businessRecordsApi.createPosSale(company, { date, customerName, creditDays, lines: lines.map(({ sareeCode, price, qty, discountPercent, taxPercent }) => ({ sareeCode, price, qty, discountPercent, taxPercent })) }); const savedInvoiceNo = saved[0]?.values.invoiceNo ?? invoiceNo; setLastSaved({ invoiceNo: savedInvoiceNo, lines: saved }); setNotice({ tone: 'success', text: `Sales bill ${savedInvoiceNo} saved with ${saved.length} saree${saved.length === 1 ? '' : 's'}. Inventory is updated.` }); setCodesInput(''); setAvailability([]); setLines([]); void loadNextInvoice() }
    catch (error) { setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to save the sales bill.' }) } finally { setSaving(false) }
  }
  return <div className="master-page records-page sales-pos-page">
    <RecordsHeader title="Sales Entry With GST" description={`POS billing workspace for ${companyName(company)}. Check comma-separated Saree Codes before billing.`} action="View Inventory" onAdd={() => { window.location.assign('/admin/inventory') }} />
    {notice ? <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Alert> : null}
    <form className="sales-pos-card" onSubmit={(event) => { event.preventDefault(); void save() }}>
      <section><div className="sales-pos-card__head"><div><h2>Bill particulars</h2><p>Select the customer and enter the invoice details for this company only.</p></div><span className="sales-pos-company">{companyName(company)}</span></div><div className="billing-form-grid">
        <label className="field"><span className="field__label">Customer Name <span className="field__required">*</span></span><select className="input" value={customerName} onChange={(e) => setCustomerName(e.target.value)}><option value="">Select customer</option>{customers.map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
        <label className="field"><span className="field__label">Invoice Date <span className="field__required">*</span></span><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="field"><span className="field__label">Invoice No.</span><input className="input input--readonly" value={invoiceNo || 'Generating…'} readOnly tabIndex={-1} /></label>
        <label className="field"><span className="field__label">Credit Days <span className="field__required">*</span></span><input className="input" inputMode="numeric" value={creditDays} onChange={(e) => setCreditDays(e.target.value.replace(/\D/g, '').slice(0, 4))} /></label>
      </div></section>
      <section className="sales-pos-code-section"><div className="sales-pos-card__head"><div><h2>Saree Codes</h2><p>Enter codes separated by commas: <strong>0001, 0002, 0003</strong>. Then click Check.</p></div></div><div className="sales-pos-code-check"><label className="field"><span className="field__label">Saree Code <span className="field__required">*</span></span><input className="input" value={codesInput} placeholder="0001, 0002, 0003" onChange={(e) => { setCodesInput(e.target.value.replace(/[^\d,\s]/g, '')); setAvailability([]); setLines([]) }} /></label><Button type="button" loading={checking} disabled={checking || saving} onClick={() => void checkCodes()}><Search size={16} /> Check</Button></div>
        {availability.length ? <div className="sales-pos-code-results">{availability.map((item, index) => item.available ? <span className="sales-pos-code-result sales-pos-code-result--available" key={`${item.sareeCode}-${index}`}><CheckCircle2 size={16} /> {item.sareeCode} available</span> : <span className="sales-pos-code-result sales-pos-code-result--unavailable" key={`${item.sareeCode}-${index}`}><CircleX size={16} /> {item.sareeCode || 'Invalid'} unavailable</span>)}</div> : null}
      </section>
      {lines.length ? <section><div className="sales-pos-card__head"><div><h2>Particulars</h2><p>Rows are created automatically after all Saree Codes are available. Enter price, discount and GST.</p></div></div><div className="sales-pos-table-wrap"><table className="sales-pos-table"><thead><tr><th>#</th><th>Saree Code</th><th>Particulars</th><th>Qty</th><th>Price</th><th>Discount %</th><th>GST %</th><th>Total</th></tr></thead><tbody>{lines.map((line, index) => { const lineTotal = Number(line.price || 0) * Number(line.qty || 0) * (1 - Number(line.discountPercent || 0) / 100) * (1 + Number(line.taxPercent || 0) / 100); return <tr key={line.id}><td>{index + 1}</td><td className="data-table__id">{line.sareeCode}</td><td><strong>{line.description || 'Saree'}</strong><br /><span className="data-table__muted">Weaver: {line.weaverName}</span></td><td><input className="input" type="number" min="1" value={line.qty} onChange={(e) => updateLine(line.id, { qty: e.target.value })} /></td><td><input className="input" type="number" min="0" step="0.01" value={line.price} onChange={(e) => updateLine(line.id, { price: e.target.value })} /></td><td><input className="input" type="number" min="0" max="100" step="0.01" value={line.discountPercent} onChange={(e) => updateLine(line.id, { discountPercent: e.target.value })} /></td><td><input className="input" type="number" min="0" max="100" step="0.01" value={line.taxPercent} onChange={(e) => updateLine(line.id, { taxPercent: e.target.value })} /></td><td className="sales-pos-total">{formatCurrency(String(lineTotal || 0))}</td></tr> })}</tbody></table></div></section> : null}
      <footer className="sales-pos-footer"><div><span>Bill total (incl. GST)</span><strong>{formatCurrency(String(total))}</strong></div><div className="inline-actions"><Button type="button" variant="secondary" onClick={reset} disabled={saving}>Clear bill</Button><Button type="button" variant="secondary" disabled={!lastSaved || saving} onClick={() => { if (lastSaved) openCompanySalesInvoice(company, { invoiceNo: lastSaved.invoiceNo, date: lastSaved.lines[0]?.date ?? date, customerName: lastSaved.lines[0]?.values.customerName ?? customerName, lines: lastSaved.lines }, true) }}>Print last bill</Button><Button type="submit" loading={saving} disabled={!lines.length} loadingLabel="Saving sales bill…">Save sales bill</Button></div></footer>
    </form>
  </div>
}
