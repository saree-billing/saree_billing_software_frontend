import { useState } from 'react'
import { Alert } from '../../components/ui/States'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import {
  MASTERS_PREVIEW_NOTE,
  createEmptyValues,
  emptyAdvance,
  newId,
} from './master-config'
import type { AdvanceRow, MasterPageConfig, MasterRow } from './master-types'
import { MasterForm } from './MasterForm'
import { MasterGrid } from './MasterGrid'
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
export function LocalMasterPage({ config, note }: LocalMasterPageProps) {
  const [rows, setRows] = useState<MasterRow[]>([])
  const [values, setValues] = useState<Record<string, string>>(() =>
    createEmptyValues(config.fields),
  )
  const [editingId, setEditingId] = useState<string | null>(null)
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
    for (const field of config.fields) {
      if (!field.required) continue
      const raw = (values[field.key] ?? '').trim()
      if (!raw) {
        nextErrors[field.key] = `${field.label} is required.`
      }
    }
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = () => {
    if (!validate()) return
    const trimmed = { ...values }
    trimmed.openingBalance = (trimmed.openingBalance ?? '0.00').trim() || '0.00'

    let saved: MasterRow
    if (editingId) {
      saved = { id: editingId, values: trimmed }
      setRows((current) => {
        const updated = current.map((row) => (row.id === editingId ? saved : row))
        return enforceSingleActive(config, updated, saved)
      })
    } else {
      saved = { id: newId(), values: trimmed }
      setRows((current) => enforceSingleActive(config, [...current, saved], saved))
    }

    setNotice({
      tone: 'success',
      text: editingId
        ? `${config.title} entry updated (preview only).`
        : `${config.title} entry added (preview only).`,
    })
    resetForm()
  }

  const handleEdit = (row: MasterRow) => {
    setValues({ ...createEmptyValues(config.fields), ...row.values })
    setEditingId(row.id)
    setAdvances([emptyAdvance()])
    setErrors({})
    setNotice(null)
  }

  const handleDelete = () => {
    if (!deleteTarget) return
    setRows((current) => current.filter((row) => row.id !== deleteTarget.id))
    if (editingId === deleteTarget.id) resetForm()
    setNotice({ tone: 'success', text: `${config.title} entry removed (preview only).` })
    setDeleteTarget(null)
  }

  return (
    <div className="master-page">
      <h1 className="master-title">{config.title}</h1>

      <Alert tone="info" title="Preview only">
        {MASTERS_PREVIEW_NOTE}
        {note ? ` ${note}` : ''}
      </Alert>

      {notice ? (
        <Alert tone="success" onDismiss={() => setNotice(null)}>
          {notice.text}
        </Alert>
      ) : null}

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
        saving={false}
        onSubmit={handleSubmit}
        onClear={resetForm}
        onClose={() => {
          resetForm()
          setNotice({ tone: 'info', text: 'Form closed.' })
        }}
      />

      <section className="master-grid-section" aria-label={`${config.title} list`}>
        <h2 className="master-grid-title">{config.title} list</h2>
        {rows.length === 0 ? (
          <p className="master-grid-empty">
            No {config.noun} entries yet. Fill the form and choose Save — values stay in this
            browser tab only.
          </p>
        ) : (
          <MasterGrid
            columns={config.columns}
            rows={rows}
            onEdit={handleEdit}
            onDelete={setDeleteTarget}
            ariaLabel={`${config.title} entries`}
          />
        )}
      </section>

      {deleteTarget ? (
        <ConfirmDialog
          title={`Remove ${config.noun}?`}
          description={
            <p>
              <strong>{deleteTarget.values.name ?? deleteTarget.values.label ?? 'This entry'}</strong>{' '}
              will be removed from the preview list. Nothing is deleted from the database.
            </p>
          }
          confirmLabel="Remove"
          loadingLabel="Removing…"
          onConfirm={handleDelete}
          onClose={() => setDeleteTarget(null)}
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
