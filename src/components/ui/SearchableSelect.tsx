import type { CSSProperties, KeyboardEvent } from 'react'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search, X } from 'lucide-react'
import './SearchableSelect.css'

export interface SelectOption {
  value: string
  label: string
  rightLabel?: string
  disabled?: boolean
}

export interface SearchableSelectProps {
  id?: string
  value: string
  options: readonly SelectOption[]
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  required?: boolean
  className?: string
  ariaLabel?: string
  ariaInvalid?: boolean
  ariaDescribedBy?: string
  searchPlaceholder?: string
  noResultsText?: string
}

export function SearchableSelect({
  id,
  value,
  options,
  onChange,
  placeholder = 'Select an option',
  disabled = false,
  required = false,
  className,
  ariaLabel,
  ariaInvalid,
  ariaDescribedBy,
  searchPlaceholder = 'Search…',
  noResultsText = 'No results found',
}: SearchableSelectProps) {
  const generatedId = useId()
  const selectId = id ?? generatedId
  const listboxId = `${selectId}-listbox`
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [menuPosition, setMenuPosition] = useState<CSSProperties | null>(null)

  const selectedOption = useMemo(
    () => options.find((option) => option.value === value),
    [options, value],
  )

  const filteredOptions = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return options
    return options.filter(
      (option) =>
        option.label.toLowerCase().includes(term) || option.value.toLowerCase().includes(term),
    )
  }, [options, query])

  const safeActiveIndex = Math.min(
    Math.max(activeIndex, 0),
    Math.max(filteredOptions.length - 1, 0),
  )
  const activeOption = filteredOptions[safeActiveIndex]

  const openMenu = () => {
    if (disabled) return
    const selectedIndex = options.findIndex((option) => option.value === value && !option.disabled)
    const firstEnabledIndex = options.findIndex((option) => !option.disabled)
    setQuery('')
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : Math.max(firstEnabledIndex, 0))
    setOpen(true)
  }

  const closeMenu = (restoreFocus = false) => {
    setOpen(false)
    if (restoreFocus) triggerRef.current?.focus()
  }

  const selectOption = (option: SelectOption) => {
    if (option.disabled) return
    onChange(option.value)
    closeMenu(true)
  }

  const moveActive = (step: 1 | -1) => {
    if (!filteredOptions.length) return
    let next = safeActiveIndex
    for (let count = 0; count < filteredOptions.length; count += 1) {
      next = (next + step + filteredOptions.length) % filteredOptions.length
      if (!filteredOptions[next]?.disabled) {
        setActiveIndex(next)
        return
      }
    }
  }

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [open])

  useEffect(() => {
    if (!open) return
    const frame = window.requestAnimationFrame(() => {
      searchRef.current?.focus()
      searchRef.current?.select()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [open])

  useEffect(() => {
    if (!open || !listRef.current) return
    const active = listRef.current.querySelector<HTMLElement>(
      `[data-option-index="${safeActiveIndex}"]`,
    )
    active?.scrollIntoView({ block: 'nearest' })
  }, [open, safeActiveIndex, query])

  useLayoutEffect(() => {
    if (!open) return
    const trigger = triggerRef.current
    const menu = menuRef.current
    if (!trigger || !menu) return
    const rect = trigger.getBoundingClientRect()
    const menuHeight = Math.min(menu.scrollHeight, 280)
    const spaceBelow = window.innerHeight - rect.bottom - 12
    const spaceAbove = rect.top - 12
    const openUp = spaceBelow < menuHeight && spaceAbove > spaceBelow
    const maxWidth = Math.max(1, Math.min(360, window.innerWidth - 24))
    const menuWidth = Math.min(Math.max(rect.width, 240), maxWidth)
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - menuWidth - 12))
    const top = openUp
      ? Math.max(12, rect.top - menuHeight - 4)
      : Math.min(window.innerHeight - menuHeight - 12, rect.bottom + 4)
    setMenuPosition({ position: 'fixed', top, left, width: menuWidth, zIndex: 100 })
  }, [open, filteredOptions.length, query])

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      moveActive(1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      moveActive(-1)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (activeOption) selectOption(activeOption)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      closeMenu(true)
    } else if (event.key === 'Tab') {
      closeMenu()
    }
  }

  return (
    <div
      ref={rootRef}
      className={['searchable-select', open ? 'is-open' : '', disabled ? 'is-disabled' : '']
        .filter(Boolean)
        .join(' ')}
    >
      <button
        ref={triggerRef}
        id={selectId}
        type="button"
        className={['input', 'searchable-select__trigger', className ?? '']
          .filter(Boolean)
          .join(' ')}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid || undefined}
        aria-describedby={ariaDescribedBy}
        aria-required={required || undefined}
        onClick={() => {
          if (open) closeMenu()
          else openMenu()
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            if (!open) openMenu()
          }
        }}
      >
        <span
          className={[
            'searchable-select__value',
            !selectedOption ? 'searchable-select__value--placeholder' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {selectedOption?.label ?? (value || placeholder)}
        </span>
        <ChevronDown className="searchable-select__chevron" size={16} aria-hidden="true" />
      </button>

      {open ? createPortal(
        <div
          ref={menuRef}
          className="searchable-select__menu"
          style={menuPosition ?? { position: 'fixed', visibility: 'hidden' }}
        >
          <div className="searchable-select__search">
            <Search size={15} aria-hidden="true" />
            <input
              ref={searchRef}
              type="text"
              className="searchable-select__search-input"
              placeholder={searchPlaceholder}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setActiveIndex(0)
              }}
              onKeyDown={handleSearchKeyDown}
              role="combobox"
              aria-expanded="true"
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-activedescendant={
                activeOption ? `${listboxId}-option-${safeActiveIndex}` : undefined
              }
              aria-label={searchPlaceholder}
              autoComplete="off"
              spellCheck={false}
            />
            {query ? (
              <button
                type="button"
                className="searchable-select__search-clear"
                aria-label="Clear search"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setQuery('')
                  setActiveIndex(0)
                  searchRef.current?.focus()
                }}
              >
                <X size={13} aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div
            ref={listRef}
            id={listboxId}
            className="searchable-select__options"
            role="listbox"
          >
            {filteredOptions.length ? (
              filteredOptions.map((option, index) => (
                <button
                  key={`${option.value}-${index}`}
                  id={`${listboxId}-option-${index}`}
                  type="button"
                  role="option"
                  aria-selected={option.value === value}
                  data-option-index={index}
                  className={[
                    'searchable-select__option',
                    index === safeActiveIndex ? 'is-active' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  disabled={option.disabled}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => {
                    if (!option.disabled) setActiveIndex(index)
                  }}
                  onClick={() => selectOption(option)}
                >
                  <span className="searchable-select__option-label">{option.label}</span>
                  {option.rightLabel ? <span className="searchable-select__option-right">{option.rightLabel}</span> : null}
                  {option.value === value ? (
                    <Check className="searchable-select__option-check" size={15} aria-hidden="true" />
                  ) : null}
                </button>
              ))
            ) : (
              <div className="searchable-select__empty">{noResultsText}</div>
            )}
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  )
}
