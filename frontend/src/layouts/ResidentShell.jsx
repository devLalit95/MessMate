import { Link, NavLink, Outlet } from 'react-router-dom'
import { Bell, CalendarDays, ClipboardCheck, Home, Megaphone, Menu, Moon, ReceiptText, Settings, Sun, User, Utensils, Users, Vote, Wrench } from 'lucide-react'
import { useState } from 'react'
import { useTheme } from '../hooks/useTheme'
import './resident-shell.css'

const groups = [
  { label: 'Overview', links: [{ to: '/app', label: 'Home', icon: Home, end: true }] },
  { label: 'Daily living', links: [{ to: '/meals', label: 'Meals & menu', icon: Utensils }, { to: '/attendance', label: 'Attendance', icon: ClipboardCheck }, { to: '/leave', label: 'Leave requests', icon: CalendarDays }] },
  { label: 'Finances', links: [{ to: '/payments', label: 'My bills & payments', icon: ReceiptText }] },
  { label: 'Community', links: [{ to: '/voting', label: 'Voting & feedback', icon: Vote }, { to: '/complaints', label: 'Maintenance', icon: Wrench }, { to: '/guest-meals', label: 'Guest meals', icon: Users }] },
  { label: 'Account', links: [{ to: '/notifications', label: 'Notifications', icon: Bell }, { to: '/announcements', label: 'Announcements', icon: Megaphone }, { to: '/profile', label: 'My profile', icon: User }, { to: '/settings', label: 'Settings', icon: Settings }] },
]

export default function ResidentShell({ nav, more = [], user, children }) {
  const { theme, toggle } = useTheme()
  const [collapsed, setCollapsed] = useState(false)
  return (
    <div className={`resident-layout${collapsed ? ' resident-layout-collapsed' : ''}`}>
      <aside className="resident-sidebar" aria-label="Resident navigation">
        <Link to="/app" className="resident-brand">MessMate.<small>Resident portal</small></Link>
        {groups.map((group) => <div key={group.label} className="resident-nav-group"><div className="resident-nav-heading">{group.label}</div>{group.links.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className="resident-nav-link" title={collapsed ? label : undefined}><Icon size={18} aria-hidden="true" /><span>{label}</span></NavLink>)}</div>)}
        <Link to="/profile" className="resident-account"><span className="resident-avatar">{user?.fullName?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'R'}</span><span>{user?.fullName}<small>My profile</small></span></Link>
      </aside>
      <div className="resident-main">
        <header className="resident-topbar">
          <button className="mm-iconbtn resident-collapse" type="button" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed(!collapsed)}><Menu size={19} /></button>
          <Link to="/app" className="resident-top-brand">MessMate</Link>
          <div className="resident-top-actions"><button className="mm-iconbtn" type="button" aria-label="Toggle theme" onClick={toggle}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button><Link className="mm-iconbtn" to="/notifications" aria-label="Notifications"><Bell size={18} /></Link><Link className="resident-avatar" to="/profile" aria-label="My profile">{user?.fullName?.trim().charAt(0).toUpperCase() || 'R'}</Link></div>
        </header>
        <div className="resident-content">{children ?? <Outlet />}</div>
      </div>
      <nav className="resident-mobile-nav" aria-label="Mobile navigation">{nav.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end}><Icon size={19} aria-hidden="true" /><span>{label}</span></NavLink>)}<details className="resident-mobile-more"><summary><Menu size={19} aria-hidden="true" /><span>More</span></summary><div>{more.map((item) => <NavLink key={item.to} to={item.to} onClick={(event) => { event.currentTarget.closest('details').open = false }}>{item.label}</NavLink>)}</div></details></nav>
    </div>
  )
}
