import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, CircleX, Plus, Search } from 'lucide-react'
import { RecordsHeader } from '../../components/RecordsHeader'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/States'
import { Modal } from '../../components/ui/Modal'
import { businessRecordsApi, mastersApi, type BusinessCompany, type BusinessRecord, type SareeAvailability } from '../../lib/api'
import { INDIAN_STATES_AND_TERRITORIES, INDIAN_STATE_CODES } from '../../lib/indian-states'
import { formatCurrency } from '../../lib/format'
import { openCompanySalesInvoice } from '../../print/company-sales-invoice'
import './business-modules.css'

type SaleLine = { id: string; sareeCodes: string[]; description: string; weaverName: string; price: string; qty: string; discountPercent: string; taxPercent: string }
type NewCustomer = { name: string; mobile: string; state: string; gstin: string; address: string }
const today = () => new Date().toISOString().slice(0, 10)
const emptyCustomer = (): NewCustomer => ({ name: '', mobile: '', state: 'Tamil Nadu', gstin: '', address: '' })
const stockStatus = (item: SareeAvailability) => item.available ? 'In stock' : item.reason?.includes('already billed') ? 'Sold out' : item.reason || 'Unavailable'
const decimalOnly = (value: string) => { const cleaned = value.replace(/[^\d.]/g, ''); const [whole = '', ...fraction] = cleaned.split('.'); return fraction.length ? `${whole}.${fraction.join('')}` : whole }
const lineFrom = (items: SareeAvailability[]): SaleLine => ({ id: crypto.randomUUID?.() ?? `${Date.now()}-${items.map((item) => item.sareeCode).join('-')}`, sareeCodes: items.map((item) => item.sareeCode), description: [...new Set(items.map((item) => item.description).filter(Boolean))].join(', '), weaverName: [...new Set(items.map((item) => item.weaverName).filter(Boolean))].join(', '), price: '', qty: String(items.length), discountPercent: '0', taxPercent: '5' })
const companyName = (company: BusinessCompany) => company === 'sp-arul-baalaji-silks' ? 'S P Arul Baalaji Silks' : 'Sri Laxmi Traders'

export function SalesEntryPage({ company }: { company: BusinessCompany }) {
  const [date, setDate] = useState(today()); const [customerName, setCustomerName] = useState(''); const [invoiceNo, setInvoiceNo] = useState(''); const [creditDays, setCreditDays] = useState('0')
  const [customers, setCustomers] = useState<string[]>([]); const [codesInput, setCodesInput] = useState(''); const [availability, setAvailability] = useState<SareeAvailability[]>([]); const [checking, setChecking] = useState(false); const [lines, setLines] = useState<SaleLine[]>([]); const [saving, setSaving] = useState(false); const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [lastSaved, setLastSaved] = useState<{ invoiceNo: string; lines: BusinessRecord[] } | null>(null)
  const [customerModalOpen, setCustomerModalOpen] = useState(false); const [newCustomer, setNewCustomer] = useState<NewCustomer>(emptyCustomer); const [customerSaving, setCustomerSaving] = useState(false); const [customerError, setCustomerError] = useState<string | null>(null)
  useEffect(() => { mastersApi.list('customer').then((rows) => setCustomers(rows.map((row) => row.values.name).filter(Boolean))).catch(() => setCustomers([])) }, [])
  const loadNextInvoice = () => businessRecordsApi.nextPosInvoice(company).then(({ invoiceNo: next }) => setInvoiceNo(next)).catch(() => setInvoiceNo(''))
  useEffect(() => { void loadNextInvoice() }, [company])
  const updateLine = (id: string, patch: Partial<SaleLine>) => setLines((current) => current.map((line) => line.id === id ? { ...line, ...patch } : line))
  const checkCodes = async () => {
    const codes = codesInput.split(',').map((code) => code.trim()).filter(Boolean).map((code) => /^\d{1,4}$/.test(code) && Number(code) > 0 ? String(Number(code)).padStart(4, '0') : code)
    if (!codes.length) { setNotice({ tone: 'error', text: 'Enter one or more Saree Codes separated by commas.' }); return }
    setChecking(true); setNotice(null)
    const seen = new Set<string>(); const results = await Promise.all(codes.map(async (code) => {
      if (!/^\d{4}$/.test(code)) return { sareeCode: code, available: false, reason: 'Use a four-digit Saree Code, for example 0001.' }
      if (seen.has(code)) return { sareeCode: code, available: false, reason: 'This Saree Code is entered more than once.' }
      seen.add(code)
      try { return await businessRecordsApi.checkSaree(company, code) } catch (error) { return { sareeCode: code, available: false, reason: error instanceof Error ? error.message : 'Unable to check this Saree Code.' } }
    }))
    setAvailability(results); setChecking(false)
    const availableCount = results.filter((item) => item.available).length
    if (availableCount) setNotice({ tone: 'success', text: `${availableCount} Saree Code${availableCount === 1 ? ' is' : 's are'} available. Click Add to include them in this bill.` })
    else setNotice({ tone: 'error', text: 'No entered Saree Codes are available. Correct them and click Check again.' })
  }
  const addAvailableCodes = () => {
    const existingCodes = new Set(lines.flatMap((line) => line.sareeCodes))
    const eligible = availability.filter((item) => item.available && !existingCodes.has(item.sareeCode))
    const alreadyAdded = availability.filter((item) => item.available && existingCodes.has(item.sareeCode)).length
    if (!eligible.length) { setNotice({ tone: 'error', text: alreadyAdded ? 'These Saree Codes are already added to this bill.' : 'Check available Saree Codes before adding them.' }); return }
    setLines((current) => [...current, lineFrom(eligible)])
    setCodesInput(''); setAvailability([])
    setNotice({ tone: 'success', text: `${eligible.length} Saree Code${eligible.length === 1 ? ' was' : 's were'} added to the bill. You can check and add more codes before saving.` })
  }
  const total = useMemo(() => lines.reduce((sum, line) => { const base = Number(line.price || 0) * Number(line.qty || 0) * (1 - Number(line.discountPercent || 0) / 100); return sum + base * (1 + Number(line.taxPercent || 0) / 100) }, 0), [lines])
  const reset = () => { setDate(today()); setCustomerName(''); setCreditDays('0'); setCodesInput(''); setAvailability([]); setLines([]); setNotice(null); void loadNextInvoice() }
  const saveNewCustomer = async () => {
    const values = { ...newCustomer, name: newCustomer.name.trim(), mobile: newCustomer.mobile.trim(), gstin: newCustomer.gstin.trim(), address: newCustomer.address.trim(), stateCode: INDIAN_STATE_CODES[newCustomer.state] ?? '', openingBalance: '0.00', shippingAddress: '' }
    if (!values.name || !values.gstin || !values.address) { setCustomerError('Customer name, GSTIN and address are required.'); return }
    if (values.mobile && !/^(?:\d{10}|\+91\d{10}|\+[1-9]\d{5,14})$/.test(values.mobile)) { setCustomerError('Enter a valid mobile number.'); return }
    setCustomerSaving(true); setCustomerError(null)
    try {
      const saved = await mastersApi.save('customer', null, values, [])
      const name = saved.values.name || values.name
      setCustomers((current) => [...new Set([...current, name])].sort((a, b) => a.localeCompare(b)))
      setCustomerName(name); setCustomerModalOpen(false); setNewCustomer(emptyCustomer()); setNotice({ tone: 'success', text: `${name} was added and selected for this bill.` })
    } catch (error) { setCustomerError(error instanceof Error ? error.message : 'Unable to create customer.') } finally { setCustomerSaving(false) }
  }
  const save = async () => {
    if (!date || !customerName || !/^\d+$/.test(creditDays) || !lines.length || lines.some((line) => !line.price || !line.qty)) { setNotice({ tone: 'error', text: 'Complete customer details and the price for every available saree before saving.' }); return }
    setSaving(true); setNotice(null)
    try { const saved = await businessRecordsApi.createPosSale(company, { date, customerName, creditDays, lines: lines.flatMap(({ sareeCodes, price, discountPercent, taxPercent }) => sareeCodes.map((sareeCode) => ({ sareeCode, price, qty: '1', discountPercent, taxPercent }))) }); const savedInvoiceNo = saved[0]?.values.invoiceNo ?? invoiceNo; setLastSaved({ invoiceNo: savedInvoiceNo, lines: saved }); setNotice({ tone: 'success', text: `Sales bill ${savedInvoiceNo} saved with ${saved.length} saree${saved.length === 1 ? '' : 's'}. Inventory is updated.` }); setCodesInput(''); setAvailability([]); setLines([]); void loadNextInvoice() }
    catch (error) { setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to save the sales bill.' }) } finally { setSaving(false) }
  }
  return <div className="master-page records-page sales-pos-page">
    <RecordsHeader title="Sales Entry With GST" description={`POS billing workspace for ${companyName(company)}. Check comma-separated Saree Codes before billing.`} action="View Inventory" onAdd={() => { window.location.assign('/admin/inventory') }} />
    {notice ? <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Alert> : null}
    <form className="sales-pos-card" onSubmit={(event) => { event.preventDefault(); void save() }}>
      <section><div className="sales-pos-card__head"><div><h2>Bill particulars</h2><p>Select the customer and enter the invoice details for this company only.</p></div><span className="sales-pos-company">{companyName(company)}</span></div><div className="billing-form-grid">
        <label className="field"><span className="field__label">Customer Name <span className="field__required">*</span></span><div className="sales-pos-customer-select"><select className="input" value={customerName} onChange={(e) => setCustomerName(e.target.value)}><option value="">Select customer</option>{customers.map((name) => <option key={name} value={name}>{name}</option>)}</select><Button type="button" variant="secondary" onClick={() => { setCustomerError(null); setNewCustomer(emptyCustomer()); setCustomerModalOpen(true) }}>New customer</Button></div></label>
        <label className="field"><span className="field__label">Invoice Date <span className="field__required">*</span></span><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="field"><span className="field__label">Invoice No.</span><input className="input input--readonly" value={invoiceNo || 'Generating…'} readOnly tabIndex={-1} /></label>
        <label className="field"><span className="field__label">Credit Days <span className="field__required">*</span></span><input className="input" inputMode="numeric" value={creditDays} onChange={(e) => setCreditDays(e.target.value.replace(/\D/g, '').slice(0, 4))} /></label>
      </div></section>
      <section className="sales-pos-code-section"><div className="sales-pos-card__head"><div><h2>SI Codes</h2><p>Enter codes separated by commas: <strong>0001, 0002, 0003</strong>. Click Check, then Add available codes to this bill.</p></div></div><div className="sales-pos-code-check"><label className="field"><span className="field__label">SI Code <span className="field__required">*</span></span><input className="input" value={codesInput} placeholder="0001, 0002, 0003" onChange={(e) => { setCodesInput(e.target.value.replace(/[^\d,\s]/g, '')); setAvailability([]) }} /></label><Button type="button" loading={checking} disabled={checking || saving} onClick={() => void checkCodes()}><Search size={16} /> Check</Button><Button type="button" variant="secondary" disabled={checking || saving || !availability.some((item) => item.available)} onClick={addAvailableCodes}><Plus size={16} /> Add</Button></div>
        {availability.length ? <div className="sales-pos-code-results">{availability.map((item, index) => item.available ? <span className="sales-pos-code-result sales-pos-code-result--available" title="Correct stock: this SI Code is available for billing." key={`${item.sareeCode}-${index}`}><CheckCircle2 size={16} /> {item.sareeCode} — {stockStatus(item)}</span> : <span className="sales-pos-code-result sales-pos-code-result--unavailable" title={item.reason} key={`${item.sareeCode}-${index}`}><CircleX size={16} /> {item.sareeCode || 'Invalid'} — {stockStatus(item)}</span>)}</div> : null}
      </section>
      {lines.length ? <section><div className="sales-pos-card__head"><div><h2>Particulars</h2><p>Each Add batch is one bill row. SI Codes in a row share the same price; quantity is counted automatically.</p></div></div><div className="sales-pos-table-wrap"><table className="sales-pos-table"><thead><tr><th>#</th><th>SI Codes</th><th>Particulars</th><th>Qty</th><th>Price</th><th>Discount %</th><th>GST %</th><th>Total</th></tr></thead><tbody>{lines.map((line, index) => { const lineTotal = Number(line.price || 0) * Number(line.qty || 0) * (1 - Number(line.discountPercent || 0) / 100) * (1 + Number(line.taxPercent || 0) / 100); return <tr key={line.id}><td>{index + 1}</td><td className="data-table__id">{line.sareeCodes.join(', ')}</td><td><strong>{line.description || 'Saree'}</strong><br /><span className="data-table__muted">Weaver: {line.weaverName}</span></td><td><input className="input input--readonly" value={line.qty} readOnly tabIndex={-1} /></td><td><input className="input" inputMode="decimal" value={line.price} onChange={(e) => updateLine(line.id, { price: decimalOnly(e.target.value) })} /></td><td><input className="input" inputMode="decimal" value={line.discountPercent} onChange={(e) => updateLine(line.id, { discountPercent: decimalOnly(e.target.value) })} /></td><td><input className="input" inputMode="decimal" value={line.taxPercent} onChange={(e) => updateLine(line.id, { taxPercent: decimalOnly(e.target.value) })} /></td><td className="sales-pos-total">{formatCurrency(String(lineTotal || 0))}</td></tr> })}</tbody></table></div></section> : null}
      <footer className="sales-pos-footer"><div><span>Bill total (incl. GST)</span><strong>{formatCurrency(String(total))}</strong></div><div className="inline-actions"><Button type="button" variant="secondary" onClick={reset} disabled={saving}>Clear bill</Button><Button type="button" variant="secondary" disabled={!lastSaved || saving} onClick={() => { if (lastSaved) openCompanySalesInvoice(company, { invoiceNo: lastSaved.invoiceNo, date: lastSaved.lines[0]?.date ?? date, customerName: lastSaved.lines[0]?.values.customerName ?? customerName, lines: lastSaved.lines }, true) }}>Print last bill</Button><Button type="submit" loading={saving} disabled={!lines.length} loadingLabel="Saving sales bill…">Save sales bill</Button></div></footer>
    </form>
    {customerModalOpen ? <Modal title="Add new customer" description="Create a customer account and use it on this bill immediately." size="sm" className="sales-customer-modal" closeDisabled={customerSaving} onClose={() => { if (!customerSaving) setCustomerModalOpen(false) }}><form className="sales-customer-form" onSubmit={(event) => { event.preventDefault(); void saveNewCustomer() }}><label className="field"><span className="field__label">Customer name <span className="field__required">*</span></span><input className="input" value={newCustomer.name} onChange={(e) => setNewCustomer((current) => ({ ...current, name: e.target.value }))} /></label><label className="field"><span className="field__label">Mobile number</span><input className="input" inputMode="tel" placeholder="9876543210" value={newCustomer.mobile} onChange={(e) => setNewCustomer((current) => ({ ...current, mobile: e.target.value }))} /></label><label className="field"><span className="field__label">State <span className="field__required">*</span></span><select className="input" value={newCustomer.state} onChange={(e) => setNewCustomer((current) => ({ ...current, state: e.target.value }))}>{INDIAN_STATES_AND_TERRITORIES.map((state) => <option key={state} value={state}>{state}</option>)}</select></label><label className="field"><span className="field__label">GSTIN <span className="field__required">*</span></span><input className="input" value={newCustomer.gstin} onChange={(e) => setNewCustomer((current) => ({ ...current, gstin: e.target.value.toUpperCase() }))} /></label><label className="field sales-customer-form__wide"><span className="field__label">Address <span className="field__required">*</span></span><textarea className="input" rows={3} value={newCustomer.address} onChange={(e) => setNewCustomer((current) => ({ ...current, address: e.target.value }))} /></label>{customerError ? <p className="sales-customer-error">{customerError}</p> : null}<div className="sales-customer-form__actions"><Button type="button" variant="secondary" disabled={customerSaving} onClick={() => setCustomerModalOpen(false)}>Cancel</Button><Button type="submit" loading={customerSaving}>Create customer</Button></div></form></Modal> : null}
  </div>
}
