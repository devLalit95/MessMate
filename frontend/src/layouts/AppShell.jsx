import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { Menu, Moon, PanelLeft, Sun } from 'lucide-react'
import { useTheme } from '../hooks/useTheme'
import { Breadcrumbs } from '../components/common/navigation'
import { SearchInput } from '../components/common/forms'
import { NotificationBell, ProfileMenu } from '../components/common/menus'
import { NotificationList, Avatar } from '../components/common/data'
import { Link } from 'react-router-dom'

/**
 * nav: [{ section: 'Finance' }, { to, label, icon: Icon, end?, badge? }, ...]
 * user: { fullName, email }
 * breadcrumbs: [{ label, to? }]  (optional)
 * search: { value, onChange, placeholder } (optional)
 * notifications: { items, unread, onRead, footer } (optional)
 * profileLinks: [{ label, to }]
 */
export default function AppShell({ nav, user, onLogout, breadcrumbs, search, notifications, profileLinks = [], topbarRight, children }) {
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(() => typeof localStorage !== 'undefined' && localStorage.getItem('messmate-sidebar') === '1')
  const { theme, toggle } = useTheme()
  const toggleCollapsed = () => setCollapsed((c) => { localStorage.setItem('messmate-sidebar', c ? '0' : '1'); return !c })

  return (
    <div className="mm-shell" data-collapsed={collapsed}>
      <div className="mm-scrim" data-open={open} onClick={() => setOpen(false)} />
      <aside className="mm-sidebar" data-open={open}>
        <div className="mm-brand"><span className="mm-brand-full">MessMate<small>Smarter Mess Management</small></span><span className="mm-brand-mini">M</span></div>
        <nav className="mm-nav" aria-label="Main">
          {nav.map((n, i) => n.section
            ? <span key={i} className="mm-label mm-nav-section">{n.section}</span>
            : (
              <NavLink key={n.to} to={n.to} end={n.end} className="mm-nav-item" title={collapsed ? n.label : undefined} onClick={() => setOpen(false)}>
                {n.icon && <n.icon size={18} aria-hidden />}<span className="mm-nav-label">{n.label}</span>
                {n.badge > 0 && <span className="mm-nav-badge">{n.badge}</span>}
              </NavLink>))}
        </nav>
        <div className="mm-usercard"><Avatar name={user?.fullName} size="sm" /><div className="mm-usertext">{user?.fullName}<small>{user?.email}</small></div></div>
      </aside>
      <div className="mm-main">
        <header className="mm-topbar">
          <div className="flex items-center gap-2">
            <button type="button" className="mm-iconbtn mm-menu-btn" aria-label="Open menu" onClick={() => setOpen(true)}><Menu size={20} /></button>
            <button type="button" className="mm-iconbtn hidden lg:inline-grid" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={toggleCollapsed}><PanelLeft size={18} /></button>
            {breadcrumbs && <Breadcrumbs items={breadcrumbs} as={Link} />}
          </div>
          <div className="mm-topbar-right">
            {search && <div className="mm-topbar-search"><SearchInput value={search.value} onChange={search.onChange} placeholder={search.placeholder || 'Search…'} /></div>}
            {topbarRight}
            {notifications && (
              <NotificationBell count={notifications.unread} footer={notifications.footer}>
                <NotificationList items={notifications.items} onRead={notifications.onRead} /></NotificationBell>)}
            <button type="button" className="mm-iconbtn" aria-label="Toggle theme" onClick={toggle}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
            <ProfileMenu user={user} links={profileLinks} onLogout={onLogout} linkAs={Link} />
          </div>
        </header>
        <div className="mm-page">{children ?? <Outlet />}</div>
      </div>
    </div>
  )
}
