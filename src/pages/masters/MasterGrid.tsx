import type { MasterGridColumnDef, MasterRow } from './master-types'
import { Pencil, Trash2 } from 'lucide-react'

export interface MasterGridProps {
  columns: MasterGridColumnDef[]
  rows: MasterRow[]
  onEdit: (row: MasterRow) => void
  onDelete: (row: MasterRow) => void
  /** Disable actions while a save/archive is in flight. */
  busy?: boolean
  ariaLabel: string
  startIndex?: number
  sortKey?: string
  sortDirection?: 'asc' | 'desc'
  onSort?: (key: string) => void
  rowClassName?: (row: MasterRow) => string | undefined
}

export function MasterGrid({ columns, rows, onEdit, onDelete, busy = false, ariaLabel, startIndex = 0, sortKey, sortDirection, onSort, rowClassName }: MasterGridProps) {
  return (
    <div className="table-wrap master-table-wrap">
      <table className="data-table master-table">
        <caption className="visually-hidden">{ariaLabel}</caption>
        <thead>
          <tr>
            <th scope="col" className="master-table__sno">
              S.No
            </th>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={column.align === 'right' ? 'data-table__num' : undefined}
              >
                {onSort ? <button type="button" className="master-sort" onClick={() => onSort(column.key)}>{column.header}<span aria-hidden="true">{sortKey === column.key ? (sortDirection === 'asc' ? ' ↑' : ' ↓') : ' ↕'}</span></button> : column.header}
              </th>
            ))}
            <th scope="col" className="master-table__action">
              Action
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.id} className={rowClassName?.(row)}>
              <td className="master-table__sno">{startIndex + index + 1}</td>
              {columns.map((column) => {
                const muted = column.muted?.(row)
                const isMoneyColumn = /(?:amount|balance)/i.test(column.key)
                return (
                  <td
                    key={column.key}
                    className={[
                      column.align === 'right' ? 'data-table__num' : '',
                      isMoneyColumn ? 'money-amount' : '',
                    ].filter(Boolean).join(' ') || undefined}
                  >
                    {column.value(row) || <span className="data-table__muted">—</span>}
                    {muted ? (
                      <span className="master-table__muted-line data-table__muted">{muted}</span>
                    ) : null}
                  </td>
                )
              })}
              <td className="master-table__action">
                <span className="master-row-actions">
                  <button
                    type="button"
                    className="master-action master-action--edit"
                    disabled={busy}
                    aria-label="Edit record"
                    title="Edit record"
                    onClick={() => onEdit(row)}
                  >
                    <Pencil size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="master-action master-action--delete"
                    disabled={busy}
                    aria-label="Remove record"
                    title="Remove record"
                    onClick={() => onDelete(row)}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
