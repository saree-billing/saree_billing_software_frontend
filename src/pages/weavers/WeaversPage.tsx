import { useEffect, useState } from 'react'
import { PageHeader } from '../../components/PageHeader'
import { Pagination } from '../../components/Pagination'
import {
  ArchiveIcon,
  PencilIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  UsersIcon,
} from '../../components/icons'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { DataTable } from '../../components/ui/DataTable'
import type { DataTableColumn } from '../../components/ui/DataTable'
import { Alert, EmptyState, ErrorState, LoadingState } from '../../components/ui/States'
import { ApiError, weaversApi } from '../../lib/api'
import { useDebouncedValue } from '../../lib/hooks'
import type { PaginationMeta, Weaver } from '../../lib/types'
import { WeaverFormModal } from './WeaverFormModal'

const PAGE_SIZE = 20
const EMPTY_META: PaginationMeta = { page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 0 }

type WeaverModalState = { mode: 'create' } | { mode: 'edit'; weaver: Weaver }
type Notice = { tone: 'success' | 'error'; text: string }

export function WeaversPage() {
  const [weavers, setWeavers] = useState<Weaver[]>([])
  const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META)
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput, 300)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [formModal, setFormModal] = useState<WeaverModalState | null>(null)
  const [archiveTarget, setArchiveTarget] = useState<Weaver | null>(null)
  const [archiving, setArchiving] = useState(false)
  const [archiveError, setArchiveError] = useState<string | null>(null)

  useEffect(() => {
    setPage(1)
  }, [search])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setLoadError(null)

    weaversApi
      .list(
        {
          status: 'active',
          search: search.trim() || undefined,
          page,
          pageSize: PAGE_SIZE,
        },
        controller.signal,
      )
      .then((result) => {
        if (controller.signal.aborted) return
        if (result.items.length === 0 && page > 1) {
          const lastPage = Math.max(result.meta.totalPages, 1)
          if (lastPage < page) {
            setPage(lastPage)
            return
          }
        }
        setWeavers(result.items)
        setMeta(result.meta)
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
  }, [page, search, reloadKey])

  const reload = () => setReloadKey((key) => key + 1)

  const openCreate = () => {
    setNotice(null)
    setFormModal({ mode: 'create' })
  }

  const openEdit = (weaver: Weaver) => {
    setNotice(null)
    setFormModal({ mode: 'edit', weaver })
  }

  const openArchive = (weaver: Weaver) => {
    setArchiveError(null)
    setArchiveTarget(weaver)
  }

  const handleSaved = (weaver: Weaver, mode: 'create' | 'edit') => {
    setFormModal(null)
    setNotice({
      tone: 'success',
      text:
        mode === 'create'
          ? `Weaver ${weaver.displayId} added.`
          : `Weaver ${weaver.displayId} updated.`,
    })
    reload()
  }

  const handleArchive = async () => {
    if (!archiveTarget || archiving) return
    setArchiving(true)
    setArchiveError(null)
    try {
      const archived = await weaversApi.archive(archiveTarget.id)
      setArchiveTarget(null)
      setNotice({
        tone: 'success',
        text: `Weaver ${archived.displayId} archived. Linked inventory keeps its reference.`,
      })
      reload()
    } catch (error) {
      setArchiveError(
        error instanceof ApiError
          ? error.message
          : 'The weaver could not be archived. Please try again.',
      )
    } finally {
      setArchiving(false)
    }
  }

  const columns: DataTableColumn<Weaver>[] = [
    {
      key: 'displayId',
      header: 'Weaver ID',
      render: (weaver) => <span className="data-table__id">{weaver.displayId}</span>,
    },
    {
      key: 'name',
      header: 'Name',
      render: (weaver) => <span className="data-table__name">{weaver.name}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (weaver) => (
        <Badge tone={weaver.status === 'ACTIVE' ? 'active' : 'archived'}>
          {weaver.status === 'ACTIVE' ? 'Active' : 'Archived'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (weaver) => (
        <span className="row-actions">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openEdit(weaver)}
            aria-label={`Edit ${weaver.name}`}
          >
            <PencilIcon size={15} />
            Edit
          </Button>
          <Button
            variant="danger-quiet"
            size="sm"
            onClick={() => openArchive(weaver)}
            aria-label={`Archive ${weaver.name}`}
          >
            <ArchiveIcon size={15} />
            Archive
          </Button>
        </span>
      ),
    },
  ]

  const hasSearch = searchInput.trim().length > 0

  return (
    <>
      <PageHeader
        eyebrow="Master data"
        title="Weaver Details"
        description="Maintain the weavers who work with the business. IDs are generated on the server and archived rather than deleted."
        actions={
          <Button onClick={openCreate}>
            <PlusIcon size={17} />
            Add weaver
          </Button>
        }
      />

      <div className="stack stack--lg">
        {notice ? (
          <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>
            {notice.text}
          </Alert>
        ) : null}

        {loadError && weavers.length > 0 ? (
          <Alert tone="error" onDismiss={() => setLoadError(null)}>
            {loadError}
          </Alert>
        ) : null}

        <div className="toolbar">
          <div className="search-field">
            <span className="search-field__icon" aria-hidden="true">
              <SearchIcon size={17} />
            </span>
            <label className="visually-hidden" htmlFor="weaver-search">
              Search weavers by ID or name
            </label>
            <input
              id="weaver-search"
              className="input"
              type="search"
              placeholder="Search by ID or name"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              autoComplete="off"
            />
          </div>
          <div className="inline-actions">
            <span className="toolbar__meta">
              {meta.total} active {meta.total === 1 ? 'weaver' : 'weavers'}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={reload}
              disabled={loading}
              aria-label="Refresh weaver list"
            >
              <RefreshIcon size={15} />
              Refresh
            </Button>
          </div>
        </div>

        {loading ? (
          <LoadingState label="Loading weavers…" />
        ) : loadError && weavers.length === 0 ? (
          <ErrorState
            title="Weavers could not be loaded"
            message={loadError}
            onRetry={reload}
          />
        ) : weavers.length === 0 ? (
          <EmptyState
            title={hasSearch ? 'No weavers match your search' : 'No weavers yet'}
            description={
              hasSearch
                ? 'Try a different weaver ID or name, or clear the search to see the full list.'
                : 'Add the first weaver so inventory records can be assigned to them.'
            }
            icon={<UsersIcon size={22} />}
            action={
              hasSearch ? (
                <Button variant="secondary" onClick={() => setSearchInput('')}>
                  Clear search
                </Button>
              ) : (
                <Button onClick={openCreate}>
                  <PlusIcon size={16} />
                  Add first weaver
                </Button>
              )
            }
          />
        ) : (
          <div className="table-panel">
            <DataTable
              columns={columns}
              rows={weavers}
              getRowKey={(weaver) => weaver.id}
              ariaLabel="Active weavers"
            />
            <Pagination
              page={meta.page}
              pageSize={meta.pageSize}
              total={meta.total}
              totalPages={meta.totalPages}
              onPageChange={setPage}
              itemLabel="weavers"
            />
          </div>
        )}
      </div>

      {formModal ? (
        <WeaverFormModal
          mode={formModal.mode}
          weaver={formModal.mode === 'edit' ? formModal.weaver : undefined}
          onClose={() => setFormModal(null)}
          onSaved={handleSaved}
        />
      ) : null}

      {archiveTarget ? (
        <ConfirmDialog
          title="Archive weaver?"
          description={
            <>
              <p>
                <strong>
                  {archiveTarget.displayId} — {archiveTarget.name}
                </strong>{' '}
                will no longer appear in the active list or in the inventory weaver dropdown.
              </p>
              <p style={{ marginTop: 'var(--space-8)' }}>
                Existing inventory records keep their reference. Archived weavers cannot be
                restored from this screen.
              </p>
            </>
          }
          confirmLabel="Archive weaver"
          loadingLabel="Archiving…"
          loading={archiving}
          error={archiveError ?? undefined}
          onConfirm={handleArchive}
          onClose={() => {
            if (!archiving) setArchiveTarget(null)
          }}
        />
      ) : null}
    </>
  )
}
