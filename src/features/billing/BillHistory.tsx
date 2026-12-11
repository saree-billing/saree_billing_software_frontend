import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BoxIcon, ReceiptIcon } from '../../components/icons'
import { DataTable } from '../../components/ui/DataTable'
import type { DataTableColumn } from '../../components/ui/DataTable'
import { Pagination } from '../../components/Pagination'
import { Alert, EmptyState, ErrorState, LoadingState } from '../../components/ui/States'
import { Button } from '../../components/ui/Button'
import { RefreshCw } from 'lucide-react'
import { ApiError, billsApi } from '../../lib/api'
import { formatCurrency } from '../../lib/format'
import { formatInvoiceDate } from '../../lib/invoice-math'
import type { BillSummary, BillingAccount, BillingAccountCode, PaginationMeta } from '../../lib/types'
import { accountName } from './account-names'

const PAGE_SIZE = 20
const EMPTY_META: PaginationMeta = { page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 0 }

const ACCOUNT_ORDER: readonly BillingAccountCode[] = ['ACCOUNT_1', 'ACCOUNT_2']

export interface BillHistoryProps {
  accounts: BillingAccount[] | null
  accountsLoading: boolean
  onSwitchToNew: () => void
}

export function BillHistory({ accounts, accountsLoading, onSwitchToNew }: BillHistoryProps) {
  const navigate = useNavigate()
  const [accountKey, setAccountKey] = useState<BillingAccountCode>('ACCOUNT_1')
  const [items, setItems] = useState<BillSummary[]>([])
  const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    setPage(1)
  }, [accountKey])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)

    billsApi
      .history(accountKey, { page, pageSize: PAGE_SIZE }, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return
        if (result.items.length === 0 && page > 1) {
          const lastPage = Math.max(result.meta.totalPages, 1)
          if (lastPage < page) {
            setPage(lastPage)
            return
          }
        }
        setItems(result.items)
        setMeta(result.meta)
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return
        if (requestError instanceof DOMException && requestError.name === 'AbortError') return
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : 'The bill history could not be loaded. Please try again.',
        )
        setItems([])
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [accountKey, page, reloadKey])

  const labelFor = (code: BillingAccountCode): string => accountName(code)

  const accountPending =
    accountKey === 'ACCOUNT_2' &&
    accounts?.some((account) => account.accountCode === 'ACCOUNT_2' && !account.isConfigured) === true

  const columns: DataTableColumn<BillSummary>[] = [
    {
      key: 'invoiceNumber',
      header: 'Invoice no',
      render: (bill) => <span className="data-table__id">#{bill.invoiceNumber}</span>,
    },
    {
      key: 'invoiceDate',
      header: 'Date',
      render: (bill) => <span>{formatInvoiceDate(bill.invoiceDate)}</span>,
    },
    {
      key: 'receiverName',
      header: 'Customer',
      render: (bill) => <span className="data-table__name">{bill.receiverName}</span>,
    },
    {
      key: 'invoiceType',
      header: 'Type',
      render: (bill) => <span className="data-table__muted">{bill.invoiceType}</span>,
    },
    {
      key: 'totalAfterTax',
      header: 'Total',
      align: 'right',
      render: (bill) => formatCurrency(bill.totalAfterTax),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'data-table__actions',
      render: (bill) => (
        <span className="row-actions">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate(`/print/bills/${encodeURIComponent(bill.id)}`)}
            aria-label={`View or reprint invoice ${bill.invoiceNumber}`}
          >
            View / Reprint
          </Button>
        </span>
      ),
    },
  ]

  return (
    <div className="stack stack--lg">
      <div
        className="billing-history__accounts"
        role="tablist"
        aria-label="Billing account ledger"
      >
        {ACCOUNT_ORDER.map((code) => (
          <button
            key={code}
            type="button"
            role="tab"
            aria-selected={accountKey === code}
            className={`billing-history__account${accountKey === code ? ' is-active' : ''}`}
            onClick={() => setAccountKey(code)}
          >
            <ReceiptIcon size={15} />
            {labelFor(code)}
          </button>
        ))}
      </div>

      {accountPending ? (
        <Alert tone="info" title={`${accountName('ACCOUNT_2')} (Account 2) template pending configuration`}>
          <p>
            {accountName('ACCOUNT_2')} issuance is disabled until its invoice sample is supplied.
            Its separate ledger is shown here and is currently empty.
          </p>
        </Alert>
      ) : null}

      <div className="toolbar">
        <span className="toolbar__meta">
          {accountsLoading ? 'Loading accounts…' : `${labelFor(accountKey)} ledger`}
        </span>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setReloadKey((key) => key + 1)}
          disabled={loading}
          aria-label="Refresh bill history"
        >
          <RefreshCw size={15} aria-hidden="true" /> Refresh
        </Button>
      </div>

      {loading ? (
        <LoadingState label="Loading bills…" />
      ) : error ? (
        <ErrorState
          title="Bill history could not be loaded"
          message={error}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No bills yet"
          description={
            accountPending
              ? `${accountName('ACCOUNT_2')} has no bills and cannot be issued yet. Create a bill under ${accountName('ACCOUNT_1')} in the New Bill tab.`
              : 'Create one in New Bill — it will appear here with its allocated invoice number.'
          }
          icon={<BoxIcon size={22} />}
          action={
            accountKey === 'ACCOUNT_1' ? (
              <Button onClick={onSwitchToNew}>Go to New Bill</Button>
            ) : undefined
          }
        />
      ) : (
        <div className="table-panel">
          <DataTable
            columns={columns}
            rows={items}
            getRowKey={(bill) => bill.id}
            ariaLabel={`${labelFor(accountKey)} bill history`}
          />
          <Pagination
            page={meta.page}
            pageSize={meta.pageSize}
            total={meta.total}
            totalPages={meta.totalPages}
            onPageChange={setPage}
            disabled={loading}
            itemLabel="bills"
          />
        </div>
      )}
    </div>
  )
}
