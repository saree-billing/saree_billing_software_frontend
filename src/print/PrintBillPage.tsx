import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { ApiError, billsApi } from '../lib/api'
import type { Bill } from '../lib/types'
import { accountName } from '../features/billing/account-names'
import { Account1Invoice } from './Account1Invoice'
import './print.css'

type LoadState = 'loading' | 'ready' | 'error'

interface LoadError {
  status: number
  message: string
}

function waitForAssets(): Promise<void> {
  const fonts =
    typeof document !== 'undefined' && document.fonts?.ready
      ? document.fonts.ready.then(() => undefined)
      : Promise.resolve()
  const images = Array.from(document.images).map((image) => {
    if (image.complete) return Promise.resolve()
    return new Promise<void>((resolve) => {
      image.addEventListener('load', () => resolve(), { once: true })
      image.addEventListener('error', () => resolve(), { once: true })
    })
  })
  return Promise.all([fonts, ...images]).then(() => undefined)
}

export function PrintBillPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [state, setState] = useState<LoadState>('loading')
  const [bill, setBill] = useState<Bill | null>(null)
  const [error, setError] = useState<LoadError | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const printedRef = useRef(false)

  useLayoutEffect(() => {
    if (!id) {
      setState('error')
      setError({ status: 404, message: 'No invoice was selected.' })
      return
    }

    const controller = new AbortController()
    const cached = billsApi.peekPrintData(id)
    if (cached) {
      setBill(cached)
      setState('ready')
    } else {
      setState('loading')
      setBill(null)
    }
    setError(null)

    billsApi
      .printData(id, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return
        setBill(result)
        setState('ready')
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return
        if (requestError instanceof DOMException && requestError.name === 'AbortError') return
        if (cached) return
        if (requestError instanceof ApiError) {
          setError({ status: requestError.status, message: requestError.message })
        } else {
          setError({
            status: 0,
            message: 'The invoice could not be loaded. Please try again.',
          })
        }
        setState('error')
      })

    return () => controller.abort()
  }, [id, reloadKey])

  // Auto-print once, after the snapshot has rendered. The ref guard keeps
  // StrictMode's double effect from printing twice.
  useEffect(() => {
    if (state !== 'ready' || !bill || printedRef.current) return
    let active = true

    const run = async () => {
      await waitForAssets()
      if (!active || printedRef.current) return
      printedRef.current = true
      window.print()
    }
    void run()

    return () => {
      active = false
    }
  }, [state, bill])

  const isAccount1 = bill?.accountCode === 'ACCOUNT_1' && bill?.templateKey === 'account-1'

  const handlePrint = () => {
    printedRef.current = true
    window.print()
  }

  return (
    <main className="print-route">
      <div className="print-route__toolbar no-print">
        <div className="print-route__meta">
          <span className="print-route__title">
            {bill && isAccount1
              ? `${accountName(bill.accountCode)} — invoice #${bill.invoiceNumber}`
              : 'Invoice'}
          </span>
          <span className="print-route__sub">
            {bill && isAccount1
              ? `${bill.receiver.name} · ${bill.totalAfterTax}`
              : 'Account 1 tax invoice'}
          </span>
        </div>
        <div className="print-route__actions">
          <Button variant="secondary" onClick={() => navigate('/admin/accounts')}>
            Back to Accounts
          </Button>
          <Button onClick={handlePrint} disabled={state !== 'ready' || !isAccount1}>
            Print
          </Button>
        </div>
      </div>

      <div className="print-route__body">
        {state === 'loading' ? (
          <div className="print-route__state no-print">
            <LoadingState label="Preparing the invoice…" />
          </div>
        ) : state === 'error' ? (
          <div className="print-route__state">
            {error?.status === 404 ? (
              <EmptyState
                title="Invoice not found"
                description="This invoice does not exist or may have been removed. Return to Accounts & Billing to pick another bill."
                action={
                  <Link className="btn btn--primary" to="/admin/accounts">
                    Back to Accounts
                  </Link>
                }
              />
            ) : error?.status === 401 ? (
              <ErrorState
                title="Session expired"
                message="Your session has expired. Sign in again to view this invoice."
                onRetry={() => navigate('/admin')}
                retryLabel="Go to sign in"
              />
            ) : (
              <ErrorState
                title="Invoice could not be loaded"
                message={error?.message ?? 'Please try again.'}
                onRetry={() => setReloadKey((key) => key + 1)}
              />
            )}
          </div>
        ) : bill && isAccount1 ? (
          <Account1Invoice bill={bill} />
        ) : (
          <div className="print-route__state">
            <EmptyState
              title={`${accountName('ACCOUNT_2')} (Account 2) template pending configuration`}
              description={`This invoice belongs to ${accountName('ACCOUNT_2')}, whose invoice template has not been supplied. No invoice layout has been invented. Return to Accounts & Billing.`}
              action={
                <Link className="btn btn--primary" to="/admin/accounts">
                  Back to Accounts
                </Link>
              }
            />
          </div>
        )}
      </div>
    </main>
  )
}
