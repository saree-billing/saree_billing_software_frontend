import { CirclePlus } from 'lucide-react'
import { Button } from './ui/Button'
import '../pages/masters/masters.css'
import './records.css'

export function RecordsHeader({ title, description, action, onAdd }: { title: string; description: string; action: string; onAdd: () => void }) {
  return <header className="master-page-header">
    <div><div className="master-eyebrow"><span /> Records</div><h1 className="master-title">{title}</h1><p className="master-description">{description}</p></div>
    <Button className="master-add-button" onClick={onAdd}><CirclePlus size={18} aria-hidden="true" /> {action}</Button>
  </header>
}
