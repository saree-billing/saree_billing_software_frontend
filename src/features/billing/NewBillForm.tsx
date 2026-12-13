import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertCircleIcon, CloseIcon, PlusIcon } from '../../components/icons'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Alert } from '../../components/ui/States'
import { TextField } from '../../components/ui/TextField'
import { ApiError, billsApi } from '../../lib/api'
import { formatCurrency, normalizeAmountInput } from '../../lib/format'
import { computePreviewTotals } from '../../lib/invoice-math'
import type { BusinessProfile, CreateBillInput, TaxMode } from '../../lib/types'
import { accountName } from './account-names'
import { InventoryPicker } from './InventoryPicker'
import { TotalsPreview } from './TotalsPreview'
import { TAX_MODE_DEFAULTS } from './types'
import type { BillFieldErrors, BillLineDraft, BillRatesDraft, BillReceiverDraft } from './types'

const MAX_LINE_ITEMS = 200

function localTodayIso(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${prefix}-${Math.random().toString(36).slice(2)}-${Date.now()}`
}

function newLine(overrides: Partial<BillLineDraft> = {}): BillLineDraft {
  return {
    id: makeId('line'),
    inventoryItemId: null,
    description: '',
    itemName: '',
    hsnCode: '',
    quantity: '1',
    rate: '',
    ...overrides,
  }
}

function emptyReceiver(): BillReceiverDraft {
  return { name: '', address: '', mobile: '', gstin: '', stateCode: '' }
}

function emptyErrors(): BillFieldErrors {
  return { lineErrors: {} }
}

/** Quantity must be a positive number with at most two decimals. */
function normalizeQuantity(raw: string): string | null {
  const trimmed = raw.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null
  const value = Number(trimmed)
  if (!Number.isFinite(value) || value <= 0) return null
  return String(value)
}

/** Percent 0–100 with at most two decimals; blank means zero. */
function normalizePercent(raw: string): string | null {
  const normalized = normalizeAmountInput(raw.trim() === '' ? '0' : raw.trim())
  if (normalized === null) return null
  if (Number(normalized) > 100) return null
  return normalized
}

function dirtySinceDefaults(
  receiver: BillReceiverDraft,
  lines: BillLineDraft[],
  discountPercent: string,
): boolean {
  if (
    receiver.name.trim() ||
    receiver.address.trim() ||
    receiver.mobile.trim() ||
    receiver.gstin.trim() ||
    receiver.stateCode.trim()
  ) {
    return true
  }
  if (Number(discountPercent) !== 0) return true
  if (lines.length !== 1) return true
  const only = lines[0]
  if (!only) return false
  return Boolean(
    only.description.trim() ||
      only.hsnCode.trim() ||
      only.rate.trim() ||
      only.inventoryItemId ||
      only.quantity !== '1',
  )
}

export interface NewBillFormProps {
  profile: BusinessProfile | null
  profileLoading: boolean
  profileError: string | null
  onIssued: (billId: string) => void
  onSubmittingChange?: (submitting: boolean) => void
}

export function NewBillForm({ profile, profileLoading, profileError, onIssued, onSubmittingChange }: NewBillFormProps) {
  const [receiver, setReceiver] = useState<BillReceiverDraft>(emptyReceiver)
  const [invoiceDate, setInvoiceDate] = useState(localTodayIso)
  const [invoiceType, setInvoiceType] = useState('Credit')
  const [lines, setLines] = useState<BillLineDraft[]>(() => [newLine()])
  const [discountPercent, setDiscountPercent] = useState('0')
  const [taxMode, setTaxMode] = useState<TaxMode>('INTRA')
  const [rates, setRates] = useState<BillRatesDraft>({ ...TAX_MODE_DEFAULTS.INTRA })
  const [errors, setErrors] = useState<BillFieldErrors>(emptyErrors)
  const [submitting, setSubmitting] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [focusLineId, setFocusLineId] = useState<string | null>(null)

  const idempotencyRef = useRef<string | null>(null)
  const lineInputRefs = useRef<Record<string, HTMLInputElement | null>>({})

  const totals = useMemo(
    () => computePreviewTotals(lines, discountPercent, rates),
    [lines, discountPercent, rates],
  )

  const isDirty = useMemo(
    () => dirtySinceDefaults(receiver, lines, discountPercent),
    [receiver, lines, discountPercent],
  )

  useEffect(() => {
    if (!focusLineId) return
    lineInputRefs.current[focusLineId]?.focus()
    setFocusLineId(null)
  }, [focusLineId, lines])

  const clearReceiverError = (field: 'receiverName' | 'receiverAddress') => {
    setErrors((current) =>
      current[field] ? { ...current, [field]: undefined } : current,
    )
  }

  const updateLine = (id: string, patch: Partial<BillLineDraft>) => {
    setLines((current) => current.map((line) => (line.id === id ? { ...line, ...patch } : line)))
    setErrors((current) => {
      if (!current.lineErrors[id]) return current
      const nextLineErrors = { ...current.lineErrors }
      delete nextLineErrors[id]
      return { ...current, lineErrors: nextLineErrors }
    })
  }

  const addLine = () => {
    if (lines.length >= MAX_LINE_ITEMS) return
    const line = newLine()
    setLines((current) => [...current, line])
    setFocusLineId(line.id)
  }

  const removeLine = (id: string) => {
    setLines((current) => {
      if (current.length <= 1) {
        return [newLine()]
      }
      return current.filter((line) => line.id !== id)
    })
  }

  const isUntouchedLine = (line: BillLineDraft): boolean =>
    !line.inventoryItemId &&
    line.description.trim() === '' &&
    line.hsnCode.trim() === '' &&
    line.rate.trim() === '' &&
    line.quantity === '1'

  const lastUntouchedLineId = (): string | null => {
    for (let index = lines.length - 1; index >= 0; index -= 1) {
      const line = lines[index]
      if (line && isUntouchedLine(line)) return line.id
    }
    return null
  }

  const handlePicked = (item: {
    id: string
    name: string
    hsnCode: string
    amount: string
  }) => {
    const prefilled = {
      inventoryItemId: item.id,
      itemName: item.name,
      hsnCode: item.hsnCode,
      rate: normalizeAmountInput(item.amount) ?? item.amount,
      // Description stays blank: it is the printed saree number(s).
    }

    const blankId = lastUntouchedLineId()
    if (blankId) {
      setLines((current) =>
        current.map((line) => (line.id === blankId ? { ...line, ...prefilled } : line)),
      )
      setFocusLineId(blankId)
    } else {
      const line = newLine(prefilled)
      setLines((current) => [...current, line])
      setFocusLineId(line.id)
    }
    setPickerOpen(false)
  }

  const handleTaxModeChange = (mode: TaxMode) => {
    setTaxMode(mode)
    setRates({ ...TAX_MODE_DEFAULTS[mode] })
    setErrors((current) => ({ ...current, rates: undefined }))
  }

  const handleRateChange = (key: keyof BillRatesDraft, value: string) => {
    setRates((current) => ({ ...current, [key]: value }))
    setErrors((current) => (current.rates ? { ...current, rates: undefined } : current))
  }

  const applyServerErrors = (error: ApiError, submittedLines: BillLineDraft[]) => {
    const next = emptyErrors()
    let unmapped: string | null = null

    for (const detail of error.details ?? []) {
      const field = detail.field ?? ''
      if (!field) {
        unmapped = unmapped ?? detail.message
        continue
      }
      if (field.endsWith('receiver.name')) next.receiverName = detail.message
      else if (field.endsWith('receiver.address')) next.receiverAddress = detail.message
      else if (field.endsWith('invoiceDate')) next.invoiceDate = detail.message
      else if (field.endsWith('invoiceType')) next.invoiceType = detail.message
      else if (field.endsWith('discountPercent')) next.discountPercent = detail.message
      else if (field.includes('rates')) next.rates = detail.message
      else if (/items\.(\d+)\.(\w+)/.test(field)) {
        const match = /items\.(\d+)\.(\w+)/.exec(field)
        const index = match ? Number(match[1]) : -1
        const key = match ? match[2] : ''
        const line = submittedLines[index]
        if (line) {
          const entry = next.lineErrors[line.id] ?? {}
          if (key === 'description') entry.description = detail.message
          else if (key === 'quantity') entry.quantity = detail.message
          else if (key === 'rate') entry.rate = detail.message
          // The UI keeps HSN optional per the spec, but the API rejects a blank
          // HSN; surface that on the exact line instead of silently failing.
          else if (key === 'hsnCode') entry.hsnCode = detail.message
          next.lineErrors[line.id] = entry
        } else {
          next.lines = detail.message
        }
      } else if (field === 'items' || field.endsWith('.items')) {
        next.lines = detail.message
      } else {
        unmapped = unmapped ?? detail.message
      }
    }

    if (!unmapped && error.code !== 'VALIDATION_ERROR') unmapped = error.message
    next.form = unmapped ?? undefined
    return next
  }

  const buildPayload = (): { payload: CreateBillInput | null; errors: BillFieldErrors } => {
    const next = emptyErrors()

    const name = receiver.name.trim()
    if (!name) next.receiverName = 'Receiver name is required.'
    const address = receiver.address.trim()
    if (!address) next.receiverAddress = 'Receiver address is required.'
    if (!invoiceDate) next.invoiceDate = 'Invoice date is required.'
    if (!invoiceType.trim()) next.invoiceType = 'Invoice type is required.'

    const normalizedDiscount = normalizePercent(discountPercent)
    if (normalizedDiscount === null) {
      next.discountPercent = 'Enter a discount between 0 and 100 with up to 2 decimals.'
    }

    const effectiveRates: BillRatesDraft = { ...TAX_MODE_DEFAULTS[taxMode] }
    if (taxMode === 'INTRA') {
      const cgst = normalizePercent(rates.cgst)
      const sgst = normalizePercent(rates.sgst)
      if (cgst === null || sgst === null) {
        next.rates = 'CGST and SGST must be between 0 and 100.'
      } else {
        effectiveRates.cgst = cgst
        effectiveRates.sgst = sgst
      }
    } else if (taxMode === 'INTER') {
      const igst = normalizePercent(rates.igst)
      if (igst === null) next.rates = 'IGST must be between 0 and 100.'
      else effectiveRates.igst = igst
    }

    const items: CreateBillInput['items'] = []
    for (const line of lines) {
      const entry: { description?: string; quantity?: string; rate?: string } = {}
      const description = line.description.trim()
      if (!description) entry.description = 'Saree number(s) are required.'

      const quantity = normalizeQuantity(line.quantity)
      if (quantity === null) entry.quantity = 'Quantity must be greater than 0.'

      const rate = normalizeAmountInput(line.rate)
      if (rate === null) entry.rate = 'Enter a rate of 0 or more with up to 2 decimals.'

      if (Object.keys(entry).length > 0) {
        next.lineErrors[line.id] = entry
        continue
      }

      items.push({
        inventoryItemId: line.inventoryItemId,
        description,
        itemName: line.itemName.trim(),
        hsnCode: line.hsnCode.trim(),
        quantity: quantity as string,
        rate: rate as string,
      })
    }

    if (items.length === 0) {
      next.lines = 'Add at least one complete line item.'
    }

    const hasErrors =
      Object.keys(next.lineErrors).length > 0 ||
      Boolean(
        next.receiverName ||
          next.receiverAddress ||
          next.invoiceDate ||
          next.invoiceType ||
          next.discountPercent ||
          next.rates ||
          next.lines,
      )

    if (hasErrors) return { payload: null, errors: next }

    const payload: CreateBillInput = {
      idempotencyKey: idempotencyRef.current ?? makeId('idem'),
      invoiceDate,
      invoiceType: invoiceType.trim(),
      receiver: {
        name,
        address,
        mobile: receiver.mobile.trim(),
        gstin: receiver.gstin.trim(),
        stateCode: receiver.stateCode.trim(),
      },
      discountPercent: normalizedDiscount as string,
      taxMode,
      rates: effectiveRates,
      items,
    }
    return { payload, errors: next }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting) return

    const { payload, errors: validationErrors } = buildPayload()
    setErrors(validationErrors)
    if (!payload) return

    // Keep one idempotency key for retries of this unchanged submission.
    if (!idempotencyRef.current) {
      idempotencyRef.current = payload.idempotencyKey
    }
    payload.idempotencyKey = idempotencyRef.current

    const submittedLines = lines
    setSubmitting(true)
    onSubmittingChange?.(true)
    try {
      const result = await billsApi.create('ACCOUNT_1', payload)
      idempotencyRef.current = null
      onIssued(result.bill.id)
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors(applyServerErrors(error, submittedLines))
      } else if (error instanceof DOMException && error.name === 'AbortError') {
        // Ignore an aborted submit.
      } else {
        setErrors({ ...emptyErrors(), form: 'The bill could not be saved. Please try again.' })
      }
    } finally {
      setSubmitting(false)
      onSubmittingChange?.(false)
    }
  }

  const resetForm = () => {
    setReceiver(emptyReceiver())
    setInvoiceDate(localTodayIso())
    setInvoiceType('Credit')
    setLines([newLine()])
    setDiscountPercent('0')
    setTaxMode('INTRA')
    setRates({ ...TAX_MODE_DEFAULTS.INTRA })
    setErrors(emptyErrors())
    idempotencyRef.current = null
    setResetOpen(false)
  }

  const handleResetClick = () => {
    if (isDirty) setResetOpen(true)
    else resetForm()
  }

  return (
    <form className="billing-layout" onSubmit={handleSubmit} noValidate aria-busy={submitting}>
      <div className="billing-layout__main">
        {errors.form ? (
          <Alert tone="error" title="The bill was not saved" onDismiss={() => setErrors((c) => ({ ...c, form: undefined }))}>
            <p>{errors.form}</p>
          </Alert>
        ) : null}

        <section className="billing-card" aria-labelledby="bill-customer-title">
          <div className="billing-card__head">
            <h2 className="billing-card__title" id="bill-customer-title">
              Customer details
            </h2>
          </div>
          <div className="billing-form-grid">
            <TextField
              label="Receiver name"
              value={receiver.name}
              onChange={(event) => {
                setReceiver((current) => ({ ...current, name: event.target.value }))
                clearReceiverError('receiverName')
              }}
              required
              autoComplete="off"
              error={errors.receiverName}
              disabled={submitting}
              containerClassName="billing-form-grid--full"
            />
            <TextField
              label="Address"
              value={receiver.address}
              onChange={(event) => {
                setReceiver((current) => ({ ...current, address: event.target.value }))
                clearReceiverError('receiverAddress')
              }}
              required
              autoComplete="off"
              error={errors.receiverAddress}
              disabled={submitting}
              containerClassName="billing-form-grid--full"
            />
            <TextField
              label="Mobile (+91)"
              value={receiver.mobile}
              onChange={(event) =>
                setReceiver((current) => ({ ...current, mobile: event.target.value.replace(/\D/g, '').slice(0, 10) }))
              }
              inputMode="tel"
              maxLength={10}
              startAdornment={<span className="input-wrap__prefix" aria-hidden="true">+91</span>}
              autoComplete="off"
              disabled={submitting}
            />
            <TextField
              label="GST No"
              value={receiver.gstin}
              onChange={(event) =>
                setReceiver((current) => ({ ...current, gstin: event.target.value }))
              }
              autoComplete="off"
              spellCheck={false}
              disabled={submitting}
            />
            <TextField
              label="State Code"
              value={receiver.stateCode}
              onChange={(event) =>
                setReceiver((current) => ({ ...current, stateCode: event.target.value }))
              }
              autoComplete="off"
              spellCheck={false}
              disabled={submitting}
            />
          </div>
        </section>

        <section className="billing-card" aria-labelledby="bill-invoice-title">
          <div className="billing-card__head">
            <h2 className="billing-card__title" id="bill-invoice-title">
              Invoice details
            </h2>
          </div>
          <div className="billing-form-grid">
            <TextField
              label="Invoice date"
              type="date"
              value={invoiceDate}
              onChange={(event) => setInvoiceDate(event.target.value)}
              required
              error={errors.invoiceDate}
              disabled={submitting}
            />
            <TextField
              label="Invoice type"
              value={invoiceType}
              onChange={(event) => setInvoiceType(event.target.value)}
              required
              hint="Defaults to Credit."
              error={errors.invoiceType}
              disabled={submitting}
            />
            <div className="field billing-form-grid--full">
              <span className="field__label">Invoice number</span>
              <div className="billing-invoice-note">Assigned on print by the server.</div>
            </div>
          </div>
        </section>

        <section className="billing-card" aria-labelledby="bill-lines-title">
          <div className="billing-card__head">
            <div>
              <h2 className="billing-card__title" id="bill-lines-title">
                Line items
              </h2>
              <p className="billing-card__text">
                The Description is the printed saree number(s); it may be one number or several
                separated by commas.
              </p>
            </div>
          </div>

          {errors.lines ? (
            <p className="field__error" role="alert" style={{ marginBottom: 'var(--space-12)' }}>
              <AlertCircleIcon size={14} />
              {errors.lines}
            </p>
          ) : null}

          <div className="billing-lines-wrap">
            <table className="billing-lines">
              <caption className="visually-hidden">Bill line items</caption>
              <thead>
                <tr>
                  <th scope="col" className="billing-lines__sno">
                    S.No
                  </th>
                  <th scope="col" className="billing-lines__col-desc">
                    Description Of Saree Number's
                  </th>
                  <th scope="col" className="billing-lines__col-hsn">
                    HSN Code
                  </th>
                  <th scope="col" className="billing-lines__col-qty billing-lines__num">
                    QTY
                  </th>
                  <th scope="col" className="billing-lines__col-rate billing-lines__num">
                    Rate Per
                  </th>
                  <th scope="col" className="billing-lines__col-amount billing-lines__num">
                    Amount
                  </th>
                  <th scope="col" className="billing-lines__remove">
                    <span className="visually-hidden">Remove</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, index) => {
                  const lineError = errors.lineErrors[line.id]
                  const amount = totals.lineAmounts[index] ?? '0.00'
                  return (
                    <tr key={line.id}>
                      <td className="billing-lines__sno">{index + 1}</td>
                      <td>
                        <input
                          className={`input${lineError?.description ? ' input--invalid' : ''}`}
                          type="text"
                          value={line.description}
                          onChange={(event) =>
                            updateLine(line.id, { description: event.target.value })
                          }
                          placeholder="e.g. 2237,2220"
                          aria-label={`Description for line ${index + 1}`}
                          aria-invalid={lineError?.description ? true : undefined}
                          ref={(element) => {
                            lineInputRefs.current[line.id] = element
                          }}
                          disabled={submitting}
                        />
                        {lineError?.description ? (
                          <span className="billing-line-error">{lineError.description}</span>
                        ) : null}
                      </td>
                      <td>
                        <input
                          className={`input${lineError?.hsnCode ? ' input--invalid' : ''}`}
                          type="text"
                          inputMode="numeric"
                          value={line.hsnCode}
                          onChange={(event) => updateLine(line.id, { hsnCode: event.target.value })}
                          aria-label={`HSN code for line ${index + 1}`}
                          aria-invalid={lineError?.hsnCode ? true : undefined}
                          spellCheck={false}
                          disabled={submitting}
                        />
                        {lineError?.hsnCode ? (
                          <span className="billing-line-error">{lineError.hsnCode}</span>
                        ) : null}
                      </td>
                      <td className="billing-lines__num">
                        <input
                          className={`input${lineError?.quantity ? ' input--invalid' : ''}`}
                          type="text"
                          inputMode="decimal"
                          value={line.quantity}
                          onChange={(event) => updateLine(line.id, { quantity: event.target.value })}
                          aria-label={`Quantity for line ${index + 1}`}
                          aria-invalid={lineError?.quantity ? true : undefined}
                          disabled={submitting}
                        />
                        {lineError?.quantity ? (
                          <span className="billing-line-error">{lineError.quantity}</span>
                        ) : null}
                      </td>
                      <td className="billing-lines__num">
                        <input
                          className={`input${lineError?.rate ? ' input--invalid' : ''}`}
                          type="text"
                          inputMode="decimal"
                          value={line.rate}
                          onChange={(event) => updateLine(line.id, { rate: event.target.value })}
                          placeholder="0.00"
                          aria-label={`Rate for line ${index + 1}`}
                          aria-invalid={lineError?.rate ? true : undefined}
                          disabled={submitting}
                        />
                        {lineError?.rate ? (
                          <span className="billing-line-error">{lineError.rate}</span>
                        ) : null}
                      </td>
                      <td className="billing-lines__amount">{formatCurrency(amount)}</td>
                      <td className="billing-lines__remove">
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Remove line ${index + 1}`}
                          onClick={() => removeLine(line.id)}
                          disabled={submitting}
                        >
                          <CloseIcon size={18} />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="billing-lines-actions">
            <Button
              variant="secondary"
              size="sm"
              onClick={addLine}
              disabled={submitting || lines.length >= MAX_LINE_ITEMS}
              aria-label="Add a line item"
            >
              <PlusIcon size={16} />
              Add line
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setPickerOpen(true)}
              disabled={submitting || lines.length >= MAX_LINE_ITEMS}
            >
              Pick from inventory
            </Button>
          </div>
        </section>

        <section className="billing-card" aria-labelledby="bill-profile-title">
          <div className="billing-card__head">
            <div>
              <h2 className="billing-card__title" id="bill-profile-title">
                Seller &amp; bank (from profile)
              </h2>
              <p className="billing-card__text">
                Read-only. The server snapshots these values onto the invoice when you save.
              </p>
            </div>
          </div>
          {profileLoading ? (
            <p className="section-text">Loading business profile…</p>
          ) : profileError ? (
            <Alert tone="error" title="Business profile unavailable">
              <p>{profileError}</p>
            </Alert>
          ) : profile ? (
            <>
              <div className="billing-profile__row">
                <span className="billing-profile__label">Business</span>
                <span className="billing-profile__value">{profile.businessName}</span>
              </div>
              <div className="billing-profile__row">
                <span className="billing-profile__label">Address</span>
                <span className="billing-profile__value" style={{ whiteSpace: 'pre-line' }}>
                  {profile.address}
                </span>
              </div>
              <div className="billing-profile__row">
                <span className="billing-profile__label">GSTIN</span>
                <span className="billing-profile__value">{profile.gstin}</span>
              </div>
              <div className="billing-profile__row">
                <span className="billing-profile__label">Bank</span>
                <span className="billing-profile__value">
                  {profile.bankName} · {profile.accountName} · {profile.accountNumber} ·{' '}
                  {profile.ifscCode}
                </span>
              </div>
            </>
          ) : (
            <p className="section-text">No business profile is configured.</p>
          )}
        </section>

        <div className="billing-actions">
          <Button
            type="submit"
            loading={submitting}
            loadingLabel="Saving & preparing print…"
          >
            Print — {accountName('ACCOUNT_1')}
          </Button>
          <Button
            variant="secondary"
            disabled
            aria-describedby="account2-note"
            title={`${accountName('ACCOUNT_2')} (Account 2) template pending configuration`}
          >
            Print — {accountName('ACCOUNT_2')}
          </Button>
          <Button
            variant="ghost"
            className="billing-actions__secondary"
            onClick={handleResetClick}
            disabled={submitting}
          >
            Reset
          </Button>
        </div>
        <p className="field__hint" id="account2-note">
          {accountName('ACCOUNT_2')} (Account 2) template pending configuration — the name is known
          but its invoice layout is not, so issuance stays disabled. &ldquo;Print —{' '}
          {accountName('ACCOUNT_1')}&rdquo; saves the bill, allocates the next number and opens the
          print view.
        </p>
      </div>

      <TotalsPreview
        totals={totals}
        discountPercent={discountPercent}
        onDiscountPercentChange={setDiscountPercent}
        discountError={errors.discountPercent}
        taxMode={taxMode}
        onTaxModeChange={handleTaxModeChange}
        rates={rates}
        onRateChange={handleRateChange}
        ratesError={errors.rates}
      />

      {pickerOpen ? (
        <InventoryPicker onClose={() => setPickerOpen(false)} onSelect={handlePicked} />
      ) : null}

      {resetOpen ? (
        <ConfirmDialog
          title="Reset the bill form?"
          description="This clears the customer details and line items. The invoice date and type stay at their defaults. Nothing has been saved yet."
          confirmLabel="Reset form"
          tone="danger"
          onConfirm={resetForm}
          onClose={() => setResetOpen(false)}
        />
      ) : null}
    </form>
  )
}
