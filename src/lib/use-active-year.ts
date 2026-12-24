import { useLayoutEffect, useState } from 'react'
import { mastersApi } from './api'

function labelFromRows(rows: Awaited<ReturnType<typeof mastersApi.list>>): string {
  return rows.find((row) => row.values.isActive === 'true')?.values.label || 'Not set'
}

export function useActiveYear() {
  const [label, setLabel] = useState(() => {
    const cached = mastersApi.peekList('financial-year')
    return cached ? labelFromRows(cached) : 'Not set'
  })
  useLayoutEffect(() => {
    let active = true
    const refresh = () => {
      const cached = mastersApi.peekList('financial-year')
      if (cached) setLabel(labelFromRows(cached))
      mastersApi.list('financial-year').then((rows) => {
        if (active) setLabel(labelFromRows(rows))
      }).catch(() => { if (active && !cached) setLabel('Unavailable') })
    }
    refresh()
    window.addEventListener('financial-year-changed', refresh)
    return () => { active = false; window.removeEventListener('financial-year-changed', refresh) }
  }, [])
  return label
}
