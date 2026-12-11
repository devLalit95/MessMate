import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { Bell, ChevronDown } from 'lucide-react'
import { Avatar } from './data'

const Ctx = createContext(() => {})

/** trigger: render prop ({ open, toggle }) => node  or a node-less usage via `label`. */
export function Dropdown({ trigger, children, align = 'right', wide = false, label = 'Menu' }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const out = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    const esc = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', out); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', out); document.removeEventListener('keydown', esc) }
  }, [open])
  return (
    <Ctx.Provider value={() => setOpen(false)}>
      <div className="mm-dropdown" ref={ref}>
        {trigger({ open, toggle: () => setOpen((o) => !o), 'aria-haspopup': 'menu', 'aria-expanded': open, 'aria-label': label })}
        {open && <div className={`mm-menu ${wide ? 'mm-menu-wide' : ''}`} data-align={align} role="menu">{children}</div>}
      </div>
    </Ctx.Provider>
  )
}

/** Pass `as={Link}` + `to` for routes, or onClick for actions. Closes the menu after click. */
export function DropdownItem({ as: Cmp = 'button', danger, onClick, children, ...p }) {
  const close = useContext(Ctx)
  return <Cmp role="menuitem" className="mm-menu-item" data-danger={danger || undefined} type={Cmp === 'button' ? 'button' : undefined}
    onClick={(e) => { onClick?.(e); close() }} {...p}>{children}</Cmp>
}
export const DropdownSeparator = () => <hr />

/** user: { fullName, email }  links: [{ label, to }] */
export function ProfileMenu({ user, links = [], onLogout, linkAs }) {
  return (
    <Dropdown label="Account menu" trigger={({ open, toggle, ...a }) => (
      <button type="button" onClick={toggle} {...a} aria-expanded={open} className="flex items-center gap-2 rounded-full p-1 pr-2 hover:bg-muted">
        <Avatar name={user?.fullName} size="sm" /><ChevronDown size={16} aria-hidden /></button>)}>
      <div className="mm-menu-head"><b>{user?.fullName}</b><small>{user?.email}</small></div><hr />
      {links.map((l) => <DropdownItem key={l.to} as={linkAs} to={l.to}>{l.label}</DropdownItem>)}
      {links.length > 0 && <hr />}
      <DropdownItem danger onClick={onLogout}>Log out</DropdownItem>
    </Dropdown>
  )
}

/** count: unread number. children: <NotificationList/> */
export function NotificationBell({ count = 0, children, footer }) {
  return (
    <Dropdown wide label={`Notifications${count ? `, ${count} unread` : ''}`} trigger={({ open, toggle, ...a }) => (
      <button type="button" className="mm-iconbtn" onClick={toggle} {...a} aria-expanded={open}><Bell size={18} aria-hidden />{count > 0 && <span className="mm-pip" />}</button>)}>
      <div className="mm-menu-head"><b>Notifications</b></div>
      <div style={{ maxHeight: 340, overflow: 'auto', padding: '0 6px' }}>{children}</div>
      {footer && <><hr />{footer}</>}
    </Dropdown>
  )
}
