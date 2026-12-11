import { NavLink, Outlet } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/hooks/useTheme'

// nav: [{ to: '/app', label: 'Home', icon: Home, end: true }, ...]  (keep to 5 items for the mobile tab bar)
export default function ResidentShell({ nav }) {
  const { theme, toggle } = useTheme()
  return (
    <div className="mm-resident">
      <header className="mm-resident-bar">
        <span className="mm-brand" style={{ fontSize: 20, padding: 0 }}>MessMate</span>
        <nav className="mm-tabbar" aria-label="Main">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className="mm-tab">
              {n.icon && <n.icon size={20} aria-hidden />}<span>{n.label}</span>
            </NavLink>
          ))}
        </nav>
        <button className="p-2 rounded-md hover:bg-muted" aria-label="Toggle theme" onClick={toggle}>
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </header>
      <main className="mm-resident-body"><Outlet /></main>
    </div>
  )
}
