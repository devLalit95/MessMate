import { addDays, format, isSameDay } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'

/** items: [{ label, to? }]  last item is the current page. Pass `as={Link}` from react-router. */
export function Breadcrumbs({ items, as: Cmp = 'a' }) {
  return (
    <nav className="mm-crumbs" aria-label="Breadcrumb">
      {items.map((it, i) => {
        const last = i === items.length - 1
        return (
          <span key={i} className="contents">
            {last || !it.to ? <b aria-current={last ? 'page' : undefined}>{it.label}</b>
              : <Cmp {...(Cmp === 'a' ? { href: it.to } : { to: it.to })}>{it.label}</Cmp>}
            {!last && <span aria-hidden>/</span>}
          </span>
        )
      })}
    </nav>
  )
}

/** tabs: [{ value, label, count? }]  Controlled. Render your own panels based on `value`. */
export function Tabs({ tabs, value, onChange, className = '', idPrefix, label }) {
  const idx = tabs.findIndex((t) => t.value === value)
  const onKey = (e) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    const n = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1
      : (idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
    e.currentTarget.querySelectorAll('[role="tab"]')[n]?.focus()
    onChange(tabs[n].value)
  }
  return (
    <div className={`mm-utabs ${className}`} role="tablist" aria-label={label} onKeyDown={onKey}>
      {tabs.map((t) => (
        <button key={t.value} type="button" role="tab" className="mm-utab" aria-selected={t.value === value}
          id={idPrefix ? `${idPrefix}-tab-${t.value}` : undefined}
          aria-controls={idPrefix ? `${idPrefix}-panel-${t.value}` : undefined}
          tabIndex={t.value === value ? 0 : -1} onClick={() => onChange(t.value)}>
          {t.label}{t.count != null && <span className="mm-count">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}
export const TabPanel = ({ value, active, children }) => (value === active ? <div role="tabpanel" className="py-4">{children}</div> : null)

/** options: [{ value, label }] */
export function SegmentedControl({ options, value, onChange, label }) {
  return (
    <div className="mm-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  )
}

/** Horizontal day strip. value / start are Date objects. */
export function DayPicker({ value, onChange, start = new Date(), count = 7 }) {
  const days = Array.from({ length: count }, (_, i) => addDays(start, i))
  return (
    <div className="mm-days" role="group" aria-label="Pick a day">
      {days.map((d) => (
        <button key={d.toISOString()} type="button" className="mm-day" aria-pressed={isSameDay(d, value)} onClick={() => onChange(d)}>
          <small>{format(d, 'EEE')}</small><b>{format(d, 'd')}</b>
        </button>
      ))}
    </div>
  )
}

function pageList(page, pages) {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1)
  const s = new Set([1, 2, pages - 1, pages, page - 1, page, page + 1])
  const list = [...s].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b)
  return list.flatMap((n, i) => (i && n - list[i - 1] > 1 ? ['…', n] : [n]))
}

/** page is 1-based. */
export function Pagination({ page, pageSize, total, onPageChange }) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  return (
    <div className="mm-pager">
      <span className="mm-pager-info">{from}–{to} of {total}</span>
      <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPageChange(page - 1)}><ChevronLeft size={16} /></button>
      {pageList(page, pages).map((n, i) => n === '…'
        ? <span key={`e${i}`} aria-hidden className="px-1">…</span>
        : <button key={n} type="button" aria-current={n === page ? 'page' : undefined} onClick={() => onPageChange(n)}>{n}</button>)}
      <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => onPageChange(page + 1)}><ChevronRight size={16} /></button>
    </div>
  )
}
