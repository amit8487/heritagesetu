import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import brandMark from '../../assets/heritagesetu-mark.svg'
import { useAuth } from '../../hooks/useAuth.js'
import { getLoginPathForRole } from '../../services/authService.js'
import { Button } from '../ui'
import styles from './DashboardLayout.module.css'

function DefaultNavIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  )
}

function LockIcon({ size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  )
}

function SidebarToggleIcon({ collapsed }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <line x1="9" y1="4" x2="9" y2="20" />
      {collapsed ? (
        <polyline points="13 9 16 12 13 15" />
      ) : (
        <polyline points="16 9 13 12 16 15" />
      )}
    </svg>
  )
}

function AccountUserIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20a8 8 0 0 1 16 0" />
    </svg>
  )
}

function LogoutIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  )
}

function HomeIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
    </svg>
  )
}

function getAvatarInitials(name, fallbackEmail = '') {
  const cleanName = typeof name === 'string' ? name.trim() : ''
  if (cleanName) {
    const parts = cleanName.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    }
    return parts[0].slice(0, 2).toUpperCase()
  }
  const emailLocal =
    typeof fallbackEmail === 'string' ? fallbackEmail.trim().split('@')[0] : ''
  return emailLocal ? emailLocal.slice(0, 2).toUpperCase() : 'S'
}

export function DashboardLayout({
  portalName = 'Workspace',
  portalEyebrow = 'HeritageSetu Portal',
  navItems = [],
  accountLabel,
  accountRole,
  logoutPath,
  onLogout,
  headerActions,
  showHeaderAvatar = false,
  headerAvatarUrl = null,
  headerAvatarName = '',
  headerAvatarTo = null,
  onLockedNavClick,
  children,
}) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user, role, logout } = useAuth()
  const [openPath, setOpenPath] = useState(null)
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null)
  const menuButtonRef = useRef(null)
  const isSidebarOpen = openPath === pathname

  const displayAccountLabel = user?.email || accountLabel || 'Signed-in Account'
  const resolvedHeaderName = headerAvatarName || accountLabel || displayAccountLabel
  const showHeaderAvatarImg =
    Boolean(headerAvatarUrl) && failedAvatarUrl !== headerAvatarUrl
  const headerInitials = getAvatarInitials(resolvedHeaderName, user?.email || '')
  const headerAvatarTooltip =
    user?.email && resolvedHeaderName !== user.email
      ? `${resolvedHeaderName} (${user.email})`
      : displayAccountLabel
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

  function handleToggleCollapse() {
    setIsCollapsed((prev) => !prev)
  }

  function handleLockedClick(item) {
    setOpenPath(null)
    if (typeof item.onLockedClick === 'function') {
      item.onLockedClick(item)
    }
    if (typeof onLockedNavClick === 'function') {
      onLockedNavClick(item)
    }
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
    <div
      className={[styles.shell, isCollapsed ? styles.shellCollapsed : '']
        .filter(Boolean)
        .join(' ')}
    >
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
          <Link
            className={styles.brand}
            to="/"
            aria-label="HeritageSetu Home"
            title={isCollapsed ? 'HeritageSetu' : undefined}
            onClick={handleCloseSidebar}
          >
            <img src={brandMark} width="24" height="24" alt="" />
            <span className={styles.brandText}>HeritageSetu</span>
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
          {navItems.map((item) => {
            const navIcon = item.icon || <DefaultNavIcon />
            if (item.locked) {
              const lockedTitle =
                item.lockedMessage || `${item.label} — Waiting for approval`
              return (
                <button
                  key={item.to}
                  type="button"
                  className={[styles.navLink, styles.navLinkLocked].join(' ')}
                  aria-disabled="true"
                  aria-label={`${item.label} (Locked)`}
                  title={isCollapsed ? `${item.label} (Locked)` : lockedTitle}
                  onClick={() => handleLockedClick(item)}
                >
                  <span className={styles.navIconWrap} aria-hidden="true">
                    {navIcon}
                    <span className={styles.collapsedLockPip}>
                      <LockIcon size={10} />
                    </span>
                  </span>
                  <span className={styles.navLabel}>{item.label}</span>
                  <span className={styles.navLockBadge} aria-hidden="true">
                    <LockIcon size={14} />
                  </span>
                </button>
              )
            }

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={styles.navLink}
                aria-label={isCollapsed ? item.label : undefined}
                title={isCollapsed ? item.label : undefined}
                onClick={handleCloseSidebar}
              >
                <span className={styles.navIconWrap} aria-hidden="true">
                  {navIcon}
                </span>
                <span className={styles.navLabel}>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className={styles.sidebarFooter}>
          <div
            className={styles.accountBox}
            title={`${displayAccountLabel} (${displayAccountRole})`}
            aria-label={`Signed in as ${displayAccountLabel}, ${displayAccountRole}`}
          >
            <span className={styles.accountCollapsedIcon} aria-hidden="true">
              <AccountUserIcon />
            </span>
            <div className={styles.accountDetails}>
              <p className={styles.accountLabel} title={displayAccountLabel}>
                {displayAccountLabel}
              </p>
              <p className={styles.accountRole}>{displayAccountRole}</p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            fullWidth
            className={styles.logoutButton}
            aria-label="Sign Out"
            title={isCollapsed ? 'Sign Out' : undefined}
            onClick={handleLogoutClick}
          >
            <span className={styles.footerActionContent}>
              <span className={styles.footerActionIcon} aria-hidden="true">
                <LogoutIcon />
              </span>
              <span className={styles.footerActionLabel}>Sign Out</span>
            </span>
          </Button>

          <Link
            to="/"
            className={styles.backLink}
            aria-label="Back to Home"
            title={isCollapsed ? 'Back to Home' : undefined}
            onClick={handleCloseSidebar}
          >
            <span className={styles.footerActionIcon} aria-hidden="true">
              <HomeIcon />
            </span>
            <span className={styles.footerActionLabel}>← Back to Home</span>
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
            <button
              type="button"
              className={styles.collapseButton}
              aria-expanded={!isCollapsed}
              aria-controls="dashboard-sidebar"
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={handleToggleCollapse}
            >
              <SidebarToggleIcon collapsed={isCollapsed} />
            </button>
            <p className={styles.topbarTitle}>{portalName}</p>
          </div>

          <div className={styles.topbarRight}>
            {showHeaderAvatar ? (
              headerAvatarTo ? (
                <Link
                  to={headerAvatarTo}
                  className={styles.topbarAvatarLink}
                  title={headerAvatarTooltip}
                  aria-label={`Open profile for ${headerAvatarTooltip}`}
                >
                  <span
                    className={[
                      styles.topbarAvatar,
                      showHeaderAvatarImg
                        ? styles.topbarAvatarWithImage
                        : styles.topbarAvatarInitials,
                    ].join(' ')}
                  >
                    {showHeaderAvatarImg ? (
                      <img
                        src={headerAvatarUrl}
                        alt=""
                        className={styles.topbarAvatarImg}
                        onError={() => setFailedAvatarUrl(headerAvatarUrl)}
                      />
                    ) : (
                      headerInitials
                    )}
                  </span>
                </Link>
              ) : (
                <span
                  className={[
                    styles.topbarAvatar,
                    showHeaderAvatarImg
                      ? styles.topbarAvatarWithImage
                      : styles.topbarAvatarInitials,
                  ].join(' ')}
                  role="img"
                  title={headerAvatarTooltip}
                  aria-label={headerAvatarTooltip}
                >
                  {showHeaderAvatarImg ? (
                    <img
                      src={headerAvatarUrl}
                      alt=""
                      className={styles.topbarAvatarImg}
                      onError={() => setFailedAvatarUrl(headerAvatarUrl)}
                    />
                  ) : (
                    headerInitials
                  )}
                </span>
              )
            ) : (
              <span className={styles.topbarAccount} title={displayAccountLabel}>
                {displayAccountLabel}
              </span>
            )}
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
