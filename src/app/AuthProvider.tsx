import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { ApiError, authApi, setUnauthorizedHandler } from '../lib/api'
import { clearRequestCache } from '../lib/api-cache'
import type { AdminUser } from '../lib/types'

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

interface AuthContextValue {
  status: AuthStatus
  user: AdminUser | null
  /** Set when /auth/me cannot reach the backend; shown on the login screen. */
  bootstrapError: string | null
  login: (username: string, password: string) => Promise<AdminUser>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [user, setUser] = useState<AdminUser | null>(null)
  const [bootstrapError, setBootstrapError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const controller = new AbortController()

    setUnauthorizedHandler(() => {
      if (!active) return
      clearRequestCache()
      setUser(null)
      setStatus('unauthenticated')
    })

    authApi
      .me(controller.signal)
      .then((nextUser) => {
        if (!active) return
        setUser(nextUser)
        setStatus('authenticated')
        setBootstrapError(null)
      })
      .catch((error: unknown) => {
        if (!active) return
        if (error instanceof DOMException && error.name === 'AbortError') return
        if (error instanceof ApiError && error.status === 401) {
          clearRequestCache()
          setUser(null)
          setStatus('unauthenticated')
          return
        }
        setUser(null)
        setStatus('unauthenticated')
        setBootstrapError(
          error instanceof Error
            ? error.message
            : 'Could not verify the session. Check that the backend is running.',
        )
      })

    return () => {
      active = false
      controller.abort()
      setUnauthorizedHandler(null)
    }
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    clearRequestCache()
    const nextUser = await authApi.login(username, password)
    setUser(nextUser)
    setStatus('authenticated')
    setBootstrapError(null)
    return nextUser
  }, [])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } catch {
      // The local session is cleared even if the server is unreachable; the
      // HttpOnly cookie will expire on its own (8 h). The next /auth/me check
      // decides whether a session is still live.
    } finally {
      clearRequestCache()
      setUser(null)
      setStatus('unauthenticated')
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, bootstrapError, login, logout }),
    [status, user, bootstrapError, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>.')
  }
  return context
}
