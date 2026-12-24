import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { TableViewFooter } from '../../components/TableViewFooter'
import { Alert, ErrorState, LoadingState } from '../../components/ui/States'
import { ApiError, businessRecordsApi, mastersApi, type BusinessCompany, type BusinessRecord } from '../../lib/api'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Modal } from '../../components/ui/Modal'
import {
  createEmptyValues,
  emptyAdvance,
} from './master-config'
import { INDIAN_STATE_CODES } from '../../lib/indian-states'
import type { AdvanceRow, MasterPageConfig, MasterRow } from './master-types'
import { MasterForm } from './MasterForm'
import { MasterGrid } from './MasterGrid'
import { MasterEmpty, MasterListHeader } from './MasterPageChrome'
import './masters.css'

export interface LocalMasterPageProps {
  config: MasterPageConfig
  /** Extra note shown under the standard preview notice. */
  note?: string
}

/**
 * UI-only Master screen: fully interactive form + grid backed by local React
 * state. It makes NO API calls and renders fine when the backend is down.
 */
export function LocalMasterPage({ config }: LocalMasterPageProps) {
  const [rows, setRows] = useState<MasterRow[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [sortKey, setSortKey] = useState(() => config.columns[0]?.key ?? '')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')
  const kind = config.noun.replaceAll(' ', '-')

  useLayoutEffect(() => {
    const controller = new AbortController()
    const companies: BusinessCompany[] = ['sp-arul-baalaji-silks', 'sri-laxmi-traders']
    const recordKind = config.ledger === 'customer' ? 'sales-entry' : config.ledger === 'supplier' ? 'raw-material-purchase' : 'third-party-purchase'
    const buildRows = (masterRows: MasterRow[], records: BusinessRecord[]): MasterRow[] =>
      masterRows.map((row) => {
        const opening = Number(row.values.openingBalance || 0); const advances = (row.advances ?? []).reduce((sum, item) => sum + Number(item.amount || 0), 0)
        const activity = records.filter((record) => { const v = record.values; return v.returned !== 'true' && (config.ledger === 'customer' ? v.customerName : config.ledger === 'supplier' ? v.supplierName : v.partyName) === row.values.name }).reduce((sum, record) => { const v = record.values; const base = Number(v.price || v.rate || 0) * Number(v.qty || 0) * (1 - Number(v.discountPercent || 0) / 100); const hasSavedSplit = v.cgstAmount !== undefined || v.sgstAmount !== undefined || v.igstAmount !== undefined; const tax = hasSavedSplit ? Number(v.cgstAmount || 0) + Number(v.sgstAmount || 0) + Number(v.igstAmount || 0) : base * Number(v.taxPercent || 0) / 100; return sum + base + tax }, 0)
        return { ...row, values: { ...row.values, currentBalance: (opening + activity - advances).toFixed(2) } }
      })

    setError(null)
    const cachedMasters = mastersApi.peekList(kind)
    if (!config.ledger && cachedMasters) {
      setRows(cachedMasters)
      setLoading(false)
    } else if (config.ledger) {
      const cachedRecords = companies.map((company) => businessRecordsApi.peekList(company, recordKind))
      if (cachedMasters && cachedRecords.every((records) => records !== undefined)) {
        setRows(buildRows(cachedMasters, cachedRecords.flatMap((records) => records ?? [])))
        setLoading(false)
      } else {
        setLoading(true)
      }
    } else {
      setLoading(true)
    }

    mastersApi.list(kind, controller.signal).then(async (masterRows) => {
      if (!config.ledger) { setRows(masterRows); return }
      const result = await Promise.all(companies.map((company) => businessRecordsApi.list(company, recordKind, {}, controller.signal).catch(() => [] as BusinessRecord[])))
      if (controller.signal.aborted) return
      setRows(buildRows(masterRows, result.flat()))
    }).catch((err: unknown) => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Unable to load records.')
    }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [kind, reloadKey])
  const [values, setValues] = useState<Record<string, string>>(() =>
    createEmptyValues(config.fields),
  )
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [advances, setAdvances] = useState<AdvanceRow[]>(() => [emptyAdvance()])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<{ tone: 'success' | 'info'; text: string } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<MasterRow | null>(null)

  const resetForm = () => {
    setValues(createEmptyValues(config.fields))
    setEditingId(null)
    setAdvances([emptyAdvance()])
    setErrors({})
  }

  const setValue = (key: string, value: string) => {
    setValues((current) => ({
      ...current,
      [key]: value,
      ...(key === 'state' && 'stateCode' in current ? { stateCode: INDIAN_STATE_CODES[value] ?? '' } : {}),
    }))
    if (errors[key]) {
      setErrors((current) => {
        const next = { ...current }
        delete next[key]
        return next
      })
    }
  }

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {}
    for (const field of config.fields) {
      if (!field.required) continue
      const raw = (values[field.key] ?? '').trim()
      if (!raw) {
        nextErrors[field.key] = `${field.label} is required.`
      }
    }
    const mobile = (values.mobile ?? '').trim()
    if (mobile && !/^(?:\d{10}|\+[1-9]\d{5,14})$/.test(mobile)) nextErrors.mobile = 'Enter a valid international mobile number with country code.'
    if (kind === 'financial-year' && values.startDate && values.endDate && values.startDate > values.endDate) {
      nextErrors.endDate = 'End date must be on or after the start date.'
    }
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async () => {
    if (saving || !validate()) return
    const trimmed = { ...values }
    if ('openingBalance' in trimmed) trimmed.openingBalance = (trimmed.openingBalance ?? '0.00').trim() || '0.00'

    setSaving(true)
    setError(null)
    try {
    const saved = await mastersApi.save(kind, editingId, trimmed, config.hasAdvances ? advances : [])
    if (kind === 'financial-year') window.dispatchEvent(new Event('financial-year-changed'))
    setRows((current) => enforceSingleActive(config, editingId ? current.map((row) => row.id === editingId ? saved : row) : [...current, saved], saved))
    setNotice({
      tone: 'success',
      text: editingId
        ? `${config.title} entry updated.`
        : `${config.title} entry added.`,
    })
    resetForm()
    setFormOpen(false)
    } catch (err) {
      if (err instanceof ApiError && err.details?.length) {
        const fieldErrors: Record<string, string> = {}
        const otherErrors: string[] = []
        for (const detail of err.details) {
          const field = detail.field?.replace(/^body\./, '').replace(/^values\./, '')
          if (field && config.fields.some((item) => item.key === field)) fieldErrors[field] = detail.message
          else otherErrors.push(detail.message)
        }
        setErrors(fieldErrors)
        setError(otherErrors.length ? otherErrors.join(' ') : Object.keys(fieldErrors).length ? 'Please check the fields marked below.' : err.message)
      } else {
        setError(err instanceof Error ? err.message : 'Unable to save record.')
      }
    } finally { setSaving(false) }
  }

  const handleEdit = (row: MasterRow) => {
    setValues({ ...createEmptyValues(config.fields), ...row.values })
    setEditingId(row.id)
    setAdvances(row.advances?.length ? row.advances : [emptyAdvance()])
    setErrors({})
    setNotice(null)
    setFormOpen(true)
  }

  const handleDelete = async () => {
    if (!deleteTarget || saving) return
    setSaving(true)
    try {
    await mastersApi.remove(kind, deleteTarget.id)
    if (kind === 'financial-year') window.dispatchEvent(new Event('financial-year-changed'))
    setRows((current) => current.filter((row) => row.id !== deleteTarget.id))
    if (editingId === deleteTarget.id) resetForm()
    setNotice({ tone: 'success', text: `${config.title} entry removed.` })
    setDeleteTarget(null)
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to remove record.'); setDeleteTarget(null) }
    finally { setSaving(false) }
  }

  const openAdd = () => { resetForm(); setError(null); setFormOpen(true) }
  useEffect(() => { setPage(1) }, [search, pageSize, config.title])
  const visibleRows = useMemo(() => rows.filter((row) => Object.values(row.values).some((value) => value.toLowerCase().includes(search.trim().toLowerCase()))), [rows, search])
  const sortedRows = useMemo(() => { const column = config.columns.find((item) => item.key === sortKey); if (!column) return visibleRows; return [...visibleRows].sort((a, b) => column.value(a).localeCompare(column.value(b), undefined, { numeric: true, sensitivity: 'base' }) * (sortDirection === 'asc' ? 1 : -1)) }, [visibleRows, config.columns, sortKey, sortDirection])
  const pageRows = sortedRows.slice((page - 1) * pageSize, page * pageSize)
  const changeSort = (key: string) => { if (key === sortKey) setSortDirection((value) => value === 'asc' ? 'desc' : 'asc'); else { setSortKey(key); setSortDirection('asc') } }

  return (
    <div className="master-page">
      {notice ? (
        <Alert tone="success" onDismiss={() => setNotice(null)}>
          {notice.text}
        </Alert>
      ) : null}

      {formOpen ? <Modal title={`${editingId ? 'Update' : 'Add'} ${config.noun}`} className="master-modal" size="lg" closeDisabled={saving} onClose={() => { resetForm(); setFormOpen(false) }}>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <MasterForm
        fields={config.fields}
        values={values}
        errors={errors}
        onValueChange={setValue}
        hasAdvances={config.hasAdvances}
        advances={advances}
        onAdvanceAdd={() => setAdvances((current) => [...current, emptyAdvance()])}
        onAdvanceRemove={(id) =>
          setAdvances((current) =>
            current.length <= 1 ? current : current.filter((advance) => advance.id !== id),
          )
        }
        onAdvanceChange={(id, key, value) =>
          setAdvances((current) =>
            current.map((advance) => (advance.id === id ? { ...advance, [key]: value } : advance)),
          )
        }
        editing={editingId !== null}
        saving={saving}
        onSubmit={handleSubmit}
        onClear={resetForm}
        onClose={() => {
          resetForm()
          setFormOpen(false)
        }}
      />
      </Modal> : null}

      <section className="master-grid-section" aria-label={`${config.title} list`}>
        <MasterListHeader title={config.title} count={rows.length} noun={config.noun} search={search} onSearch={setSearch} onAdd={openAdd} />
        {loading ? <LoadingState label="Loading records…" /> : error && !formOpen && rows.length === 0 ? <ErrorState message={error} onRetry={() => setReloadKey((key) => key + 1)} /> : visibleRows.length === 0 ? (
          <MasterEmpty noun={config.noun} searching={!!search.trim()} onAdd={openAdd} />
        ) : (
          <><MasterGrid
            columns={config.columns}
            rows={pageRows}
            onEdit={handleEdit}
            onDelete={setDeleteTarget}
            ariaLabel={`${config.title} entries`}
            startIndex={(page - 1) * pageSize}
            sortKey={sortKey}
            sortDirection={sortDirection}
            onSort={changeSort}
          />
          <TableViewFooter page={page} pageSize={pageSize} total={sortedRows.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1) }} itemLabel={config.noun} />
          </>
        )}
      </section>

      {deleteTarget ? (
        <ConfirmDialog
          title={`Remove ${config.noun}?`}
          description={
            <p>
              <strong>{deleteTarget.values.name ?? deleteTarget.values.label ?? 'This entry'}</strong>{' '}
              will be removed from the database.
            </p>
          }
          confirmLabel="Remove"
          loadingLabel="Removing…"
          loading={saving}
          onConfirm={handleDelete}
          onClose={() => { if (!saving) setDeleteTarget(null) }}
        />
      ) : null}
    </div>
  )
}

/** Financial Year rule: at most one active year at a time. */
function enforceSingleActive(
  config: MasterPageConfig,
  rows: MasterRow[],
  saved: MasterRow,
): MasterRow[] {
  const hasActiveField = config.fields.some((field) => field.key === 'isActive')
  if (!hasActiveField || saved.values.isActive !== 'true') return rows
  return rows.map((row) =>
    row.id === saved.id ? row : { ...row, values: { ...row.values, isActive: 'false' } },
  )
}
