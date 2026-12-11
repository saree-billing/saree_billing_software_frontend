import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { AuthLoading } from '../components/AuthLoading'
import { useAuth } from './AuthProvider'

/** Blocks protected content until /auth/me resolves — no content flash. */
export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <AuthLoading />
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/admin" replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}

/** Keeps an authenticated admin off the login screen. */
export function PublicOnly({ children }: { children: ReactNode }) {
  const { status } = useAuth()

  if (status === 'loading') {
    return <AuthLoading label="Checking your session…" />
  }

  if (status === 'authenticated') {
    return <Navigate to="/admin/home" replace />
  }

  return <>{children}</>
}
