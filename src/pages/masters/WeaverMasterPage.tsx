import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { TableViewFooter } from '../../components/TableViewFooter'
import { Alert, ErrorState, LoadingState } from '../../components/ui/States'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Modal } from '../../components/ui/Modal'
import { ApiError, weaversApi } from '../../lib/api'
import type { Weaver } from '../../lib/types'
import {
  WEAVER_CONFIG,
  createEmptyValues,
  emptyAdvance,
} from './master-config'
import type { AdvanceRow, MasterRow } from './master-types'
import { MasterForm } from './MasterForm'
import { MasterGrid } from './MasterGrid'
import { MasterEmpty, MasterListHeader } from './MasterPageChrome'
import { INDIAN_STATE_CODES } from '../../lib/indian-states'
import './masters.css'

function toRow(weaver: Weaver): MasterRow {
  return {
    id: weaver.id,
    displayId: weaver.displayId,
    values: { ...createEmptyValues(WEAVER_CONFIG.fields), ...weaver.details, name: weaver.name },
    advances: weaver.advances,
  }
}

/** Weaver records use server-generated IDs and support soft archiving. */
export function WeaverMasterPage() {
  const [rows, setRows] = useState<MasterRow[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1); const [pageSize, setPageSize] = useState(10); const [sortKey, setSortKey] = useState(WEAVER_CONFIG.columns[0]?.key ?? ''); const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')

  const [values, setValues] = useState<Record<string, string>>(() =>
    createEmptyValues(WEAVER_CONFIG.fields),
  )
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [advances, setAdvances] = useState<AdvanceRow[]>(() => [emptyAdvance()])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(
    null,
  )
  const [deleteTarget, setDeleteTarget] = useState<MasterRow | null>(null)

  useLayoutEffect(() => {
    const controller = new AbortController()
    const cached = weaversApi.peekList({ status: 'active', pageSize: 100 })
    if (cached) {
      setRows(cached.items.map(toRow))
      setLoading(false)
    } else {
      setLoading(true)
    }
    setLoadError(null)

    weaversApi
      .list({ status: 'active', pageSize: 100 }, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return
        setRows(result.items.map(toRow))
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        if (error instanceof DOMException && error.name === 'AbortError') return
        setLoadError(
          error instanceof ApiError
            ? error.message
            : 'The weaver list could not be loaded. Please try again.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [reloadKey])

  const reload = () => setReloadKey((key) => key + 1)

  const resetForm = () => {
    setValues(createEmptyValues(WEAVER_CONFIG.fields))
    setEditingId(null)
    setAdvances([emptyAdvance()])
    setErrors({})
  }

  const setValue = (key: string, value: string) => {
    setValues((current) => ({
      ...current,
      [key]: value,
      ...(key === 'state' ? { stateCode: INDIAN_STATE_CODES[value] ?? '' } : {}),
    }))
    if (errors[key] || (key === 'state' && errors.stateCode)) {
      setErrors((current) => {
        const next = { ...current }
        delete next[key]
        if (key === 'state') delete next.stateCode
        return next
      })
    }
  }

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {}
    for (const field of WEAVER_CONFIG.fields) {
      if (!field.required) continue
      // Existing records may predate the additional fields; allow renaming them.
      if (editingId && field.key !== 'name') continue
      if (!(values[field.key] ?? '').trim()) nextErrors[field.key] = `${field.label} is required.`
    }
    const mobile = (values.mobile ?? '').trim()
    if (mobile && !/^(?:\d{10}|\+[1-9]\d{5,14})$/.test(mobile)) nextErrors.mobile = 'Enter a valid international mobile number with country code.'
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async () => {
    if (saving || !validate()) return
    const name = values.name.trim()
    setSaving(true)
    setNotice(null)
    try {
      if (editingId) {
        const updated = await weaversApi.update(editingId, { name, details: values, advances })
        setRows((current) =>
          current.map((row) =>
            row.id === editingId
              ? toRow(updated)
              : row,
          ),
        )
        setNotice({
          tone: 'success',
          text: `Weaver ${updated.displayId} saved.`,
        })
      } else {
        const created = await weaversApi.create({ name, details: values, advances })
        setRows((current) => [
          ...current,
          toRow(created),
        ])
        setNotice({
          tone: 'success',
          text: `Weaver ${created.displayId} added.`,
        })
      }
      resetForm()
      setFormOpen(false)
    } catch (error) {
      setNotice({
        tone: 'error',
        text:
          error instanceof ApiError
            ? error.message
            : 'The weaver could not be saved. Please try again.',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (row: MasterRow) => {
    setValues({ ...createEmptyValues(WEAVER_CONFIG.fields), ...row.values })
    setEditingId(row.id)
    setAdvances(row.advances?.length ? row.advances : [emptyAdvance()])
    setErrors({})
    setNotice(null)
    setFormOpen(true)
  }

  const handleArchive = async () => {
    if (!deleteTarget || saving) return
    setSaving(true)
    setNotice(null)
    try {
      const archived = await weaversApi.archive(deleteTarget.id)
      setRows((current) => current.filter((row) => row.id !== deleteTarget.id))
      if (editingId === deleteTarget.id) resetForm()
      setNotice({
        tone: 'success',
        text: `Weaver ${archived.displayId} archived. Linked inventory keeps its reference.`,
      })
      setDeleteTarget(null)
    } catch (error) {
      setDeleteTarget(null)
      setNotice({
        tone: 'error',
        text:
          error instanceof ApiError
            ? error.message
            : 'The weaver could not be archived. Please try again.',
      })
    } finally {
      setSaving(false)
    }
  }

  const openAdd = () => { resetForm(); setNotice(null); setFormOpen(true) }
  useEffect(() => { setPage(1) }, [search, pageSize])
  const visibleRows = useMemo(() => rows.filter((row) => [row.displayId ?? '', ...Object.values(row.values)].some((value) => value.toLowerCase().includes(search.trim().toLowerCase()))), [rows, search])
  const sortedRows = useMemo(() => { const column = WEAVER_CONFIG.columns.find((item) => item.key === sortKey); return column ? [...visibleRows].sort((a, b) => column.value(a).localeCompare(column.value(b), undefined, { numeric: true, sensitivity: 'base' }) * (sortDirection === 'asc' ? 1 : -1)) : visibleRows }, [visibleRows, sortKey, sortDirection])
  const pageRows = sortedRows.slice((page - 1) * pageSize, page * pageSize)
  const changeSort = (key: string) => { if (key === sortKey) setSortDirection((value) => value === 'asc' ? 'desc' : 'asc'); else { setSortKey(key); setSortDirection('asc') } }

  return (
    <div className="master-page">
      {notice ? (
        <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>
          {notice.text}
        </Alert>
      ) : null}

      {formOpen ? <Modal title={editingId ? 'Update weaver' : 'Add weaver'} className="master-modal" size="lg" closeDisabled={saving} onClose={() => { if (!saving) { resetForm(); setFormOpen(false) } }}>
      {notice?.tone === 'error' ? <Alert tone="error">{notice.text}</Alert> : null}
      <MasterForm
        fields={WEAVER_CONFIG.fields}
        values={values}
        errors={errors}
        onValueChange={setValue}
        hasAdvances={WEAVER_CONFIG.hasAdvances}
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
        saveLabel={editingId ? 'Update' : 'Save'}
      />
      </Modal> : null}

      <section className="master-grid-section" aria-label="Weaver Master list">
        <MasterListHeader title="Weaver Master" count={rows.length} noun="weaver" search={search} onSearch={setSearch} onAdd={openAdd} />

        {loading ? (
          <LoadingState label="Loading weavers…" />
        ) : loadError && rows.length === 0 ? (
          <ErrorState title="Weavers could not be loaded" message={loadError} onRetry={reload} />
        ) : visibleRows.length === 0 ? (
          <MasterEmpty noun="weaver" searching={!!search.trim()} onAdd={openAdd} />
        ) : (
          <><MasterGrid
            columns={WEAVER_CONFIG.columns}
            rows={pageRows}
            onEdit={handleEdit}
            onDelete={setDeleteTarget}
            busy={saving}
            ariaLabel="Active weavers"
            startIndex={(page - 1) * pageSize}
            sortKey={sortKey}
            sortDirection={sortDirection}
            onSort={changeSort}
          />
          <TableViewFooter page={page} pageSize={pageSize} total={sortedRows.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1) }} itemLabel="weavers" />
          </>
        )}
      </section>

      {deleteTarget ? (
        <ConfirmDialog
          title="Archive weaver?"
          description={
            <p>
              <strong>
                {deleteTarget.displayId} — {deleteTarget.values.name}
              </strong>{' '}
              will be archived in the database. Existing inventory records keep their reference.
            </p>
          }
          confirmLabel="Archive weaver"
          loadingLabel="Archiving…"
          loading={saving}
          onConfirm={handleArchive}
          onClose={() => {
            if (!saving) setDeleteTarget(null)
          }}
        />
      ) : null}
    </div>
  )
}
