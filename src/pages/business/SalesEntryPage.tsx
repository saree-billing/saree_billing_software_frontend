import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, CircleX, Plus, Printer, Search, Trash2 } from 'lucide-react'
import { RecordsHeader } from '../../components/RecordsHeader'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Toast } from '../../components/ui/States'
import { Modal } from '../../components/ui/Modal'
import { businessRecordsApi, companyInvoiceProfilesApi, mastersApi, sareeInventoryApi, type BusinessCompany, type BusinessRecord, type SareeAvailability } from '../../lib/api'
import { INDIAN_STATES_AND_TERRITORIES, INDIAN_STATE_CODES } from '../../lib/indian-states'
import { formatCurrency } from '../../lib/format'
import { companySalesInvoiceHtml } from '../../print/company-sales-invoice'
import './business-modules.css'

type SaleLine = { id: string; sareeCodes: string[]; description: string; weaverName: string; price: string; qty: string; discountPercent: string; taxPercent: string }
type NewCustomer = { name: string; mobile: string; state: string; gstin: string; address: string }
const today = () => new Date().toISOString().slice(0, 10)
const emptyCustomer = (): NewCustomer => ({ name: '', mobile: '', state: 'Tamil Nadu', gstin: '', address: '' })
const stockStatus = (item: SareeAvailability) => item.available ? 'In stock' : item.reason?.includes('already billed') ? 'Sold out' : item.reason || 'Unavailable'
const decimalOnly = (value: string) => { const cleaned = value.replace(/[^\d.]/g, ''); const [whole = '', ...fraction] = cleaned.split('.'); return fraction.length ? `${whole}.${fraction.join('')}` : whole }
const lineFrom = (items: SareeAvailability[]): SaleLine => ({ id: crypto.randomUUID?.() ?? `${Date.now()}-${items.map((item) => item.sareeCode).join('-')}`, sareeCodes: items.map((item) => item.sareeCode), description: [...new Set(items.map((item) => item.description).filter(Boolean))].join(', '), weaverName: [...new Set(items.map((item) => item.weaverName).filter(Boolean))].join(', '), price: '', qty: String(items.length), discountPercent: '0', taxPercent: '5' })
const companyName = (company: BusinessCompany) => company === 'sp-arul-baalaji-silks' ? 'S P Arul Baalaji Silks' : 'Sri Laxmi Traders'
const stateCodeFromGstin = (gstin: string | undefined) => /^\d{2}$/.test((gstin ?? '').trim().slice(0, 2)) ? (gstin ?? '').trim().slice(0, 2) : ''

export function SalesEntryPage({ company }: { company: BusinessCompany }) {
  const [date, setDate] = useState(today()); const [customerName, setCustomerName] = useState(''); const [invoiceNo, setInvoiceNo] = useState(''); const [creditDays, setCreditDays] = useState('0')
  const [customers, setCustomers] = useState<string[]>([]); const [customerDetails, setCustomerDetails] = useState<Record<string, Record<string, string>>>({}); const [companyProfile, setCompanyProfile] = useState<Record<string, string>>({}); const [codesInput, setCodesInput] = useState(''); const [availability, setAvailability] = useState<SareeAvailability[]>([]); const [checking, setChecking] = useState(false); const [lines, setLines] = useState<SaleLine[]>([]); const [saving, setSaving] = useState(false); const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null); const [confirm, setConfirm] = useState<'save' | 'clear' | 'new-customer' | 'customer-close' | { type: 'remove-line'; id: string; codes: string } | null>(null)
  const [lastSaved, setLastSaved] = useState<{ invoiceNo: string; lines: BusinessRecord[] } | null>(null)
  const [preview, setPreview] = useState<{ invoiceNo: string; html: string } | null>(null); const [previewScale, setPreviewScale] = useState(.5); const previewFrame = useRef<HTMLIFrameElement>(null); const previewStage = useRef<HTMLDivElement>(null)
  const sareeCache = useRef(new Map<string, SareeAvailability>())
  const [customerModalOpen, setCustomerModalOpen] = useState(false); const [newCustomer, setNewCustomer] = useState<NewCustomer>(emptyCustomer); const [customerSaving, setCustomerSaving] = useState(false); const [customerError, setCustomerError] = useState<string | null>(null)
  useLayoutEffect(() => {
    let active = true
    const cached = mastersApi.peekList('customer')
    if (cached) { setCustomers(cached.map((row) => row.values.name).filter(Boolean)); setCustomerDetails(Object.fromEntries(cached.map((row) => [row.values.name, row.values]))) }
    mastersApi.list('customer').then((rows) => {
      if (!active) return
      setCustomers(rows.map((row) => row.values.name).filter(Boolean)); setCustomerDetails(Object.fromEntries(rows.map((row) => [row.values.name, row.values])))
    }).catch(() => { if (active && !cached) { setCustomers([]); setCustomerDetails({}) } })
    return () => { active = false }
  }, [])
  useLayoutEffect(() => {
    let active = true
    const cached = companyInvoiceProfilesApi.peekGet(company)
    if (cached) setCompanyProfile(cached)
    companyInvoiceProfilesApi.get(company).then((profile) => { if (active) setCompanyProfile(profile) }).catch(() => { if (active && !cached) setCompanyProfile({}) })
    return () => { active = false }
  }, [company])
  useLayoutEffect(() => {
    let active = true
    const toAvailabilityMap = (items: Awaited<ReturnType<typeof sareeInventoryApi.list>>) => new Map(items.map((item) => [item.sareeCode, { sareeCode: item.sareeCode, available: item.status === 'AVAILABLE', reason: item.status === 'SOLD' ? 'This saree is already billed.' : undefined, description: item.description, qty: item.qty, weaverName: item.weaverName }]))
    const cached = sareeInventoryApi.peekList({ status: 'all' })
    if (cached) sareeCache.current = toAvailabilityMap(cached)
    sareeInventoryApi.list({ status: 'all' }).then((items) => { if (active) sareeCache.current = toAvailabilityMap(items) }).catch(() => { if (active && !cached) sareeCache.current = new Map() })
    return () => { active = false }
  }, [])
  const loadNextInvoice = () => businessRecordsApi.nextPosInvoice(company).then(({ invoiceNo: next }) => setInvoiceNo(next)).catch(() => setInvoiceNo(''))
  useLayoutEffect(() => { void loadNextInvoice() }, [company])
  const updateLine = (id: string, patch: Partial<SaleLine>) => setLines((current) => current.map((line) => line.id === id ? { ...line, ...patch } : line))
  const checkCodes = async () => {
    const codes = codesInput.split(',').map((code) => code.trim()).filter(Boolean).map((code) => /^\d{1,4}$/.test(code) && Number(code) > 0 ? String(Number(code)).padStart(4, '0') : code)
    if (!codes.length) { setNotice({ tone: 'error', text: 'Enter one or more Saree Codes separated by commas.' }); return }
    setChecking(true); setNotice(null)
    const seen = new Set<string>(); const results = await Promise.all(codes.map(async (code) => {
      if (!/^\d{4}$/.test(code)) return { sareeCode: code, available: false, reason: 'Use a four-digit Saree Code, for example 0001.' }
      if (seen.has(code)) return { sareeCode: code, available: false, reason: 'This Saree Code is entered more than once.' }
      seen.add(code)
       const cached = sareeCache.current.get(code)
       if (cached) return cached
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
  const customerStateCode = customerDetails[customerName]?.stateCode || stateCodeFromGstin(customerDetails[customerName]?.gstin); const sellerStateCode = companyProfile.stateCode || stateCodeFromGstin(companyProfile.gstin); const taxType = customerStateCode && sellerStateCode && customerStateCode !== sellerStateCode ? 'INTER' : 'INTRA'; const taxLabel = taxType === 'INTER' ? 'IGST 5%' : 'CGST 2.5% + SGST 2.5%'
  const totals = useMemo(() => lines.reduce((sum, line) => { const base = Number(line.price || 0) * Number(line.qty || 0) * (1 - Number(line.discountPercent || 0) / 100); return { qty: sum.qty + Number(line.qty || 0), cost: sum.cost + base, bill: sum.bill + base * 1.05 } }, { qty: 0, cost: 0, bill: 0 }), [lines])
  const reset = () => { setDate(today()); setCustomerName(''); setCreditDays('0'); setCodesInput(''); setAvailability([]); setLines([]); setNotice(null); void loadNextInvoice() }
  const isDirty = () => Boolean(customerName || codesInput.trim() || availability.length || lines.length || creditDays !== '0' || date !== today())
  const requestReset = () => { if (saving) return; if (isDirty()) setConfirm('clear'); else reset() }
  const requestRemoveLine = (line: SaleLine) => { if (saving) return; setConfirm({ type: 'remove-line', id: line.id, codes: line.sareeCodes.join(', ') }) }
  const showInvoice = (savedInvoiceNo: string, savedLines: BusinessRecord[]) => { const savedCustomer = savedLines[0]?.values.customerName ?? customerName; void companyInvoiceProfilesApi.get(company).then((profile) => { setPreviewScale(.5); setPreview({ invoiceNo: savedInvoiceNo, html: companySalesInvoiceHtml(company, { invoiceNo: savedInvoiceNo, date: savedLines[0]?.date ?? date, customerName: savedCustomer, customer: customerDetails[savedCustomer], profile, lines: savedLines }, false, false) }) }).catch((error: unknown) => setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to open the invoice preview.' })) }
  const validateNewCustomer = () => {
    const values = { ...newCustomer, name: newCustomer.name.trim(), mobile: newCustomer.mobile.trim(), gstin: newCustomer.gstin.trim(), address: newCustomer.address.trim(), stateCode: INDIAN_STATE_CODES[newCustomer.state] ?? '', openingBalance: '0.00', shippingAddress: '' }
    if (!values.name || !values.gstin || !values.address) { setCustomerError('Customer name, GSTIN and address are required.'); return null }
    if (values.mobile && !/^(?:\d{10}|\+91\d{10}|\+[1-9]\d{5,14})$/.test(values.mobile)) { setCustomerError('Enter a valid mobile number.'); return null }
    return values
  }
  const closeCustomerModal = () => { setCustomerModalOpen(false); setNewCustomer(emptyCustomer()); setCustomerError(null) }
  const requestNewCustomer = () => { if (customerSaving || !validateNewCustomer()) return; setConfirm('new-customer') }
  const isCustomerDirty = () => Boolean(newCustomer.name.trim() || newCustomer.mobile.trim() || newCustomer.gstin.trim() || newCustomer.address.trim())
  const requestCustomerClose = () => { if (customerSaving) return; if (isCustomerDirty()) setConfirm('customer-close'); else closeCustomerModal() }
  const saveNewCustomer = async () => {
    if (customerSaving) return
    const values = validateNewCustomer()
    if (!values) return
    setCustomerSaving(true); setCustomerError(null)
    try {
      const saved = await mastersApi.save('customer', null, values, [])
      const name = saved.values.name || values.name
      setCustomers((current) => [...new Set([...current, name])].sort((a, b) => a.localeCompare(b)))
      setCustomerDetails((current) => ({ ...current, [name]: saved.values })); setCustomerName(name); closeCustomerModal(); setNotice({ tone: 'success', text: `${name} was added and selected for this bill.` })
    } catch (error) { setCustomerError(error instanceof Error ? error.message : 'Unable to create customer.') } finally { setCustomerSaving(false) }
  }
  const validate = () => { if (!date || !customerName || !/^\d+$/.test(creditDays) || !lines.length || lines.some((line) => !line.price || !line.qty)) { setNotice({ tone: 'error', text: 'Complete customer details and the price for every available saree before saving.' }); return false } return true }
  const requestSave = () => { if (saving || !validate()) return; setConfirm('save') }
  const save = async () => {
    if (!validate()) return
    setSaving(true); setNotice(null)
    try { const saved = await businessRecordsApi.createPosSale(company, { date, customerName, creditDays, lines: lines.flatMap(({ sareeCodes, price, discountPercent, taxPercent }) => sareeCodes.map((sareeCode) => ({ sareeCode, price, qty: '1', discountPercent, taxPercent }))) }); const savedInvoiceNo = saved[0]?.values.invoiceNo ?? invoiceNo; setLastSaved({ invoiceNo: savedInvoiceNo, lines: saved }); setNotice({ tone: 'success', text: `Sales bill ${savedInvoiceNo} saved with ${saved.length} saree${saved.length === 1 ? '' : 's'}. Inventory is updated.` }); showInvoice(savedInvoiceNo, saved); setCodesInput(''); setAvailability([]); setLines([]); void loadNextInvoice() }
    catch (error) { setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to save the sales bill.' }) } finally { setSaving(false) }
  }
  return <div className="master-page records-page sales-pos-page">
    <RecordsHeader title="Sales Entry With GST" description={`POS billing workspace for ${companyName(company)}. Check comma-separated Saree Codes before billing.`} action="View Inventory" actionVariant="secondary" onAdd={() => { window.location.assign('/admin/inventory') }} />
    {notice ? <Toast tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Toast> : null}
    <form className="sales-pos-card" onSubmit={(event) => { event.preventDefault(); requestSave() }}>
      <section><div className="sales-pos-card__head"><div><h2>Bill particulars</h2><p>Select the customer and enter the invoice details for this company only.</p></div><span className="sales-pos-company">{companyName(company)}</span></div><div className="sales-pos-bill-grid">
        <label className="field"><span className="field__label">Customer Name <span className="field__required">*</span></span><div className="sales-pos-customer-select"><select className="input" value={customerName} onChange={(e) => setCustomerName(e.target.value)}><option value="">Select customer</option>{customers.map((name) => <option key={name} value={name}>{name}</option>)}</select><Button type="button" variant="secondary" onClick={() => { setCustomerError(null); setNewCustomer(emptyCustomer()); setCustomerModalOpen(true) }}>New customer</Button></div></label>
        <label className="field"><span className="field__label">Invoice Date <span className="field__required">*</span></span><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="field"><span className="field__label">Invoice No.</span><input className="input input--readonly" value={invoiceNo || 'Generating…'} readOnly tabIndex={-1} /></label>
        <label className="field"><span className="field__label">Credit Days <span className="field__required">*</span></span><input className="input" inputMode="numeric" value={creditDays} onChange={(e) => setCreditDays(e.target.value.replace(/\D/g, '').slice(0, 4))} /></label>
      </div></section>
      <section className="sales-pos-code-section"><div className="sales-pos-card__head"><div><h2>SI Codes</h2><p>Enter codes separated by commas: <strong>0001, 0002, 0003</strong>. Press Enter to Check, then press Enter again to Add verified codes.</p></div></div><div className="sales-pos-code-check"><label className="field"><span className="field__label">SI Code <span className="field__required">*</span></span><input className="input" value={codesInput} placeholder="0001, 0002, 0003" onChange={(e) => { setCodesInput(e.target.value.replace(/[^\d,\s]/g, '')); setAvailability([]) }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (checking || saving) return; if (availability.length) addAvailableCodes(); else void checkCodes() } }} /></label>{availability.length ? <Button type="button" variant="secondary" disabled={checking || saving || !availability.some((item) => item.available)} onClick={addAvailableCodes}><Plus size={16} /> Add</Button> : <Button type="button" loading={checking} disabled={checking || saving} onClick={() => void checkCodes()}><Search size={16} /> Check</Button>}</div>
        {availability.length ? <div className="sales-pos-code-results">{availability.map((item, index) => item.available ? <span className="sales-pos-code-result sales-pos-code-result--available" title="Correct stock: this SI Code is available for billing." key={`${item.sareeCode}-${index}`}><CheckCircle2 size={16} /> {item.sareeCode} — {stockStatus(item)}</span> : <span className="sales-pos-code-result sales-pos-code-result--unavailable" title={item.reason} key={`${item.sareeCode}-${index}`}><CircleX size={16} /> {item.sareeCode || 'Invalid'} — {stockStatus(item)}</span>)}</div> : null}
      </section>
      {lines.length ? <section><div className="sales-pos-card__head"><div><h2>Particulars</h2><p>Each Add batch is one bill row. SI Codes in a row share the same price; quantity is counted automatically.</p></div><span className="sales-pos-company">{taxLabel} · HSN 50072010</span></div><div className="sales-pos-table-wrap"><table className="sales-pos-table"><thead><tr><th>#</th><th>SI Codes</th><th>Particulars</th><th>Qty</th><th>Price</th><th>Discount %</th><th>GST</th><th>Total</th><th>Action</th></tr></thead><tbody>{lines.map((line, index) => { const lineTotal = Number(line.price || 0) * Number(line.qty || 0) * (1 - Number(line.discountPercent || 0) / 100) * 1.05; return <tr key={line.id}><td>{index + 1}</td><td className="data-table__id">{line.sareeCodes.join(', ')}</td><td><strong>{line.description || 'Saree'}</strong><br /><span className="data-table__muted">Weaver: {line.weaverName}</span></td><td><input className="input input--readonly" value={line.qty} readOnly tabIndex={-1} /></td><td><input className="input" inputMode="decimal" value={line.price} onChange={(e) => updateLine(line.id, { price: decimalOnly(e.target.value) })} /></td><td><input className="input" inputMode="decimal" value={line.discountPercent} onChange={(e) => updateLine(line.id, { discountPercent: decimalOnly(e.target.value) })} /></td><td><span className="data-table__muted">{taxLabel}</span></td><td className="sales-pos-total">{formatCurrency(String(lineTotal || 0))}</td><td><button type="button" className="master-action master-action--delete" aria-label={`Remove SI Codes ${line.sareeCodes.join(', ')}`} title="Remove particulars" onClick={() => requestRemoveLine(line)}><Trash2 size={16} aria-hidden="true" /></button></td></tr> })}</tbody></table></div></section> : null}
      <footer className="sales-pos-footer"><div className="sales-pos-totals"><span><small>Total quantity</small><strong>{totals.qty}</strong></span><span><small>Total cost (before GST)</small><strong>{formatCurrency(String(totals.cost))}</strong></span><span><small>Bill total (incl. GST)</small><strong>{formatCurrency(String(totals.bill))}</strong></span></div><div className="inline-actions"><Button type="button" variant="secondary" onClick={requestReset} disabled={saving}>Clear bill</Button><Button type="button" variant="secondary" disabled={!lastSaved || saving} onClick={() => { if (lastSaved) showInvoice(lastSaved.invoiceNo, lastSaved.lines) }}>View last bill</Button><Button type="submit" loading={saving} disabled={!lines.length} loadingLabel="Saving sales bill…">Save sales bill</Button></div></footer>
    </form>
    {customerModalOpen ? <Modal title="Add new customer" description="Create a customer account and use it on this bill immediately." size="sm" className="sales-customer-modal" closeDisabled={customerSaving} onClose={requestCustomerClose}><form className="sales-customer-form" onSubmit={(event) => { event.preventDefault(); requestNewCustomer() }}><label className="field"><span className="field__label">Customer name <span className="field__required">*</span></span><input className="input" value={newCustomer.name} onChange={(e) => setNewCustomer((current) => ({ ...current, name: e.target.value }))} /></label><label className="field"><span className="field__label">Mobile number</span><input className="input" inputMode="tel" placeholder="9876543210" value={newCustomer.mobile} onChange={(e) => setNewCustomer((current) => ({ ...current, mobile: e.target.value }))} /></label><label className="field"><span className="field__label">State <span className="field__required">*</span></span><select className="input" value={newCustomer.state} onChange={(e) => setNewCustomer((current) => ({ ...current, state: e.target.value }))}>{INDIAN_STATES_AND_TERRITORIES.map((state) => <option key={state} value={state}>{state}</option>)}</select></label><label className="field"><span className="field__label">GSTIN <span className="field__required">*</span></span><input className="input" value={newCustomer.gstin} onChange={(e) => setNewCustomer((current) => ({ ...current, gstin: e.target.value.toUpperCase() }))} /></label><label className="field sales-customer-form__wide"><span className="field__label">Address <span className="field__required">*</span></span><textarea className="input" rows={3} value={newCustomer.address} onChange={(e) => setNewCustomer((current) => ({ ...current, address: e.target.value }))} /></label>{customerError ? <p className="sales-customer-error">{customerError}</p> : null}<div className="sales-customer-form__actions"><Button type="button" variant="secondary" disabled={customerSaving} onClick={requestCustomerClose}>Cancel</Button><Button type="submit" loading={customerSaving}>Create customer</Button></div></form></Modal> : null}{preview ? <Modal title={`Invoice ${preview.invoiceNo}`} description="Review the complete invoice, then print when ready." size="lg" className="invoice-preview-modal" onClose={() => setPreview(null)} footer={<><Button type="button" variant="secondary" onClick={() => setPreview(null)}>Close</Button><Button type="button" onClick={() => previewFrame.current?.contentWindow?.print()}><Printer size={16} /> Print</Button></>}><div ref={previewStage} className="invoice-preview-stage"><iframe ref={previewFrame} className="invoice-preview-frame" style={{ transform: `scale(${previewScale})` }} title={`Invoice ${preview.invoiceNo}`} srcDoc={preview.html} onLoad={(event) => { const frame = event.currentTarget; const stage = previewStage.current; const document = frame.contentDocument; if (!stage || !document) return; const pageWidth = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth); const pageHeight = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight); setPreviewScale(Math.min((stage.clientWidth - 12) / pageWidth, (stage.clientHeight - 12) / pageHeight, 1)) }} /></div></Modal> : null}
    {confirm ? <ConfirmDialog title={confirm === 'save' ? 'Save sales bill?' : confirm === 'clear' ? 'Clear this bill?' : confirm === 'new-customer' ? 'Add new customer?' : confirm === 'customer-close' ? 'Close new customer form?' : 'Remove bill line?'} tone={confirm === 'save' || confirm === 'new-customer' ? 'primary' : 'danger'} confirmLabel={confirm === 'save' ? 'Save sales bill' : confirm === 'clear' ? 'Clear bill' : confirm === 'new-customer' ? 'Create customer' : confirm === 'customer-close' ? 'Close customer form' : 'Remove line'} description={confirm === 'save' ? <div className="stack"><p>Save sales bill <strong>{invoiceNo || 'next invoice'}</strong> for <strong>{customerName}</strong> with <strong>{totals.qty} saree{totals.qty === 1 ? '' : 's'}</strong>?</p><p>Bill total incl. GST: <strong>{formatCurrency(String(totals.bill))}</strong>. The listed SI Codes will be marked sold, and the saved bill cannot be edited.</p></div> : confirm === 'clear' ? <p>Customer details, SI Codes, verified lines and totals on this bill will be cleared. Saved bills are not affected.</p> : confirm === 'new-customer' ? <div className="stack"><p><strong>{newCustomer.name.trim()}</strong> will be created in Customer Master and selected for this bill.</p><p>GSTIN: <strong>{newCustomer.gstin.trim()}</strong> · State: <strong>{newCustomer.state}</strong>. The new customer will be available for future bills as well.</p></div> : confirm === 'customer-close' ? <p>Entered customer details will be discarded. No customer will be created.</p> : <div className="stack"><p>SI Codes <strong>{confirm.codes}</strong> will be removed from this bill with their price and discount details.</p><p>You can add them again after rechecking if needed.</p></div>} onClose={() => { if (!saving && !customerSaving) setConfirm(null) }} onConfirm={() => { const action = confirm; setConfirm(null); if (action === 'save') void save(); else if (action === 'clear') reset(); else if (action === 'new-customer') void saveNewCustomer(); else if (action === 'customer-close') closeCustomerModal(); else setLines((current) => current.filter((row) => row.id !== action.id)) }} /> : null}
  </div>
}
