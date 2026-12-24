import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import {
  amountInWords,
  formatInvoiceDate,
  formatMoneyPlain,
  formatQty,
  formatRate,
} from '../lib/invoice-math'
import { formatAddressLines, formatAddressText } from '../lib/address'
import type { Bill } from '../lib/types'
import './account1-invoice.css'

const PT_TO_PX = 96 / 72
const DEFAULT_ITEMS_BODY_PT = 357.4
const FALLBACK_LOGO = '/assets/logo-ganesha.jpeg'

export interface Account1InvoiceProps {
  /** Saved print snapshot from GET /bills/:id/print-data — never recalculated. */
  bill: Bill
}

/**
 * Account 1 TAX INVOICE. Markup and geometry are ported from
 * invoice-prototype/index.html + invoice.css; every value is read from the
 * API bill object, so a reprint always shows the stored snapshot.
 */
export function Account1Invoice({ bill }: Account1InvoiceProps) {
  const itemRowsRef = useRef<HTMLTableSectionElement>(null)
  const fillerBodyRef = useRef<HTMLTableSectionElement>(null)
  const fillerRowRef = useRef<HTMLTableRowElement>(null)

  const sizeFiller = useCallback(() => {
    const itemRows = itemRowsRef.current
    const fillerBody = fillerBodyRef.current
    const fillerRow = fillerRowRef.current
    if (!itemRows || !fillerBody || !fillerRow) return

    const targetPx = DEFAULT_ITEMS_BODY_PT * PT_TO_PX
    const rowsHeight = itemRows.getBoundingClientRect().height
    const fillHeight = Math.max(0, targetPx - rowsHeight)

    if (fillHeight < 0.75) {
      fillerBody.style.display = 'none'
      fillerRow.style.removeProperty('--fill-height')
    } else {
      fillerBody.style.display = ''
      fillerRow.style.setProperty('--fill-height', `${fillHeight.toFixed(2)}px`)
    }
  }, [])

  useLayoutEffect(() => {
    sizeFiller()
  }, [bill, sizeFiller])

  useEffect(() => {
    const handleBeforePrint = () => sizeFiller()
    window.addEventListener('beforeprint', handleBeforePrint)
    return () => window.removeEventListener('beforeprint', handleBeforePrint)
  }, [sizeFiller])

  const { seller, receiver } = bill
  const addressLines = formatAddressLines(seller.address)
  const words = bill.amountInWords?.trim() || amountInWords(bill.totalAfterTax)
  const logo = seller.logoUrl?.trim() || FALLBACK_LOGO

  return (
    <article className="acct1-invoice" aria-label="Account 1 tax invoice">
      <div className="acct1-invoice__preview">
        <div className="acct1-invoice__sheet">
          <header className="inv-header">
            <img className="brand-logo" src={logo} alt="" />
            <div className="inv-brand">
              <img className="om-mark" src="/assets/om-mark.png" alt="" aria-hidden="true" />
              <h1 className="brand-name">{seller.businessName}</h1>
              <p className="brand-address">
                {addressLines.map((line, index) => (
                  <span key={`${index}-${line}`}>{line}</span>
                ))}
              </p>
            </div>
            <div className="doc-meta">
              <div className="doc-title">TAX INVOICE</div>
              <div className="doc-line doc-line--mobile">
                Mobile : {seller.mobile}
              </div>
              <div className="doc-line doc-line--office">
                Office Ph : {seller.officePhone}
              </div>
            </div>
          </header>

          <div className="gstin-line">GSTIN : {seller.gstin}</div>

          <section className="party-block" aria-label="Receiver details and invoice metadata">
            <div className="party-left">
              <p className="party-label">Receiver Name and Address :</p>
              <p className="party-name">{receiver.name}</p>
              <p className="party-address">{formatAddressText(receiver.address)}</p>
              <p className="party-mobile">Mobile : {receiver.mobile}</p>
              <p className="party-tax">
                GST No : {receiver.gstin}
                <span className="party-state">State Code : {receiver.stateCode}</span>
              </p>
            </div>
            <div className="party-right">
              <div className="inv-meta-row">
                <span className="inv-meta-label">INVOICE NO</span>
                <span className="inv-meta-value">: {bill.invoiceNumber}</span>
              </div>
              <div className="inv-meta-row">
                <span className="inv-meta-label">INVOICE DATE</span>
                <span className="inv-meta-value">: {formatInvoiceDate(bill.invoiceDate)}</span>
              </div>
              <div className="inv-meta-row">
                <span className="inv-meta-label">INVOICE TYPE</span>
                <span className="inv-meta-value">: {bill.invoiceType}</span>
              </div>
            </div>
          </section>

          <table className="items">
            <colgroup>
              <col className="col-sno" />
              <col className="col-desc" />
              <col className="col-hsn" />
              <col className="col-qty" />
              <col className="col-rate" />
              <col className="col-amount" />
            </colgroup>
            <thead>
              <tr>
                <th className="cell-sno">S.No</th>
                <th className="cell-desc">Description Of Saree Number&apos;s</th>
                <th className="cell-hsn">HSN Code</th>
                <th className="cell-qty">QTY</th>
                <th className="cell-rate">Rate Per</th>
                <th className="cell-amount">Amount</th>
              </tr>
            </thead>
            <tbody ref={itemRowsRef}>
              {bill.items.map((item) => (
                <tr className="item-row" key={item.lineNumber}>
                  <td className="cell-sno">{item.lineNumber}</td>
                  <td className="cell-desc">{item.description}</td>
                  <td className="cell-hsn">{item.hsnCode}</td>
                  <td className="cell-qty">{formatQty(item.quantity)}</td>
                  <td className="cell-rate">{formatMoneyPlain(item.rate)}</td>
                  <td className="cell-amount">{formatMoneyPlain(item.amount)}</td>
                </tr>
              ))}
            </tbody>
            <tbody className="filler-body" ref={fillerBodyRef}>
              <tr className="filler-row" ref={fillerRowRef}>
                <td />
                <td />
                <td />
                <td />
                <td />
                <td />
              </tr>
            </tbody>
            <tbody>
              <tr className="total-row">
                <td className="total-label" colSpan={2}>
                  Total
                </td>
                <td />
                <td className="cell-qty">{formatQty(bill.totalQuantity)}</td>
                <td />
                <td className="cell-amount">{formatMoneyPlain(bill.subtotal)}</td>
              </tr>
            </tbody>
          </table>

          <section className="summary-block" aria-label="Bank details and totals">
            <div className="summary-left">
              <div className="bank">
                <div className="bank-row">
                  <span className="bank-label">BANK DETAILS</span>
                  <span className="bank-value">: {seller.bankName}</span>
                </div>
                <div className="bank-row">
                  <span className="bank-label">A/C NAME</span>
                  <span className="bank-value">: {seller.accountName}</span>
                </div>
                <div className="bank-row">
                  <span className="bank-label">A/C NO</span>
                  <span className="bank-value">: {seller.accountNumber}</span>
                </div>
                <div className="bank-row">
                  <span className="bank-label">IFSC Code</span>
                  <span className="bank-value">: {seller.ifscCode}</span>
                </div>
              </div>
              <div className="words">
                <p className="words-text">
                  <span className="words-label">Amount in Words : </span>
                  {words}
                </p>
              </div>
            </div>
            <div className="summary-right">
              <div className="totals-row">
                <span className="totals-label">Total Amount :</span>
                <span className="totals-value">{formatMoneyPlain(bill.subtotal)}</span>
              </div>
              <div className="totals-row">
                <span className="totals-label">
                  Total Discount : {formatRate(bill.discountPercent)} %
                </span>
                <span className="totals-value">{formatMoneyPlain(bill.discountAmount)}</span>
              </div>
              <div className="totals-row">
                <span className="totals-label">Total Amount Before Tax:</span>
                <span className="totals-value">{formatMoneyPlain(bill.taxableAmount)}</span>
              </div>
              <div className="totals-row">
                <span className="totals-label">
                  Add: CGST : {formatRate(bill.cgstRate)} %
                </span>
                <span className="totals-value">{formatMoneyPlain(bill.cgstAmount)}</span>
              </div>
              <div className="totals-row">
                <span className="totals-label">
                  Add: SGST : {formatRate(bill.sgstRate)} %
                </span>
                <span className="totals-value">{formatMoneyPlain(bill.sgstAmount)}</span>
              </div>
              <div className="totals-row">
                <span className="totals-label">
                  Add: IGST : {formatRate(bill.igstRate)} %
                </span>
                <span className="totals-value">{formatMoneyPlain(bill.igstAmount)}</span>
              </div>
              <div className="totals-row">
                <span className="totals-label">Total Amount After Tax:</span>
                <span className="totals-value">{formatMoneyPlain(bill.totalAfterTax)}</span>
              </div>
            </div>
          </section>

          <footer className="signatures">
            <div className="signature-left">
              <span className="signature-label">Receiver Signature</span>
            </div>
            <div className="signature-right">
              <span className="for-line">For {seller.businessName}</span>
              <span className="authorised">Authorised Signatory</span>
            </div>
          </footer>
        </div>
      </div>
    </article>
  )
}
