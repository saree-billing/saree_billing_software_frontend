import { useId } from 'react'
import type { FormEvent } from 'react'
import { CirclePlus, ReceiptIndianRupee, RotateCcw, Save, Trash2, X } from 'lucide-react'
import { AlertCircleIcon } from '../../components/icons'
import { Button } from '../../components/ui/Button'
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
}

function FieldControl({
  field,
  value,
  error,
  disabled,
  onChange,
  halfWidthAddress = false,
}: {
  field: MasterFieldDef
  value: string
  error?: string
  disabled?: boolean
  onChange: (value: string) => void
  halfWidthAddress?: boolean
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
    control = (
      <select id={controlId} className={inputClass} value={value} disabled={disabled}
        aria-invalid={error ? true : undefined} aria-describedby={errorId}
        onChange={(event) => onChange(event.target.value)}>
        <option value="">Select state or union territory</option>
        {value && !field.options?.includes(value) ? <option value={value}>{value}</option> : null}
        {field.options?.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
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
      isMobile ? <div className="master-mobile-input"><span aria-hidden="true">+91</span><input
          id={controlId} className={inputClass} type="tel" inputMode="numeric" maxLength={10}
          value={value} placeholder="10-digit mobile number" autoComplete="tel" readOnly={field.readOnly}
          disabled={disabled} aria-invalid={error ? true : undefined} aria-describedby={errorId}
          onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, 10))}
        /></div> : <input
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
    <div className={`master-field${field.kind === 'textarea' && !halfWidthAddress ? ' master-field--wide' : ''}`}>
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
}: MasterFormProps) {
  const leftFields = fields.filter((field) => field.col === 1 && field.kind !== 'textarea')
  const rightFields = fields.filter((field) => field.col === 2 && field.kind !== 'textarea')
  const orderedFields = Array.from({ length: Math.max(leftFields.length, rightFields.length) }, (_, index) => [leftFields[index], rightFields[index]]).flat().filter((field): field is MasterFieldDef => !!field)
  orderedFields.push(...fields.filter((field) => field.kind === 'textarea'))

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubmit()
  }

  return (
    <form className="master-form" onSubmit={handleSubmit} noValidate>
      <div className="master-form__grid">
          {orderedFields.map((field) => (
            <FieldControl
              key={field.key}
              field={field}
              value={values[field.key] ?? ''}
              error={errors[field.key]}
              disabled={disabled || saving}
              halfWidthAddress={field.kind === 'textarea' && fields.filter((item) => item.kind === 'textarea').length > 1}
              onChange={(value) => onValueChange(field.key, value)}
            />
          ))}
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
