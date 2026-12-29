import { useEffect, useId, useRef, useState } from 'react'
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.js'
import { getLoginPathForRole } from '../../services/authService.js'
import styles from './PublicLayout.module.css'

const HEADER_TOP_SAFE_ZONE_PX = 72
const SCROLL_DIRECTION_THRESHOLD_PX = 10
const SCROLL_ELEVATION_THRESHOLD_PX = 8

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

function SearchIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
      <path
        d="M16.5 16.5L21 21"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function PublicLayout({ children }) {
  const { pathname, search, hash } = useLocation()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { isAuthenticated, role, logout } = useAuth()
  const navbarSearchId = useId()

  const routeKey = `${pathname}${search}`
  const [openPath, setOpenPath] = useState(null)
  const [isHeaderFocused, setIsHeaderFocused] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const [scrollHiddenState, setScrollHiddenState] = useState({
    routeKey,
    hidden: false,
  })

  const headerRef = useRef(null)
  const menuButtonRef = useRef(null)
  const searchInputRef = useRef(null)
  const lastScrollYRef = useRef(0)
  const routeKeyRef = useRef(routeKey)
  const lockOpenRef = useRef(false)

  const isMobileMenuOpen = openPath === pathname
  const isScrollHidden =
    scrollHiddenState.routeKey === routeKey ? scrollHiddenState.hidden : false
  const isHeaderHidden =
    isScrollHidden && !isMobileMenuOpen && !isHeaderFocused

  // Synchronize navbar input with /crafts?q= without calling setState inside useEffect
  const urlSearchQuery =
    pathname === '/crafts' ? searchParams.get('q') || '' : ''
  const urlQueryKey = `${pathname}:${urlSearchQuery}`
  const [searchDraft, setSearchDraft] = useState({
    key: urlQueryKey,
    value: urlSearchQuery,
  })
  const searchValue =
    searchDraft.key === urlQueryKey ? searchDraft.value : urlSearchQuery

  useEffect(() => {
    routeKeyRef.current = routeKey
  }, [routeKey])

  useEffect(() => {
    lockOpenRef.current = isMobileMenuOpen || isHeaderFocused
  }, [isMobileMenuOpen, isHeaderFocused])

  useEffect(() => {
    if (hash) return
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [pathname, hash])

  useEffect(() => {
    const getClampedScrollY = () =>
      Math.max(0, window.scrollY || window.pageYOffset || 0)

    lastScrollYRef.current = getClampedScrollY()
    let frameId = null

    const updateHeaderScrollState = () => {
      frameId = null
      const activeRouteKey = routeKeyRef.current
      const currentY = getClampedScrollY()

      const nextScrolled = currentY > SCROLL_ELEVATION_THRESHOLD_PX
      setIsScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled))

      if (lockOpenRef.current || currentY <= HEADER_TOP_SAFE_ZONE_PX) {
        lastScrollYRef.current = currentY
        setScrollHiddenState((prev) =>
          !prev.hidden && prev.routeKey === activeRouteKey
            ? prev
            : { routeKey: activeRouteKey, hidden: false },
        )
        return
      }

      const delta = currentY - lastScrollYRef.current
      if (Math.abs(delta) < SCROLL_DIRECTION_THRESHOLD_PX) {
        return
      }

      lastScrollYRef.current = currentY
      const nextHidden = delta > 0
      setScrollHiddenState((prev) =>
        prev.hidden === nextHidden && prev.routeKey === activeRouteKey
          ? prev
          : { routeKey: activeRouteKey, hidden: nextHidden },
      )
    }

    // Schedule initial/route-change elevation sync safely in rAF
    frameId = window.requestAnimationFrame(updateHeaderScrollState)

    const handleScroll = () => {
      if (frameId !== null) return
      frameId = window.requestAnimationFrame(updateHeaderScrollState)
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId)
      }
      window.removeEventListener('scroll', handleScroll)
    }
  }, [routeKey])

  const roleNavItem = isAuthenticated ? getRoleNavItem(role) : null

  const primaryNavItems = isAuthenticated
    ? roleNavItem
      ? [...PUBLIC_NAV_ITEMS, roleNavItem]
      : PUBLIC_NAV_ITEMS
    : PUBLIC_NAV_ITEMS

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

  function handleHeaderBlurCapture(event) {
    if (
      headerRef.current &&
      !headerRef.current.contains(event.relatedTarget)
    ) {
      setIsHeaderFocused(false)
    }
  }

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

  function handleSearchChange(event) {
    setSearchDraft({ key: urlQueryKey, value: event.target.value })
  }

  function handleSearchSubmit(event) {
    event.preventDefault()
    setOpenPath(null)
    const trimmed = searchValue.trim()

    if (!trimmed) {
      if (pathname === '/crafts') {
        const nextParams = new URLSearchParams(searchParams)
        nextParams.delete('q')
        nextParams.delete('craft')
        const nextSearch = nextParams.toString()
        navigate(nextSearch ? `/crafts?${nextSearch}` : '/crafts')
      } else {
        navigate('/crafts')
      }
      return
    }

    const nextParams =
      pathname === '/crafts'
        ? new URLSearchParams(searchParams)
        : new URLSearchParams()
    nextParams.delete('craft')
    nextParams.set('q', trimmed)
    navigate(`/crafts?${nextParams.toString()}`)
  }

  function handleClearSearch() {
    if (pathname === '/crafts' && urlSearchQuery) {
      const nextParams = new URLSearchParams(searchParams)
      nextParams.delete('q')
      nextParams.delete('craft')
      const nextSearch = nextParams.toString()
      const nextUrlQuery = ''
      setSearchDraft({
        key: `${pathname}:${nextUrlQuery}`,
        value: '',
      })
      navigate(nextSearch ? `/crafts?${nextSearch}` : '/crafts', {
        replace: true,
      })
    } else {
      setSearchDraft({ key: urlQueryKey, value: '' })
    }
    searchInputRef.current?.focus()
  }

  return (
    <div className={styles.shell}>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <header
        ref={headerRef}
        className={[
          styles.header,
          isScrolled ? styles.headerScrolled : '',
          isHeaderHidden ? styles.headerHidden : '',
        ]
          .filter(Boolean)
          .join(' ')}
        onFocusCapture={() => setIsHeaderFocused(true)}
        onBlurCapture={handleHeaderBlurCapture}
      >
        <div className={styles.accentBar} aria-hidden="true" />
        <div className={styles.headerInner}>
          <Link
            className={styles.brand}
            to="/"
            onClick={handleCloseMenu}
            aria-label="HeritageSetu home"
          >
            <img
              src="/brand/heritagesetu-symbol.png"
              width="512"
              height="512"
              className={styles.brandMark}
              alt=""
            />
            <span>HeritageSetu</span>
          </Link>

          <form
            role="search"
            className={styles.searchForm}
            aria-label="Search craft catalog"
            onSubmit={handleSearchSubmit}
          >
            <label htmlFor={navbarSearchId} className="sr-only">
              Search crafts
            </label>
            <input
              id={navbarSearchId}
              ref={searchInputRef}
              type="search"
              name="q"
              className={styles.searchInput}
              placeholder="Search crafts, sarees, attar, brass..."
              value={searchValue}
              onChange={handleSearchChange}
              autoComplete="off"
            />
            {searchValue ? (
              <button
                type="button"
                className={styles.searchClearButton}
                aria-label="Clear search"
                onClick={handleClearSearch}
              >
                <span aria-hidden="true">×</span>
              </button>
            ) : null}
            <button
              type="submit"
              className={styles.searchSubmitButton}
              aria-label="Submit craft search"
            >
              <SearchIcon />
            </button>
          </form>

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
            ) : (
              <NavLink to="/login" className={styles.navLink}>
                Sign In
              </NavLink>
            )}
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
            ) : (
              <NavLink
                to="/login"
                className={styles.mobileLink}
                onClick={handleCloseMenu}
              >
                Sign In
              </NavLink>
            )}
          </nav>
        </div>
      </header>

      <main id="main-content" className={styles.main} tabIndex={-1}>
        {children ?? <Outlet />}
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div className={styles.footerIdentity}>
            <Link className={styles.brand} to="/" aria-label="HeritageSetu home">
              <img
                src="/brand/heritagesetu-symbol.png"
                width="512"
                height="512"
                className={styles.footerMark}
                alt=""
              />
              <span className={styles.footerBrand}>HeritageSetu</span>
            </Link>
            <span className={styles.footerDivider} aria-hidden="true">
              ·
            </span>
            <p className={styles.footerNote}>
              Connecting Uttar Pradesh craft artisans directly with discerning
              buyers.
            </p>
          </div>
          <p className={styles.footerCopyright}>
            &copy; 2026 HeritageSetu &middot; Uttar Pradesh ODOP Cultural
            Heritage
          </p>
        </div>
      </footer>
    </div>
  )
}

export default PublicLayout
