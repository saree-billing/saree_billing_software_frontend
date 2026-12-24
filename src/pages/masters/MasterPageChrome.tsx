import type { ReactNode } from 'react'
import { CirclePlus, FolderOpen, Search } from 'lucide-react'
import { Button } from '../../components/ui/Button'

/** Compact header retained for business modules that do not have a list header. */
export function MasterPageHeader({ title, noun, onAdd }: { title: string; noun: string; onAdd: () => void }) {
  return <header className="master-page-header"><h1 className="master-title">{title}</h1><Button className="master-add-button" onClick={onAdd}><CirclePlus size={18} aria-hidden="true" /> Add {noun}</Button></header>
}

export function MasterListHeader({ title, count, noun, search, onSearch, onAdd }: { title: string; count: number; noun: string; search: string; onSearch: (value: string) => void; onAdd: () => void }) {
  return <div className="master-list-header">
    <div><div className="master-list-title-row"><h2 className="master-grid-title">{title}</h2><span className="master-count">{count}</span></div>
    </div>
    <label className="master-search"><Search size={18} aria-hidden="true" /><span className="visually-hidden">Search {title}</span><input type="search" value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Search records" /></label><Button className="master-add-button" onClick={onAdd}><CirclePlus size={18} aria-hidden="true" /> Add {noun}</Button>
  </div>
}

export function MasterCardHeader({ title, badge, description, children }: { title: string; badge?: ReactNode; description?: string; children?: ReactNode }) {
  return <div className="master-list-header">
    <div>
      <div className="master-list-title-row">
        <h2 className="master-grid-title">{title}</h2>
        {badge !== undefined && badge !== null && badge !== '' ? <span className="master-count">{badge}</span> : null}
      </div>
      {description ? <p className="master-list-description">{description}</p> : null}
    </div>
    {children ? <div className="master-page-header__actions business-header-actions">{children}</div> : null}
  </div>
}

export function MasterEmpty({ noun, searching, onAdd }: { noun: string; searching: boolean; onAdd: () => void }) {
  return <div className="master-empty">
    <span className="master-empty__icon"><FolderOpen size={27} strokeWidth={1.6} aria-hidden="true" /></span>
    <h3>{searching ? 'No matching records' : `No ${noun} records yet`}</h3>
    <p>{searching ? 'Try a different search term.' : `Add your first ${noun} to start building your records.`}</p>
    {!searching ? <Button variant="secondary" onClick={onAdd}><CirclePlus size={17} aria-hidden="true" /> Add {noun}</Button> : null}
  </div>
}
