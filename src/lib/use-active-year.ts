import { useEffect, useState } from 'react'
import { mastersApi } from './api'

export function useActiveYear() {
  const [label, setLabel] = useState('Not set')
  useEffect(() => {
    let active = true
    const refresh = () => {
      mastersApi.list('financial-year').then((rows) => {
        if (active) setLabel(rows.find((row) => row.values.isActive === 'true')?.values.label || 'Not set')
      }).catch(() => { if (active) setLabel('Unavailable') })
    }
    refresh()
    window.addEventListener('financial-year-changed', refresh)
    return () => { active = false; window.removeEventListener('financial-year-changed', refresh) }
  }, [])
  return label
}
