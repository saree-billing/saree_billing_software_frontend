import type { MasterGridColumnDef, MasterRow } from './master-types'

export interface MasterGridProps {
  columns: MasterGridColumnDef[]
  rows: MasterRow[]
  onEdit: (row: MasterRow) => void
  onDelete: (row: MasterRow) => void
  /** Disable actions while a save/archive is in flight. */
  busy?: boolean
  ariaLabel: string
}

export function MasterGrid({ columns, rows, onEdit, onDelete, busy = false, ariaLabel }: MasterGridProps) {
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
                {column.header}
              </th>
            ))}
            <th scope="col" className="master-table__action">
              Action
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.id}>
              <td className="master-table__sno">{index + 1}</td>
              {columns.map((column) => {
                const muted = column.muted?.(row)
                return (
                  <td
                    key={column.key}
                    className={column.align === 'right' ? 'data-table__num' : undefined}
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
                    onClick={() => onEdit(row)}
                  >
                    edit
                  </button>
                  <span className="master-action__sep" aria-hidden="true">
                    |
                  </span>
                  <button
                    type="button"
                    className="master-action master-action--delete"
                    disabled={busy}
                    onClick={() => onDelete(row)}
                  >
                    delete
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
