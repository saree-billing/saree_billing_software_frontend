import { SUPPLIER_CONFIG } from './master-config'
import { LocalMasterPage } from './LocalMasterPage'

export function SuppliersPage() {
  return (
    <LocalMasterPage
      config={SUPPLIER_CONFIG}
      note="Fields and layout follow the client's Supplier Master screenshot."
    />
  )
}
