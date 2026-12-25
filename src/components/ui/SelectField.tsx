import { useId } from 'react'
import { AlertCircleIcon } from '../icons'
import { SearchableSelect, type SelectOption } from './SearchableSelect'

export interface SelectFieldProps {
  label: string
  id?: string
  error?: string
  hint?: string
  containerClassName?: string
  className?: string
  value?: string
  options: readonly SelectOption[]
  onChange: (value: string) => void
  required?: boolean
  disabled?: boolean
  placeholder?: string
  searchPlaceholder?: string
}

export function SelectField({
  label,
  id,
  error,
  hint,
  containerClassName,
  required,
  disabled,
  className,
  value,
  options,
  onChange,
  placeholder,
  searchPlaceholder,
}: SelectFieldProps) {
  const generatedId = useId()
  const selectId = id ?? generatedId
  const hintId = hint ? `${selectId}-hint` : undefined
  const errorId = error ? `${selectId}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={['field', containerClassName].filter(Boolean).join(' ')}>
      <label className="field__label" htmlFor={selectId}>
        {label}
        {required ? (
          <span className="field__required" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      <SearchableSelect
        id={selectId}
        value={value ?? ''}
        options={options}
        onChange={onChange}
        required={required}
        disabled={disabled}
        placeholder={placeholder ?? `Select ${label.toLowerCase()}`}
        searchPlaceholder={searchPlaceholder ?? `Search ${label.toLowerCase()}…`}
        className={['input', error ? 'input--invalid' : '', className ?? '']
          .filter(Boolean)
          .join(' ')}
        ariaInvalid={Boolean(error)}
        ariaDescribedBy={describedBy}
      />
      {hint ? (
        <span className="field__hint" id={hintId}>
          {hint}
        </span>
      ) : null}
      {error ? (
        <span className="field__error" id={errorId}>
          <AlertCircleIcon size={14} />
          {error}
        </span>
      ) : null}
    </div>
  )
}
