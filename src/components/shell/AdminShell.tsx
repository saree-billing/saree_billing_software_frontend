import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../app/AuthProvider'
import {
  BoxIcon,
  CloseIcon,
  DatabaseIcon,
  HomeIcon,
  LogOutIcon,
  MenuIcon,
  ReceiptIcon,
} from '../icons'
import { Button } from '../ui/Button'

/** UI-only for now: the active Financial Year label shown in the top bar. */
const FINANCIAL_YEAR_LABEL = '2026-2027'

const NAV_ITEMS = [
  { to: '/admin/home', label: 'Dashboard', icon: HomeIcon, group: 'Dashboard' },
  { to: '/admin/customers', label: 'Customer Master', icon: DatabaseIcon, group: 'Masters' },
  { to: '/admin/suppliers', label: 'Supplier Master', icon: DatabaseIcon, group: 'Masters' },
  { to: '/admin/weavers', label: 'Weaver Master', icon: DatabaseIcon, group: 'Masters' },
  { to: '/admin/third-parties', label: 'Third-Party Master', icon: DatabaseIcon, group: 'Masters' },
  { to: '/admin/financial-years', label: 'Financial Year', icon: DatabaseIcon, group: 'Masters' },
  { to: '/admin/weavers-sarees', label: 'Sarees Entry', icon: DatabaseIcon, group: 'Records' },
  { to: '/admin/inventory', label: 'Inventory', icon: BoxIcon, group: 'Records' },
  { to: '/admin/accounts', label: 'Accounts & Billing', icon: ReceiptIcon, group: 'Records' },
] as const

export function AdminShell() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [navOpen, setNavOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => {
    setNavOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!navOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNavOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [navOpen])

  const handleSignOut = async () => {
    if (signingOut) return
    setSigningOut(true)
    try {
      await logout()
      navigate('/admin', { replace: true })
    } finally {
      setSigningOut(false)
    }
  }

  const initials = (user?.username ?? 'A').slice(0, 2).toUpperCase()
  const groups = Array.from(new Set(NAV_ITEMS.map((item) => item.group)))

  return (
    <div className="app-frame">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className="topbar">
        <button
          type="button"
          className="icon-btn topbar__menu"
          aria-label={navOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={navOpen}
          aria-controls="app-sidebar"
          onClick={() => setNavOpen((open) => !open)}
        >
          {navOpen ? <CloseIcon size={20} /> : <MenuIcon size={20} />}
        </button>

        <Link className="brand" to="/admin/home" aria-label="S P ARULBAALAJI SILK home">
          <span className="brand__mark" aria-hidden="true">
            SP
          </span>
          <span className="brand__text">
            <span className="brand__name">S P ARULBAALAJI SILK</span>
            <span className="brand__sub">Business management</span>
          </span>
        </Link>

        <span className="topbar__spacer" />

        <span className="topbar__context topbar__fy">FINANCIAL YEAR : {FINANCIAL_YEAR_LABEL}</span>

        <span className="topbar__spacer" />

        {user ? (
          <span className="topbar__user">
            Signed in as <strong>{user.username}</strong>
          </span>
        ) : null}
      </header>

      <div className="app-body">
        <aside
          id="app-sidebar"
          className={`sidebar${navOpen ? ' is-open' : ''}`}
          aria-label="Admin navigation"
        >
          {groups.map((group) => (
            <div className="sidebar__group" key={group}>
              <p className="sidebar__caption">{group}</p>
              <nav className="sidebar__nav" aria-label={group}>
                {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `sidebar__link${isActive ? ' is-active' : ''}`
                      }
                    >
                      <Icon size={18} />
                      <span>{item.label}</span>
                    </NavLink>
                  )
                })}
              </nav>
            </div>
          ))}

          <div className="sidebar__spacer" />

          <div className="sidebar__footer">
            <div className="sidebar__user">
              <span className="sidebar__avatar" aria-hidden="true">
                {initials}
              </span>
              <span className="sidebar__user-text">
                <span className="sidebar__user-name">{user?.username ?? 'Admin'}</span>
                <span className="sidebar__user-role">Administrator</span>
              </span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              className="sidebar__signout"
              onClick={handleSignOut}
              loading={signingOut}
              loadingLabel="Signing out…"
            >
              <LogOutIcon size={16} />
              Sign out
            </Button>
          </div>
        </aside>

        {navOpen ? (
          <button
            type="button"
            className="sidebar-scrim"
            aria-label="Close navigation"
            onClick={() => setNavOpen(false)}
          />
        ) : null}

        <main id="main-content" className="app-main" tabIndex={-1}>
          <div className="page">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
