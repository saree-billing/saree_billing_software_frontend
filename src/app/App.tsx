import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { AdminShell } from '../components/shell/AdminShell'
import { HomePage } from '../pages/home/HomePage'
import { InventoryPage } from '../pages/inventory/InventoryPage'
import { LoginPage } from '../pages/login/LoginPage'
import { FinancialYearsPage } from '../pages/masters/FinancialYearsPage'
import { CustomersPage } from '../pages/masters/CustomersPage'
import { SuppliersPage } from '../pages/masters/SuppliersPage'
import { ThirdPartiesPage } from '../pages/masters/ThirdPartiesPage'
import { PurchaseCatalogsPage } from '../pages/masters/PurchaseCatalogsPage'
import { WeaverMasterPage } from '../pages/masters/WeaverMasterPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { PrintBillPage } from '../print/PrintBillPage'
import { WeaversSareesPage } from '../pages/sarees/WeaversSareesPage'
import { BusinessModulePage } from '../pages/business/BusinessModulePage'
import { SalesEntryPage } from '../pages/business/SalesEntryPage'
import { RawMaterialPurchasePage } from '../pages/business/RawMaterialPurchasePage'
import { RawMaterialReportPage } from '../pages/business/RawMaterialReportPage'
import { SalesReportPage } from '../pages/business/SalesReportPage'
import { ReturnCreditDebitNotePage } from '../pages/business/ReturnCreditDebitNotePage'
import { CustomerAddressPrintPage } from '../pages/business/CustomerAddressPrintPage'
import { PurchaseReturnPage } from '../pages/business/PurchaseReturnPage'
import { PaymentEntryPage } from '../pages/business/PaymentEntryPage'
import { ThirdPartyPurchasePage } from '../pages/business/ThirdPartyPurchasePage'
import { ThirdPartyReportsPage } from '../pages/business/ThirdPartyReportsPage'
import { ThirdPartyLedgerPage } from '../pages/business/ThirdPartyLedgerPage'
import { AuthProvider } from './AuthProvider'
import { PublicOnly, RequireAuth } from './RequireAuth'
import { GlobalApiLoader } from '../components/ui/GlobalApiLoader'

function BusinessModuleRoute({ company }: { company: 'sp-arul-baalaji-silks' | 'sri-laxmi-traders' }) {
  const { module = '' } = useParams()
  const normalizedModule = module.replace('reports', 'report')
  if (normalizedModule === 'stock-barcode' || normalizedModule === 'invoice-settings') return <Navigate to="/admin/home" replace />
  return normalizedModule === 'payment-entry' ? <PaymentEntryPage company={company} /> : normalizedModule === 'sales-entry' ? <SalesEntryPage company={company} /> : normalizedModule === 'third-party-purchase' ? <ThirdPartyPurchasePage company={company} /> : normalizedModule === 'third-party-report' ? <ThirdPartyReportsPage company={company} /> : normalizedModule === 'third-party-ledger' ? <ThirdPartyLedgerPage company={company} /> : normalizedModule === 'raw-material-purchase' ? <RawMaterialPurchasePage company={company} /> : normalizedModule === 'raw-material-purchase-return' || normalizedModule === 'third-party-purchase-return' ? <PurchaseReturnPage company={company} kind={normalizedModule} /> : normalizedModule === 'raw-material-report' ? <RawMaterialReportPage company={company} /> : normalizedModule === 'sales-return-report' || normalizedModule === 'return-credit-debit-note' ? <ReturnCreditDebitNotePage company={company} /> : normalizedModule === 'sales-report' ? <SalesReportPage company={company} /> : normalizedModule === 'customer-address-print' ? <CustomerAddressPrintPage company={company} /> : <BusinessModulePage company={company} module={normalizedModule as never} />
}

export default function App() {
  useEffect(() => {
    const preventNumberWheelChange = (event: WheelEvent) => {
      const input = event.target instanceof Element
        ? event.target.closest<HTMLInputElement>('input[type="number"]')
        : null
      if (!input || document.activeElement !== input || input.disabled || input.readOnly) return
      event.preventDefault()
      input.blur()
    }
    document.addEventListener('wheel', preventNumberWheelChange, { capture: true, passive: false })
    return () => document.removeEventListener('wheel', preventNumberWheelChange, true)
  }, [])

  return (
    <BrowserRouter>
      <GlobalApiLoader />
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Navigate to="/admin" replace />} />

          <Route
            path="/admin"
            element={
              <PublicOnly>
                <LoginPage />
              </PublicOnly>
            }
          />

          <Route element={<RequireAuth />}>
            <Route element={<AdminShell />}>
              <Route path="/admin/home" element={<HomePage />} />
              <Route path="/admin/dashboard" element={<HomePage />} />
              <Route path="/admin/customers" element={<CustomersPage />} />
              <Route path="/admin/customer-address-print" element={<CustomerAddressPrintPage />} />
              <Route path="/admin/suppliers" element={<SuppliersPage />} />
              <Route path="/admin/weavers" element={<WeaverMasterPage />} />
              <Route path="/admin/third-parties" element={<ThirdPartiesPage />} />
              <Route path="/admin/purchase-catalogs" element={<PurchaseCatalogsPage />} />
              <Route path="/admin/financial-years" element={<FinancialYearsPage />} />
              <Route path="/admin/weavers-sarees" element={<WeaversSareesPage />} />
              <Route path="/admin/inventory" element={<InventoryPage />} />
              {/* Old dashboard/bookmarked Accounts URL now opens the active company sales workflow. */}
              <Route path="/admin/accounts" element={<Navigate to="/admin/sp-arul-baalaji-silks/sales-entry" replace />} />
              <Route path="/admin/sp-arul-baalaji-silks/:module" element={<BusinessModuleRoute company="sp-arul-baalaji-silks" />} />
              <Route path="/admin/sri-laxmi-traders/:module" element={<BusinessModuleRoute company="sri-laxmi-traders" />} />
            </Route>

            {/* Print view deliberately sits outside the admin chrome. */}
            <Route path="/print/bills/:id" element={<PrintBillPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
