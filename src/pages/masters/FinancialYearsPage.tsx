import { FINANCIAL_YEAR_CONFIG } from './master-config'
import { LocalMasterPage } from './LocalMasterPage'

export function FinancialYearsPage() {
  return (
    <LocalMasterPage
      config={FINANCIAL_YEAR_CONFIG}
      note="Only one year can be active at a time; the top bar reads the active label."
    />
  )
}
