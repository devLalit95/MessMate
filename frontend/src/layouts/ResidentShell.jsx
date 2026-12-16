import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, ChevronDown, LogOut, Menu, Moon, PanelLeft, Settings, Shield, SlidersHorizontal, Sun, User, X } from 'lucide-react'
import { useTheme } from '../hooks/useTheme.js'
import { listOwnNotifications, logout } from '../features/auth/api.js'
import { useAuthStore } from '../features/auth/authStore.js'
import { getApiErrorMessage } from '../features/auth/errors.js'
import { Avatar } from '../components/common/data.jsx'
import { Dropdown, DropdownItem } from '../components/common/menus.jsx'
import { RESIDENT_NAV_GROUPS, getResidentPageMeta, isNavItemActive } from './residentNav.js'
import './resident-shell.css'

const SIDEBAR_STORAGE_KEY = 'messmate-resident-sidebar'

export default function ResidentShell({ user, children }) {
  const { theme, toggle } = useTheme()
  const location = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const clearUser = useAuthStore((state) => state.clearUser)
  const setLoggingOut = useAuthStore((state) => state.setLoggingOut)
  const isLoggingOut = useAuthStore((state) => state.isLoggingOut)

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return typeof localStorage !== 'undefined' && localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'collapsed'
    } catch {
      return false
    }
  })
  const [mobileOpenKey, setMobileOpenKey] = useState(null)
  const mobileOpen = mobileOpenKey === location.key
  const setMobileOpen = (open) => setMobileOpenKey(open ? location.key : null)
  const [logoutError, setLogoutError] = useState('')
  const mobileToggleRef = useRef(null)
  const closeDrawerRef = useRef(null)

  const unreadQuery = useQuery({
    queryKey: ['notifications', 'own', 'unread-badge'],
    queryFn: () => listOwnNotifications({ unreadOnly: 'true', limit: 1 }),
    staleTime: 30_000,
    meta: { sectionLoader: true },
  })

  const unreadCount = unreadQuery.data?.data?.unreadCount ?? 0
  const currentMeta = getResidentPageMeta(location.pathname)

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? 'collapsed' : 'expanded')
      } catch {
        /* ignore */
      }
      return next
    })
  }

  // Escape & focus management for mobile drawer
  useEffect(() => {
    if (!mobileOpen) return
    closeDrawerRef.current?.focus()
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileOpenKey(null)
        mobileToggleRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen])

  const handleLogout = async () => {
    if (isLoggingOut) return
    setLogoutError('')
    setLoggingOut(true)
    try {
      await Promise.all([logout(), queryClient.cancelQueries()])
      clearUser()
      queryClient.clear()
      navigate('/login', { replace: true })
    } catch (error) {
      setLoggingOut(false)
      setLogoutError(getApiErrorMessage(error))
    }
  }

  return (
    <div
      className="resident-shell"
      data-collapsed={collapsed ? 'true' : 'false'}
      data-mobile-open={mobileOpen ? 'true' : 'false'}
    >
      {/* Mobile scrim */}
      <div
        className="resident-scrim"
        aria-hidden="true"
        onClick={() => setMobileOpen(false)}
      />

      {/* Sidebar */}
      <aside
        id="resident-sidebar"
        className="resident-sidebar"
        aria-label="Resident navigation"
      >
        <div className="resident-sidebar-head">
          <Link to="/app" className="resident-brand" aria-label="MessMate resident overview">
            <span className="resident-brand-mark" aria-hidden="true">M</span>
            <span className="resident-brand-text">
              <strong>MessMate</strong>
              <small>Resident portal</small>
            </span>
          </Link>
          <button
            ref={closeDrawerRef}
            type="button"
            className="mm-iconbtn resident-drawer-close"
            aria-label="Close navigation menu"
            onClick={() => {
              setMobileOpen(false)
              mobileToggleRef.current?.focus()
            }}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <nav className="resident-nav" aria-label="Primary">
          {RESIDENT_NAV_GROUPS.map((group) => (
            <div key={group.label} className="resident-nav-group">
              <div className="resident-nav-heading">{group.label}</div>
              <ul className="resident-nav-list">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const active = isNavItemActive(item, location.pathname)
                  const showBadge = item.to === '/updates' && unreadCount > 0
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        className="resident-nav-link"
                        aria-current={active ? 'page' : undefined}
                        aria-label={collapsed ? item.label : undefined}
                        data-tooltip={collapsed ? item.label : undefined}
                        onClick={() => setMobileOpen(false)}
                      >
                        <Icon size={18} strokeWidth={active ? 2.1 : 1.8} aria-hidden="true" />
                        <span className="resident-nav-label">{item.label}</span>
                        {showBadge && (
                          <span className="resident-nav-badge" aria-label={`${unreadCount} unread`}>
                            {unreadCount > 99 ? '99+' : unreadCount}
                          </span>
                        )}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="resident-sidebar-foot">
          <Link
            to="/settings?tab=profile"
            className="resident-account-link"
            title={collapsed ? `${user?.fullName || 'Resident'} · Account Settings` : undefined}
          >
            <Avatar name={user?.fullName} size="sm" tone="success" />
            <span className="resident-account-meta">
              <strong className="resident-account-name">{user?.fullName || 'Resident'}</strong>
              <small className="resident-account-email">{user?.email || 'Resident account'}</small>
            </span>
          </Link>
        </div>
      </aside>

      {/* Main Column */}
      <div className="resident-main">
        <header className="resident-topbar">
          <div className="resident-topbar-left">
            <button
              ref={mobileToggleRef}
              type="button"
              className="mm-iconbtn resident-mobile-toggle"
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              aria-controls="resident-sidebar"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={19} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="mm-iconbtn resident-desktop-toggle"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={toggleCollapsed}
            >
              <PanelLeft size={18} aria-hidden="true" />
            </button>
            <div className="resident-topbar-title">
              <span>{currentMeta.label}</span>
            </div>
          </div>

          <div className="resident-topbar-actions">
            <button
              type="button"
              className="mm-iconbtn"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={toggle}
            >
              {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
            </button>

            <Link
              to="/updates?tab=notifications"
              className="mm-iconbtn resident-bell-link"
              aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
              title={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications'}
            >
              <Bell size={18} aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="resident-bell-count" aria-hidden="true">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>

            <Dropdown
              label="Account menu"
              trigger={({ open, toggle: toggleMenu, ...aria }) => (
                <button
                  type="button"
                  onClick={toggleMenu}
                  {...aria}
                  aria-expanded={open}
                  className="resident-user-trigger"
                >
                  <Avatar name={user?.fullName} size="sm" tone="success" />
                  <span className="resident-user-trigger-name">{user?.fullName?.split(/\s+/)[0] || 'Account'}</span>
                  <ChevronDown size={15} aria-hidden="true" className="text-muted-foreground" />
                </button>
              )}
            >
              <div className="mm-menu-head">
                <b>{user?.fullName || 'Resident'}</b>
                <small>{user?.email}</small>
              </div>
              <hr />
              <DropdownItem as={Link} to="/settings?tab=profile">
                <User size={15} aria-hidden="true" />
                <span>Profile</span>
              </DropdownItem>
              <DropdownItem as={Link} to="/settings?tab=security">
                <Shield size={15} aria-hidden="true" />
                <span>Security</span>
              </DropdownItem>
              <DropdownItem as={Link} to="/settings?tab=preferences">
                <SlidersHorizontal size={15} aria-hidden="true" />
                <span>Preferences</span>
              </DropdownItem>
              <DropdownItem as={Link} to="/settings">
                <Settings size={15} aria-hidden="true" />
                <span>Account Settings</span>
              </DropdownItem>
              <hr />
              <DropdownItem danger onClick={handleLogout}>
                <LogOut size={15} aria-hidden="true" />
                <span>{isLoggingOut ? 'Signing out…' : 'Log out'}</span>
              </DropdownItem>
            </Dropdown>
          </div>
        </header>

        <main className="resident-content">
          {logoutError && (
            <div className="mm-page-container mb-4">
              <p className="form-error" role="alert">{logoutError}</p>
            </div>
          )}
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  )
}
