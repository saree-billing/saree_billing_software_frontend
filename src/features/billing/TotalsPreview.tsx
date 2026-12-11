import { formatCurrency } from '../../lib/format'
import type { PreviewTotals } from '../../lib/invoice-math'
import type { TaxMode } from '../../lib/types'
import type { BillRatesDraft } from './types'

const TAX_MODES: ReadonlyArray<{ value: TaxMode; label: string }> = [
  { value: 'INTRA', label: 'Intra (CGST + SGST)' },
  { value: 'INTER', label: 'Inter (IGST)' },
  { value: 'NONE', label: 'None' },
]

export interface TotalsPreviewProps {
  totals: PreviewTotals
  discountPercent: string
  onDiscountPercentChange: (value: string) => void
  discountError?: string
  taxMode: TaxMode
  onTaxModeChange: (mode: TaxMode) => void
  rates: BillRatesDraft
  onRateChange: (key: keyof BillRatesDraft, value: string) => void
  ratesError?: string
}

/**
 * Right-side live totals for the New Bill form. Every number here is a
 * browser-side preview; the saved/printed totals come from the API response.
 */
export function TotalsPreview({
  totals,
  discountPercent,
  onDiscountPercentChange,
  discountError,
  taxMode,
  onTaxModeChange,
  rates,
  onRateChange,
  ratesError,
}: TotalsPreviewProps) {
  const cgstDisabled = taxMode !== 'INTRA'
  const sgstDisabled = taxMode !== 'INTRA'
  const igstDisabled = taxMode !== 'INTER'

  return (
    <aside className="billing-totals" aria-label="Bill totals preview">
      <div className="billing-totals__title">
        <span>Preview</span>
        <span className="badge badge--neutral">Preview</span>
      </div>

      <div className="billing-totals__row">
        <span className="billing-totals__label">Total Qty</span>
        <span className="billing-totals__value">{totals.quantity}</span>
      </div>

      <div className="billing-totals__row">
        <span className="billing-totals__label">Total Amount</span>
        <span className="billing-totals__value">{formatCurrency(totals.subtotal)}</span>
      </div>

      <div className="billing-totals__row">
        <span className="billing-totals__label">
          <label htmlFor="bill-discount">Discount %</label>
        </span>
        <span className="inline-actions">
          <input
            id="bill-discount"
            className={`input billing-totals__discount-input${discountError ? ' input--invalid' : ''}`}
            type="text"
            inputMode="decimal"
            value={discountPercent}
            onChange={(event) => onDiscountPercentChange(event.target.value)}
            aria-invalid={discountError ? true : undefined}
            aria-describedby={discountError ? 'bill-discount-error' : undefined}
          />
          <span className="billing-totals__value">{formatCurrency(totals.discountAmount)}</span>
        </span>
      </div>
      {discountError ? (
        <p className="field__error" id="bill-discount-error" role="alert">
          {discountError}
        </p>
      ) : null}

      <div className="billing-totals__row">
        <span className="billing-totals__label">Amount Before Tax</span>
        <span className="billing-totals__value">{formatCurrency(totals.taxableAmount)}</span>
      </div>

      <span className="billing-section-label" style={{ marginTop: 'var(--space-8)' }}>
        Tax mode
      </span>
      <div className="tax-modes" role="radiogroup" aria-label="Tax mode">
        {TAX_MODES.map((mode) => (
          <label className="tax-modes__option" key={mode.value}>
            <input
              type="radio"
              name="bill-tax-mode"
              value={mode.value}
              checked={taxMode === mode.value}
              onChange={() => onTaxModeChange(mode.value)}
            />
            {mode.label}
          </label>
        ))}
      </div>

      <div className="billing-totals__row">
        <span className="billing-totals__label">
          <span className="billing-totals__rate-label">
            <label htmlFor="bill-cgst">CGST</label>
            <input
              id="bill-cgst"
              className="input billing-totals__rate-input"
              type="text"
              inputMode="decimal"
              value={cgstDisabled ? '0' : rates.cgst}
              onChange={(event) => onRateChange('cgst', event.target.value)}
              disabled={cgstDisabled}
              aria-label="CGST rate percent"
            />
            %
          </span>
        </span>
        <span className="billing-totals__value">{formatCurrency(totals.cgstAmount)}</span>
      </div>

      <div className="billing-totals__row">
        <span className="billing-totals__label">
          <span className="billing-totals__rate-label">
            <label htmlFor="bill-sgst">SGST</label>
            <input
              id="bill-sgst"
              className="input billing-totals__rate-input"
              type="text"
              inputMode="decimal"
              value={sgstDisabled ? '0' : rates.sgst}
              onChange={(event) => onRateChange('sgst', event.target.value)}
              disabled={sgstDisabled}
              aria-label="SGST rate percent"
            />
            %
          </span>
        </span>
        <span className="billing-totals__value">{formatCurrency(totals.sgstAmount)}</span>
      </div>

      <div className="billing-totals__row">
        <span className="billing-totals__label">
          <span className="billing-totals__rate-label">
            <label htmlFor="bill-igst">IGST</label>
            <input
              id="bill-igst"
              className="input billing-totals__rate-input"
              type="text"
              inputMode="decimal"
              value={igstDisabled ? '0' : rates.igst}
              onChange={(event) => onRateChange('igst', event.target.value)}
              disabled={igstDisabled}
              aria-label="IGST rate percent"
            />
            %
          </span>
        </span>
        <span className="billing-totals__value">{formatCurrency(totals.igstAmount)}</span>
      </div>

      {ratesError ? (
        <p className="field__error" role="alert">
          {ratesError}
        </p>
      ) : null}

      <div className="billing-totals__row billing-totals__row--strong">
        <span className="billing-totals__label">Total After Tax</span>
        <span className="billing-totals__value">{formatCurrency(totals.totalAfterTax)}</span>
      </div>

      <div className="billing-totals__words">
        <span className="billing-totals__words-label">Amount in Words (Preview)</span>
        <p className="billing-totals__words-text">{totals.amountInWords}</p>
      </div>
    </aside>
  )
}
