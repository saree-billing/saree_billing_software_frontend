import { useId } from 'react'
import type { InputHTMLAttributes, ReactNode } from 'react'
import { AlertCircleIcon } from '../icons'

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string
  id?: string
  error?: string
  hint?: string
  containerClassName?: string
  startAdornment?: ReactNode
  endAdornment?: ReactNode
}

export function TextField({
  label,
  id,
  error,
  hint,
  containerClassName,
  startAdornment,
  endAdornment,
  required,
  className,
  ...inputProps
}: TextFieldProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const hintId = hint ? `${inputId}-hint` : undefined
  const errorId = error ? `${inputId}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={['field', containerClassName].filter(Boolean).join(' ')}>
      <label className="field__label" htmlFor={inputId}>
        {label}
        {required ? (
          <span className="field__required" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      <div className={startAdornment || endAdornment ? ['input-wrap', startAdornment ? 'input-wrap--prefix' : ''].filter(Boolean).join(' ') : undefined}>
        {startAdornment}
        <input
          id={inputId}
          className={['input', error ? 'input--invalid' : '', className ?? '']
            .filter(Boolean)
            .join(' ')}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...inputProps}
        />
        {endAdornment}
      </div>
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
