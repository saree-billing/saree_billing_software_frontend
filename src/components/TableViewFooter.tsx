import { useLayoutEffect, useRef } from 'react'
import { ChevronLeftIcon, ChevronRightIcon } from './icons'

export const TABLE_PAGE_SIZES = [10, 20, 50, 100] as const

export function TableViewFooter({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  itemLabel = 'records',
}: {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
  itemLabel?: string
}) {
  const footerRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const footer = footerRef.current
    const section = footer?.closest('.master-grid-section, .sales-report-card')
    const scroller = section?.querySelector<HTMLElement>(
      ':scope > .table-wrap, :scope > .sarees-table-wrap, :scope > .sales-report-table-wrap, :scope > .return-history-table-wrap',
    )
    if (scroller) scroller.scrollTop = 0
  }, [page, pageSize, total])

  if (total === 0) return null

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const currentPage = Math.min(Math.max(page, 1), totalPages)
  const start = (currentPage - 1) * pageSize + 1
  const end = Math.min(currentPage * pageSize, total)

  return (
    <div className="table-view-footer" ref={footerRef}>
      <label className="table-view-footer__size">
        <span>Rows per page</span>
        <select
          value={pageSize}
          onChange={(event) => onPageSizeChange(Number(event.target.value))}
        >
          {TABLE_PAGE_SIZES.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </label>

      <p className="table-view-footer__summary" aria-live="polite">
        Showing <strong>{start}</strong>–<strong>{end}</strong> of{' '}
        <strong>{total}</strong> {itemLabel}
      </p>

      <nav className="table-view-footer__controls" aria-label="Pagination">
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          aria-label="Previous page"
        >
          <ChevronLeftIcon size={16} />
          Previous
        </button>
        <span className="table-view-footer__page" aria-current="page">
          Page {currentPage} of {totalPages}
        </span>
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          aria-label="Next page"
        >
          Next
          <ChevronRightIcon size={16} />
        </button>
      </nav>
    </div>
  )
}
