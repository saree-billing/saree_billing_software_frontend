import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PlusIcon, ReceiptIcon } from '../../components/icons'
import { PageHeader } from '../../components/PageHeader'
import { ApiError, billingAccountsApi, businessProfileApi } from '../../lib/api'
import type { BillingAccount, BusinessProfile } from '../../lib/types'
import { BillHistory } from '../../features/billing/BillHistory'
import { NewBillForm } from '../../features/billing/NewBillForm'
import '../../features/billing/billing.css'

type BillingTab = 'new' | 'history'

export function AccountsPage() {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<BillingTab>('new')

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
    <>
      <PageHeader
        eyebrow="Accounts"
        title="Accounts & Billing"
        description="Prepare a bill once, then save it to Account 1 and print that account's invoice. Invoice numbers are allocated by the server when you save."
      />

      <div className="billing-tabs" role="tablist" aria-label="Billing workspace">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'new'}
          className={`billing-tabs__tab${activeTab === 'new' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('new')}
        >
          <PlusIcon size={16} />
          New Bill
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'history'}
          className={`billing-tabs__tab${activeTab === 'history' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <ReceiptIcon size={16} />
          History
        </button>
      </div>

      {activeTab === 'new' ? (
        <NewBillForm
          profile={profile}
          profileLoading={profileLoading}
          profileError={profileError}
          onIssued={handleIssued}
        />
      ) : (
        <BillHistory
          accounts={accounts}
          accountsLoading={accountsLoading}
          onSwitchToNew={() => setActiveTab('new')}
        />
      )}
    </>
  )
}
