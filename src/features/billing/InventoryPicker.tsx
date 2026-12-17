import { useEffect, useState } from 'react'
import { RefreshIcon, SearchIcon } from '../../components/icons'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States'
import { ApiError, inventoryApi } from '../../lib/api'
import { formatCurrency } from '../../lib/format'
import { useDebouncedValue } from '../../lib/hooks'
import type { InventoryItem, PaginationMeta } from '../../lib/types'

const PAGE_SIZE = 10
const EMPTY_META: PaginationMeta = { page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 0 }

export interface InventoryPickerProps {
  onSelect: (item: InventoryItem) => void
  onClose: () => void
}

/**
 * Searchable active-inventory picker. Selecting an item only prefills the
 * line's internal name/HSN/rate and inventoryItemId — never the printed
 * Description, which is the saree number(s) the operator types.
 */
export function InventoryPicker({ onSelect, onClose }: InventoryPickerProps) {
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput, 300)
  const [items, setItems] = useState<InventoryItem[]>([])
  const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    setPage(1)
  }, [search])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)

    inventoryApi
      .list(
        { status: 'active', search: search.trim() || undefined, page, pageSize: PAGE_SIZE },
        controller.signal,
      )
      .then((result) => {
        if (controller.signal.aborted) return
        setItems(result.items)
        setMeta(result.meta)
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return
        if (requestError instanceof DOMException && requestError.name === 'AbortError') return
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : 'Inventory could not be loaded. Please try again.',
        )
        setItems([])
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [search, page, reloadKey])

  const hasSearch = searchInput.trim().length > 0

  return (
    <Modal
      title="Pick from inventory"
      description="Only active inventory is listed. The printed Description stays blank — enter the saree number(s) yourself."
      onClose={onClose}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="stack">
        <div className="search-field" style={{ maxWidth: 'none' }}>
          <span className="search-field__icon" aria-hidden="true">
            <SearchIcon size={17} />
          </span>
          <label className="visually-hidden" htmlFor="inventory-picker-search">
            Search active inventory by ID, name or HSN
          </label>
          <input
            id="inventory-picker-search"
            className="input"
            type="search"
            placeholder="Search by ID, name or HSN"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            autoComplete="off"
            autoFocus
          />
        </div>

        {loading ? (
          <LoadingState label="Loading inventory…" />
        ) : error ? (
          <ErrorState
            title="Inventory could not be loaded"
            message={error}
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title={hasSearch ? 'No sarees match your search' : 'No active inventory'}
            description={
              hasSearch
                ? 'Try a different ID, name or HSN code, or clear the search.'
                : 'Add sarees in the Inventory screen, then they appear here for billing.'
            }
          />
        ) : (
          <ul className="stack" aria-label="Active inventory results">
            {items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="pick-row"
                  onClick={() => onSelect(item)}
                >
                  <span className="pick-row__id">{item.displayId}</span>
                  <span className="pick-row__main">
                    <span className="pick-row__name">{item.name}</span>
                    <span className="pick-row__meta">
                      HSN {item.hsnCode || '—'} · {item.weaver.displayId} {item.weaver.name}
                    </span>
                  </span>
                  <span className="pick-row__amount">{formatCurrency(item.amount)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {!loading && !error && meta.totalPages > 1 ? (
          <div className="inline-actions" style={{ justifyContent: 'space-between' }}>
            <span className="toolbar__meta">
              {meta.total} active {meta.total === 1 ? 'saree' : 'sarees'}
            </span>
            <div className="inline-actions">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                Previous
              </Button>
              <span className="pagination__page">
                Page {page} of {Math.max(meta.totalPages, 1)}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setReloadKey((key) => key + 1)}
                aria-label="Refresh inventory results"
              >
                <RefreshIcon size={15} />
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </Modal>
  )
}
