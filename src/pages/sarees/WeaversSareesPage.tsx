import { useEffect, useState } from 'react'
import { Alert } from '../../components/ui/States'
import { Button } from '../../components/ui/Button'
import { SelectField } from '../../components/ui/SelectField'
import { MinusIcon, PlusIcon } from '../../components/icons'
import { ApiError, weaversApi } from '../../lib/api'
import type { Weaver } from '../../lib/types'
import { DateField } from './DateField'
import { ImageCaptureCell } from './ImageCaptureCell'
import { emptyLine, isValidDdMmYyyy, newRowId, type SareeLine, type SavedEntry } from './sarees-types'
import './sarees.css'

/** Shared wording with the other UI-only screens (docs/MASTERS_SPEC.md). */
const PREVIEW_NOTE =
  'Preview only — not yet saved to the database. Backend wiring pending owner confirmation.'

const LIST_PENDING_NOTE =
  'Brand and Item lists are placeholders until the owner confirms the master data.'

/**
 * "Weavers Sarees" entry screen (client screenshot, APP_STRUCTURE.md §2).
 *
 * UI-only: every value lives in this browser tab. The only network call is the
 * existing active-weaver list for the `Weaver Name*` dropdown, which degrades
 * gracefully (the page still renders and the field stays usable when the
 * backend is unreachable). Images are local previews only — never uploaded.
 */
export function WeaversSareesPage() {
  const [weavers, setWeavers] = useState<Weaver[]>([])
  const [weaversLoading, setWeaversLoading] = useState(true)
  const [weaversError, setWeaversError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [weaverId, setWeaverId] = useState('')
  const [date, setDate] = useState('')
  const [lines, setLines] = useState<SareeLine[]>(() => [emptyLine()])
  const [errors, setErrors] = useState<{ weaverId?: string; date?: string }>({})
  const [notice, setNotice] = useState<{ tone: 'success' | 'info'; text: string } | null>(null)

  const [entries, setEntries] = useState<SavedEntry[]>([])
  const [lookupDate, setLookupDate] = useState('')
  const [lookupError, setLookupError] = useState<string | null>(null)
  const [lookupRows, setLookupRows] = useState<SavedEntry[] | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setWeaversLoading(true)
    setWeaversError(null)

    weaversApi
      .list({ status: 'active', pageSize: 100 }, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return
        setWeavers(result.items)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        if (error instanceof DOMException && error.name === 'AbortError') return
        setWeaversError(
          error instanceof ApiError
            ? error.message
            : 'The weaver list could not be loaded. The dropdown stays usable.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setWeaversLoading(false)
      })

    return () => controller.abort()
  }, [reloadKey])

  const reloadWeavers = () => setReloadKey((key) => key + 1)

  const updateLine = (id: string, patch: Partial<SareeLine>) => {
    setLines((current) => current.map((line) => (line.id === id ? { ...line, ...patch } : line)))
  }

  const addLineAfter = (index: number) => {
    setLines((current) => {
      const next = [...current]
      next.splice(index + 1, 0, emptyLine())
      return next
    })
  }

  const removeLine = (id: string) => {
    setLines((current) => {
      if (current.length <= 1) return current
      const target = current.find((line) => line.id === id)
      if (target?.image) URL.revokeObjectURL(target.image.url)
      return current.filter((line) => line.id !== id)
    })
  }

  const clearForm = () => {
    for (const line of lines) {
      if (line.image) URL.revokeObjectURL(line.image.url)
    }
    setLines([emptyLine()])
    setWeaverId('')
    setDate('')
    setErrors({})
    setNotice(null)
  }

  const handleSave = () => {
    const nextErrors: { weaverId?: string; date?: string } = {}
    if (!weaverId) nextErrors.weaverId = 'Weaver Name is required.'
    if (!date) nextErrors.date = 'Date is required.'
    else if (!isValidDdMmYyyy(date)) nextErrors.date = 'Enter the date as dd-mm-yyyy.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const filled = lines.filter((line) => line.siCode.trim() || line.refCode.trim())
    const entry: SavedEntry = {
      id: newRowId(),
      siCodes: filled.map((line) => line.siCode.trim()).filter(Boolean).join(', ') || '—',
      weaverId,
      weaverName: weavers.find((weaver) => weaver.id === weaverId)?.name ?? 'Unknown weaver',
      date,
      lineCount: filled.length || lines.length,
      imageCount: lines.filter((line) => line.image !== null).length,
      createdAt: Date.now(),
    }
    setEntries((current) => [entry, ...current])
    setLookupRows(null)
    setNotice({
      tone: 'success',
      text: 'Entry added to this session\u2019s preview list (not saved to the database).',
    })
  }

  const handleClose = () => {
    clearForm()
    setNotice({ tone: 'info', text: 'Form closed — nothing was saved to the database.' })
  }

  const handleGetAllDate = () => {
    if (lookupDate && !isValidDdMmYyyy(lookupDate)) {
      setLookupError('Enter the date as dd-mm-yyyy.')
      return
    }
    setLookupError(null)
    setLookupRows(lookupDate ? entries.filter((entry) => entry.date === lookupDate) : entries)
  }

  const removeEntry = (id: string) => {
    setEntries((current) => current.filter((entry) => entry.id !== id))
    setLookupRows((current) => (current ? current.filter((entry) => entry.id !== id) : current))
  }

  const visibleEntries = lookupRows ?? entries

  return (
    <div className="sarees-page">
      <h1 className="sarees-title">Weavers Sarees</h1>

      <Alert tone="info" title="Preview only">
        {PREVIEW_NOTE}
      </Alert>

      {notice ? (
        <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>
          {notice.text}
        </Alert>
      ) : null}

      <form
        className="sarees-card"
        onSubmit={(event) => {
          event.preventDefault()
          handleSave()
        }}
      >
        <div className="sarees-head-row">
          <SelectField
            label="Weaver Name"
            required
            value={weaverId}
            error={errors.weaverId}
            hint={weaversLoading ? 'Loading weavers…' : `${weavers.length} active weaver(s)`}
            containerClassName="sarees-field"
            onChange={(event) => {
              setWeaverId(event.target.value)
              if (errors.weaverId) setErrors((current) => ({ ...current, weaverId: undefined }))
            }}
          >
            <option value="">Please select</option>
            {weavers.map((weaver) => (
              <option key={weaver.id} value={weaver.id}>
                {weaver.name} ({weaver.displayId})
              </option>
            ))}
          </SelectField>

          <DateField
            label="Date"
            required
            value={date}
            error={errors.date}
            containerClassName="sarees-field"
            onChange={(next) => {
              setDate(next)
              if (errors.date) setErrors((current) => ({ ...current, date: undefined }))
            }}
          />
        </div>

        {weaversError ? (
          <Alert tone="error">
            {weaversError}{' '}
            <button type="button" className="sarees-link" onClick={reloadWeavers}>
              Reload weavers
            </button>
          </Alert>
        ) : null}

        <div className="sarees-table-wrap">
          <table className="sarees-table">
            <caption className="sarees-visually-hidden">
              Saree entry lines. {LIST_PENDING_NOTE}
            </caption>
            <thead>
              <tr>
                <th scope="col" className="sarees-col--sno">
                  #
                </th>
                <th scope="col">SI Code</th>
                <th scope="col">Ref.Code</th>
                <th scope="col" className="sarees-col--brand">Brand Name</th>
                <th scope="col" className="sarees-col--item">Item Name</th>
                <th scope="col" className="sarees-col--qty">
                  Qty
                </th>
                <th scope="col">Capture the image</th>
                <th scope="col" className="sarees-col--action">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line, index) => (
                <tr key={line.id}>
                  <td className="sarees-col--sno">{index + 1}</td>
                  <td>
                    <input
                      type="text"
                      className="input"
                      placeholder="2500"
                      aria-label={`SI Code row ${index + 1}`}
                      value={line.siCode}
                      onChange={(event) => updateLine(line.id, { siCode: event.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      className="input"
                      placeholder="1"
                      aria-label={`Ref.Code row ${index + 1}`}
                      value={line.refCode}
                      onChange={(event) => updateLine(line.id, { refCode: event.target.value })}
                    />
                  </td>
                  <td>
                    <select
                      className="input"
                      aria-label={`Brand Name row ${index + 1}`}
                      title={LIST_PENDING_NOTE}
                      value={line.brandName}
                      onChange={(event) => updateLine(line.id, { brandName: event.target.value })}
                    >
                      <option value="">Please select</option>
                    </select>
                  </td>
                  <td>
                    <select
                      className="input"
                      aria-label={`Item Name row ${index + 1}`}
                      title={LIST_PENDING_NOTE}
                      value={line.itemName}
                      onChange={(event) => updateLine(line.id, { itemName: event.target.value })}
                    >
                      <option value="">Please select</option>
                    </select>
                  </td>
                  <td className="sarees-col--qty">
                    <input
                      type="number"
                      min={1}
                      className="input"
                      aria-label={`Qty row ${index + 1}`}
                      value={line.qty}
                      onChange={(event) => updateLine(line.id, { qty: event.target.value })}
                    />
                  </td>
                  <td className="sarees-col--capture">
                    <ImageCaptureCell
                      id={`image-${line.id}`}
                      label={`Capture the image for row ${index + 1}`}
                      value={line.image}
                      onChange={(image) => updateLine(line.id, { image })}
                    />
                  </td>
                  <td className="sarees-col--action">
                    <div className="sarees-row-actions">
                      <button
                        type="button"
                        className="sarees-row-btn sarees-row-btn--add"
                        aria-label={`Add a row after row ${index + 1}`}
                        onClick={() => addLineAfter(index)}
                      >
                        <PlusIcon size={16} />
                      </button>
                      <button
                        type="button"
                        className="sarees-row-btn sarees-row-btn--remove"
                        aria-label={`Remove row ${index + 1}`}
                        disabled={lines.length <= 1}
                        onClick={() => removeLine(line.id)}
                      >
                        <MinusIcon size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="sarees-form-actions">
          <Button type="submit" className="sarees-btn--save">
            Save
          </Button>
          <Button type="button" className="sarees-btn--clear" onClick={clearForm}>
            Clear
          </Button>
          <Button type="button" className="sarees-btn--close" onClick={handleClose}>
            Close
          </Button>
        </div>
      </form>

      <section className="sarees-lookup" aria-label="Saved saree entries">
        <div className="sarees-lookup-row">
          <DateField
            label="Date"
            value={lookupDate}
            error={lookupError ?? undefined}
            containerClassName="sarees-field sarees-field--lookup"
            onChange={(next) => {
              setLookupDate(next)
              if (lookupError) setLookupError(null)
            }}
          />
          <Button type="button" className="sarees-btn--lookup" onClick={handleGetAllDate}>
            GET ALL DATE
          </Button>
        </div>

        <p className="sarees-lookup-note">
          Local preview — this list only shows entries added in this browser tab. With no backend, GET
          ALL DATE filters those in-memory entries by date.
        </p>

        <div className="sarees-table-wrap">
          <table className="sarees-table sarees-table--result">
            <thead>
              <tr>
                <th scope="col">Si Codes</th>
                <th scope="col">Weaver Name</th>
                <th scope="col">Date</th>
                <th scope="col" className="sarees-col--action">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleEntries.length === 0 ? (
                <tr>
                  <td colSpan={4} className="sarees-table__empty">
                    No entries yet. Fill the form above and choose Save.
                  </td>
                </tr>
              ) : (
                visibleEntries.map((entry) => (
                  <tr key={entry.id}>
                    <td>{entry.siCodes}</td>
                    <td>{entry.weaverName}</td>
                    <td>{entry.date}</td>
                    <td className="sarees-col--action">
                      <button type="button" className="sarees-link" onClick={() => removeEntry(entry.id)}>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
