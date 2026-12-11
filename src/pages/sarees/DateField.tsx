import { useId, useRef } from 'react'
import type { ChangeEvent } from 'react'
import { CalendarIcon } from './sarees-icons'
import { ddMmYyyyToIso, isoToDdMmYyyy, maskDdMmYyyy } from './sarees-types'

export interface DateFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  id?: string
  required?: boolean
  error?: string
  hint?: string
  containerClassName?: string
}

/**
 * A date control that always displays `dd-mm-yyyy` (the client's format).
 *
 * The visible control is a text input with a `dd-mm-yyyy` placeholder; a
 * calendar button opens the browser's native date picker, whose ISO value is
 * converted back to `dd-mm-yyyy`. Typing is masked to digits + dashes.
 */
export function DateField({
  label,
  value,
  onChange,
  id,
  required,
  error,
  hint,
  containerClassName,
}: DateFieldProps) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  const pickerRef = useRef<HTMLInputElement>(null)
  const hintId = hint ? `${fieldId}-hint` : undefined
  const errorId = error ? `${fieldId}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  const openPicker = () => {
    const picker = pickerRef.current
    if (!picker) return
    const iso = ddMmYyyyToIso(value)
    if (iso) picker.value = iso
    const withPicker = picker as HTMLInputElement & { showPicker?: () => void }
    if (typeof withPicker.showPicker === 'function') {
      try {
        withPicker.showPicker()
        return
      } catch {
        // Fall through to a plain focus when the browser blocks showPicker.
      }
    }
    picker.focus()
    picker.click()
  }

  const handlePickerChange = (event: ChangeEvent<HTMLInputElement>) => {
    const iso = event.target.value
    if (iso) onChange(isoToDdMmYyyy(iso))
    event.target.value = ''
  }

  return (
    <div className={['field', containerClassName].filter(Boolean).join(' ')}>
      <label className="field__label" htmlFor={fieldId}>
        {label}
        {required ? (
          <span className="field__required" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      <div className="input-wrap">
        <input
          id={fieldId}
          type="text"
          className={['input', error ? 'input--invalid' : ''].filter(Boolean).join(' ')}
          value={value}
          placeholder="dd-mm-yyyy"
          inputMode="numeric"
          autoComplete="off"
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(maskDdMmYyyy(event.target.value))}
        />
        <button
          type="button"
          className="input-wrap__action"
          aria-label={`Open calendar for ${label}`}
          onClick={openPicker}
        >
          <CalendarIcon size={18} />
        </button>
      </div>
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        className="sarees-date__picker"
        onChange={handlePickerChange}
      />
      {hint ? (
        <span className="field__hint" id={hintId}>
          {hint}
        </span>
      ) : null}
      {error ? (
        <span className="field__error" id={errorId}>
          {error}
        </span>
      ) : null}
    </div>
  )
}
