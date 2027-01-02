import { useId } from 'react'
import type { FormEvent } from 'react'
import { CirclePlus, ReceiptIndianRupee, RotateCcw, Save, Trash2, X } from 'lucide-react'
import { AlertCircleIcon } from '../../components/icons'
import { Button } from '../../components/ui/Button'
import { CountryMobileInput } from '../../components/ui/CountryMobileInput'
import { SearchableSelect } from '../../components/ui/SearchableSelect'
import type { AdvanceRow, MasterFieldDef } from './master-types'

export interface MasterFormProps {
  fields: MasterFieldDef[]
  values: Record<string, string>
  errors: Record<string, string>
  onValueChange: (key: string, value: string) => void
  hasAdvances: boolean
  advances: AdvanceRow[]
  onAdvanceAdd: () => void
  onAdvanceRemove: (id: string) => void
  onAdvanceChange: (id: string, key: 'date' | 'amount' | 'description', value: string) => void
  editing: boolean
  saving: boolean
  onSubmit: () => void
  onClear: () => void
  onClose: () => void
  saveLabel?: string
  disabled?: boolean
  combineStateCode?: boolean
  combineNameStateCode?: boolean
  combineOpeningSalary?: boolean
  singleSideAddress?: boolean
}

function FieldControl({
  field,
  value,
  error,
  disabled,
  onChange,
  halfWidthAddress = false,
  singleSideAddress = false,
}: {
  field: MasterFieldDef
  value: string
  error?: string
  disabled?: boolean
  onChange: (value: string) => void
  halfWidthAddress?: boolean
  singleSideAddress?: boolean
}) {
  const controlId = useId()
  const errorId = error ? `${controlId}-error` : undefined
  const labelClass = field.redLabel ? 'field__label field__label--red' : 'field__label'
  const inputClass = ['input', error ? 'input--invalid' : ''].filter(Boolean).join(' ')

  let control
  if (field.kind === 'checkbox') {
    control = (
      <label className="master-checkbox" htmlFor={controlId}>
        <input
          id={controlId}
          type="checkbox"
          checked={value === 'true'}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked ? 'true' : 'false')}
        />
        <span>Enabled</span>
      </label>
    )
  } else if (field.kind === 'select') {
    const selectOptions = [
      { value: '', label: 'Select state or union territory' },
      ...(value && !field.options?.includes(value) ? [{ value, label: value }] : []),
      ...(field.options ?? []).map((option) => ({ value: option, label: option })),
    ]
    control = (
      <SearchableSelect
        id={controlId}
        value={value}
        options={selectOptions}
        disabled={disabled}
        onChange={onChange}
        ariaLabel={field.label}
        ariaInvalid={Boolean(error)}
        ariaDescribedBy={errorId}
        className={inputClass}
        searchPlaceholder="Search state or union territory…"
      />
    )
  } else if (field.kind === 'textarea') {
    control = (
      <textarea
        id={controlId}
        className={['input', 'master-textarea', error ? 'input--invalid' : '']
          .filter(Boolean)
          .join(' ')}
        value={value}
        rows={4}
        placeholder={field.placeholder}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={errorId}
        onChange={(event) => onChange(event.target.value)}
      />
    )
  } else {
    const isMobile = field.key === 'mobile'
    control = (
      isMobile ? <CountryMobileInput id={controlId} value={value} error={error} disabled={disabled} onChange={onChange} /> : <input
          id={controlId}
          className={inputClass}
          type={field.kind === 'number' ? 'number' : field.kind === 'date' ? 'date' : 'text'}
          step={field.kind === 'number' ? '0.01' : undefined}
          min={field.kind === 'number' ? '0' : undefined}
          value={value}
          placeholder={field.placeholder}
          autoComplete={field.autoComplete}
          readOnly={field.readOnly}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          onChange={(event) => onChange(event.target.value)}
        />
    )
  }

  return (
    <div className={`master-field${field.kind === 'textarea' && !halfWidthAddress ? ' master-field--wide' : ''}${singleSideAddress ? ' master-field--single-side' : ''}`}>
      <label className={labelClass} htmlFor={controlId}>
        {field.label}
        {field.required ? (
          <span className="field__required" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      <div className="master-field__control">
        {control}
        {error ? (
          <span className="field__error" id={errorId}>
            <AlertCircleIcon size={14} />
            {error}
          </span>
        ) : null}
      </div>
    </div>
  )
}

function StateCodePair({
  className = '',
  stateField,
  stateCodeField,
  stateValue,
  stateCodeValue,
  stateError,
  stateCodeError,
  disabled,
  onStateChange,
}: {
  className?: string
  stateField: MasterFieldDef
  stateCodeField: MasterFieldDef
  stateValue: string
  stateCodeValue: string
  stateError?: string
  stateCodeError?: string
  disabled: boolean
  onStateChange: (value: string) => void
}) {
  const stateId = useId()
  const stateCodeId = useId()
  const stateOptions = [
    { value: '', label: 'Select state or union territory' },
    ...(stateValue && !stateField.options?.includes(stateValue) ? [{ value: stateValue, label: stateValue }] : []),
    ...(stateField.options ?? []).map((option) => ({ value: option, label: option })),
  ]
  return <div className={`master-field master-field--state-pair ${className}`.trim()}>
    <div className="master-field__state-part">
      <label className={stateField.redLabel ? 'field__label field__label--red' : 'field__label'} htmlFor={stateId}>
        {stateField.label}{stateField.required ? <span className="field__required" aria-hidden="true">*</span> : null}
      </label>
      <div className="master-field__control">
        <SearchableSelect
          id={stateId}
          value={stateValue}
          options={stateOptions}
          disabled={disabled}
          onChange={onStateChange}
          ariaLabel={stateField.label}
          ariaInvalid={Boolean(stateError)}
          className={`input${stateError ? ' input--invalid' : ''}`}
          searchPlaceholder="Search state or union territory…"
        />
        {stateError ? <span className="field__error" role="alert"><AlertCircleIcon size={14} />{stateError}</span> : null}
      </div>
    </div>
    <div className="master-field__state-code-part">
      <label className={stateCodeField.redLabel ? 'field__label field__label--red' : 'field__label'} htmlFor={stateCodeId}>
        {stateCodeField.label}{stateCodeField.required ? <span className="field__required" aria-hidden="true">*</span> : null}
      </label>
      <div className="master-field__control">
        <input
          id={stateCodeId}
          className={`input${stateCodeError ? ' input--invalid' : ''}`}
          type="text"
          inputMode="numeric"
          maxLength={2}
          value={stateCodeValue}
          readOnly={stateCodeField.readOnly}
          disabled={disabled}
          aria-invalid={Boolean(stateCodeError)}
          aria-describedby={stateCodeError ? `${stateCodeId}-error` : undefined}
        />
        {stateCodeError ? <span className="field__error" id={`${stateCodeId}-error`} role="alert"><AlertCircleIcon size={14} />{stateCodeError}</span> : null}
      </div>
    </div>
  </div>
}

export function MasterForm({
  fields,
  values,
  errors,
  onValueChange,
  hasAdvances,
  advances,
  onAdvanceAdd,
  onAdvanceRemove,
  onAdvanceChange,
  editing,
  saving,
  onSubmit,
  onClear,
  onClose,
  saveLabel,
  disabled = false,
  combineStateCode = false,
  combineNameStateCode = false,
  combineOpeningSalary = false,
  singleSideAddress = false,
}: MasterFormProps) {
  const leftFields = fields.filter((field) => field.col === 1 && field.kind !== 'textarea')
  const rightFields = fields.filter((field) => field.col === 2 && field.kind !== 'textarea')
  const orderedFields = Array.from({ length: Math.max(leftFields.length, rightFields.length) }, (_, index) => [leftFields[index], rightFields[index]]).flat().filter((field): field is MasterFieldDef => !!field)
  orderedFields.push(...fields.filter((field) => field.kind === 'textarea'))
  const stateField = combineStateCode ? fields.find((field) => field.key === 'state') : undefined
  const stateCodeField = combineStateCode ? fields.find((field) => field.key === 'stateCode') : undefined
  const nameField = combineNameStateCode ? fields.find((field) => field.key === 'name') : undefined
  const openingBalanceField = combineOpeningSalary ? fields.find((field) => field.key === 'openingBalance') : undefined
  const salaryField = combineOpeningSalary ? fields.find((field) => field.key === 'salary') : undefined
  const mobileField = combineOpeningSalary ? fields.find((field) => field.key === 'mobile') : undefined
  const basePriceField = combineOpeningSalary ? fields.find((field) => field.key === 'basePrice') : undefined
  const combinedFields = combineNameStateCode
    ? orderedFields.filter((field) => !['name', 'state', 'stateCode', 'mobile', 'openingBalance', 'salary', 'basePrice'].includes(field.key))
    : orderedFields

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubmit()
  }

  return (
    <form className="master-form" onSubmit={handleSubmit} noValidate>
      <div className="master-form__grid">
          {combineNameStateCode && nameField && stateField && stateCodeField ? <>
            <FieldControl
              key="name-combined-row"
              field={nameField}
              value={values[nameField.key] ?? ''}
              error={errors[nameField.key]}
              disabled={disabled || saving}
              onChange={(value) => onValueChange(nameField.key, value)}
            />
            <StateCodePair
              key="state-code-combined-row"
              className="master-field--state-half"
              stateField={stateField}
              stateCodeField={stateCodeField}
              stateValue={values.state ?? ''}
              stateCodeValue={values.stateCode ?? ''}
              stateError={errors.state}
              stateCodeError={errors.stateCode}
              disabled={disabled || saving}
              onStateChange={(value) => onValueChange('state', value)}
            />
          </> : null}
          {combineOpeningSalary && mobileField && openingBalanceField && salaryField && basePriceField ? <>
            <FieldControl
              key="mobile-opening-row-mobile"
              field={mobileField}
              value={values[mobileField.key] ?? ''}
              error={errors[mobileField.key]}
              disabled={disabled || saving}
              onChange={(value) => onValueChange(mobileField.key, value)}
            />
            <FieldControl
              key="opening-balance-combined-row"
              field={openingBalanceField}
              value={values[openingBalanceField.key] ?? ''}
              error={errors[openingBalanceField.key]}
              disabled={disabled || saving}
              onChange={(value) => onValueChange(openingBalanceField.key, value)}
            />
            <FieldControl
              key="salary-combined-row"
              field={salaryField}
              value={values[salaryField.key] ?? ''}
              error={errors[salaryField.key]}
              disabled={disabled || saving}
              onChange={(value) => onValueChange(salaryField.key, value)}
            />
            <FieldControl
              key="base-price-combined-row"
              field={basePriceField}
              value={values[basePriceField.key] ?? ''}
              error={errors[basePriceField.key]}
              disabled={disabled || saving}
              onChange={(value) => onValueChange(basePriceField.key, value)}
            />
          </> : null}
          {combinedFields.map((field) => {
            if (combineNameStateCode && ['name', 'state', 'stateCode', 'mobile', 'openingBalance', 'salary', 'basePrice'].includes(field.key)) return null
            if (combineStateCode && field.key === 'stateCode') return null
            if (combineStateCode && field.key === 'state' && stateField && stateCodeField) {
              return <StateCodePair
                key="state-state-code"
                stateField={stateField}
                stateCodeField={stateCodeField}
                stateValue={values.state ?? ''}
                stateCodeValue={values.stateCode ?? ''}
                stateError={errors.state}
                stateCodeError={errors.stateCode}
                disabled={disabled || saving}
                onStateChange={(value) => onValueChange('state', value)}
              />
            }
            return <FieldControl
              key={field.key}
              field={field}
              value={values[field.key] ?? ''}
              error={errors[field.key]}
              disabled={disabled || saving}
              halfWidthAddress={singleSideAddress || (field.kind === 'textarea' && fields.filter((item) => item.kind === 'textarea').length > 1)}
              singleSideAddress={singleSideAddress && field.kind === 'textarea'}
              onChange={(value) => onValueChange(field.key, value)}
            />
          })}
      </div>

      {hasAdvances ? (
        <section className="advances" aria-label="Advance Amount">
          <div className="advances__header">
            <div className="advances__heading">
              <span className="advances__heading-icon"><ReceiptIndianRupee size={17} aria-hidden="true" /></span>
              <div><h3 className="advances__title">Advance entries</h3><p>Record any advance payments.</p></div>
            </div>
            <button type="button" className="advances__add" disabled={disabled || saving} onClick={onAdvanceAdd}>
              <CirclePlus size={16} aria-hidden="true" /> Add entry
            </button>
          </div>

          <div className="advances__rows">
            {advances.map((advance, index) => (
              <div className="advances__row" key={advance.id}>
                <div className="advances__field"><label htmlFor={`${advance.id}-date`}>Date</label>
                <input
                  id={`${advance.id}-date`}
                  className="input"
                  type="date"
                  value={advance.date}
                  disabled={disabled || saving}
                  onChange={(event) => onAdvanceChange(advance.id, 'date', event.target.value)}
                />
                </div>
                <div className="advances__field"><label htmlFor={`${advance.id}-amount`}>Amount</label>
                <input
                  id={`${advance.id}-amount`}
                  className="input"
                  type="number"
                  step="0.01"
                  min="0"
                  value={advance.amount}
                  disabled={disabled || saving}
                  onChange={(event) => onAdvanceChange(advance.id, 'amount', event.target.value)}
                />
                </div>
                <div className="advances__field advances__field--description"><label htmlFor={`${advance.id}-description`}>Description</label>
                <input
                  id={`${advance.id}-description`}
                  className="input"
                  type="text"
                  placeholder="Add a note"
                  value={advance.description}
                  disabled={disabled || saving}
                  onChange={(event) =>
                    onAdvanceChange(advance.id, 'description', event.target.value)
                  }
                />
                </div>
                <button
                  type="button"
                  className="advances__remove"
                  aria-label={`Remove advance entry ${index + 1}`}
                  title="Remove entry"
                  disabled={disabled || saving || advances.length <= 1}
                  onClick={() => onAdvanceRemove(advance.id)}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <div className="master-form__actions">
        <Button
          type="submit"
          variant="primary"
          className="master-btn master-btn--save"
          loading={saving}
          loadingLabel="Saving…"
          disabled={disabled}
        >
          <Save size={16} aria-hidden="true" /> {saveLabel ?? (editing ? 'Update' : 'Save')}
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="master-btn master-btn--clear"
          disabled={saving || disabled}
          onClick={onClear}
        >
          <RotateCcw size={16} aria-hidden="true" /> Clear
        </Button>
        <Button
          type="button"
          variant="danger"
          className="master-btn master-btn--close"
          disabled={saving || disabled}
          onClick={onClose}
        >
          <X size={16} aria-hidden="true" /> Close
        </Button>
      </div>
    </form>
  )
}
