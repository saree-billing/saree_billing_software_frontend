import { CirclePlus } from 'lucide-react'
import { Button } from './ui/Button'
import '../pages/masters/masters.css'
import './records.css'

export function RecordsHeader({ title, action, actionVariant = 'primary', onAdd }: { title: string; description: string; action: string; actionVariant?: 'primary' | 'secondary'; onAdd: () => void }) {
  return <header className="master-page-header">
    <div><h1 className="master-title">{title}</h1></div>
    <Button variant={actionVariant} className="master-add-button" onClick={onAdd}><CirclePlus size={18} aria-hidden="true" /> {action}</Button>
  </header>
}
