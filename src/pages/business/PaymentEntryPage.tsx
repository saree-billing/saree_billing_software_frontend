import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, X } from 'lucide-react'
import { businessRecordsApi, fieldErrorFrom, type BusinessCompany, type BusinessRecord } from '../../lib/api'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { SearchableSelect } from '../../components/ui/SearchableSelect'
import { EmptyState, LoadingState, Toast } from '../../components/ui/States'
import { formatCurrency } from '../../lib/format'
import { MasterCardHeader } from '../masters/MasterPageChrome'
import './business-modules.css'

const today = () => new Date().toISOString().slice(0, 10)
const companyName = (company: BusinessCompany) => company === 'sp-arul-baalaji-silks' ? 'S P Arul Baalaji Silks' : 'Sri Laxmi Traders'
const number = (value: string | undefined) => Number(value ?? 0) || 0
const totalFor = (records: BusinessRecord[]) => records.reduce((total, record) => { const v = record.values; const taxable = number(v.price) * number(v.qty) * (1 - number(v.discountPercent) / 100); const hasSavedSplit = v.cgstAmount !== undefined || v.sgstAmount !== undefined || v.igstAmount !== undefined; return total + taxable + (hasSavedSplit ? number(v.cgstAmount) + number(v.sgstAmount) + number(v.igstAmount) : taxable * number(v.taxPercent) / 100) }, 0)

export function PaymentEntryPage({ company }: { company: BusinessCompany }) {
  const [sales, setSales] = useState<BusinessRecord[]>([]); const [payments, setPayments] = useState<BusinessRecord[]>([]); const [paymentType, setPaymentType] = useState<'invoice' | 'customer'>('invoice'); const [customerPaymentName, setCustomerPaymentName] = useState(''); const [invoiceNo, setInvoiceNo] = useState(''); const [invoiceQuery, setInvoiceQuery] = useState(''); const [invoiceMenuOpen, setInvoiceMenuOpen] = useState(false); const [invoiceFiltering, setInvoiceFiltering] = useState(false); const [activeInvoiceIndex, setActiveInvoiceIndex] = useState(0); const invoicePickerRef = useRef<HTMLDivElement>(null); const [date, setDate] = useState(today()); const [amount, setAmount] = useState(''); const [mode, setMode] = useState('Cash'); const [notes, setNotes] = useState(''); const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null); const [confirmSave, setConfirmSave] = useState(false)
  const load = async (useCached = true) => {
    const cachedSales = businessRecordsApi.peekList(company, 'sales-entry')
    const cachedPayments = businessRecordsApi.peekList(company, 'payment-entry')
    if (useCached && cachedSales && cachedPayments) {
      setSales(cachedSales); setPayments(cachedPayments); setLoading(false)
    } else {
      setLoading(true)
    }
    try { const [savedSales, savedPayments] = await Promise.all([businessRecordsApi.list(company, 'sales-entry'), businessRecordsApi.list(company, 'payment-entry')]); setSales(savedSales); setPayments(savedPayments) } catch (error) { setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to load payment data.' }) } finally { setLoading(false) }
  }
  useLayoutEffect(() => { setInvoiceNo(''); setInvoiceQuery(''); setInvoiceMenuOpen(false); setInvoiceFiltering(false); void load() }, [company])
  useEffect(() => {
    if (!invoiceMenuOpen) return
    const onPointerDown = (event: MouseEvent) => {
      if (invoicePickerRef.current && !invoicePickerRef.current.contains(event.target as Node)) {
        setInvoiceMenuOpen(false)
        setInvoiceFiltering(false)
        setInvoiceQuery(invoiceNo)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [invoiceMenuOpen, invoiceNo])
  const customerOptions = useMemo(() => [...new Set(sales.map((sale) => sale.values.customerName?.trim()).filter((name): name is string => Boolean(name)))].sort((a, b) => a.localeCompare(b)), [sales])
  const invoiceOptions = useMemo(() => {
    const byInvoice = new Map<string, string>()
    for (const sale of sales) {
      const code = sale.values.invoiceNo
      if (!code || byInvoice.has(code)) continue
      byInvoice.set(code, sale.values.customerName ?? '')
    }
    return [...byInvoice.entries()].map(([code, customer]) => ({ invoiceNo: code, customerName: customer })).sort((a, b) => Number(b.invoiceNo) - Number(a.invoiceNo))
  }, [sales])
  const filteredInvoices = useMemo(() => {
    const term = invoiceQuery.trim().toLowerCase()
    if (!invoiceFiltering || !term) return invoiceOptions
    return invoiceOptions.filter((option) => option.invoiceNo.toLowerCase().includes(term) || option.customerName.toLowerCase().includes(term))
  }, [invoiceOptions, invoiceQuery, invoiceFiltering])
  const selectInvoice = (value: string) => {
    setInvoiceNo(value)
    setInvoiceQuery(value)
    setInvoiceMenuOpen(false)
    setInvoiceFiltering(false)
    setActiveInvoiceIndex(0)
  }
  const invoiceSales = useMemo(() => sales.filter((sale) => sale.values.invoiceNo === invoiceNo), [sales, invoiceNo]); const invoicePayments = useMemo(() => payments.filter((payment) => payment.values.invoiceNo === invoiceNo).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)), [payments, invoiceNo]); const invoiceTotal = useMemo(() => totalFor(invoiceSales), [invoiceSales]); const paid = useMemo(() => invoicePayments.reduce((total, payment) => total + number(payment.values.amount), 0), [invoicePayments]); const outstanding = Math.max(0, invoiceTotal - paid); const customerName = invoiceSales[0]?.values.customerName ?? ''
  const customerOutstandingInvoices = useMemo(() => {
    if (!customerPaymentName) return []
    const groups = new Map<string, BusinessRecord[]>()
    sales.filter((sale) => sale.values.customerName?.trim().toLowerCase() === customerPaymentName.trim().toLowerCase()).forEach((sale) => {
      const invoice = sale.values.invoiceNo?.trim()
      if (!invoice) return
      groups.set(invoice, [...(groups.get(invoice) ?? []), sale])
    })
    return [...groups.entries()].map(([invoice, records]) => {
      const total = totalFor(records)
      const received = payments.filter((payment) => payment.values.invoiceNo === invoice).reduce((sum, payment) => sum + number(payment.values.amount), 0)
      return { invoice, date: records[0]?.date ?? '', total, received, outstanding: Math.max(0, total - received) }
    }).filter((invoice) => invoice.outstanding > 0.009).sort((a, b) => a.date.localeCompare(b.date) || Number(a.invoice) - Number(b.invoice))
  }, [customerPaymentName, payments, sales])
  const customerOutstandingTotal = customerOutstandingInvoices.reduce((sum, invoice) => sum + invoice.outstanding, 0)
  const save = async () => {
    const enteredAmount = number(amount)
    if (paymentType === 'customer' && enteredAmount > customerOutstandingTotal + 0.001) {
      setNotice({ tone: 'error', text: `Payment exceeds this customer’s outstanding balance of ${formatCurrency(customerOutstandingTotal.toFixed(2))}.` })
      return
    }
    try { setSaving(true); setNotice(null); if (paymentType === 'customer') { const result = await businessRecordsApi.createCustomerPayment(company, { customerName: customerPaymentName, date, amount, mode, notes }); setNotice({ tone: 'success', text: `Payment saved and allocated across ${result.allocations.length} oldest invoice${result.allocations.length === 1 ? '' : 's'}.` }) } else { await businessRecordsApi.createPayment(company, { invoiceNo, date, amount, mode, notes }); setNotice({ tone: 'success', text: 'Payment saved successfully.' }) }; setAmount(''); setNotes(''); await load(false) } catch (error) { const detail = fieldErrorFrom(error, 'amount') ?? fieldErrorFrom(error, paymentType === 'customer' ? 'customerName' : 'invoiceNo'); setNotice({ tone: 'error', text: detail ?? (error instanceof Error ? error.message : 'Unable to save payment.') }) } finally { setSaving(false) }
  }
  return <div className="master-page records-page">
    {notice ? <Toast tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Toast> : null}
    <section className="master-grid-section payment-entry-card">
      <MasterCardHeader title="Payment Entry" badge={companyName(company)} />
      {loading ? <LoadingState label="Loading invoice payments..." /> : <>
         <div className="purchase-card purchase-card--form">
           <div className="purchase-header-grid">
             <div className="field"><span className="field__label">Payment Type</span><SearchableSelect value={paymentType} options={[{ value: 'invoice', label: 'Invoice payment' }, { value: 'customer', label: 'Customer payment' }]} onChange={(value) => { setPaymentType(value as 'invoice' | 'customer'); setInvoiceNo(''); setInvoiceQuery(''); setCustomerPaymentName('') }} ariaLabel="Payment type" searchPlaceholder="Search payment type…" /></div>
             <div className="field" style={{ display: paymentType === 'invoice' ? undefined : 'none' }} ref={invoicePickerRef}>
              <label className="field__label" htmlFor="payment-invoice-input">Invoice Number</label>
              <div className="invoice-picker">
                <input
                  id="payment-invoice-input"
                  className="input invoice-picker__input"
                  role="combobox"
                  aria-expanded={invoiceMenuOpen}
                  aria-controls="payment-invoice-listbox"
                  aria-autocomplete="list"
                  autoComplete="off"
                  placeholder="Search or select invoice"
                  value={invoiceQuery}
                  onFocus={() => { setInvoiceMenuOpen(true); setInvoiceFiltering(false); setActiveInvoiceIndex(0) }}
                  onClick={() => { setInvoiceMenuOpen(true); setInvoiceFiltering(false) }}
                  onChange={(event) => {
                    const value = event.target.value
                    setInvoiceQuery(value)
                    setInvoiceMenuOpen(true)
                    setInvoiceFiltering(true)
                    setActiveInvoiceIndex(0)
                    if (!value.trim()) setInvoiceNo('')
                    else {
                      const exact = invoiceOptions.find((option) => option.invoiceNo === value.trim())
                      if (exact) setInvoiceNo(exact.invoiceNo)
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown') {
                      event.preventDefault()
                      setInvoiceMenuOpen(true)
                      setActiveInvoiceIndex((index) => Math.min(index + 1, Math.max(filteredInvoices.length - 1, 0)))
                    } else if (event.key === 'ArrowUp') {
                      event.preventDefault()
                      setActiveInvoiceIndex((index) => Math.max(index - 1, 0))
                    } else if (event.key === 'Enter' && invoiceMenuOpen) {
                      event.preventDefault()
                      const pick = filteredInvoices[activeInvoiceIndex] ?? filteredInvoices[0]
                      if (pick) selectInvoice(pick.invoiceNo)
                    } else if (event.key === 'Escape') {
                      setInvoiceMenuOpen(false)
                      setInvoiceFiltering(false)
                      setInvoiceQuery(invoiceNo)
                    }
                  }}
                />
                <div className="invoice-picker__actions">
                  {invoiceQuery ? (
                    <button
                      type="button"
                      className="invoice-picker__icon-btn"
                      aria-label="Clear invoice selection"
                      onClick={() => { setInvoiceNo(''); setInvoiceQuery(''); setInvoiceFiltering(false); setInvoiceMenuOpen(true); setActiveInvoiceIndex(0) }}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="invoice-picker__icon-btn"
                    aria-label={invoiceMenuOpen ? 'Close invoice list' : 'Open invoice list'}
                    aria-expanded={invoiceMenuOpen}
                    onClick={() => {
                      setInvoiceMenuOpen((open) => {
                        const next = !open
                        if (next) { setInvoiceFiltering(false); setActiveInvoiceIndex(0) }
                        return next
                      })
                    }}
                  >
                    <ChevronDown size={16} aria-hidden="true" />
                  </button>
                </div>
                {invoiceMenuOpen ? (
                  <ul id="payment-invoice-listbox" className="invoice-picker__menu" role="listbox" aria-label="Invoice numbers">
                    {filteredInvoices.length ? filteredInvoices.map((option, index) => (
                      <li
                        key={option.invoiceNo}
                        role="option"
                        aria-selected={option.invoiceNo === invoiceNo}
                        className={`invoice-picker__option${option.invoiceNo === invoiceNo ? ' is-selected' : ''}${index === activeInvoiceIndex ? ' is-active' : ''}`}
                        onMouseDown={(event) => event.preventDefault()}
                        onMouseEnter={() => setActiveInvoiceIndex(index)}
                        onClick={() => selectInvoice(option.invoiceNo)}
                      >
                        <span className="invoice-picker__code">{option.invoiceNo}</span>
                        {option.customerName ? <span className="invoice-picker__customer">{option.customerName}</span> : null}
                      </li>
                    )) : <li className="invoice-picker__empty">No matching invoices found.</li>}
                  </ul>
               ) : null}
             </div>
             </div>
             <div className="field" style={{ display: paymentType === 'customer' ? undefined : 'none' }}><span className="field__label">Customer</span><SearchableSelect value={customerPaymentName} options={[{ value: '', label: 'Select customer' }, ...customerOptions.map((name) => ({ value: name, label: name }))]} onChange={setCustomerPaymentName} placeholder="Select customer" searchPlaceholder="Search customer…" ariaLabel="Customer payment customer" /></div>
             <label className="field"><span className="field__label">Payment Date</span><input className="input" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
            <div className="field"><span className="field__label">Payment Mode</span><SearchableSelect value={mode} options={[{ value: 'Cash', label: 'Cash' }, { value: 'Bank Transfer', label: 'Bank Transfer' }, { value: 'UPI', label: 'UPI' }, { value: 'Cheque', label: 'Cheque' }]} onChange={setMode} ariaLabel="Payment mode" searchPlaceholder="Search payment mode…" /></div>
            <label className="field"><span className="field__label">Amount</span><input className="input" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value.replace(/[^\d.]/g, ''))} /></label>
            <label className="field"><span className="field__label">Notes</span><input className="input" value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
          </div>
           {paymentType === 'invoice' && invoiceNo && !invoiceSales.length ? <EmptyState title="Invoice not found" description="Select an invoice belonging to this company." /> : null}
           {paymentType === 'invoice' && invoiceSales.length ? <div className="sales-pos-summary payment-summary"><span className="payment-summary__customer"><b>Customer:</b> {customerName}</span><span className="payment-summary__total"><b>Invoice Total:</b> {formatCurrency(String(invoiceTotal))}</span><span className="payment-summary__paid"><b>Paid:</b> {formatCurrency(String(paid))}</span><span className={`payment-summary__outstanding${outstanding <= 0 ? ' is-settled' : ''}`}><b>Outstanding:</b> {formatCurrency(String(outstanding))}</span></div> : null}
           {paymentType === 'customer' && customerPaymentName ? <>
             <p className="payment-entry-hint">The payment will be applied automatically to this customer’s oldest outstanding invoices first.</p>
             {customerOutstandingInvoices.length ? <div className="customer-payment-invoices">
               <div className="customer-payment-invoices__head"><strong>Pending invoices</strong><span>Total outstanding: <b>{formatCurrency(String(customerOutstandingTotal))}</b></span></div>
               <div className="sales-report-table-wrap"><table className="sales-report-table"><thead><tr><th>Invoice No.</th><th>Invoice Date</th><th>Invoice Total</th><th>Paid</th><th>Pending</th></tr></thead><tbody>{customerOutstandingInvoices.map((invoice) => <tr key={invoice.invoice}><td className="data-table__id">{invoice.invoice}</td><td>{invoice.date.split('-').reverse().join('-')}</td><td>{formatCurrency(invoice.total.toFixed(2))}</td><td className="money-paid">{formatCurrency(invoice.received.toFixed(2))}</td><td className="money-pending">{formatCurrency(invoice.outstanding.toFixed(2))}</td></tr>)}</tbody></table></div>
             </div> : <EmptyState title="No pending invoices" description="This customer has no outstanding invoice balance." />}
           </> : null}
           <div className="purchase-actions"><Button loading={saving} disabled={!(paymentType === 'customer' ? customerPaymentName : invoiceSales.length && outstanding > 0) || !amount} onClick={() => setConfirmSave(true)}>Save Payment</Button></div>
        </div>
      </>}
    </section>
    {!loading && invoiceNo ? <section className="master-grid-section payment-report-card">
      <MasterCardHeader title={`Payment Report — Invoice ${invoiceNo}`} badge={`${invoicePayments.length} receipt${invoicePayments.length === 1 ? '' : 's'}`} />
       {invoicePayments.length ? <div className="sales-report-table-wrap"><table className="sales-report-table"><thead><tr><th>S.No</th><th>Date</th><th>Customer</th><th>Mode</th><th>Notes</th><th>Amount</th></tr></thead><tbody>{invoicePayments.map((payment, index) => <tr key={payment.id}><td>{index + 1}</td><td>{payment.date.split('-').reverse().join('-')}</td><td>{payment.values.customerName}</td><td>{payment.values.mode}</td><td>{payment.values.notes || '—'}</td><td className="money-paid">{formatCurrency(payment.values.amount)}</td></tr>)}</tbody><tfoot><tr><td colSpan={5}>Total paid</td><td className="money-paid">{formatCurrency(String(paid))}</td></tr><tr><td colSpan={5}>Outstanding</td><td className={`money-pending${outstanding <= 0 ? ' is-settled' : ''}`}>{formatCurrency(String(outstanding))}</td></tr></tfoot></table></div> : <EmptyState title="No receipts yet" description="Payments saved for this invoice will appear here." />}
    </section> : null}
     {confirmSave ? <ConfirmDialog title="Save payment receipt?" tone="primary" confirmLabel="Save payment" description={<div className="stack"><p>Record <strong>{formatCurrency(amount || '0')}</strong> by <strong>{mode}</strong> for {paymentType === 'customer' ? 'customer' : 'invoice'} <strong>{paymentType === 'customer' ? customerPaymentName : invoiceNo}</strong>?</p><p>{paymentType === 'customer' ? 'The amount will be allocated to the customer’s oldest outstanding invoices first.' : `Outstanding before this receipt: ${formatCurrency(String(outstanding))}.`} A saved receipt cannot be edited.</p></div>} onClose={() => { if (!saving) setConfirmSave(false) }} onConfirm={() => { setConfirmSave(false); void save() }} /> : null}
  </div>
}
