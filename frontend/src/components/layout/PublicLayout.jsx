import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import brandMark from '../../assets/heritagesetu-mark.svg'
import { useAuth } from '../../hooks/useAuth.js'
import { getLoginPathForRole } from '../../services/authService.js'
import styles from './PublicLayout.module.css'

const PUBLIC_NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/crafts', label: 'Explore Crafts' },
  { to: '/guide', label: 'Cultural Guide' },
]

function getRoleNavItem(role) {
  if (role === 'consumer') return { to: '/orders', label: 'My Orders' }
  if (role === 'seller') return { to: '/seller', label: 'Seller Portal' }
  if (role === 'admin') return { to: '/admin', label: 'Admin Portal' }
  return null
}

function MenuIcon({ isOpen }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {isOpen ? (
        <path
          d="M6 6L18 18M18 6L6 18"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M4 7H20M4 12H20M4 17H20"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
    </svg>
  )
}

export function PublicLayout({ children }) {
  const { pathname, hash } = useLocation()
  const navigate = useNavigate()
  const { isAuthenticated, role, logout } = useAuth()
  const [openPath, setOpenPath] = useState(null)
  const menuButtonRef = useRef(null)
  const isMobileMenuOpen = openPath === pathname

  useEffect(() => {
    if (hash) return
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [pathname, hash])

  const roleNavItem = isAuthenticated ? getRoleNavItem(role) : null
  const primaryNavItems = isAuthenticated
    ? roleNavItem
      ? [...PUBLIC_NAV_ITEMS, roleNavItem]
      : PUBLIC_NAV_ITEMS
    : [...PUBLIC_NAV_ITEMS, { to: '/login', label: 'Sign In' }]

  const sellerPortalTarget =
    isAuthenticated && role === 'seller' ? '/seller' : '/seller/login'

  const footerLinks = isAuthenticated
    ? [
        ...(roleNavItem ? [roleNavItem] : []),
        { to: '/crafts', label: 'Explore Crafts' },
        { to: '/guide', label: 'Cultural Guide' },
        { to: sellerPortalTarget, label: 'Seller Portal' },
      ]
    : [
        { to: '/register', label: 'Create Account' },
        { to: '/seller/register', label: 'Become a Seller' },
        { to: sellerPortalTarget, label: 'Seller Portal' },
      ]

  useEffect(() => {
    if (!isMobileMenuOpen) return undefined

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpenPath(null)
        menuButtonRef.current?.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isMobileMenuOpen])

  function handleToggleMenu() {
    setOpenPath((prev) => (prev === pathname ? null : pathname))
  }

  function handleCloseMenu() {
    setOpenPath(null)
  }

  function handleLogout() {
    setOpenPath(null)
    const redirectLogin = getLoginPathForRole(role)
    navigate(redirectLogin, { replace: true, state: { loggedOut: true } })
    logout()
  }

  return (
    <div className={styles.shell}>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className={styles.header}>
        <div className={styles.accentBar} aria-hidden="true" />
        <div className={styles.headerInner}>
          <Link className={styles.brand} to="/" onClick={handleCloseMenu}>
            <img src={brandMark} width="28" height="28" alt="" />
            <span>HeritageSetu</span>
          </Link>

          <nav className={styles.desktopNav} aria-label="Primary navigation">
            {primaryNavItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={styles.navLink}
              >
                {item.label}
              </NavLink>
            ))}
            {isAuthenticated ? (
              <button
                type="button"
                className={styles.logoutNavButton}
                onClick={handleLogout}
              >
                Sign Out
              </button>
            ) : null}
          </nav>

          <button
            ref={menuButtonRef}
            type="button"
            className={styles.menuButton}
            aria-expanded={isMobileMenuOpen}
            aria-controls="public-mobile-navigation"
            aria-label={
              isMobileMenuOpen
                ? 'Close navigation menu'
                : 'Open navigation menu'
            }
            onClick={handleToggleMenu}
          >
            <MenuIcon isOpen={isMobileMenuOpen} />
            <span>{isMobileMenuOpen ? 'Close' : 'Menu'}</span>
          </button>
        </div>

        <div
          id="public-mobile-navigation"
          className={[
            styles.mobileDrawer,
            isMobileMenuOpen ? styles.mobileDrawerOpen : '',
          ]
            .filter(Boolean)
            .join(' ')}
          hidden={!isMobileMenuOpen}
        >
          <nav className={styles.mobileNav} aria-label="Mobile navigation">
            {primaryNavItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={styles.mobileLink}
                onClick={handleCloseMenu}
              >
                {item.label}
              </NavLink>
            ))}
            {isAuthenticated ? (
              <button
                type="button"
                className={styles.mobileLogoutButton}
                onClick={handleLogout}
              >
                Sign Out
              </button>
            ) : null}
          </nav>

          <div className={styles.mobileSecondaryLinks}>
            {footerLinks.map((item) => (
              <Link key={item.to} to={item.to} onClick={handleCloseMenu}>
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </header>

      <main id="main-content" className={styles.main} tabIndex={-1}>
        {children ?? <Outlet />}
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <p className={styles.footerNote}>
            HeritageSetu — ODOP &amp; Cultural Heritage Marketplace
          </p>
          <nav className={styles.footerLinks} aria-label="Footer navigation">
            {footerLinks.map((item) => (
              <Link key={item.to} to={item.to}>
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  )
}

export default PublicLayout
