import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RecordsHeader } from '../../components/RecordsHeader'
import { Modal } from '../../components/ui/Modal'
import { ApiError, billingAccountsApi, businessProfileApi } from '../../lib/api'
import type { BillingAccount, BusinessProfile } from '../../lib/types'
import { BillHistory } from '../../features/billing/BillHistory'
import { NewBillForm } from '../../features/billing/NewBillForm'
import '../../features/billing/billing.css'

export function AccountsPage() {
  const navigate = useNavigate()
  const [billOpen, setBillOpen] = useState(false)
  const [billSubmitting, setBillSubmitting] = useState(false)

  const [accounts, setAccounts] = useState<BillingAccount[] | null>(null)
  const [accountsLoading, setAccountsLoading] = useState(true)

  const [profile, setProfile] = useState<BusinessProfile | null>(null)
  const [profileLoading, setProfileLoading] = useState(true)
  const [profileError, setProfileError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    billingAccountsApi
      .list(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setAccounts(result)
      })
      .catch(() => {
        if (!controller.signal.aborted) setAccounts([])
      })
      .finally(() => {
        if (!controller.signal.aborted) setAccountsLoading(false)
      })

    businessProfileApi
      .get(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return
        setProfile(result)
        setProfileError(null)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        if (error instanceof DOMException && error.name === 'AbortError') return
        setProfileError(
          error instanceof ApiError
            ? error.message
            : 'The business profile could not be loaded.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setProfileLoading(false)
      })

    return () => controller.abort()
  }, [])

  const handleIssued = (billId: string) => {
    navigate(`/print/bills/${encodeURIComponent(billId)}`)
  }

  return (
    <div className="master-page records-page">
      <RecordsHeader
        title="Accounts & Billing"
        description="Create invoices and keep track of your billing history."
        action="New bill"
        onAdd={() => setBillOpen(true)}
      />
      <section className="master-grid-section records-list records-billing" aria-label="Billing history">
      <div className="master-list-header"><div><h2 className="master-grid-title">Billing history</h2><p className="master-list-description">View and reprint saved invoices</p></div></div>
      <BillHistory
        accounts={accounts}
        accountsLoading={accountsLoading}
        onSwitchToNew={() => setBillOpen(true)}
      />
      </section>
      {billOpen ? (
        <Modal title="New bill" size="lg" closeDisabled={billSubmitting} onClose={() => { if (!billSubmitting) setBillOpen(false) }}>
        <NewBillForm
          profile={profile}
          profileLoading={profileLoading}
          profileError={profileError}
          onIssued={handleIssued}
          onSubmittingChange={setBillSubmitting}
        />
        </Modal>
      ) : null}
    </div>
  )
}
