import { THIRD_PARTY_CONFIG } from './master-config'
import { LocalMasterPage } from './LocalMasterPage'

export function ThirdPartiesPage() {
  return (
    <LocalMasterPage
      config={THIRD_PARTY_CONFIG}
      note="No Third-Party screenshot was supplied; fields are derived from the other masters and shown as an assumption to confirm."
    />
  )
}
