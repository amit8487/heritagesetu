import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import brandMark from '../../assets/heritagesetu-mark.svg'
import { useAuth } from '../../hooks/useAuth.js'
import { getLoginPathForRole } from '../../services/authService.js'
import { Button } from '../ui'
import styles from './DashboardLayout.module.css'

export function DashboardLayout({
  portalName = 'Workspace',
  portalEyebrow = 'HeritageSetu Portal',
  navItems = [],
  accountLabel,
  accountRole,
  logoutPath,
  onLogout,
  headerActions,
  children,
}) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user, role, logout } = useAuth()
  const [openPath, setOpenPath] = useState(null)
  const menuButtonRef = useRef(null)
  const isSidebarOpen = openPath === pathname

  const displayAccountLabel = user?.email || accountLabel || 'Signed-in Account'
  const displayAccountRole =
    role === 'seller'
      ? 'Seller account'
      : role === 'admin'
        ? 'Administrator account'
        : accountRole || 'Authenticated'
  const resolvedLogoutPath = logoutPath || getLoginPathForRole(role)

  useEffect(() => {
    if (!isSidebarOpen) return undefined

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpenPath(null)
        menuButtonRef.current?.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isSidebarOpen])

  function handleOpenSidebar() {
    setOpenPath(pathname)
  }

  function handleCloseSidebar() {
    setOpenPath(null)
  }

  function handleLogoutClick() {
    setOpenPath(null)
    if (typeof onLogout === 'function') {
      onLogout()
      return
    }
    navigate(resolvedLogoutPath, { replace: true, state: { loggedOut: true } })
    logout()
  }

  return (
    <div className={styles.shell}>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      {isSidebarOpen ? (
        <button
          type="button"
          className={[styles.backdrop, styles.backdropVisible].join(' ')}
          aria-label="Close navigation drawer"
          onClick={handleCloseSidebar}
        />
      ) : null}

      <aside
        id="dashboard-sidebar"
        className={[
          styles.sidebar,
          isSidebarOpen ? styles.sidebarOpen : '',
        ]
          .filter(Boolean)
          .join(' ')}
        aria-label={`${portalName} sidebar`}
      >
        <div className={styles.sidebarAccent} aria-hidden="true" />
        <div className={styles.sidebarHeader}>
          <Link className={styles.brand} to="/" onClick={handleCloseSidebar}>
            <img src={brandMark} width="24" height="24" alt="" />
            <span>HeritageSetu</span>
          </Link>
          <button
            type="button"
            className={styles.closeButton}
            aria-label="Close navigation drawer"
            onClick={handleCloseSidebar}
          >
            ✕
          </button>
        </div>

        <div className={styles.portalMeta}>
          <p className={styles.portalEyebrow}>{portalEyebrow}</p>
          <p className={styles.portalTitle}>{portalName}</p>
        </div>

        <nav
          className={styles.sidebarNav}
          aria-label={`${portalName} navigation`}
        >
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={styles.navLink}
              onClick={handleCloseSidebar}
            >
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.accountBox}>
            <p className={styles.accountLabel}>{displayAccountLabel}</p>
            <p className={styles.accountRole}>{displayAccountRole}</p>
          </div>

          <Button
            variant="outline"
            size="sm"
            fullWidth
            onClick={handleLogoutClick}
          >
            Sign Out
          </Button>

          <Link
            to="/"
            className={styles.backLink}
            onClick={handleCloseSidebar}
          >
            ← Back to Home
          </Link>
        </div>
      </aside>

      <div className={styles.workspace}>
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button
              ref={menuButtonRef}
              type="button"
              className={styles.menuButton}
              aria-expanded={isSidebarOpen}
              aria-controls="dashboard-sidebar"
              aria-label="Open dashboard navigation"
              onClick={handleOpenSidebar}
            >
              <span>Menu</span>
            </button>
            <p className={styles.topbarTitle}>{portalName}</p>
          </div>

          <div className={styles.topbarRight}>
            <span className={styles.topbarAccount}>{displayAccountLabel}</span>
            {headerActions}
          </div>
        </header>

        <main id="main-content" className={styles.main} tabIndex={-1}>
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  )
}

export default DashboardLayout
