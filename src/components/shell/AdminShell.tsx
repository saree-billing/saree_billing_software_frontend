import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../app/AuthProvider'
import { useActiveYear } from '../../lib/use-active-year'
import { Boxes, CalendarRange, ChevronDown, FileBarChart, FolderKanban, Handshake, LayoutDashboard, LibraryBig, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Printer, ReceiptText, RotateCcw, Shirt, ShoppingCart, Truck, UsersRound, UserRoundCog, X, Tags } from 'lucide-react'
import { Button } from '../ui/Button'

const NAV_ITEMS = [
  { to: '/admin/home', label: 'Dashboard', icon: LayoutDashboard, group: 'Dashboard' },
  { to: '/admin/customers', label: 'Customer Master', icon: UsersRound, group: 'Masters' },
  { to: '/admin/customer-address-print', label: 'Customer Address Print', icon: Printer, group: 'Masters' },
  { to: '/admin/suppliers', label: 'Supplier Master', icon: Truck, group: 'Masters' },
  { to: '/admin/weavers', label: 'Weaver Master', icon: UserRoundCog, group: 'Masters' },
  { to: '/admin/third-parties', label: 'Third-Party Master', icon: Handshake, group: 'Masters' },
  { to: '/admin/purchase-catalogs', label: 'Purchase Brand & Item Catalog', icon: Tags, group: 'Masters' },
  { to: '/admin/financial-years', label: 'Financial Year', icon: CalendarRange, group: 'Masters' },
  { to: '/admin/weavers-sarees', label: 'Sarees Entry', icon: Shirt, group: 'Records' },
  { to: '/admin/inventory', label: 'Inventory', icon: Boxes, group: 'Records' },
  { to: '/admin/sp-arul-baalaji-silks/sales-entry', label: 'Sales Entry', icon: ReceiptText, group: 'S P Arul Baalaji Silks', section: 'Sales' },
  { to: '/admin/sp-arul-baalaji-silks/return-credit-debit-note', label: 'Sales Entry Return', icon: RotateCcw, group: 'S P Arul Baalaji Silks', section: 'Sales' },
  { to: '/admin/sp-arul-baalaji-silks/sales-reports', label: 'Sales Reports', icon: FileBarChart, group: 'S P Arul Baalaji Silks', section: 'Sales' },
  { to: '/admin/sp-arul-baalaji-silks/third-party-purchase', label: 'Third-Party Purchase', icon: ShoppingCart, group: 'S P Arul Baalaji Silks', section: 'Third-Party Purchase' },
  { to: '/admin/sp-arul-baalaji-silks/third-party-purchase-return', label: 'Third-Party Purchase Return', icon: RotateCcw, group: 'S P Arul Baalaji Silks', section: 'Third-Party Purchase' },
  { to: '/admin/sp-arul-baalaji-silks/third-party-reports', label: 'Third-Party Reports', icon: FileBarChart, group: 'S P Arul Baalaji Silks', section: 'Third-Party Purchase' },
  { to: '/admin/sp-arul-baalaji-silks/third-party-ledger', label: 'Third-Party Ledger', icon: FileBarChart, group: 'S P Arul Baalaji Silks', section: 'Third-Party Purchase' },
  { to: '/admin/sp-arul-baalaji-silks/raw-material-purchase', label: 'Raw Material Purchase', icon: ShoppingCart, group: 'S P Arul Baalaji Silks', section: 'Raw Material Purchase' },
  { to: '/admin/sp-arul-baalaji-silks/raw-material-purchase-return', label: 'Raw Material Purchase Return', icon: RotateCcw, group: 'S P Arul Baalaji Silks', section: 'Raw Material Purchase' },
  { to: '/admin/sp-arul-baalaji-silks/raw-material-reports', label: 'Raw Material Reports', icon: FileBarChart, group: 'S P Arul Baalaji Silks', section: 'Raw Material Purchase' },
  { to: '/admin/sri-laxmi-traders/sales-entry', label: 'Sales Entry', icon: ReceiptText, group: 'Sri Laxmi Traders', section: 'Sales' },
  { to: '/admin/sri-laxmi-traders/return-credit-debit-note', label: 'Sales Entry Return', icon: RotateCcw, group: 'Sri Laxmi Traders', section: 'Sales' },
  { to: '/admin/sri-laxmi-traders/sales-reports', label: 'Sales Reports', icon: FileBarChart, group: 'Sri Laxmi Traders', section: 'Sales' },
  { to: '/admin/sri-laxmi-traders/third-party-purchase', label: 'Third-Party Purchase', icon: ShoppingCart, group: 'Sri Laxmi Traders', section: 'Third-Party Purchase' },
  { to: '/admin/sri-laxmi-traders/third-party-purchase-return', label: 'Third-Party Purchase Return', icon: RotateCcw, group: 'Sri Laxmi Traders', section: 'Third-Party Purchase' },
  { to: '/admin/sri-laxmi-traders/third-party-reports', label: 'Third-Party Reports', icon: FileBarChart, group: 'Sri Laxmi Traders', section: 'Third-Party Purchase' },
  { to: '/admin/sri-laxmi-traders/third-party-ledger', label: 'Third-Party Ledger', icon: FileBarChart, group: 'Sri Laxmi Traders', section: 'Third-Party Purchase' },
  { to: '/admin/sri-laxmi-traders/raw-material-purchase', label: 'Raw Material Purchase', icon: ShoppingCart, group: 'Sri Laxmi Traders', section: 'Raw Material Purchase' },
  { to: '/admin/sri-laxmi-traders/raw-material-purchase-return', label: 'Raw Material Purchase Return', icon: RotateCcw, group: 'Sri Laxmi Traders', section: 'Raw Material Purchase' },
  { to: '/admin/sri-laxmi-traders/raw-material-reports', label: 'Raw Material Reports', icon: FileBarChart, group: 'Sri Laxmi Traders', section: 'Raw Material Purchase' },
] as const
const BUSINESS_SECTIONS = ['Sales', 'Third-Party Purchase', 'Raw Material Purchase'] as const

export function AdminShell() {
  const { user, logout } = useAuth()
  const financialYear = useActiveYear()
  const navigate = useNavigate()
  const location = useLocation()
  const [navOpen, setNavOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 899px)').matches)
  const [navCollapsed, setNavCollapsed] = useState(false)
  const [closedGroups, setClosedGroups] = useState<string[]>([])
  const [openBusinessSection, setOpenBusinessSection] = useState<string | null>(null)
  const [flyout, setFlyout] = useState<{ group: string; top: number; left: number } | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => {
    const media = window.matchMedia('(max-width: 899px)')
    const update = () => setIsMobile(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    setNavOpen(false)
    setFlyout(null)
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [location.pathname])

  useEffect(() => {
    if (!navOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNavOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [navOpen])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFlyout(null)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      if (closeTimer.current) clearTimeout(closeTimer.current)
    }
  }, [])

  const cancelFlyoutClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current)
  }

  const scheduleFlyoutClose = () => {
    cancelFlyoutClose()
    closeTimer.current = setTimeout(() => setFlyout(null), 180)
  }

  const showFlyout = (group: string, element: HTMLElement) => {
    cancelFlyoutClose()
    const rect = element.getBoundingClientRect()
    setFlyout({ group, top: Math.max(8, Math.min(rect.top, window.innerHeight - 300)), left: rect.right })
  }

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
  const groups = ['Dashboard', 'Records', 'S P Arul Baalaji Silks', 'Sri Laxmi Traders', 'Masters'].filter((group) =>
    NAV_ITEMS.some((item) => item.group === group),
  )

  return (
    <div className={`app-frame${navCollapsed ? ' is-sidebar-collapsed' : ''}`}>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className="topbar">
        <button
          type="button"
          className="icon-btn topbar__collapse"
          aria-label={navCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!navCollapsed}
          aria-controls="app-sidebar"
          title={navCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={() => { setFlyout(null); setNavCollapsed((collapsed) => !collapsed) }}
        >
          {navCollapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
        </button>
        <button
          type="button"
          className="icon-btn topbar__menu"
          aria-label={navOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={navOpen}
          aria-controls="app-sidebar"
          onClick={() => setNavOpen((open) => !open)}
        >
          {navOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

        <Link className="brand" to="/admin/home" aria-label="S P ARULBAALAJI SILK home">
          <span className="brand__mark" aria-hidden="true">
            SP
          </span>
          <span className="brand__name">S P ARULBAALAJI SILK</span>
        </Link>

        <span className="topbar__spacer" />

        <span className="topbar__context topbar__fy">FINANCIAL YEAR : {financialYear}</span>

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
          className={`sidebar${navOpen ? ' is-open' : ''}${navCollapsed ? ' is-collapsed' : ''}`}
          aria-label="Admin navigation"
          inert={isMobile && !navOpen}
        >
          <div className="sidebar__content">
            {groups.map((group) => {
            const groupItems = NAV_ITEMS.filter((item) => item.group === group)
            const isExpandable = groupItems.length > 1
            const isClosed = closedGroups.includes(group)
            const isBusinessGroup = group === 'S P Arul Baalaji Silks' || group === 'Sri Laxmi Traders'
            const GroupIcon = group === 'Masters' ? LibraryBig : group === 'S P Arul Baalaji Silks' || group === 'Sri Laxmi Traders' ? ShoppingCart : FolderKanban
            const hasActivePage = groupItems.some((item) => item.to === location.pathname)
            return (
            <div className={`sidebar__group${isExpandable ? ' sidebar__group--category' : ''}${isClosed ? ' is-closed' : ''}${hasActivePage ? ' has-active' : ''}`} key={group}>
              {isExpandable ? (
                <>
                <button
                  type="button"
                  className="sidebar__category-compact"
                  aria-label={group}
                  aria-expanded={flyout?.group === group}
                  aria-controls={`sidebar-flyout-${group.toLowerCase()}`}
                  onMouseEnter={(event) => showFlyout(group, event.currentTarget)}
                  onMouseLeave={scheduleFlyoutClose}
                  onFocus={(event) => showFlyout(group, event.currentTarget)}
                  onBlur={scheduleFlyoutClose}
                  onClick={(event) => showFlyout(group, event.currentTarget)}
                >
                  <GroupIcon size={20} strokeWidth={1.8} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="sidebar__caption sidebar__group-toggle"
                  aria-expanded={!isClosed}
                  aria-controls={`sidebar-group-${group.toLowerCase()}`}
                  onClick={() => setClosedGroups((current) =>
                    current.includes(group) ? current.filter((name) => name !== group) : [...current, group],
                  )}
                >
                  <span className="sidebar__group-name">
                    <span className="sidebar__group-icon"><GroupIcon size={18} strokeWidth={1.8} aria-hidden="true" /></span>
                    <span title={navCollapsed ? group : undefined}>{group}</span>
                  </span>
                  <ChevronDown size={15} className="sidebar__group-chevron" aria-hidden="true" />
                </button>
                </>
              ) : null}
              <nav id={`sidebar-group-${group.toLowerCase()}`} className="sidebar__nav" aria-label={group}>
                {isBusinessGroup ? <div className="sidebar__business-sections">{BUSINESS_SECTIONS.map((section) => {
                  const sectionItems = groupItems.filter((item) => 'section' in item && item.section === section)
                  const sectionKey = `${group}:${section}`
                  const isOpen = openBusinessSection === sectionKey
                  const sectionHasActivePage = sectionItems.some((item) => item.to === location.pathname)
                  return <div className={`sidebar__business-section${isOpen ? ' is-open' : ''}${sectionHasActivePage ? ' has-active' : ''}`} key={section}>
                    <button type="button" className="sidebar__business-section-toggle" aria-expanded={isOpen} onClick={() => setOpenBusinessSection((current) => current === sectionKey ? null : sectionKey)}>
                      <span>{section}</span><ChevronDown size={15} aria-hidden="true" />
                    </button>
                    {isOpen ? <div className="sidebar__business-section-links">{sectionItems.map((item) => {
                      const Icon = item.icon
                      return <NavLink key={item.to} to={item.to} aria-label={item.label} title={navCollapsed ? item.label : undefined} className={({ isActive }) => `sidebar__link${isActive ? ' is-active' : ''}`}>
                        <span className="sidebar__icon"><Icon size={18} strokeWidth={1.8} aria-hidden="true" /></span><span className="sidebar__label">{item.label}</span>
                      </NavLink>
                    })}</div> : null}
                  </div>
                })}<div className="sidebar__business-other">{groupItems.filter((item) => !('section' in item)).map((item) => { const Icon = item.icon; return <NavLink key={item.to} to={item.to} aria-label={item.label} title={navCollapsed ? item.label : undefined} className={({ isActive }) => `sidebar__link${isActive ? ' is-active' : ''}`}><span className="sidebar__icon"><Icon size={18} strokeWidth={1.8} aria-hidden="true" /></span><span className="sidebar__label">{item.label}</span></NavLink> })}</div></div> : groupItems.map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      aria-label={item.label}
                      title={navCollapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `sidebar__link${isActive ? ' is-active' : ''}`
                      }
                    >
                      <span className="sidebar__icon"><Icon size={19} strokeWidth={1.8} aria-hidden="true" /></span>
                      <span className="sidebar__label">{item.label}</span>
                    </NavLink>
                  )
                })}
              </nav>
            </div>
            )})}
          </div>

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
              aria-label="Sign out"
              title="Sign out"
              onClick={handleSignOut}
              loading={signingOut}
              loadingLabel="Signing out…"
            >
              <LogOut size={17} aria-hidden="true" />
              <span className="sidebar__signout-label">Sign out</span>
            </Button>
          </div>
        </aside>

        {navCollapsed && flyout ? createPortal(
          <div
            id={`sidebar-flyout-${flyout.group.toLowerCase()}`}
            className="sidebar-flyout"
            style={{ top: flyout.top, left: flyout.left }}
            onMouseEnter={cancelFlyoutClose}
            onMouseLeave={scheduleFlyoutClose}
            onFocus={cancelFlyoutClose}
            onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) scheduleFlyoutClose() }}
          >
            <div className="sidebar-flyout__title">{flyout.group}</div>
            <nav aria-label={`${flyout.group} pages`}>
              {flyout.group === 'S P Arul Baalaji Silks' || flyout.group === 'Sri Laxmi Traders' ? <div className="sidebar-flyout__business">{BUSINESS_SECTIONS.map((section) => <div key={section}><div className="sidebar-flyout__section-title">{section}</div>{NAV_ITEMS.filter((item) => item.group === flyout.group && 'section' in item && item.section === section).map((item) => { const Icon = item.icon; return <NavLink key={item.to} to={item.to} className={({ isActive }) => `sidebar__link${isActive ? ' is-active' : ''}`} onClick={() => setFlyout(null)}><span className="sidebar__icon"><Icon size={17} strokeWidth={1.8} aria-hidden="true" /></span><span>{item.label}</span></NavLink> })}</div>)}<div className="sidebar-flyout__other">{NAV_ITEMS.filter((item) => item.group === flyout.group && !('section' in item)).map((item) => { const Icon = item.icon; return <NavLink key={item.to} to={item.to} className={({ isActive }) => `sidebar__link${isActive ? ' is-active' : ''}`} onClick={() => setFlyout(null)}><span className="sidebar__icon"><Icon size={17} strokeWidth={1.8} aria-hidden="true" /></span><span>{item.label}</span></NavLink> })}</div></div> : NAV_ITEMS.filter((item) => item.group === flyout.group).map((item) => {
                const Icon = item.icon
                return <NavLink key={item.to} to={item.to} className={({ isActive }) => `sidebar__link${isActive ? ' is-active' : ''}`} onClick={() => setFlyout(null)}>
                  <span className="sidebar__icon"><Icon size={19} strokeWidth={1.8} aria-hidden="true" /></span>
                  <span>{item.label}</span>
                </NavLink>
              })}
            </nav>
          </div>, document.body,
        ) : null}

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
