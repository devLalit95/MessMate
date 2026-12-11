import { Link, NavLink, Outlet } from 'react-router-dom'
import { Bell, Menu, Moon, Sun } from 'lucide-react'
import { useTheme } from '../hooks/useTheme'

// nav: [{ to: '/app', label: 'Home', icon: Home, end: true }, ...]  (keep to 5 items for the mobile tab bar)
export default function ResidentShell({ nav, more = [], children }) {
  const { theme, toggle } = useTheme()
  return (
    <div className="mm-resident">
      <header className="mm-resident-bar">
        <Link to="/app" className="mm-brand mm-resident-brand">MessMate</Link>
        <nav className="mm-tabbar" aria-label="Main">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className="mm-tab">
              {n.icon && <n.icon size={20} aria-hidden />}<span>{n.label}</span>
            </NavLink>
          ))}
          <details className="mm-resident-more"><summary className="mm-tab"><Menu size={20} aria-hidden /><span>More</span></summary><div className="mm-resident-more-menu">{more.map((item) => <NavLink key={item.to} to={item.to} onClick={(event) => { event.currentTarget.closest('details').open = false }}>{item.label}</NavLink>)}</div></details>
        </nav>
        <Link className="mm-iconbtn" to="/notifications" aria-label="Notifications"><Bell size={18} /></Link>
        <button className="mm-iconbtn" type="button" aria-label="Toggle theme" onClick={toggle}>
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </header>
      <div className="mm-resident-body">{children ?? <Outlet />}</div>
    </div>
  )
}
