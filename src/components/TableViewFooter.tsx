import { Pagination } from './Pagination'

export const TABLE_PAGE_SIZES = [10, 20, 50, 100] as const

export function TableViewFooter({ page, pageSize, total, onPageChange, onPageSizeChange, itemLabel = 'records' }: { page: number; pageSize: number; total: number; onPageChange: (page: number) => void; onPageSizeChange: (size: number) => void; itemLabel?: string }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  return <div className="table-view-footer"><label className="table-view-footer__size">Rows per page<select value={pageSize} onChange={(event) => onPageSizeChange(Number(event.target.value))}>{TABLE_PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}</select></label><Pagination page={Math.min(page, totalPages)} pageSize={pageSize} total={total} totalPages={totalPages} onPageChange={onPageChange} itemLabel={itemLabel} /></div>
}
