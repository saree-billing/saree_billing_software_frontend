import { useId } from 'react'
import type { FormEvent } from 'react'
import { AlertCircleIcon, MinusIcon, PlusIcon } from '../../components/icons'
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
}: {
  field: MasterFieldDef
  value: string
  error?: string
  disabled?: boolean
  onChange: (value: string) => void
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
    control = (
      <input
        id={controlId}
        className={inputClass}
        type={field.kind === 'number' ? 'number' : field.kind === 'date' ? 'date' : 'text'}
        step={field.kind === 'number' ? '0.01' : undefined}
        min={field.kind === 'number' ? '0' : undefined}
        value={value}
        placeholder={field.placeholder}
        autoComplete={field.autoComplete}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={errorId}
        onChange={(event) => onChange(event.target.value)}
      />
    )
  }

  return (
    <div className="master-field">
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
  const leftFields = fields.filter((field) => field.col === 1)
  const rightFields = fields.filter((field) => field.col === 2)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubmit()
  }

  return (
    <form className="master-form" onSubmit={handleSubmit} noValidate>
      <div className="master-form__grid">
        <div className="master-form__col">
          {leftFields.map((field) => (
            <FieldControl
              key={field.key}
              field={field}
              value={values[field.key] ?? ''}
              error={errors[field.key]}
              disabled={disabled || saving}
              onChange={(value) => onValueChange(field.key, value)}
            />
          ))}
        </div>
        <div className="master-form__col">
          {rightFields.map((field) => (
            <FieldControl
              key={field.key}
              field={field}
              value={values[field.key] ?? ''}
              error={errors[field.key]}
              disabled={disabled || saving}
              onChange={(value) => onValueChange(field.key, value)}
            />
          ))}
        </div>
      </div>

      {hasAdvances ? (
        <section className="advances" aria-label="Advance Amount">
          <h3 className="advances__title">Advance Amount:</h3>

          <div className="advances__row advances__row--head" aria-hidden="true">
            <span>Date</span>
            <span>Amount</span>
            <span>Description</span>
            <span />
          </div>

          <div className="advances__rows">
            {advances.map((advance) => (
              <div className="advances__row" key={advance.id}>
                <label className="visually-hidden" htmlFor={`${advance.id}-date`}>
                  Advance date
                </label>
                <input
                  id={`${advance.id}-date`}
                  className="input"
                  type="date"
                  value={advance.date}
                  disabled={disabled || saving}
                  onChange={(event) => onAdvanceChange(advance.id, 'date', event.target.value)}
                />
                <label className="visually-hidden" htmlFor={`${advance.id}-amount`}>
                  Advance amount
                </label>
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
                <label className="visually-hidden" htmlFor={`${advance.id}-description`}>
                  Advance description
                </label>
                <input
                  id={`${advance.id}-description`}
                  className="input"
                  type="text"
                  value={advance.description}
                  disabled={disabled || saving}
                  onChange={(event) =>
                    onAdvanceChange(advance.id, 'description', event.target.value)
                  }
                />
                <button
                  type="button"
                  className="advances__remove"
                  aria-label="Remove advance row"
                  disabled={disabled || saving}
                  onClick={() => onAdvanceRemove(advance.id)}
                >
                  <MinusIcon size={16} />
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="advances__add"
            aria-label="Add advance row"
            disabled={disabled || saving}
            onClick={onAdvanceAdd}
          >
            <PlusIcon size={16} />
          </button>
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
          {saveLabel ?? (editing ? 'Update' : 'Save')}
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="master-btn master-btn--clear"
          disabled={saving || disabled}
          onClick={onClear}
        >
          Clear
        </Button>
        <Button
          type="button"
          variant="danger"
          className="master-btn master-btn--close"
          disabled={saving || disabled}
          onClick={onClose}
        >
          Close
        </Button>
      </div>
    </form>
  )
}
