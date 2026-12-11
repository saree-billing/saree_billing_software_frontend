import { CUSTOMER_CONFIG } from './master-config'
import { LocalMasterPage } from './LocalMasterPage'

export function CustomersPage() {
  return (
    <LocalMasterPage
      config={CUSTOMER_CONFIG}
      note="Fields and layout follow the client's Customer Master screenshot."
    />
  )
}
