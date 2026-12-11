import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { RecordsHeader } from '../../components/RecordsHeader'
import { Pagination } from '../../components/Pagination'
import {
  BoxIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
} from '../../components/icons'
import { Button } from '../../components/ui/Button'
import { DataTable } from '../../components/ui/DataTable'
import type { DataTableColumn } from '../../components/ui/DataTable'
import { Alert, EmptyState, ErrorState, LoadingState } from '../../components/ui/States'
import { ApiError, inventoryApi, weaversApi } from '../../lib/api'
import { formatCurrency } from '../../lib/format'
import { useDebouncedValue } from '../../lib/hooks'
import type { InventoryItem, PaginationMeta, Weaver } from '../../lib/types'
import { InventoryFormModal } from './InventoryFormModal'

const PAGE_SIZE = 20
const EMPTY_META: PaginationMeta = { page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 0 }

type Notice = { tone: 'success' | 'error'; text: string }

export function InventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([])
  const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META)
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput, 300)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [notice, setNotice] = useState<Notice | null>(null)

  const [weavers, setWeavers] = useState<Weaver[]>([])
  const [weaversLoading, setWeaversLoading] = useState(true)
  const [weaversError, setWeaversError] = useState<string | null>(null)
  const [weaversKey, setWeaversKey] = useState(0)

  const [formOpen, setFormOpen] = useState(false)

  useEffect(() => {
    setPage(1)
  }, [search])

  useEffect(() => {
    const controller = new AbortController()
    setWeaversLoading(true)
    setWeaversError(null)

    weaversApi
      .listAllActive(controller.signal)
      .then((activeWeavers) => {
        if (controller.signal.aborted) return
        setWeavers(activeWeavers)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        if (error instanceof DOMException && error.name === 'AbortError') return
        setWeaversError(
          error instanceof ApiError
            ? error.message
            : 'Active weavers could not be loaded. Please try again.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setWeaversLoading(false)
      })

    return () => controller.abort()
  }, [weaversKey])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setLoadError(null)

    inventoryApi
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
        setItems(result.items)
        setMeta(result.meta)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        if (error instanceof DOMException && error.name === 'AbortError') return
        setLoadError(
          error instanceof ApiError
            ? error.message
            : 'The inventory list could not be loaded. Please try again.',
        )
        setItems([])
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [page, search, reloadKey])

  const refreshWeavers = () => setWeaversKey((key) => key + 1)
  const refreshInventory = () => setReloadKey((key) => key + 1)

  const openForm = () => {
    setNotice(null)
    setFormOpen(true)
  }

  const handleSaved = (item: InventoryItem) => {
    setFormOpen(false)
    setNotice({
      tone: 'success',
      text: `Saree ${item.displayId} added and assigned to ${item.weaver.displayId}.`,
    })
    refreshInventory()
  }

  const columns: DataTableColumn<InventoryItem>[] = [
    {
      key: 'displayId',
      header: 'S ID',
      render: (item) => <span className="data-table__id">{item.displayId}</span>,
    },
    {
      key: 'name',
      header: 'Saree name',
      render: (item) => <span className="data-table__name">{item.name}</span>,
    },
    {
      key: 'hsnCode',
      header: 'HSN code',
      render: (item) => (
        <span className="data-table__id" title="Stored as text">
          {item.hsnCode}
        </span>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (item) => formatCurrency(item.amount),
    },
    {
      key: 'weaver',
      header: 'Weaver',
      render: (item) => (
        <span>
          <span className="data-table__id">{item.weaver.displayId}</span>{' '}
          <span className="data-table__muted">— {item.weaver.name}</span>
        </span>
      ),
    },
  ]

  const hasSearch = searchInput.trim().length > 0
  const noActiveWeavers = !weaversLoading && !weaversError && weavers.length === 0

  return (
    <div className="master-page records-page">
      <RecordsHeader
        title="Saree Inventory"
        description="Manage sarees, HSN codes, prices and assigned weavers."
        action="Add saree"
        onAdd={openForm}
      />

      <div className="stack stack--lg">
        {notice ? (
          <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>
            {notice.text}
          </Alert>
        ) : null}

        {weaversError ? (
          <Alert tone="error" title="Active weavers could not be loaded">
            <p>{weaversError}</p>
            <div className="inline-actions" style={{ marginTop: 'var(--space-8)' }}>
              <Button variant="secondary" size="sm" onClick={refreshWeavers}>
                <RefreshIcon size={15} />
                Try again
              </Button>
            </div>
          </Alert>
        ) : null}

        {noActiveWeavers ? (
          <Alert tone="info" title="No active weavers yet">
            <p>
              Add at least one weaver before recording saree inventory. The weaver dropdown only
              lists active weavers.
            </p>
            <div className="inline-actions" style={{ marginTop: 'var(--space-8)' }}>
              <Link className="btn btn--secondary btn--sm" to="/admin/weavers">
                Go to Weaver Details
              </Link>
              <Button variant="ghost" size="sm" onClick={refreshWeavers}>
                <RefreshIcon size={15} />
                Refresh list
              </Button>
            </div>
          </Alert>
        ) : null}

        {loadError && items.length > 0 ? (
          <Alert tone="error" onDismiss={() => setLoadError(null)}>
            {loadError}
          </Alert>
        ) : null}

        <section className="master-grid-section records-list" aria-label="Saree inventory list">
        <div className="master-list-header records-list__header">
          <div><div className="master-list-title-row"><h2 className="master-grid-title">Saree inventory list</h2><span className="master-count">{meta.total}</span></div><p className="master-list-description">View and manage your saree records</p></div>
        <div className="toolbar records-list__toolbar">
          <div className="search-field">
            <span className="search-field__icon" aria-hidden="true">
              <SearchIcon size={17} />
            </span>
            <label className="visually-hidden" htmlFor="inventory-search">
              Search inventory by ID, name or HSN code
            </label>
            <input
              id="inventory-search"
              className="input"
              type="search"
              placeholder="Search by ID, name or HSN"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              autoComplete="off"
            />
          </div>
          <div className="inline-actions">
            <Button
              variant="secondary"
              size="sm"
              onClick={refreshInventory}
              disabled={loading}
              aria-label="Refresh inventory list"
            >
              <RefreshIcon size={15} />
              Refresh
            </Button>
          </div>
        </div>
        </div>

        {loading ? (
          <LoadingState label="Loading inventory…" />
        ) : loadError && items.length === 0 ? (
          <ErrorState
            title="Inventory could not be loaded"
            message={loadError}
            onRetry={refreshInventory}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title={hasSearch ? 'No sarees match your search' : 'No sarees recorded yet'}
            description={
              hasSearch
                ? 'Try a different ID, name or HSN code, or clear the search to see the full list.'
                : 'Add the first saree to build the inventory used by billing.'
            }
            icon={<BoxIcon size={22} />}
            action={
              hasSearch ? (
                <Button variant="secondary" onClick={() => setSearchInput('')}>
                  Clear search
                </Button>
              ) : (
                <Button onClick={openForm}>
                  <PlusIcon size={16} />
                  Add first saree
                </Button>
              )
            }
          />
        ) : (
          <div className="table-panel">
            <DataTable
              columns={columns}
              rows={items}
              getRowKey={(item) => item.id}
              ariaLabel="Active saree inventory"
            />
            <Pagination
              page={meta.page}
              pageSize={meta.pageSize}
              total={meta.total}
              totalPages={meta.totalPages}
              onPageChange={setPage}
              itemLabel="sarees"
            />
          </div>
        )}
        </section>
      </div>

      {formOpen ? (
        <InventoryFormModal
          weavers={weavers}
          weaversLoading={weaversLoading}
          weaversError={weaversError}
          onRefreshWeavers={refreshWeavers}
          onClose={() => setFormOpen(false)}
          onSaved={handleSaved}
        />
      ) : null}
    </div>
  )
}
