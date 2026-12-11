import { useEffect, useState } from 'react'
import { Alert, ErrorState, LoadingState } from '../../components/ui/States'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { ApiError, weaversApi } from '../../lib/api'
import type { Weaver } from '../../lib/types'
import {
  WEAVER_CONFIG,
  WEAVER_PENDING_NOTE,
  createEmptyValues,
  emptyAdvance,
} from './master-config'
import type { AdvanceRow, MasterRow } from './master-types'
import { MasterForm } from './MasterForm'
import { MasterGrid } from './MasterGrid'
import './masters.css'

function toRow(weaver: Weaver): MasterRow {
  return {
    id: weaver.id,
    displayId: weaver.displayId,
    values: { ...createEmptyValues(WEAVER_CONFIG.fields), name: weaver.name },
  }
}

/**
 * Weaver Master. The screenshot's Name + Add + Archive stay wired to the live
 * weaver API (W00 ids, soft archive). The extra image fields are preview-only
 * until the owner confirms the weaver schema.
 */
export function WeaverMasterPage() {
  const [rows, setRows] = useState<MasterRow[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [values, setValues] = useState<Record<string, string>>(() =>
    createEmptyValues(WEAVER_CONFIG.fields),
  )
  const [editingId, setEditingId] = useState<string | null>(null)
  const [advances, setAdvances] = useState<AdvanceRow[]>(() => [emptyAdvance()])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(
    null,
  )
  const [deleteTarget, setDeleteTarget] = useState<MasterRow | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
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
    setValues((current) => ({ ...current, [key]: value }))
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
    for (const field of WEAVER_CONFIG.fields) {
      if (!field.required) continue
      // Only the name is persisted for weavers today. The other required fields
      // are preview-only and load empty on edit, so they must not block a rename.
      if (editingId && field.key !== 'name') continue
      if (!(values[field.key] ?? '').trim()) nextErrors[field.key] = `${field.label} is required.`
    }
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
        const updated = await weaversApi.update(editingId, { name })
        setRows((current) =>
          current.map((row) =>
            row.id === editingId
              ? { ...row, displayId: updated.displayId, values: { ...values, name: updated.name } }
              : row,
          ),
        )
        setNotice({
          tone: 'success',
          text: `Weaver ${updated.displayId} saved. Name persisted; Short Code, State, State Code, Mobile, Address, Opening Balance and advances are preview-only.`,
        })
      } else {
        const created = await weaversApi.create({ name })
        setRows((current) => [
          ...current,
          {
            id: created.id,
            displayId: created.displayId,
            values: { ...values, name: created.name },
          },
        ])
        setNotice({
          tone: 'success',
          text: `Weaver ${created.displayId} added. Name persisted; the extra fields are preview-only.`,
        })
      }
      resetForm()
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
    setAdvances([emptyAdvance()])
    setErrors({})
    setNotice(null)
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

  return (
    <div className="master-page">
      <h1 className="master-title">{WEAVER_CONFIG.title}</h1>

      <Alert tone="info" title="Partly live">
        {WEAVER_PENDING_NOTE}
      </Alert>

      {notice ? (
        <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>
          {notice.text}
        </Alert>
      ) : null}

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
          setNotice({ tone: 'info', text: 'Form closed.' })
        }}
        saveLabel={editingId ? 'Update' : 'Save'}
      />

      <section className="master-grid-section" aria-label="Weaver Master list">
        <div className="master-grid-head">
          <h2 className="master-grid-title">Weaver Master list</h2>
          <span className="master-grid-count">
            {rows.length} active {rows.length === 1 ? 'weaver' : 'weavers'}
          </span>
        </div>

        {loading ? (
          <LoadingState label="Loading weavers…" />
        ) : loadError ? (
          <ErrorState title="Weavers could not be loaded" message={loadError} onRetry={reload} />
        ) : rows.length === 0 ? (
          <p className="master-grid-empty">
            No weavers yet. Fill the form and choose Save — the name is stored in the database.
          </p>
        ) : (
          <MasterGrid
            columns={WEAVER_CONFIG.columns}
            rows={rows}
            onEdit={handleEdit}
            onDelete={setDeleteTarget}
            busy={saving}
            ariaLabel="Active weavers"
          />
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
