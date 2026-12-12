import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AdminShell } from '../components/shell/AdminShell'
import { AccountsPage } from '../pages/accounts/AccountsPage'
import { HomePage } from '../pages/home/HomePage'
import { InventoryPage } from '../pages/inventory/InventoryPage'
import { LoginPage } from '../pages/login/LoginPage'
import { FinancialYearsPage } from '../pages/masters/FinancialYearsPage'
import { CustomersPage } from '../pages/masters/CustomersPage'
import { SuppliersPage } from '../pages/masters/SuppliersPage'
import { ThirdPartiesPage } from '../pages/masters/ThirdPartiesPage'
import { WeaverMasterPage } from '../pages/masters/WeaverMasterPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { PrintBillPage } from '../print/PrintBillPage'
import { WeaversSareesPage } from '../pages/sarees/WeaversSareesPage'
import { BusinessModulePage } from '../pages/business/BusinessModulePage'
import { AuthProvider } from './AuthProvider'
import { PublicOnly, RequireAuth } from './RequireAuth'

export default function App() {
  return (
    <BrowserRouter>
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
              <Route path="/admin/suppliers" element={<SuppliersPage />} />
              <Route path="/admin/weavers" element={<WeaverMasterPage />} />
              <Route path="/admin/third-parties" element={<ThirdPartiesPage />} />
              <Route path="/admin/financial-years" element={<FinancialYearsPage />} />
              <Route path="/admin/weavers-sarees" element={<WeaversSareesPage />} />
              <Route path="/admin/inventory" element={<InventoryPage />} />
              <Route path="/admin/accounts" element={<AccountsPage />} />
              <Route path="/admin/sp-arul-baalaji-silks/:module" element={<BusinessModulePage company="sp-arul-baalaji-silks" module={(location.pathname.split('/').pop() ?? '').replace('reports', 'report') as never} />} />
              <Route path="/admin/sri-laxmi-traders/:module" element={<BusinessModulePage company="sri-laxmi-traders" module={(location.pathname.split('/').pop() ?? '').replace('reports', 'report') as never} />} />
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
