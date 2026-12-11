import { useId } from 'react'
import type { ReactNode, SelectHTMLAttributes } from 'react'
import { AlertCircleIcon } from '../icons'

export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: string
  id?: string
  error?: string
  hint?: string
  containerClassName?: string
  children: ReactNode
}

export function SelectField({
  label,
  id,
  error,
  hint,
  containerClassName,
  required,
  className,
  children,
  ...selectProps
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
      <select
        id={selectId}
        className={['input', error ? 'input--invalid' : '', className ?? '']
          .filter(Boolean)
          .join(' ')}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...selectProps}
      >
        {children}
      </select>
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
