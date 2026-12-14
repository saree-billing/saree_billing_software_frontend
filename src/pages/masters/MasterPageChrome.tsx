import { CirclePlus, FolderOpen, Search } from 'lucide-react'
import { Button } from '../../components/ui/Button'

export function MasterPageHeader({ title, noun, onAdd, eyebrow = 'Masters', description }: { title: string; noun: string; onAdd: () => void; eyebrow?: string; description?: string }) {
  return <header className="master-page-header">
    <div>
      <div className="master-eyebrow"><span /> {eyebrow}</div>
      <h1 className="master-title">{title}</h1>
      <p className="master-description">{description ?? `Manage and keep your ${noun} records organised in one place.`}</p>
    </div>
    <Button className="master-add-button" onClick={onAdd}><CirclePlus size={18} aria-hidden="true" /> Add {noun}</Button>
  </header>
}

export function MasterListHeader({ title, count, search, onSearch }: { title: string; count: number; search: string; onSearch: (value: string) => void }) {
  return <div className="master-list-header">
    <div><div className="master-list-title-row"><h2 className="master-grid-title">{title}</h2><span className="master-count">{count}</span></div>
      <p className="master-list-description">View and manage your records</p>
    </div>
    <label className="master-search"><Search size={18} aria-hidden="true" /><span className="visually-hidden">Search {title}</span><input type="search" value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Search records" /></label>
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
