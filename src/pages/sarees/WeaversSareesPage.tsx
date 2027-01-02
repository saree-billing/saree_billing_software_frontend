import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { Alert, Toast } from '../../components/ui/States'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Eye, Search, Trash2, X } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { SelectField } from '../../components/ui/SelectField'
import { SearchableSelect } from '../../components/ui/SearchableSelect'
import { MinusIcon, PlusIcon } from '../../components/icons'
import { ApiError, sareeEntriesApi, weaversApi } from '../../lib/api'
import { formatCurrency } from '../../lib/format'
import type { Weaver } from '../../lib/types'
import { DateField } from './DateField'
import { TableViewFooter } from '../../components/TableViewFooter'
import { ImageCaptureCell } from './ImageCaptureCell'
import { ddMmYyyyToIso, emptyLine, formatSiCode, isValidDdMmYyyy, siCodeNumber, todayDdMmYyyy, type SareeLine, type SavedEntry } from './sarees-types'
import './sarees.css'

type EntrySortKey = 'siCodes' | 'weaverName' | 'date' | 'status' | 'price' | 'customerName' | 'billedCompany' | 'billNo'

function entryDateSortValue(value: string): string {
  const ddMmYyyy = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value)
  if (ddMmYyyy) return `${ddMmYyyy[3]}${ddMmYyyy[2]}${ddMmYyyy[1]}`
  return value.replace(/-/g, '')
}

async function imageData(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob()
  if (blob.size > 500000 || !['image/png', 'image/jpeg', 'image/webp'].includes(blob.type)) throw new Error('Images must be PNG, JPEG or WebP and under 500 KB.')
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Unable to read image.'))
    reader.readAsDataURL(blob)
  })
}

/** Weaver saree entries, including optional images. */
export function WeaversSareesPage() {
  const [weavers, setWeavers] = useState<Weaver[]>([])
  const [weaversLoading, setWeaversLoading] = useState(true)
  const [weaversError, setWeaversError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [weaverId, setWeaverId] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [date, setDate] = useState(todayDdMmYyyy())
  const [lines, setLines] = useState<SareeLine[]>(() => [emptyLine()])
  const [siCodeStart, setSiCodeStart] = useState<number | null>(null)
  const [errors, setErrors] = useState<{ weaverId?: string; date?: string }>({})
  const [notice, setNotice] = useState<{ tone: 'success' | 'info' | 'error'; text: string } | null>(null)
  const [confirm, setConfirm] = useState<null | 'save' | 'clear' | 'close' | { type: 'remove-line'; id: string; label: string } | { type: 'remove-entry'; id: string; label: string }>(null)
  const [saving, setSaving] = useState(false)
  const [removingId, setRemovingId] = useState<string | null>(null)

  const [entries, setEntries] = useState<SavedEntry[]>([])
  const [viewEntry, setViewEntry] = useState<Awaited<ReturnType<typeof sareeEntriesApi.get>> | null>(null)
  const [lookupDate, setLookupDate] = useState('')
  const [statusFilter, setStatusFilter] = useState<'' | 'AVAILABLE' | 'SOLD'>('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1); const [pageSize, setPageSize] = useState(10); const [sortKey, setSortKey] = useState<EntrySortKey>('siCodes'); const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc')

  useLayoutEffect(() => {
    const controller = new AbortController()
    const cached = sareeEntriesApi.peekList()
    if (cached) setEntries(cached)
    sareeEntriesApi.list(controller.signal).then((fresh) => {
      if (!controller.signal.aborted) setEntries(fresh)
    }).catch((error: unknown) => {
      if (!controller.signal.aborted && !cached) setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to load entries.' })
    })
    return () => controller.abort()
  }, [])

  useLayoutEffect(() => {
    const controller = new AbortController()
    const cached = weaversApi.peekList({ status: 'active', pageSize: 100 })
    if (cached) {
      setWeavers(cached.items)
      setWeaversLoading(false)
    } else {
      setWeaversLoading(true)
    }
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

  const selectedWeaver = weavers.find((weaver) => weaver.id === weaverId)
  const basePrice = Number(selectedWeaver?.details?.basePrice ?? 0) || 0
  const moneyInput = (value: string) => value.replace(/[^\d.]/g, '').replace(/(\..*?)\..*/g, '$1')
  const percentInput = (value: string) => value.replace(/[^\d.-]/g, '').replace(/(?!^)-/g, '').replace(/(\..*?)\..*/g, '$1')

  const updateLine = (id: string, patch: Partial<SareeLine>) => {
    setLines((current) => current.map((line) => (line.id === id ? { ...line, ...patch } : line)))
  }

  const withSiCodes = (rows: SareeLine[], start: number | null): SareeLine[] =>
    rows.map((line, index) => ({
      ...line,
      siCode: start == null ? '' : formatSiCode(start + index),
      refCode: '1',
    }))

  const addLineAfter = (index: number) => {
    setLines((current) => {
      const next = [...current]
      const nextLine = emptyLine()
      if (basePrice > 0) {
        nextLine.price = basePrice.toFixed(2)
        nextLine.marginPercent = '0.00'
      }
      next.splice(index + 1, 0, nextLine)
      return withSiCodes(next, siCodeStart)
    })
  }

  const selectWeaver = (nextId: string) => {
    setWeaverId(nextId)
    const nextBasePrice = Number(weavers.find((weaver) => weaver.id === nextId)?.details?.basePrice ?? 0) || 0
    setLines((current) => current.map((line) => ({
      ...line,
      price: nextBasePrice > 0 ? nextBasePrice.toFixed(2) : '',
      marginPercent: nextBasePrice > 0 ? '0.00' : '',
    })))
    if (errors.weaverId) setErrors((current) => ({ ...current, weaverId: undefined }))
  }

  const updatePrice = (id: string, rawValue: string) => {
    const price = moneyInput(rawValue)
    const numericPrice = Number(price)
    const margin = basePrice > 0 && Number.isFinite(numericPrice) && price !== '' ? ((numericPrice - basePrice) / basePrice) * 100 : 0
    updateLine(id, { price, marginPercent: price === '' || basePrice <= 0 ? '' : margin.toFixed(2) })
  }

  const updateMargin = (id: string, rawValue: string) => {
    const marginPercent = percentInput(rawValue)
    const numericMargin = Number(marginPercent)
    const price = basePrice > 0 && marginPercent !== '' && Number.isFinite(numericMargin) ? (basePrice * (1 + numericMargin / 100)).toFixed(2) : ''
    updateLine(id, { marginPercent, price })
  }

  const removeLine = (id: string) => {
    setLines((current) => {
      if (current.length <= 1) return current
      const target = current.find((line) => line.id === id)
      if (target?.image) URL.revokeObjectURL(target.image.url)
      return withSiCodes(
        current.filter((line) => line.id !== id),
        siCodeStart,
      )
    })
  }

  const lineHasData = (line: SareeLine) =>
    Boolean(line.description.trim() || line.image || (line.qty !== '1' && line.qty !== ''))
  const isFormDirty = () =>
    Boolean(weaverId || lines.length > 1 || lines.some(lineHasData) || date !== todayDdMmYyyy())
  const requestRemoveLine = (line: SareeLine, index: number) => {
    if (saving || lines.length <= 1) return
    if (lineHasData(line)) {
      setConfirm({
        type: 'remove-line',
        id: line.id,
        label: `Row ${index + 1}${line.description.trim() ? ` · ${line.description.trim()}` : ''}`,
      })
    } else {
      removeLine(line.id)
    }
  }

  const clearForm = () => {
    for (const line of lines) {
      if (line.image) URL.revokeObjectURL(line.image.url)
    }
    setLines([emptyLine()])
    setWeaverId('')
    setDate(todayDdMmYyyy())
    setSiCodeStart(null)
    setErrors({})
    setNotice(null)
  }

  const closeForm = () => {
    clearForm()
    setFormOpen(false)
  }

  const requestClear = () => {
    if (saving) return
    if (isFormDirty()) setConfirm('clear')
    else clearForm()
  }

  const requestClose = () => {
    if (saving) return
    if (isFormDirty()) setConfirm('close')
    else closeForm()
  }

  const openForm = async () => {
    clearForm()
    setFormOpen(true)
    try {
      const { siCode } = await sareeEntriesApi.nextSiCode()
      const start = siCodeNumber(siCode)
      setSiCodeStart(start)
      setLines((current) => withSiCodes(current, start))
    } catch (error) {
      setNotice({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Unable to generate the next SI code.',
      })
    }
  }

  const validateForm = () => {
    const nextErrors: { weaverId?: string; date?: string } = {}
    if (!weaverId) nextErrors.weaverId = 'Weaver Name is required.'
    if (!date) nextErrors.date = 'Date is required.'
    else if (!isValidDdMmYyyy(date)) nextErrors.date = 'Enter the date as dd-mm-yyyy.'
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const requestSave = () => {
    if (saving || !validateForm()) return
    setConfirm('save')
  }

  const handleSave = async () => {
    if (saving || !validateForm()) return

    setSaving(true)
    try {
    const payloadLines = await Promise.all(lines.map(async (line) => ({ ...line, image: line.image ? { name: line.image.name, data: await imageData(line.image.url) } : null })))
    const newEntries = await sareeEntriesApi.create({ weaverId, date: ddMmYyyyToIso(date), lines: payloadLines })
    setEntries((current) => [...newEntries, ...current].sort((a, b) => Number(b.siCodes.split(',')[0]) - Number(a.siCodes.split(',')[0])))
    clearForm()
    setFormOpen(false)
    setNotice({
      tone: 'success',
      text: 'Saree entry saved.',
    })
    } catch (error) { setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to save entry.' }) }
    finally { setSaving(false) }
  }

  const requestRemoveEntry = (entry: SavedEntry) => {
    if (removingId) return
    setConfirm({ type: 'remove-entry', id: entry.id, label: `${entry.siCodes} · ${entry.weaverName}` })
  }

  const removeEntry = async (id: string) => {
    setRemovingId(id)
    setNotice(null)
    try {
      await sareeEntriesApi.remove(id)
      setEntries((current) => current.filter((entry) => entry.id !== id))
      setNotice({ tone: 'success', text: 'Saree entry removed.' })
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to remove entry.' })
    } finally {
      setRemovingId(null)
    }
  }

  const showEntry = async (id: string) => {
    const cached = sareeEntriesApi.peekGet(id)
    if (cached) { setViewEntry(cached); setNotice(null) }
    try { setViewEntry(await sareeEntriesApi.get(id)) }
    catch (error) { if (!cached) setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to load entry.' }) }
  }

  useEffect(() => { setPage(1) }, [search, lookupDate, statusFilter, pageSize, sortKey, sortDirection])
  const activeDate = isValidDdMmYyyy(lookupDate) ? lookupDate : ''
  const visibleEntries = useMemo(() => entries.filter((entry) => (!activeDate || entry.date === activeDate) && (!statusFilter || (entry.status ?? 'AVAILABLE') === statusFilter) && `${entry.siCodes} ${entry.weaverName} ${entry.date} ${entry.billNo ?? ''} ${entry.customerName ?? ''} ${entry.billedCompany ?? ''}`.toLowerCase().includes(search.trim().toLowerCase())), [activeDate, entries, search, statusFilter])
  const sortedEntries = useMemo(() => {
    const direction = sortDirection === 'asc' ? 1 : -1
    const valueFor = (entry: SavedEntry): string | number => {
      switch (sortKey) {
        case 'siCodes': { const firstCode = Number(entry.siCodes.split(',')[0]); return Number.isFinite(firstCode) ? firstCode : 0 }
        case 'weaverName': return entry.weaverName ?? ''
        case 'date': return entryDateSortValue(entry.date)
        case 'status': return entry.status ?? 'AVAILABLE'
        case 'price': { const price = Number(String(entry.price ?? '').replace(/[^\d.-]/g, '')); return Number.isFinite(price) ? price : 0 }
        case 'customerName': return entry.customerName ?? ''
        case 'billedCompany': return entry.billedCompany ?? ''
        case 'billNo': return entry.billNo ?? ''
      }
    }
    return [...visibleEntries].sort((a, b) => {
      const left = valueFor(a)
      const right = valueFor(b)
      if (typeof left === 'number' && typeof right === 'number') return (left - right) * direction
      return String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: 'base' }) * direction
    })
  }, [visibleEntries, sortKey, sortDirection])
  const pageEntries = sortedEntries.slice((page - 1) * pageSize, page * pageSize)
  const changeSort = (key: EntrySortKey) => {
    if (key === sortKey) setSortDirection((value) => (value === 'asc' ? 'desc' : 'asc'))
    else { setSortKey(key); setSortDirection('asc') }
  }
  const ariaSort = (key: EntrySortKey): 'ascending' | 'descending' | 'none' => sortKey === key ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'
  const sortHeader = (key: EntrySortKey, label: string) => (
    <button type="button" className="master-sort" onClick={() => changeSort(key)}>
      {label} <span aria-hidden="true">{sortKey === key ? (sortDirection === 'asc' ? '\u2191' : '\u2193') : '\u2195'}</span>
    </button>
  )

  return (
    <div className="sarees-page master-page records-page">
      {notice ? (
        <Toast tone={notice.tone} onDismiss={() => setNotice(null)}>
          {notice.text}
        </Toast>
      ) : null}

      {formOpen ? <Modal title="Add saree entry" className="records-saree-modal" size="lg" closeDisabled={saving} onClose={requestClose}>
      <form
        className="sarees-card"
        onSubmit={(event) => {
          event.preventDefault()
          requestSave()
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
            options={[
              { value: '', label: weaversLoading ? 'Loading weavers…' : 'Please select' },
              ...weavers.map((weaver) => ({
                value: weaver.id,
                label: `${weaver.name} (${weaver.displayId})`,
              })),
            ]}
              onChange={selectWeaver}
          />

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
            <caption className="sarees-visually-hidden">Saree entry lines</caption>
            <thead>
              <tr>
                <th scope="col" className="sarees-col--sno">
                  #
                </th>
                <th scope="col" className="sarees-col--ref-code">
                  Saree Code
                </th>
                <th scope="col" className="sarees-col--description">
                  Saree Description
                </th>
                <th scope="col" className="sarees-col--qty">
                  Qty
                </th>
                <th scope="col" className="sarees-col--price">
                  Price
                </th>
                <th scope="col" className="sarees-col--margin">
                  Margin %
                </th>
                <th scope="col" className="sarees-col--capture">
                  Capture the image
                </th>
                <th scope="col" className="sarees-col--action">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line, index) => (
                <tr key={line.id}>
                  <td className="sarees-col--sno">{index + 1}</td>
                  <td className="sarees-col--ref-code">
                    <input
                      type="text"
                      className="input input--readonly"
                      aria-label={`Saree Code row ${index + 1}`}
                      value={line.siCode}
                      readOnly
                      tabIndex={-1}
                    />
                  </td>
                  <td>
                    <input
                      className="input"
                      aria-label={`Saree Description row ${index + 1}`}
                      value={line.description}
                      onChange={(event) => updateLine(line.id, { description: event.target.value })}
                    />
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
                  <td className="sarees-col--price">
                    <input
                      type="text"
                      inputMode="decimal"
                      className="input"
                      aria-label={`Price row ${index + 1}`}
                      value={line.price}
                      placeholder={basePrice > 0 ? basePrice.toFixed(2) : 'Price'}
                      onChange={(event) => updatePrice(line.id, event.target.value)}
                    />
                  </td>
                  <td className="sarees-col--margin">
                    <input
                      type="text"
                      inputMode="decimal"
                      className="input"
                      aria-label={`Margin percentage row ${index + 1}`}
                      value={line.marginPercent}
                      placeholder="0"
                      onChange={(event) => updateMargin(line.id, event.target.value)}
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
                        className="sarees-row-btn sarees-row-btn--remove"
                        aria-label={`Remove row ${index + 1}`}
                        disabled={lines.length <= 1}
                        onClick={() => requestRemoveLine(line, index)}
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
        <div className="sarees-add-line">
          <Button type="button" variant="secondary" onClick={() => addLineAfter(lines.length - 1)}>
            <PlusIcon size={16} /> Add saree line
          </Button>
        </div>

        <div className="sarees-form-actions">
          <Button type="submit" className="sarees-btn--save" loading={saving}>
            Save
          </Button>
          <Button type="button" className="sarees-btn--clear" onClick={requestClear}>
            Clear
          </Button>
          <Button type="button" className="sarees-btn--close" onClick={requestClose}>
            Close
          </Button>
        </div>
      </form>
      </Modal> : null}

      <section className="sarees-lookup master-grid-section records-list" aria-label="Saved saree entries">
        <div className="master-list-header sarees-lookup-header">
          <div className="master-list-title-row"><h2 className="master-grid-title">Saree entries</h2><span className="master-count">{visibleEntries.length}</span></div>
          <Button className="master-add-button" onClick={() => { void openForm() }}>Add entry</Button>
        </div>
        <div className="sarees-lookup-filters">
          <label className="search-field"><span className="search-field__icon" aria-hidden="true"><Search size={17} /></span><span className="visually-hidden">Search saree entries by code, weaver, bill, customer or company</span><input className="input" type="search" placeholder="Search code, bill, customer or weaver" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
          <DateField label="Date" value={lookupDate} containerClassName="sarees-field sarees-field--lookup" onChange={setLookupDate} />
          <div className="field sarees-field sarees-field--status">
            <span className="field__label">Status</span>
            <SearchableSelect
              value={statusFilter}
              options={[
                { value: '', label: 'All statuses' },
                { value: 'AVAILABLE', label: 'Available' },
                { value: 'SOLD', label: 'Sold' },
              ]}
              onChange={(next) => setStatusFilter(next as '' | 'AVAILABLE' | 'SOLD')}
              ariaLabel="Status filter"
              searchPlaceholder="Search status…"
            />
          </div>
          <Button type="button" variant="secondary" className="sarees-clear-filter" disabled={!lookupDate && !search.trim() && !statusFilter} onClick={() => { setLookupDate(''); setSearch(''); setStatusFilter('') }}><X size={16} aria-hidden="true" /> Clear filter</Button>
        </div>

        <div className="sarees-table-wrap">
          <table className="sarees-table sarees-table--result">
            <thead>
              <tr>
                <th scope="col" aria-sort={ariaSort('siCodes')}>{sortHeader('siCodes', 'Saree Codes')}</th>
                <th scope="col" aria-sort={ariaSort('weaverName')}>{sortHeader('weaverName', 'Weaver Name')}</th>
                <th scope="col" aria-sort={ariaSort('date')}>{sortHeader('date', 'Date')}</th>
                <th scope="col" aria-sort={ariaSort('status')}>{sortHeader('status', 'Status')}</th>
                <th scope="col" aria-sort={ariaSort('price')}>{sortHeader('price', 'Amount')}</th>
                <th scope="col" aria-sort={ariaSort('customerName')}>{sortHeader('customerName', 'Customer')}</th>
                <th scope="col" aria-sort={ariaSort('billedCompany')}>{sortHeader('billedCompany', 'Billed Company')}</th>
                <th scope="col" aria-sort={ariaSort('billNo')}>{sortHeader('billNo', 'Bill No.')}</th>
                <th scope="col" className="sarees-col--action">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleEntries.length === 0 ? (
                <tr>
                  <td colSpan={9} className="sarees-table__empty">
                    {entries.length === 0 ? 'No entries yet. Choose Add entry to get started.' : 'No entries match the current filters.'}
                  </td>
                </tr>
              ) : (
                pageEntries.map((entry) => (
                  <tr key={entry.id}>
                    <td>{entry.siCodes}</td>
                    <td>{entry.weaverName}</td>
                    <td>{entry.date}</td>
                    <td><span className={`sarees-status sarees-status--${(entry.status ?? 'AVAILABLE').toLowerCase()}`}>{entry.status === 'SOLD' ? 'Sold' : 'Available'}</span></td>
                    <td>{entry.price ? formatCurrency(entry.price) : '—'}</td>
                    <td>{entry.customerName || '—'}</td>
                    <td>{entry.billedCompany || '—'}</td>
                    <td>{entry.billNo || '—'}</td>
                    <td className="sarees-col--action">
                      <button type="button" className="master-action" aria-label="View entry" title="View entry" onClick={() => showEntry(entry.id)}><Eye size={16} aria-hidden="true" /></button>{' '}
                      <button type="button" className="master-action master-action--delete" aria-label="Remove entry" title="Remove entry" disabled={removingId === entry.id} onClick={() => requestRemoveEntry(entry)}>
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TableViewFooter page={page} pageSize={pageSize} total={sortedEntries.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1) }} itemLabel="saree entries" />
      </section>
      {viewEntry ? <Modal title="Saree entry" size="lg" className="sarees-detail-modal" onClose={() => setViewEntry(null)}>
        <p>{viewEntry.weaverName} · {viewEntry.date}</p>
        <div className="sarees-table-wrap sarees-table-wrap--detail"><table className="sarees-table sarees-table--detail sarees-table--lines"><thead><tr><th>Saree Code</th><th>Ref. Code</th><th className="sarees-col--description">Saree Description</th><th>Qty</th><th>Image</th></tr></thead>
          <tbody>{viewEntry.lines.map((line) => <tr key={line.id}><td>{line.siCode}</td><td>{line.refCode}</td><td>{line.description}</td><td>{line.qty}</td><td>{line.image ? <a href={line.image.data} download={line.image.name}><img src={line.image.data} alt={line.image.name} style={{ maxWidth: 80, maxHeight: 80 }} /></a> : 'No image'}</td></tr>)}</tbody>
        </table></div>
        <h3 className="sarees-detail-heading">Current inventory and billing details</h3>
        <div className="sarees-table-wrap sarees-table-wrap--detail"><table className="sarees-table sarees-table--detail sarees-table--inventory sarees-table--result"><thead><tr><th>Saree Code</th><th>Date</th><th>Weaver</th><th className="sarees-col--description">Description</th><th>Qty</th><th>Status</th><th>Price</th><th>Customer</th><th>Billed Company</th><th>Bill No.</th></tr></thead><tbody>{viewEntry.inventory.map((item) => <tr key={item.sareeCode}><td>{item.sareeCode}</td><td>{item.date.split('-').reverse().join('-')}</td><td>{item.weaverName}</td><td>{item.description || '—'}</td><td>{item.qty}</td><td><span className={`sarees-status sarees-status--${item.status.toLowerCase()}`}>{item.status === 'SOLD' ? 'Sold' : 'Available'}</span></td><td>{item.price ? formatCurrency(item.price) : '—'}</td><td>{item.customerName || '—'}</td><td>{item.billedCompany || '—'}</td><td>{item.billNo || '—'}</td></tr>)}</tbody></table></div>
        <h3 className="sarees-detail-heading">Sale and return activity</h3>
        {viewEntry.activityLog.length ? <div className="sarees-table-wrap sarees-table-wrap--detail"><table className="sarees-table sarees-table--detail sarees-table--activity"><thead><tr><th>Time</th><th>Activity</th><th>Saree Code</th><th>Bill No.</th><th>Customer</th><th>Company</th><th>Price</th><th>Return reason</th></tr></thead><tbody>{viewEntry.activityLog.map((item, index) => <tr key={`${item.event}-${item.time}-${index}`}><td>{new Date(item.time).toLocaleString('en-IN')}</td><td><span className={`sarees-status sarees-status--${item.event.toLowerCase()}`}>{item.event === 'SOLD' ? 'Sold' : 'Returned'}</span></td><td>{item.sareeCode}</td><td>{item.invoiceNo}</td><td>{item.customerName}</td><td>{item.company}</td><td>{item.price ? formatCurrency(item.price) : '—'}</td><td>{item.reason || '—'}</td></tr>)}</tbody></table></div> : <p className="sarees-detail-empty">This saree has not yet been sold or returned.</p>}
      </Modal> : null}
      {confirm ? <ConfirmDialog title={confirm === 'save' ? 'Save saree entry?' : confirm === 'clear' ? 'Clear saree entry form?' : confirm === 'close' ? 'Close without saving?' : confirm.type === 'remove-entry' ? 'Remove saree entry?' : 'Remove saree line?'} tone={confirm === 'save' ? 'primary' : 'danger'} confirmLabel={confirm === 'save' ? 'Save entry' : confirm === 'clear' ? 'Clear form' : confirm === 'close' ? 'Close without saving' : confirm.type === 'remove-entry' ? 'Remove entry' : 'Remove line'} description={confirm === 'save' ? <div className="stack"><p>Save <strong>{lines.length} saree line{lines.length === 1 ? '' : 's'}</strong> for <strong>{weavers.find((weaver) => weaver.id === weaverId)?.name ?? 'the selected weaver'}</strong> dated <strong>{date}</strong>?</p><p>The entry will be saved with its generated Saree Codes and become available for billing.</p></div> : confirm === 'clear' ? <p>Weaver, date, all saree lines and captured images will be reset. Unsaved entry data will be lost.</p> : confirm === 'close' ? <p>This saree entry has unsaved changes and captured images. Closing now will discard them.</p> : confirm.type === 'remove-entry' ? <p><strong>{confirm.label}</strong> will be permanently removed. This cannot be undone.</p> : <p><strong>{confirm.label}</strong> will be removed and remaining rows will be renumbered with fresh SI Codes.</p>} onClose={() => { if (!saving) setConfirm(null) }} onConfirm={() => { const action = confirm; setConfirm(null); if (action === 'save') void handleSave(); else if (action === 'clear') clearForm(); else if (action === 'close') closeForm(); else if (action.type === 'remove-line') removeLine(action.id); else void removeEntry(action.id) }} /> : null}
    </div>
  )
}
